// Clean CRA T619 + T2202 XML Serializer & O/A/C Batch Splitter.
// Strictly omits ALL empty optional tags (0 empty tags), escapes XML entities,
// preserves exact XSD <xsd:sequence> ordering, reconciles Summary totals with BigInt,
// and self-verifies generated XML via validateT2202Xml().

import { escapeXml, formatPlainDecimal, parseStrictCents } from './cents.mjs';
import { normalizeToYymm } from './t2202-spec.mjs';
import { validateT2202Xml, SPLITTABLE_BATCH_ERROR_CODES } from './t2202-validator.mjs';

function tag(indent, name, val) {
  const s = String(val ?? '').trim();
  if (!s) return null;
  return `${indent}<${name}>${escapeXml(s)}</${name}>`;
}

function serializeAddress(indent, wrapperTag, addr) {
  const lines = [`${indent}<${wrapperTag}>`];
  const inner = `${indent}  `;
  const parts = [
    tag(inner, 'AddressLine1Text', addr?.line1),
    tag(inner, 'AddressLine2Text', addr?.line2),
    tag(inner, 'CityName', addr?.city),
    tag(inner, 'ProvinceStateCode', addr?.province ? addr.province.toUpperCase() : ''),
    tag(inner, 'CountryCode', addr?.country ? addr.country.toUpperCase() : ''),
    tag(inner, 'PostalZipCode', addr?.postal ? addr.postal.toUpperCase() : '')
  ].filter(Boolean);
  lines.push(...parts, `${indent}</${wrapperTag}>`);
  return lines.join('\n');
}

function serializeT619(t619, summCnt = 1) {
  const lines = ['  <T619>'];
  const acct = t619?.account || {};
  const acctLines = [
    tag('      ', 'bn15', acct.bn15 ? acct.bn15.toUpperCase() : ''),
    tag('      ', 'bn9', acct.bn9),
    tag('      ', 'trust', acct.trust ? acct.trust.toUpperCase() : ''),
    tag('      ', 'nr4', acct.nr4 ? acct.nr4.toUpperCase() : '')
  ].filter(Boolean);
  if (acctLines.length > 0) {
    lines.push('    <TransmitterAccountNumber>', ...acctLines, '    </TransmitterAccountNumber>');
  }
  const repLine = tag('      ', 'RepID', t619?.repId);
  if (repLine) lines.push('    <TransmitterRepID>', repLine, '    </TransmitterRepID>');
  const refLine = tag('    ', 'sbmt_ref_id', t619?.sbmtRefId);
  if (refLine) lines.push(refLine);
  lines.push(`    <summ_cnt>${summCnt}</summ_cnt>`);
  lines.push(`    <lang_cd>${escapeXml((t619?.langCd || 'E').toUpperCase())}</lang_cd>`);
  const nameLine = tag('      ', 'l1_nm', t619?.transmitterName);
  if (nameLine) lines.push('    <TransmitterName>', nameLine, '    </TransmitterName>');
  lines.push(`    <TransmitterCountryCode>${escapeXml((t619?.countryCode || 'CAN').toUpperCase())}</TransmitterCountryCode>`);

  const c = t619?.contact || {};
  lines.push('    <CNTC>');
  [
    tag('      ', 'cntc_nm', c.name),
    tag('      ', 'cntc_area_cd', c.areaCode),
    tag('      ', 'cntc_phn_nbr', c.phone),
    tag('      ', 'cntc_extn_nbr', c.ext),
    tag('      ', 'cntc_email_area', c.email),
    tag('      ', 'sec_cntc_email_area', c.secEmail)
  ].filter(Boolean).forEach((ln) => lines.push(ln));
  lines.push('    </CNTC>', '  </T619>');
  return lines.join('\n');
}

