// Strict single-slip validator aligned to CRA t2202.xsd (T2202SlipType & SchoolSessionType).

import { parseStrictCents, validateCanadianSin, formatPlainDecimal, MAX_SESSION_TUITION_CENTS, MAX_SUMMARY_TUITION_CENTS } from './cents.mjs';
import {
  SCHOOL_TYPE_CODES, FLYING_COURSE_CODES, T2202_SLIP_SEQUENCE, T2202_ADDRESS_SEQUENCE,
  T2202_STUDENT_NAME_SEQUENCE, T2202_SESSION_SEQUENCE, RE_BN_RZ, RE_COUNTRY3, RE_POSTAL, RE_NAME_INITIAL,
  isValidProvState, parseSessionYm
} from './t2202-spec.mjs';

function checkOrder(actualTags, expectedOrder) {
  let maxPos = -1;
  for (const tag of actualTags) {
    const pos = expectedOrder.indexOf(tag);
    if (pos === -1) return { ok: false, badTag: tag, reason: 'unknown' };
    if (pos < maxPos) return { ok: false, badTag: tag, reason: 'order' };
    maxPos = pos;
  }
  return { ok: true };
}

function parseMonthCount(raw, label) {
  const s = String(raw ?? '').trim();
  if (!/^\d{1,2}$/.test(s)) return { ok: false, val: null, error: `${label} "${s}" must be an integer 0-12.` };
  const n = Number.parseInt(s, 10);
  if (n < 0 || n > 12) return { ok: false, val: null, error: `${label} (${n}) must be between 0 and 12.` };
  return { ok: true, val: n, error: null };
}

export function validateAddressBlock(addr, scopeLabel, slipIndex, issues) {
  if (!addr) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: 1, code: 'E_ADDR_MISSING', message: `Missing required <${scopeLabel}> block.` });
    return;
  }
  const ord = checkOrder(addr.childTags || [], T2202_ADDRESS_SEQUENCE);
  if (!ord.ok) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: addr.line, code: 'E_XSD_SEQUENCE', message: `<${scopeLabel}> child <${ord.badTag}> violates CRA XSD sequence (${T2202_ADDRESS_SEQUENCE.join(' -> ')}).` });
  }
  if (!addr.line1 || addr.line1.length > 100) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: addr.line, code: 'E_ADDR_LINE1', message: `<AddressLine1Text> is required (1-100 chars).` });
  }
  if (addr.line2 && addr.line2.length > 100) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: addr.line, code: 'E_ADDR_LINE2', message: `<AddressLine2Text> exceeds 100 characters.` });
  }
  if (addr.city && addr.city.length > 100) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: addr.line, code: 'E_ADDR_CITY', message: `<CityName> exceeds 100 characters.` });
  }
  if (addr.province && !isValidProvState(addr.province)) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: addr.line, code: 'E_PROV_CODE', message: `<ProvinceStateCode> "${addr.province}" is not a valid CRA province/territory/state code.` });
  }
  if (addr.country && !RE_COUNTRY3.test(addr.country.toUpperCase())) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: addr.line, code: 'E_COUNTRY_CODE', message: `<CountryCode> "${addr.country}" must be a 3-letter ISO alpha code (e.g. CAN).` });
  }
  if (addr.postal && !RE_POSTAL.test(addr.postal)) {
    issues.push({ severity: 'error', slipIndex, block: scopeLabel, line: addr.line, code: 'E_POSTAL_CODE', message: `<PostalZipCode> "${addr.postal}" must be 1-10 chars ([A-Za-z0-9 -]).` });
  }
}

