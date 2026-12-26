// Strict BigInt integer-cent money arithmetic, XML escaping, and Canadian SIN masking helpers.
// Never silently coerces blank, negative, currency-formatted, or malformed values to zero.

export const MAX_SESSION_TUITION_CENTS = 99999999999n; // 11 digits (9 whole + 2 dec) = $999,999,999.99
export const MAX_SUMMARY_TUITION_CENTS = 9999999999999n; // 13 digits (11 whole + 2 dec)

export function parseStrictCents(raw, { allowZero = true, maxCents = MAX_SESSION_TUITION_CENTS, label = 'Amount' } = {}) {
  if (typeof raw === 'bigint') {
    if (allowZero ? raw < 0n : raw <= 0n) {
      return { ok: false, cents: null, error: `${label} must be ${allowZero ? '$0.00 or greater' : 'greater than $0.00'}.` };
    }
    if (raw > maxCents) return { ok: false, cents: null, error: `${label} exceeds maximum ${formatCad(maxCents)}.` };
    return { ok: true, cents: raw, error: null };
  }
  const s = String(raw ?? '').trim();
  if (!s) return { ok: false, cents: null, error: `${label} is blank or missing.` };
  if (/[\$,]/.test(s)) {
    return { ok: false, cents: null, error: `${label} "${s}" must be a plain decimal without "$" or commas.` };
  }
  if (s.startsWith('-')) {
    return { ok: false, cents: null, error: `${label} "${s}" cannot be negative.` };
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) {
    return { ok: false, cents: null, error: `${label} "${s}" is invalid (expected plain decimal with up to 2 decimal places).` };
  }
  const [whole, frac = ''] = s.split('.');
  const cents = BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0'));
  if (!allowZero && cents <= 0n) {
    return { ok: false, cents: null, error: `${label} "${s}" must be strictly greater than $0.00.` };
  }
  if (cents > maxCents) {
    return { ok: false, cents: null, error: `${label} "${s}" exceeds maximum ${formatCad(maxCents)}.` };
  }
  return { ok: true, cents, error: null };
}

export function formatCad(cents) {
  if (cents === null || cents === undefined) return 'INVALID';
  const val = typeof cents === 'bigint' ? cents : BigInt(cents);
  const neg = val < 0n;
  const abs = neg ? -val : val;
  const dollars = abs / 100n;
  const rem = (abs % 100n).toString().padStart(2, '0');
  const withCommas = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-$' : '$'}${withCommas}.${rem}`;
}

export function formatPlainDecimal(cents) {
  if (cents === null || cents === undefined) return '';
  const val = typeof cents === 'bigint' ? cents : BigInt(cents);
  const neg = val < 0n;
  const abs = neg ? -val : val;
  const dollars = abs / 100n;
  const rem = (abs % 100n).toString().padStart(2, '0');
  return `${neg ? '-' : ''}${dollars.toString()}.${rem}`;
}

export function utf8ByteLength(str) {
  return new TextEncoder().encode(String(str ?? '')).length;
}

export function escapeXml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function maskSin(sin, reveal = false) {
  const digits = String(sin ?? '').replace(/\D/g, '');
  if (digits.length !== 9) return String(sin ?? '') || '-';
  if (digits === '000000000') return '000-000-000 (Not Provided)';
  if (reveal) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6, 9)}`;
  return `***-***-${digits.slice(6, 9)}`;
}

// Canadian SIN Mod-10 Luhn validation.
// CRA T2202 specifically permits 000000000 when a student has not provided a SIN (emits WARNING).
export function validateCanadianSin(raw) {
  const s = String(raw ?? '').trim();
  if (!/^\d{9}$/.test(s)) {
    return { ok: false, isZeroFallback: false, error: `SIN "${s}" must be exactly 9 numeric digits (no spaces or dashes).` };
  }
  if (s === '000000000') {
    return { ok: true, isZeroFallback: true, error: null };
  }
  if (s.startsWith('8') || s.startsWith('0')) {
    return { ok: false, isZeroFallback: false, error: `SIN "${s}" starts with reserved digit "${s[0]}" (invalid Canadian SIN).` };
  }
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    let d = Number.parseInt(s[i], 10);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  if (sum % 10 !== 0) {
    return { ok: false, isZeroFallback: false, error: `SIN "${s}" failed Canadian Mod-10 Luhn check digit validation.` };
  }
  return { ok: true, isZeroFallback: false, error: null };
}