function serializeSlip(slip) {
  const sessions = slip.sessions || [];
  let totalTuitionCents = 0n;
  let totalPt = 0;
  let totalFt = 0;
  let hasTuition = false;

  const sessionXmls = sessions.map((s) => {
    const startYm = normalizeToYymm(s.startYm);
    const endYm = normalizeToYymm(s.endYm);
    const pt = String(s.ptRaw ?? '0').trim() || '0';
    const ft = String(s.ftRaw ?? '0').trim() || '0';
    totalPt += Number.parseInt(pt, 10) || 0;
    totalFt += Number.parseInt(ft, 10) || 0;
    const tRaw = String(s.tuitionRaw ?? '').trim();
    let tFormatted = '';
    if (tRaw !== '') {
      const p = parseStrictCents(tRaw, { allowZero: true, label: 'Session tuition' });
      if (p.ok) { totalTuitionCents += p.cents; tFormatted = formatPlainDecimal(p.cents); hasTuition = true; }
      else { tFormatted = tRaw; hasTuition = true; }
    }
    const sl = ['        <SchoolSession>'];
    [
      tag('          ', 'StartYearMonth', startYm),
      tag('          ', 'EndYearMonth', endYm),
      tag('          ', 'EligibleTuitionFeeAmount', tFormatted),
      tag('          ', 'PartTimeStudentMonthCount', pt),
      tag('          ', 'FullTimeStudentMonthCount', ft)
    ].filter(Boolean).forEach((ln) => sl.push(ln));
    sl.push('        </SchoolSession>');
    return sl.join('\n');
  });

  const lines = ['      <T2202Slip>'];
  lines.push(tag('        ', 'SlipReportTypeCode', (slip.reportType || 'O').toUpperCase()));
  lines.push(tag('        ', 'FilerAccountNumber', (slip.filerAccount || '').toUpperCase()));
  lines.push(tag('        ', 'PostSecondaryEducationalSchoolProgramName', slip.programName));
  lines.push(tag('        ', 'PostSecondaryEducationalSchoolTypeCode', slip.schoolTypeCode));
  if (String(slip.flyingCourseCode ?? '').trim()) {
    lines.push(tag('        ', 'FlyingSchoolClubCourseTypeCode', slip.flyingCourseCode));
  }
  lines.push('        <StudentName>');
  [
    tag('          ', 'FamilyName', slip.studentName?.familyName),
    tag('          ', 'GivenName', slip.studentName?.givenName),
    tag('          ', 'NameInitialText', slip.studentName?.initial)
  ].filter(Boolean).forEach((ln) => lines.push(ln));
  lines.push('        </StudentName>');
  lines.push(tag('        ', 'SocialInsuranceNumber', slip.sin));
  const stuNbr = tag('        ', 'StudentNumber', slip.studentNumber);
  if (stuNbr) lines.push(stuNbr);
  lines.push(serializeAddress('        ', 'StudentAddress', slip.address));
  lines.push(...sessionXmls);
  if (hasTuition) {
    lines.push(`        <TotalEligibleTuitionFeeAmount>${formatPlainDecimal(totalTuitionCents)}</TotalEligibleTuitionFeeAmount>`);
  }
  lines.push(`        <TotalPartTimeStudentMonthCount>${totalPt}</TotalPartTimeStudentMonthCount>`);
  lines.push(`        <TotalFullTimeStudentMonthCount>${totalFt}</TotalFullTimeStudentMonthCount>`);
  lines.push('      </T2202Slip>');
  return { xml: lines.filter(Boolean).join('\n'), totalTuitionCents };
}

function serializeSummary(summary, slipCount, totalTuitionCents, reportTypeOverride) {
  const sumType = reportTypeOverride || (summary?.reportType || 'O').toUpperCase();
  const lines = ['      <T2202Summary>'];
  lines.push(tag('        ', 'FilerAccountNumber', (summary?.filerAccount || '').toUpperCase()));
  lines.push(tag('        ', 'SummaryReportTypeCode', sumType));
  const note = tag('        ', 'FilerAmendmentNote', summary?.amendmentNote);
  if (note) lines.push(note);
  lines.push(tag('        ', 'TaxationYear', summary?.taxationYear));
  lines.push(`        <TotalSlipCount>${slipCount}</TotalSlipCount>`);
  lines.push('        <PostSecondaryEducationalInstitutionName>');
  [
    tag('          ', 'NameLine1Text', summary?.institutionName?.line1),
    tag('          ', 'NameLine2Text', summary?.institutionName?.line2),
    tag('          ', 'NameLine3Text', summary?.institutionName?.line3)
  ].filter(Boolean).forEach((ln) => lines.push(ln));
  lines.push('        </PostSecondaryEducationalInstitutionName>');
  lines.push(serializeAddress('        ', 'PostSecondaryEducationalInstitutionMailingAddress', summary?.institutionAddress));
  if (summary?.contact && (summary.contact.name || summary.contact.areaCode || summary.contact.phone)) {
    lines.push('        <ContactInformation>');
    [
      tag('          ', 'ContactName', summary.contact.name),
      tag('          ', 'ContactAreaCode', summary.contact.areaCode),
      tag('          ', 'ContactPhoneNumber', summary.contact.phone),
      tag('          ', 'ContactExtensionNumber', summary.contact.ext)
    ].filter(Boolean).forEach((ln) => lines.push(ln));
    lines.push('        </ContactInformation>');
  }
  lines.push(`        <TotalEligibleTuitionFeeAmount>${formatPlainDecimal(totalTuitionCents)}</TotalEligibleTuitionFeeAmount>`);
  lines.push('      </T2202Summary>');
  return lines.filter(Boolean).join('\n');
}