export function validateT2202Slip(slip, { taxYearNum = 2026 } = {}) {
  const issues = [];
  const add = (severity, block, line, code, message) => issues.push({ severity, slipIndex: slip.index, block, line: line || slip.line, code, message });

  const seq = checkOrder(slip.childTags || [], T2202_SLIP_SEQUENCE);
  if (!seq.ok) {
    add('error', 'T2202Slip', slip.line, 'E_XSD_SEQUENCE',
      seq.reason === 'unknown' ? `Unexpected child element <${seq.badTag}> in <T2202Slip>.` : `<${seq.badTag}> is out of CRA t2202.xsd <xsd:sequence> order.`);
  }

  for (const dup of slip.duplicateTags || []) {
    add('error', dup.block, dup.line, 'E_DUP_SINGLE_TAG',
      `Duplicate single-instance XML element <${dup.tag}> (${dup.count} occurrences) under <${dup.parent}> — CRA t2202.xsd permits maxOccurs=1.`);
  }

  const rpt = slip.reportType;
  if (!['O', 'A', 'C'].includes(rpt)) {
    add('error', 'SlipReportTypeCode', slip.line, 'E_SLIP_REPORT_TYPE', `SlipReportTypeCode "${rpt}" must be uppercase "O" (Original), "A" (Amended), or "C" (Cancelled).`);
  }

  if (!RE_BN_RZ.test(slip.filerAccount)) {
    const hint = /^\d{9}RP\d{4}$/i.test(slip.filerAccount) ? ' (detected Payroll RP account — T2202 requires RZ!)' : '';
    add('error', 'FilerAccountNumber', slip.line, 'E_FILER_RZ_FORMAT', `FilerAccountNumber "${slip.filerAccount}" must match 15-char CRA RZ format (9 digits + uppercase RZ + 4 digits)${hint}.`);
  }

  if (!slip.programName || slip.programName.length > 100) {
    add('error', 'ProgramName', slip.line, 'E_PROGRAM_NAME', 'PostSecondaryEducationalSchoolProgramName is required (1-100 characters).');
  }

  if (!SCHOOL_TYPE_CODES[slip.schoolTypeCode]) {
    add('error', 'SchoolTypeCode', slip.line, 'E_SCHOOL_TYPE', `PostSecondaryEducationalSchoolTypeCode "${slip.schoolTypeCode}" must be 1, 2, 3, 4, or 5.`);
  }

  if (slip.schoolTypeCode === '5') {
    if (!FLYING_COURSE_CODES[slip.flyingCourseCode]) {
      add('error', 'FlyingCourseCode', slip.line, 'E_FLYING_COURSE_REQ', 'FlyingSchoolClubCourseTypeCode (1-6) is mandatory when SchoolTypeCode is 5 (Flying school or club).');
    }
  } else if (slip.hasFlyingCourseTag && slip.flyingCourseCode) {
    add('error', 'FlyingCourseCode', slip.line, 'E_FLYING_COURSE_FORBIDDEN', `FlyingSchoolClubCourseTypeCode must be omitted when SchoolTypeCode is "${slip.schoolTypeCode}" (only valid for code 5).`);
  }

  const nameOrd = checkOrder(slip.studentName.childTags || [], T2202_STUDENT_NAME_SEQUENCE);
  if (!nameOrd.ok) {
    add('error', 'StudentName', slip.studentName.line, 'E_XSD_SEQUENCE', `<StudentName> child <${nameOrd.badTag}> violates CRA XSD sequence (FamilyName -> GivenName -> NameInitialText).`);
  }
  if (!slip.studentName.familyName || slip.studentName.familyName.length > 20) {
    add('error', 'StudentName', slip.studentName.line, 'E_FAMILY_NAME', 'Student <FamilyName> is required (1-20 characters per CRA XSD).');
  }
  if (slip.studentName.givenName && slip.studentName.givenName.length > 12) {
    add('error', 'StudentName', slip.studentName.line, 'E_GIVEN_NAME_LEN', `Student <GivenName> "${slip.studentName.givenName}" exceeds CRA XSD 12-character maximum.`);
  }
  if (slip.studentName.initial && !RE_NAME_INITIAL.test(slip.studentName.initial)) {
    add('error', 'StudentName', slip.studentName.line, 'E_INITIAL_FMT', `<NameInitialText> "${slip.studentName.initial}" must be a single alphabetic character.`);
  }

  const sinRes = validateCanadianSin(slip.sin);
  if (!sinRes.ok) {
    add('error', 'SIN', slip.line, 'E_SIN_INVALID', sinRes.error);
  } else if (sinRes.isZeroFallback) {
    add('warning', 'SIN', slip.line, 'W_SIN_NOT_PROVIDED', 'Student SIN is 000000000 (allowed by CRA only when student did not provide SIN after reasonable request).');
  }

  if (slip.studentNumber && slip.studentNumber.length > 20) {
    add('error', 'StudentNumber', slip.line, 'E_STUDENT_NBR_LEN', `StudentNumber exceeds CRA XSD 20-character limit.`);
  }

  validateAddressBlock(slip.address, 'StudentAddress', slip.index, issues);

  if (slip.sessions.length < 1 || slip.sessions.length > 4) {
    add('error', 'SchoolSession', slip.line, 'E_SESSION_COUNT', `T2202Slip requires 1 to 4 <SchoolSession> blocks (found ${slip.sessions.length}).`);
  }

  const parsedSessions = [];
  let sumTuitionCents = 0n;
  let sumPt = 0;
  let sumFt = 0;
  let sessionsMathValid = true;

  for (const s of slip.sessions) {
    const sOrd = checkOrder(s.childTags || [], T2202_SESSION_SEQUENCE);
    if (!sOrd.ok) {
      add('error', `Session #${s.index}`, s.line, 'E_XSD_SEQUENCE',
        sOrd.reason === 'unknown'
          ? `Unexpected child element <${sOrd.badTag}> in <SchoolSession> #${s.index}.`
          : `<SchoolSession> #${s.index} child <${sOrd.badTag}> violates CRA t2202.xsd <xsd:sequence> (${T2202_SESSION_SEQUENCE.join(' -> ')}).`);
    }
    const startP = parseSessionYm(s.startYm, taxYearNum);
    const endP = parseSessionYm(s.endYm, taxYearNum);
    if (!startP.ok) {
      add('error', `Session #${s.index}`, s.line, 'E_SESSION_START_YM',
        startP.format === 'YYYYMM'
          ? `<StartYearMonth> "${s.startYm}" uses 6-digit YYYYMM; CRA t2202.xsd YYMMType strictly requires 4-digit YYMM (e.g. "${startP.suggestedYymm}").`
          : `<StartYearMonth> "${s.startYm}" is invalid (expected 4-digit YYMM, e.g. 2601).`);
    }
    if (!endP.ok) {
      add('error', `Session #${s.index}`, s.line, 'E_SESSION_END_YM',
        endP.format === 'YYYYMM'
          ? `<EndYearMonth> "${s.endYm}" uses 6-digit YYYYMM; CRA t2202.xsd YYMMType strictly requires 4-digit YYMM (e.g. "${endP.suggestedYymm}").`
          : `<EndYearMonth> "${s.endYm}" is invalid (expected 4-digit YYMM, e.g. 2604).`);
    }
    if (startP.ok && endP.ok) {
      if (startP.ordinal > endP.ordinal) {
        add('error', `Session #${s.index}`, s.line, 'E_SESSION_RANGE', `Session #${s.index} StartYearMonth (${s.startYm}) is later than EndYearMonth (${s.endYm}).`);
      }
      if (taxYearNum && (startP.yyyy !== taxYearNum || endP.yyyy !== taxYearNum)) {
        add('warning', `Session #${s.index}`, s.line, 'W_SESSION_YEAR_DIFF', `Session #${s.index} (${s.startYm}-${s.endYm}) spans outside Summary TaxationYear ${taxYearNum}.`);
      }
    }

    let tuitionCents = 0n;
    if (s.hasTuitionTag) {
      const tRes = parseStrictCents(s.tuitionRaw, { allowZero: true, maxCents: MAX_SESSION_TUITION_CENTS, label: `Session #${s.index} EligibleTuitionFeeAmount` });
      if (!tRes.ok) { add('error', `Session #${s.index}`, s.line, 'E_SESSION_TUITION', tRes.error); sessionsMathValid = false; }
      else { tuitionCents = tRes.cents; sumTuitionCents += tRes.cents; }
    }

    const ptRes = parseMonthCount(s.ptRaw, `Session #${s.index} PartTimeStudentMonthCount`);
    const ftRes = parseMonthCount(s.ftRaw, `Session #${s.index} FullTimeStudentMonthCount`);
    if (!ptRes.ok) { add('error', `Session #${s.index}`, s.line, 'E_SESSION_PT', ptRes.error); sessionsMathValid = false; }
    if (!ftRes.ok) { add('error', `Session #${s.index}`, s.line, 'E_SESSION_FT', ftRes.error); sessionsMathValid = false; }
    if (ptRes.ok && ftRes.ok) {
      if (ptRes.val + ftRes.val > 12) {
        add('error', `Session #${s.index}`, s.line, 'E_SESSION_MONTHS_GT12', `Session #${s.index} PartTime (${ptRes.val}) + FullTime (${ftRes.val}) exceeds 12 months.`);
      }
      if (startP.ok && endP.ok && startP.ordinal <= endP.ordinal) {
        const spanMonths = endP.ordinal - startP.ordinal + 1;
        if (ptRes.val + ftRes.val > spanMonths) {
          add('error', `Session #${s.index}`, s.line, 'E_SESSION_MONTHS_SPAN', `Session #${s.index} PT+FT (${ptRes.val + ftRes.val}) exceeds date span (${spanMonths} month(s) from ${s.startYm} to ${s.endYm}).`);
        }
      }
      sumPt += ptRes.val;
      sumFt += ftRes.val;
    }

    parsedSessions.push({
      ...s,
      startParsed: startP,
      endParsed: endP,
      tuitionCents: s.hasTuitionTag ? tuitionCents : 0n,
      ptMonths: ptRes.ok ? ptRes.val : null,
      ftMonths: ftRes.ok ? ftRes.val : null
    });
  }

  // Zero-overlap check across all valid session intervals
  const validIntervals = parsedSessions
    .filter((p) => p.startParsed.ok && p.endParsed.ok && p.startParsed.ordinal <= p.endParsed.ordinal)
    .sort((a, b) => a.startParsed.ordinal - b.startParsed.ordinal);
  for (let i = 1; i < validIntervals.length; i += 1) {
    const prev = validIntervals[i - 1];
    const curr = validIntervals[i];
    if (curr.startParsed.ordinal <= prev.endParsed.ordinal) {
      add('error', 'SchoolSession', curr.line, 'E_SESSION_OVERLAP',
        `Overlapping SchoolSessions detected: Session #${prev.index} (${prev.startYm}-${prev.endYm}) overlaps Session #${curr.index} (${curr.startYm}-${curr.endYm}).`);
    }
  }

  if (sumPt + sumFt > 12) {
    add('error', 'SchoolSession', slip.line, 'E_SLIP_MONTHS_GT12', `Combined PartTime (${sumPt}) + FullTime (${sumFt}) = ${sumPt + sumFt} months exceeds the 12-month calendar year ceiling.`);
  }

  let reportedTuitionCents = null;
  if (slip.hasTotalTuitionTag) {
    const ttRes = parseStrictCents(slip.totalTuitionRaw, { allowZero: true, maxCents: MAX_SUMMARY_TUITION_CENTS, label: 'Slip TotalEligibleTuitionFeeAmount' });
    if (!ttRes.ok) add('error', 'TotalTuition', slip.line, 'E_SLIP_TOTAL_TUITION', ttRes.error);
    else {
      reportedTuitionCents = ttRes.cents;
      if (sessionsMathValid && ttRes.cents !== sumTuitionCents) {
        add('error', 'TotalTuition', slip.line, 'E_SLIP_TUITION_MISMATCH', `Slip TotalEligibleTuitionFeeAmount (${slip.totalTuitionRaw}) does not equal exact sum of sessions (${formatPlainDecimal(sumTuitionCents)}).`);
      }
    }
  } else if (sessionsMathValid && sumTuitionCents > 0n) {
    add('error', 'TotalTuition', slip.line, 'E_SLIP_TOTAL_MISSING', 'Slip has positive session tuition fees but omits <TotalEligibleTuitionFeeAmount>.');
  }

  const totPt = parseMonthCount(slip.totalPtRaw, 'TotalPartTimeStudentMonthCount');
  const totFt = parseMonthCount(slip.totalFtRaw, 'TotalFullTimeStudentMonthCount');
  if (!totPt.ok) add('error', 'TotalPartTime', slip.line, 'E_SLIP_TOTAL_PT', totPt.error);
  if (!totFt.ok) add('error', 'TotalFullTime', slip.line, 'E_SLIP_TOTAL_FT', totFt.error);
  if (totPt.ok && totFt.ok) {
    if (totPt.val + totFt.val > 12) {
      add('error', 'TotalMonths', slip.line, 'E_SLIP_REPORTED_MONTHS_GT12', `TotalPartTime (${totPt.val}) + TotalFullTime (${totFt.val}) exceeds 12 months.`);
    }
    if (sessionsMathValid && totPt.val !== sumPt) {
      add('error', 'TotalPartTime', slip.line, 'E_SLIP_PT_MISMATCH', `TotalPartTimeStudentMonthCount (${totPt.val}) does not equal sum of sessions (${sumPt}).`);
    }
    if (sessionsMathValid && totFt.val !== sumFt) {
      add('error', 'TotalFullTime', slip.line, 'E_SLIP_FT_MISMATCH', `TotalFullTimeStudentMonthCount (${totFt.val}) does not equal sum of sessions (${sumFt}).`);
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    ...slip,
    parsedSessions,
    computedTuitionCents: sessionsMathValid ? sumTuitionCents : null,
    reportedTuitionCents,
    computedPt: sessionsMathValid ? sumPt : null,
    computedFt: sessionsMathValid ? sumFt : null,
    reportedPt: totPt.ok ? totPt.val : null,
    reportedFt: totFt.ok ? totFt.val : null,
    audit: { pass: errorCount === 0, errorCount, warningCount, issues }
  };
}
