// CSV Codec for Tab 2 Multi-Student Bulk Import & Tab 1 UTF-8 BOM Formula-Safe Audit CSV Export.

import { formatPlainDecimal, maskSin } from './cents.mjs';

export const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/;

export function sanitizeCsvCell(value, { numeric = false } = {}) {
  let str = String(value ?? '');
  if (!numeric && FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvRows(text) {
  const clean = String(text ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { cell += '"'; i += 1; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else if (ch === '\n') {
      row.push(cell); rows.push(row); row = []; cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function normHeader(h) {
  return String(h ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

const ALIASES = {
  report_type: ['report_type', 'slip_report_type', 'slip_report_type_code', 'type'],
  filer_rz: ['filer_account', 'filer_rz', 'rz_account', 'bn_rz'],
  program_name: ['program_name', 'program', 'course_name'],
  school_type: ['school_type', 'school_type_code'],
  flying_code: ['flying_course_code', 'flying_code'],
  family_name: ['family_name', 'last_name', 'surname'],
  given_name: ['given_name', 'first_name'],
  initial: ['initial', 'middle_initial'],
  sin: ['sin', 'social_insurance_number'],
  student_number: ['student_number', 'student_id'],
  addr1: ['address_line1', 'addr1', 'address', 'street'],
  addr2: ['address_line2', 'addr2'],
  city: ['city', 'city_name'],
  province: ['province', 'prov', 'province_state'],
  country: ['country', 'country_code'],
  postal: ['postal_code', 'postal', 'zip']
};

export function parseT2202StudentsCsv(csvText, defaultFilerAccount = '', defaultReportType = 'O') {
  const rows = parseCsvRows(csvText);
  const fallbackReportType = String(defaultReportType || 'O').trim().toUpperCase() || 'O';
  if (rows.length < 2) {
    throw new Error('CSV must include a header row and at least one student row.');
  }
  const headers = rows[0].map(normHeader);
  const idx = {};
  for (const [key, list] of Object.entries(ALIASES)) {
    const pos = headers.findIndex((h) => list.includes(h));
    if (pos !== -1) idx[key] = pos;
  }

  const required = ['family_name', 'sin', 'program_name', 'school_type', 'addr1'];
  const missing = required.filter((k) => idx[k] === undefined);
  if (missing.length > 0) {
    throw new Error(`Missing required CSV columns: ${missing.join(', ')}.`);
  }

  const sIdx = [1, 2, 3, 4].map((n) => ({
    start: headers.findIndex((h) => [`s${n}_start`, `session${n}_start`, `start_${n}`].includes(h)),
    end: headers.findIndex((h) => [`s${n}_end`, `session${n}_end`, `end_${n}`].includes(h)),
    tuition: headers.findIndex((h) => [`s${n}_tuition`, `session${n}_tuition`, `tuition_${n}`].includes(h)),
    pt: headers.findIndex((h) => [`s${n}_pt`, `session${n}_pt`, `pt_${n}`].includes(h)),
    ft: headers.findIndex((h) => [`s${n}_ft`, `session${n}_ft`, `ft_${n}`].includes(h))
  }));

  if (sIdx[0].start === -1 || sIdx[0].end === -1) {
    throw new Error('CSV must include at least Session 1 columns (s1_start, s1_end, s1_tuition, s1_pt, s1_ft).');
  }

  return rows.slice(1).map((r) => {
    const g = (k) => (idx[k] !== undefined ? String(r[idx[k]] ?? '').trim() : '');
    const cellAt = (colIdx) => (colIdx !== -1 ? String(r[colIdx] ?? '').trim() : '');
    const sessions = [];
    for (const sc of sIdx) {
      const startYm = cellAt(sc.start);
      const endYm = cellAt(sc.end);
      const tuitionRaw = cellAt(sc.tuition);
      const ptRaw = cellAt(sc.pt);
      const ftRaw = cellAt(sc.ft);
      if (startYm || endYm || tuitionRaw || ptRaw || ftRaw) {
        sessions.push({ startYm, endYm, tuitionRaw, ptRaw: ptRaw || '0', ftRaw: ftRaw || '0' });
      }
    }
    return {
      reportType: (g('report_type') || fallbackReportType).toUpperCase(),
      filerAccount: (g('filer_rz') || defaultFilerAccount || '').toUpperCase(),
      programName: g('program_name'),
      schoolTypeCode: g('school_type'),
      flyingCourseCode: g('flying_code'),
      studentName: { familyName: g('family_name'), givenName: g('given_name'), initial: g('initial') },
      sin: g('sin'),
      studentNumber: g('student_number'),
      address: {
        line1: g('addr1'),
        line2: g('addr2'),
        city: g('city'),
        province: g('province'),
        country: g('country') || 'CAN',
        postal: g('postal')
      },
      sessions
    };
  });
}

export function exportT2202AuditCsv(validation, { revealSin = false } = {}) {
  const header = [
    'Slip #', 'Status', 'Report Type', 'Errors', 'Warnings', 'Filer RZ Account',
    'Student Name', 'SIN', 'Student Number', 'School Type', 'Program Name',
    'Sessions', 'PT Months', 'FT Months', 'Eligible Tuition (CAD)', 'Error Summary'
  ];
  const rows = [header.map((h) => sanitizeCsvCell(h)).join(',')];
  for (const s of validation?.slips || []) {
    const status = s.audit.pass ? 'CLEAN' : 'REJECTED';
    const errSum = s.audit.issues.filter((i) => i.severity === 'error').map((i) => `${i.code}: ${i.message}`).join(' | ');
    const tuitionStr = s.reportedTuitionCents !== null
      ? formatPlainDecimal(s.reportedTuitionCents)
      : (s.computedTuitionCents !== null ? formatPlainDecimal(s.computedTuitionCents) : s.totalTuitionRaw);
    const sessSummary = s.parsedSessions.map((p) => `${p.startYm}-${p.endYm}`).join('; ');
    rows.push([
      sanitizeCsvCell(String(s.index), { numeric: true }),
      sanitizeCsvCell(status),
      sanitizeCsvCell(s.reportType),
      sanitizeCsvCell(String(s.audit.errorCount), { numeric: true }),
      sanitizeCsvCell(String(s.audit.warningCount), { numeric: true }),
      sanitizeCsvCell(s.filerAccount),
      sanitizeCsvCell(s.studentName.fullName),
      sanitizeCsvCell(maskSin(s.sin, revealSin)),
      sanitizeCsvCell(s.studentNumber),
      sanitizeCsvCell(s.schoolTypeCode),
      sanitizeCsvCell(s.programName),
      sanitizeCsvCell(sessSummary),
      sanitizeCsvCell(String(s.reportedPt ?? s.totalPtRaw), { numeric: /^\d+$/.test(String(s.reportedPt ?? s.totalPtRaw)) }),
      sanitizeCsvCell(String(s.reportedFt ?? s.totalFtRaw), { numeric: /^\d+$/.test(String(s.reportedFt ?? s.totalFtRaw)) }),
      sanitizeCsvCell(tuitionStr, { numeric: /^\d+\.\d{2}$/.test(tuitionStr) }),
      sanitizeCsvCell(errSum)
    ].join(','));
  }
  return UTF8_BOM + rows.join('\r\n') + '\r\n';
}