export function buildT2202Xml({ t619, summary, slips }) {
  if (!slips || slips.length === 0) {
    return { ok: false, xml: '', errors: ['At least one student T2202Slip record is required.'], validation: null };
  }
  const serialized = slips.map((s) => serializeSlip(s));
  let grandTotal = 0n;
  for (const item of serialized) grandTotal += item.totalTuitionCents;

  const firstType = (slips[0]?.reportType || 'O').toUpperCase();
  const sumReportType = firstType === 'O' ? 'O' : 'A';
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Submission xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
    serializeT619(t619, 1),
    '  <Return>',
    '    <T2202>',
    ...serialized.map((x) => x.xml),
    serializeSummary(summary, slips.length, grandTotal, sumReportType),
    '    </T2202>',
    '  </Return>',
    '</Submission>',
    ''
  ].join('\n');

  const validation = validateT2202Xml(xml, { filename: 'generated-t2202.xml' });
  const errors = validation.allIssues.filter((i) => i.severity === 'error').map((i) => `[${i.code}] ${i.message}`);
  return { ok: validation.pass, xml: validation.pass ? xml : '', rawXml: xml, errors, validation };
}

// Splits clean slips by report type (O / A / C) into CRA-valid separate XML files (0 empty tags, recalculated Summary).
export function splitT2202Xml(validation, { mode = 'clean', reportType = 'ALL' } = {}) {
  if (!validation || !validation.t619 || !validation.summary) {
    return { ok: false, xml: '', count: 0, error: 'Missing valid T619 or T2202Summary envelope.' };
  }
  let targetSlips = mode === 'rejected' ? validation.rejectedSlips : validation.cleanSlips;
  if (reportType && reportType !== 'ALL') {
    targetSlips = targetSlips.filter((s) => s.reportType === reportType);
  }
  if (targetSlips.length === 0) {
    return { ok: false, xml: '', count: 0, error: `No ${mode} slips found for report type ${reportType}.` };
  }
  if (mode === 'clean') {
    const fatalErrs = validation.fatalBatchErrors
      || (validation.batchIssues || []).filter((i) => i.severity === 'error' && !SPLITTABLE_BATCH_ERROR_CODES.has(i.code));
    if (validation.hasFatalEnvelopeError || fatalErrs.length > 0) {
      const first = fatalErrs[0];
      const detail = first ? `[${first.code}] ${first.message}` : 'Fatal envelope/structure error.';
      return { ok: false, xml: '', count: 0, error: `Clean split blocked by fatal envelope/structure error: ${detail}` };
    }
    const types = [...new Set(targetSlips.map((s) => s.reportType))];
    if (types.length > 1) {
      return { ok: false, xml: '', count: 0, error: `Clean slips mix report types (${types.join(', ')}). Select O, A, or C individually to export a valid CRA submission.` };
    }
    const built = buildT2202Xml({ t619: validation.t619, summary: validation.summary, slips: targetSlips });
    if (!built.ok) {
      return { ok: false, xml: '', count: 0, error: built.errors[0] || 'Clean split failed self-verification.' };
    }
    return { ok: true, xml: built.xml, count: targetSlips.length, reportType: types[0], error: null };
  }

  // Rejected slips export preserves raw slip elements for remediation review.
  const rawXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Submission xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
    serializeT619(validation.t619, 1),
    '  <Return>',
    '    <T2202>',
    ...targetSlips.map((s) => `      ${s.rawXml}`),
    serializeSummary(validation.summary, targetSlips.length, 0n, validation.summary.reportType || 'O'),
    '    </T2202>',
    '  </Return>',
    '</Submission>',
    ''
  ].join('\n');
  return { ok: true, xml: rawXml, count: targetSlips.length, reportType: 'REJECTED', error: null };
}
