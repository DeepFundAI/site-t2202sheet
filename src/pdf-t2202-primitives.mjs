// Pure-JS %PDF-1.4 vector primitives with WinAnsiEncoding for full Canadian French accents (US Letter 612x792pt).

export const PAGE_W = 612;
export const PAGE_H = 792;

export function sanitizeWinAnsi(str) {
  return String(str ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pdfEsc(str) {
  const s = sanitizeWinAnsi(str);
  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c === 0x5C) out += '\\\\';
    else if (c === 0x28) out += '\\(';
    else if (c === 0x29) out += '\\)';
    else if (c >= 0x20 && c <= 0x7E) out += s[i];
    else if (c >= 0xA0 && c <= 0xFF) out += `\\${c.toString(8).padStart(3, '0')}`;
    else out += ' ';
  }
  return out;
}

export function fmt(n) {
  return Number(n).toFixed(2);
}

export function yPdf(yTop) {
  return PAGE_H - yTop;
}

export function lineCmd(x1, y1, x2, y2) {
  return `${fmt(x1)} ${fmt(yPdf(y1))} m ${fmt(x2)} ${fmt(yPdf(y2))} l S`;
}

export function rectCmd(x, yTop, w, h, fill = false) {
  return `${fmt(x)} ${fmt(yPdf(yTop + h))} ${fmt(w)} ${fmt(h)} re ${fill ? 'f' : 'S'}`;
}

export function txtCmd(font, size, x, yTop, str) {
  return `BT /${font} ${fmt(size)} Tf 1 0 0 1 ${fmt(x)} ${fmt(yPdf(yTop))} Tm (${pdfEsc(str)}) Tj ET`;
}

export function rightTxtCmd(font, size, rightX, yTop, str) {
  const s = sanitizeWinAnsi(str);
  const charW = font === 'F3' || font === 'F4' ? size * 0.6 : size * 0.53;
  const x = Math.max(28, rightX - s.length * charW);
  return txtCmd(font, size, x, yTop, s);
}

// Diagonal translucent watermark rendered via PDF 1.4 ExtGState (/GS1, 14% alpha).
export function diagonalWatermarkCmd(x, yTop, size, str) {
  const cos = 0.8480;
  const sin = 0.5299;
  return `q /GS1 gs 0.72 0.10 0.14 rg BT /F2 ${fmt(size)} Tf ${cos} ${sin} ${-sin} ${cos} ${fmt(x)} ${fmt(yPdf(yTop))} Tm (${pdfEsc(str)}) Tj ET Q`;
}

export function clipText(str, maxChars) {
  const s = sanitizeWinAnsi(str);
  if (s.length <= maxChars) return s;
  return maxChars > 3 ? `${s.slice(0, maxChars - 3)}...` : s.slice(0, maxChars);
}

export function wrapTextLines(str, maxChars, maxLines = 2) {
  const s = sanitizeWinAnsi(str);
  if (!s) return ['-'];
  const words = s.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      if (w.length <= maxChars) {
        cur = w;
      } else {
        let rest = w;
        while (rest.length > maxChars && lines.length < maxLines - 1) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        cur = rest;
      }
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur = `${cur} ${w}`;
    } else {
      lines.push(cur);
      if (lines.length >= maxLines) {
        lines[maxLines - 1] = clipText(`${lines[maxLines - 1]} ...`, maxChars);
        return lines;
      }
      cur = w;
    }
  }
  if (cur) {
    if (lines.length >= maxLines) {
      lines[maxLines - 1] = clipText(`${lines[maxLines - 1]} ${cur}`, maxChars);
    } else {
      lines.push(clipText(cur, maxChars));
    }
  }
  return lines.slice(0, maxLines);
}

export function assemblePdf(streams) {
  const objs = [];
  const add = (b) => { objs.push(b); return objs.length; };
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const f3 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  const f4 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');
  const gs1 = add('<< /Type /ExtGState /ca 0.14 /CA 0.14 >>');
  const fonts = `<< /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R /F4 ${f4} 0 R >>`;
  const extGState = `<< /GS1 ${gs1} 0 R >>`;

  const pagesNum = objs.length + 1;
  objs.push('');
  const pageIds = [];
  for (const s of streams) {
    const len = new TextEncoder().encode(s).length;
    const cid = add(`<< /Length ${len} >>\nstream\n${s}\nendstream`);
    pageIds.push(add(
      `<< /Type /Page /Parent ${pagesNum} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font ${fonts} /ExtGState ${extGState} >> /Contents ${cid} 0 R >>`
    ));
  }
  objs[pagesNum - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catId = add(`<< /Type /Catalog /Pages ${pagesNum} 0 R >>`);

  const enc = new TextEncoder();
  const chunks = [];
  let off = 0;
  const push = (s) => { const b = enc.encode(s); chunks.push(b); off += b.length; };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const xrefs = [0];
  for (let i = 0; i < objs.length; i += 1) {
    xrefs.push(off);
    push(`${i + 1} 0 obj\n${objs[i]}\nendobj\n`);
  }
  const xStart = off;
  push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i < xrefs.length; i += 1) {
    push(`${String(xrefs[i]).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${objs.length + 1} /Root ${catId} 0 R >>\nstartxref\n${xStart}\n%%EOF\n`);

  const out = new Uint8Array(off);
  let cur = 0;
  for (const ch of chunks) { out.set(ch, cur); cur += ch.length; }
  return out;
}
