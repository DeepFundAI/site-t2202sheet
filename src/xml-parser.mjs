// Strict, zero-dependency XML parser for CRA T619 + T2202 XML files.
// Works identically in Node.js tests and Browser RAM; catches unclosed tags,
// mismatched tags, unescaped ampersands, malformed attributes, illegal entities,
// and tracks self-closing / empty-element flags for CRA zero-empty-tag enforcement.

function lineAt(src, idx) {
  let line = 1;
  for (let i = 0; i < idx && i < src.length; i += 1) {
    if (src.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

export function decodeXmlEntities(text, baseLine = 1) {
  const errors = [];
  const decoded = text.replace(/&([^;\s<]*)(;?)/g, (full, body, semi, offset) => {
    if (!semi) {
      errors.push({ line: baseLine + lineAt(text, offset) - 1, message: `Unescaped "&" near "${full.slice(0, 12)}". Use "&amp;" in XML.` });
      return full;
    }
    if (body === 'amp') return '&';
    if (body === 'lt') return '<';
    if (body === 'gt') return '>';
    if (body === 'quot') return '"';
    if (body === 'apos') return "'";
    const numMatch = /^#(\d+)$/.exec(body);
    if (numMatch) {
      const cp = Number.parseInt(numMatch[1], 10);
      if (cp === 0 || cp > 0x10FFFF || (cp < 0x20 && cp !== 9 && cp !== 10 && cp !== 13)) {
        errors.push({ line: baseLine + lineAt(text, offset) - 1, message: `Illegal numeric XML character reference "${full}".` });
        return full;
      }
      return String.fromCodePoint(cp);
    }
    const hexMatch = /^#x([0-9a-fA-F]+)$/.exec(body);
    if (hexMatch) {
      const cp = Number.parseInt(hexMatch[1], 16);
      if (cp === 0 || cp > 0x10FFFF || (cp < 0x20 && cp !== 9 && cp !== 10 && cp !== 13)) {
        errors.push({ line: baseLine + lineAt(text, offset) - 1, message: `Illegal hex XML character reference "${full}".` });
        return full;
      }
      return String.fromCodePoint(cp);
    }
    errors.push({ line: baseLine + lineAt(text, offset) - 1, message: `Unknown or unescaped XML entity "${full}".` });
    return full;
  });
  return { text: decoded, errors };
}

function parseAttributes(attrStr, line) {
  const attrs = {};
  const errors = [];
  let i = 0;
  const s = attrStr.trim();
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i += 1;
    if (i >= s.length) break;
    const nameMatch = /^([A-Za-z_][\w:.-]*)/.exec(s.slice(i));
    if (!nameMatch) {
      errors.push({ line, message: `Malformed XML attribute syntax near "${s.slice(i, i + 20)}".` });
      break;
    }
    const name = nameMatch[1];
    i += name.length;
    while (i < s.length && /\s/.test(s[i])) i += 1;
    if (s[i] !== '=') {
      errors.push({ line, message: `Missing "=" after attribute "${name}".` });
      break;
    }
    i += 1;
    while (i < s.length && /\s/.test(s[i])) i += 1;
    const quote = s[i];
    if (quote !== '"' && quote !== "'") {
      errors.push({ line, message: `Attribute "${name}" value must be enclosed in quotes.` });
      break;
    }
    i += 1;
    const endQuote = s.indexOf(quote, i);
    if (endQuote === -1) {
      errors.push({ line, message: `Unterminated quote for attribute "${name}".` });
      break;
    }
    const rawVal = s.slice(i, endQuote);
    const dec = decodeXmlEntities(rawVal, line);
    errors.push(...dec.errors);
    if (Object.prototype.hasOwnProperty.call(attrs, name)) {
      errors.push({ line, message: `Duplicate attribute "${name}".` });
    }
    attrs[name] = dec.text;
    i = endQuote + 1;
  }
  return { attrs, errors };
}

export function parseStrictXml(input) {
  const src = String(input ?? '').replace(/^\uFEFF/, '');
  const errors = [];
  const stack = [];
  let root = null;
  let i = 0;

  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt === -1) {
      const trailing = src.slice(i);
      if (trailing.trim()) {
        const line = lineAt(src, i);
        if (stack.length > 0) {
          const dec = decodeXmlEntities(trailing, line);
          errors.push(...dec.errors);
          stack[stack.length - 1].text += dec.text;
        } else {
          errors.push({ line, message: `Unexpected text outside root XML element: "${trailing.trim().slice(0, 30)}".` });
        }
      }
      break;
    }
    if (lt > i) {
      const chunk = src.slice(i, lt);
      const line = lineAt(src, i);
      if (stack.length > 0) {
        const dec = decodeXmlEntities(chunk, line);
        errors.push(...dec.errors);
        stack[stack.length - 1].text += dec.text;
      } else if (chunk.trim()) {
        errors.push({ line, message: `Unexpected text before/after root element: "${chunk.trim().slice(0, 30)}".` });
      }
    }
    const line = lineAt(src, lt);
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      if (end === -1) { errors.push({ line, message: 'Unterminated XML comment.' }); break; }
      i = end + 3; continue;
    }
    if (src.startsWith('<?', lt)) {
      const end = src.indexOf('?>', lt + 2);
      if (end === -1) { errors.push({ line, message: 'Unterminated XML processing instruction.' }); break; }
      i = end + 2; continue;
    }
    if (src.startsWith('<![CDATA[', lt)) {
      const end = src.indexOf(']]>', lt + 9);
      if (end === -1) { errors.push({ line, message: 'Unterminated CDATA section.' }); break; }
      if (stack.length > 0) stack[stack.length - 1].text += src.slice(lt + 9, end);
      i = end + 3; continue;
    }
    if (src.startsWith('<!DOCTYPE', lt)) {
      errors.push({ line, message: 'DOCTYPE declarations are disallowed in CRA XML submission files.' });
      const end = src.indexOf('>', lt + 9);
      if (end === -1) break;
      i = end + 1; continue;
    }
    const gt = src.indexOf('>', lt + 1);
    if (gt === -1) { errors.push({ line, message: 'Unterminated XML tag (missing ">").' }); break; }
    const inner = src.slice(lt + 1, gt);
    if (inner.startsWith('/')) {
      const closeName = inner.slice(1).trim();
      const top = stack.pop();
      if (!top) {
        errors.push({ line, message: `Unexpected closing tag </${closeName}> with no matching opening tag.` });
      } else if (top.tag !== closeName) {
        errors.push({ line, message: `Mismatched closing tag </${closeName}>; expected </${top.tag}> (opened at line ${top.line}).` });
      } else {
        top.endOffset = gt + 1;
        top.rawXml = src.slice(top.startOffset, top.endOffset);
      }
    } else {
      const selfClosing = inner.endsWith('/');
      const body = selfClosing ? inner.slice(0, -1).trim() : inner.trim();
      const m = /^([A-Za-z_][\w:.-]*)([\s\S]*)$/.exec(body);
      if (!m) {
        errors.push({ line, message: `Invalid XML tag syntax "<${inner.slice(0, 24)}>".` });
        i = gt + 1; continue;
      }
      const tag = m[1];
      const { attrs, errors: attrErrs } = parseAttributes(m[2], line);
      errors.push(...attrErrs);
      const node = {
        tag,
        attrs,
        children: [],
        text: '',
        line,
        selfClosing,
        startOffset: lt,
        endOffset: gt + 1,
        rawXml: src.slice(lt, gt + 1)
      };
      if (stack.length > 0) stack[stack.length - 1].children.push(node);
      else if (!root) root = node;
      else errors.push({ line, message: `Multiple root XML elements detected (<${tag}> after <${root.tag}>).` });
      if (!selfClosing) stack.push(node);
    }
    i = gt + 1;
  }
  while (stack.length > 0) {
    const unclosed = stack.pop();
    errors.push({ line: unclosed.line, message: `Unclosed XML tag <${unclosed.tag}>.` });
  }
  return { root, errors };
}

export function findEmptyElements(node, path = '', out = []) {
  if (!node) return out;
  const curPath = path ? `${path}/${node.tag}` : node.tag;
  if (node.children.length === 0 && node.text.trim() === '') {
    out.push({ tag: node.tag, path: curPath, line: node.line, selfClosing: node.selfClosing });
  } else {
    for (const ch of node.children) {
      findEmptyElements(ch, curPath, out);
    }
  }
  return out;
}
