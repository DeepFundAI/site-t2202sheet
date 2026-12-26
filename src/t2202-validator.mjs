// Full CRA T619 + T2202 XML Pre-Flight Validator.
// Enforces: official XSD hierarchy, zero empty optional tags, RZ account consistency across slips & summary,
// third-party CPA T619 account tolerance (Warning/Info only), O/A/C batch isolation, and BigInt Summary reconciliation.

import { parseStrictCents, formatPlainDecimal, utf8ByteLength, MAX_SUMMARY_TUITION_CENTS } from './cents.mjs';
import {
  RE_BN_RZ, RE_BN15, RE_BN9, RE_TRUST, RE_NR4, RE_REP_ID, RE_SBMT_REF,
  RE_AREA_CD, RE_PHONE_DASH, RE_COUNTRY3, RE_EMAIL, RE_TAX_YEAR, T2202_INST_NAME_SEQUENCE
} from './t2202-spec.mjs';
import { parseT2202Document } from './t2202-parser.mjs';
import { validateT2202Slip, validateAddressBlock } from './t2202-validator-slip.mjs';

// Only these batch-level error codes can be safely resolved by Clean O/A/C slip splitting
// (recalculating Summary totals/count/reportType & omitting blank optional tags).
// Any other batch/envelope/structure error is FATAL and hard-blocks Clean O/A/C export.
export const SPLITTABLE_BATCH_ERROR_CODES = new Set([
  'E_MIXED_REPORT_TYPES',
  'E_SUMMARY_TYPE_MISMATCH',
  'E_SUMMARY_SLIP_COUNT_MISMATCH',
  'E_SUMMARY_TUITION_MISMATCH',
  'E_EMPTY_TAG'
]);

function validateT619(t619, summaryFilerAcct, returnCount, issues) {
  const add = (severity, block, line, code, message) => issues.push({ severity, slipIndex: null, block, line: line || 1, code, message });
  if (!t619) {
    add('error', 'T619', 1, 'E_T619_MISSING', 'Missing required <T619> Electronic Transmittal block under <Submission>.');
    return { transmitterId: '', isThirdParty: false };
  }

  const acct = t619.account;
  const filledAccts = [
    acct.bn15 ? ['bn15', acct.bn15] : null,
    acct.bn9 ? ['bn9', acct.bn9] : null,
    acct.trust ? ['trust', acct.trust] : null,
    acct.nr4 ? ['nr4', acct.nr4] : null
  ].filter(Boolean);

  if (filledAccts.length === 0 && !t619.repId) {
    add('error', 'T619', acct.line, 'E_T619_ACCT_MISSING', '<T619> requires <TransmitterAccountNumber> (bn15/bn9/trust/nr4) or <TransmitterRepID><RepID>.');
  } else if (filledAccts.length > 1) {
    add('error', 'T619', acct.line, 'E_T619_ACCT_MULTI', '<TransmitterAccountNumber> must contain only one account type (bn15, bn9, trust, or nr4).');
  }

  let transmitterId = '';
  if (acct.bn15) {
    transmitterId = acct.bn15;
    if (!RE_BN15.test(acct.bn15)) add('error', 'T619', acct.line, 'E_T619_BN15', `<bn15> "${acct.bn15}" must match 15-char CRA BN (e.g. 123456789RZ0001).`);
  } else if (acct.bn9) {
    transmitterId = acct.bn9;
    if (!RE_BN9.test(acct.bn9)) add('error', 'T619', acct.line, 'E_T619_BN9', `<bn9> "${acct.bn9}" must be 9 numeric digits.`);
  } else if (acct.trust) {
    transmitterId = acct.trust;
    if (!RE_TRUST.test(acct.trust)) add('error', 'T619', acct.line, 'E_T619_TRUST', `<trust> "${acct.trust}" must be 1 uppercase letter + 8 digits.`);
  } else if (acct.nr4) {
    transmitterId = acct.nr4;
    if (!RE_NR4.test(acct.nr4)) add('error', 'T619', acct.line, 'E_T619_NR4', `<nr4> "${acct.nr4}" must be 3 uppercase letters + 6 digits.`);
  }

  if (t619.repId && !RE_REP_ID.test(t619.repId)) {
    add('error', 'T619', t619.line, 'E_T619_REPID', `<RepID> "${t619.repId}" must be 1-7 alphanumeric characters.`);
  }

  if (t619.sbmtRefId && !RE_SBMT_REF.test(t619.sbmtRefId)) {
    add('error', 'T619', t619.line, 'E_T619_SBMT_REF', `<sbmt_ref_id> "${t619.sbmtRefId}" must be 1-8 alphanumeric characters (no spaces or hyphens).`);
  }
  if (t619.summCnt && (!/^\d{1,6}$/.test(t619.summCnt) || Number.parseInt(t619.summCnt, 10) !== returnCount)) {
    add('error', 'T619', t619.line, 'E_T619_SUMM_CNT', `<summ_cnt> (${t619.summCnt}) must match the number of returns (${returnCount}).`);
  }
  if (!['E', 'F'].includes(t619.langCd)) {
    add('error', 'T619', t619.line, 'E_T619_LANG', `<lang_cd> "${t619.langCd}" must be uppercase "E" (English) or "F" (French).`);
  }
  if (t619.transmitterName && t619.transmitterName.length > 35) {
    add('error', 'T619', t619.line, 'E_T619_NAME_LEN', '<TransmitterName><l1_nm> exceeds CRA XSD 35-character limit.');
  }
  if (!RE_COUNTRY3.test(t619.countryCode)) {
    add('error', 'T619', t619.line, 'E_T619_COUNTRY', `<TransmitterCountryCode> "${t619.countryCode}" must be a 3-letter ISO alpha code (e.g. CAN).`);
  }

  if (!t619.contact) {
    add('error', 'T619/CNTC', t619.line, 'E_T619_CNTC_MISSING', 'Missing required <CNTC> transmitter contact block in <T619>.');
  } else {
    const c = t619.contact;
    if (!c.name || c.name.length > 35) add('error', 'T619/CNTC', c.line, 'E_T619_CNTC_NAME', '<cntc_nm> is required (1-35 characters).');
    if (!RE_AREA_CD.test(c.areaCode)) add('error', 'T619/CNTC', c.line, 'E_T619_CNTC_AREA', `<cntc_area_cd> "${c.areaCode}" must be 3 numeric digits.`);
    if (!RE_PHONE_DASH.test(c.phone)) add('error', 'T619/CNTC', c.line, 'E_T619_CNTC_PHONE', `<cntc_phn_nbr> "${c.phone}" must match NNN-NNNN format (e.g. 555-0148).`);
    if (c.ext && !/^\d{1,12}$/.test(c.ext)) add('error', 'T619/CNTC', c.line, 'E_T619_CNTC_EXT', `<cntc_extn_nbr> "${c.ext}" must be 1-12 digits.`);
    if (!RE_EMAIL.test(c.email) || c.email.length > 60) add('error', 'T619/CNTC', c.line, 'E_T619_CNTC_EMAIL', `<cntc_email_area> "${c.email}" must be a valid email address (max 60 chars) — mandatory for CRA IFT.`);
    if (c.secEmail && (!RE_EMAIL.test(c.secEmail) || c.secEmail.length > 60)) add('error', 'T619/CNTC', c.line, 'E_T619_CNTC_SEC_EMAIL', `<sec_cntc_email_area> "${c.secEmail}" is not a valid email (max 60 chars).`);
  }

  // Day-0 Patch #2: Third-party CPA / accounting firm transmitter tolerance.
  // Different T619 transmitter account vs. school RZ account is VALID — emit WARNING/INFO only, NEVER ERROR.
  let isThirdParty = false;
  if (summaryFilerAcct && transmitterId && transmitterId !== summaryFilerAcct && transmitterId !== summaryFilerAcct.slice(0, 9)) {
    isThirdParty = true;
    add('warning', 'T619', acct.line, 'W_T619_THIRD_PARTY_TRANSMITTER',
      `Third-party transmitter detected: T619 account (${transmitterId}) differs from T2202 institution RZ account (${summaryFilerAcct}). Permitted for CPA firms / service bureaus — verify T619 matches your CRA IFT / WAC / Represent a Client login.`);
  } else if (t619.repId && !transmitterId) {
    isThirdParty = true;
    add('info', 'T619', t619.line, 'I_T619_REP_ID', `Transmitting via CRA Represent a Client RepID (${t619.repId}). Ensure RepID matches your portal sign-in.`);
  }
  return { transmitterId, isThirdParty };
}

function validateSummary(summary, slips, issues) {
  const add = (severity, block, line, code, message) => issues.push({ severity, slipIndex: null, block, line: line || 1, code, message });
  if (!summary) {
    add('error', 'T2202Summary', 1, 'E_SUMMARY_MISSING', 'Missing required <T2202Summary> record under <Return><T2202>.');
    return { reportedTotalCents: null, computedTotalCents: 0n, taxYearNum: 2026 };
  }
  if (!RE_BN_RZ.test(summary.filerAccount)) {
    const hint = /^\d{9}RP\d{4}$/i.test(summary.filerAccount) ? ' (detected Payroll RP account — T2202 requires RZ!)' : '';
    add('error', 'T2202Summary', summary.line, 'E_SUMMARY_RZ_FORMAT', `Summary FilerAccountNumber "${summary.filerAccount}" must match 15-char CRA RZ format${hint}.`);
  }
  if (!['O', 'A'].includes(summary.reportType)) {
    add('error', 'T2202Summary', summary.line, 'E_SUMMARY_REPORT_TYPE', `SummaryReportTypeCode "${summary.reportType}" must be "O" (Original) or "A" (Amended/Cancel batch) — CRA XSD does not allow "C" on Summary.`);
  }
  if (summary.amendmentNote && summary.amendmentNote.length > 2000) {
    add('error', 'T2202Summary', summary.line, 'E_AMEND_NOTE_LEN', '<FilerAmendmentNote> exceeds 2,000 characters.');
  }
  let taxYearNum = 2026;
  if (!RE_TAX_YEAR.test(summary.taxationYear)) {
    add('error', 'T2202Summary', summary.line, 'E_TAX_YEAR', `<TaxationYear> "${summary.taxationYear}" must be a 4-digit year (e.g. 2026).`);
  } else {
    taxYearNum = Number.parseInt(summary.taxationYear, 10);
    if (taxYearNum < 2019 || taxYearNum > 2035) {
      add('warning', 'T2202Summary', summary.line, 'W_TAX_YEAR_RANGE', `<TaxationYear> ${taxYearNum} is outside expected T2202 electronic filing range (2019-2035).`);
    }
  }
  if (!/^\d{1,7}$/.test(summary.totalSlipCountRaw)) {
    add('error', 'T2202Summary', summary.line, 'E_SUMMARY_SLIP_COUNT_FMT', `<TotalSlipCount> "${summary.totalSlipCountRaw}" must be an integer (1-7 digits).`);
  } else if (Number.parseInt(summary.totalSlipCountRaw, 10) !== slips.length) {
    add('error', 'T2202Summary', summary.line, 'E_SUMMARY_SLIP_COUNT_MISMATCH', `<TotalSlipCount> (${summary.totalSlipCountRaw}) does not match actual <T2202Slip> count (${slips.length}).`);
  }
  const instTags = summary.institutionName.childTags || [];
  let maxPos = -1;
  for (const tag of instTags) {
    const pos = T2202_INST_NAME_SEQUENCE.indexOf(tag);
    if (pos === -1 || pos < maxPos) {
      add('error', 'T2202Summary', summary.institutionName.line, 'E_XSD_SEQUENCE', `<PostSecondaryEducationalInstitutionName> child <${tag}> violates XSD sequence.`);
      break;
    }
    maxPos = pos;
  }
  if (!summary.institutionName.line1 || summary.institutionName.line1.length > 100) {
    add('error', 'T2202Summary', summary.institutionName.line, 'E_INST_NAME1', '<NameLine1Text> is required (1-100 characters).');
  }
  if (summary.institutionName.line2 && summary.institutionName.line2.length > 100) {
    add('error', 'T2202Summary', summary.institutionName.line, 'E_INST_NAME2', '<NameLine2Text> exceeds CRA XSD 100-character maximum.');
  }
  if (summary.institutionName.line3 && summary.institutionName.line3.length > 100) {
    add('error', 'T2202Summary', summary.institutionName.line, 'E_INST_NAME3', '<NameLine3Text> exceeds CRA XSD 100-character maximum.');
  }
  validateAddressBlock(summary.institutionAddress, 'PostSecondaryEducationalInstitutionMailingAddress', null, issues);

  if (summary.contact) {
    const c = summary.contact;
    if (!c.name || c.name.length > 100) add('error', 'T2202Summary/Contact', c.line, 'E_SUM_CNTC_NAME', '<ContactName> is required (1-100 characters).');
    if (!RE_AREA_CD.test(c.areaCode)) add('error', 'T2202Summary/Contact', c.line, 'E_SUM_CNTC_AREA', `<ContactAreaCode> "${c.areaCode}" must be 3 numeric digits.`);
    if (!RE_PHONE_DASH.test(c.phone)) add('error', 'T2202Summary/Contact', c.line, 'E_SUM_CNTC_PHONE', `<ContactPhoneNumber> "${c.phone}" must match NNN-NNNN format.`);
    if (c.ext && !/^\d{1,5}$/.test(c.ext)) add('error', 'T2202Summary/Contact', c.line, 'E_SUM_CNTC_EXT', `<ContactExtensionNumber> "${c.ext}" must be 1-5 numeric digits.`);
  }

  let reportedTotalCents = null;
  const totRes = parseStrictCents(summary.totalTuitionRaw, { allowZero: true, maxCents: MAX_SUMMARY_TUITION_CENTS, label: 'Summary TotalEligibleTuitionFeeAmount' });
  if (!totRes.ok) add('error', 'T2202Summary', summary.line, 'E_SUMMARY_TUITION_FMT', totRes.error);
  else reportedTotalCents = totRes.cents;

  return { reportedTotalCents, taxYearNum };
}

export function validateT2202Xml(xmlText, { filename = 'input.xml' } = {}) {
  const raw = String(xmlText ?? '');
  const byteSize = utf8ByteLength(raw);
  const batchIssues = [];
  const addBatch = (severity, block, line, code, message) => batchIssues.push({ severity, slipIndex: null, block, line: line || 1, code, message });

  if (!raw.trim()) {
    addBatch('error', 'File', 1, 'E_EMPTY_FILE', 'XML input is empty.');
    return { filename, byteSize, pass: false, batchHasError: true, hasFatalEnvelopeError: true, canSplitClean: false, fatalBatchErrors: [...batchIssues], emptyTagCount: 0, t619: null, summary: null, slips: [], cleanSlips: [], rejectedSlips: [], reportTypesPresent: [], isThirdPartyTransmitter: false, computedTotalTuitionCents: 0n, reportedTotalTuitionCents: null, batchIssues, allIssues: batchIssues, totalErrors: 1, totalWarnings: 0, totalInfos: 0 };
  }

  const doc = parseT2202Document(raw);
  for (const se of doc.syntaxErrors) addBatch('error', 'XML Syntax', se.line, 'E_XML_SYNTAX', se.message);

  if (!doc.root || doc.root.tag !== 'Submission') {
    addBatch('error', 'Envelope', doc.root?.line || 1, 'E_ROOT_TAG', `Root element must be <Submission> (found <${doc.root?.tag || 'none'}>).`);
  }

  // Day-0 Patch #3: CRA strictly forbids empty optional tags (<Tag></Tag> or <Tag/>).
  for (const emp of doc.emptyElements) {
    addBatch('error', 'Empty Tag', emp.line, 'E_EMPTY_TAG',
      `Empty XML element <${emp.tag}${emp.selfClosing ? '/' : `></${emp.tag}`}> at ${emp.path} — CRA schema rejects blank tags; omit optional tags when empty.`);
  }

  // Single-instance maxOccurs=1 duplicate tag blocker across Submission/T619/T2202/T2202Summary
  for (const dup of doc.batchDuplicateTags || []) {
    addBatch('error', dup.block, dup.line, 'E_DUP_SINGLE_TAG',
      `Duplicate single-instance XML element <${dup.tag}> (${dup.count} occurrences) under <${dup.parent}> — CRA XSD permits maxOccurs=1.`);
  }

  if (doc.otherReturnTypes.length > 0) {
    addBatch('error', 'Return', doc.otherReturnTypes[0].line, 'E_MIXED_RETURN_TYPE',
      `Single CRA XML submission cannot mix non-T2202 return type <${doc.otherReturnTypes[0].tag}> with <T2202>.`);
  }
  if (doc.t2202ReturnCount === 0) {
    addBatch('error', 'Return', 1, 'E_T2202_MISSING', 'Missing <Return><T2202> container under <Submission>.');
  } else if (doc.t2202ReturnCount > 1 || doc.returnCount > 1) {
    addBatch('error', 'Return', doc.extraReturnLine || 1, 'E_MULTI_T2202_RETURN',
      `Multiple <Return>/<T2202> containers detected (${doc.returnCount} <Return>, ${doc.t2202ReturnCount} <T2202>). T2202Sheet Local validates single-return CRA T2202 submissions only — split multi-return files before auditing.`);
  }

  const { isThirdParty } = validateT619(doc.t619, doc.summary?.filerAccount || '', Math.max(1, doc.t2202ReturnCount), batchIssues);
  const { reportedTotalCents, taxYearNum } = validateSummary(doc.summary, doc.slips, batchIssues);

  const validatedSlips = doc.slips.map((s) => validateT2202Slip(s, { taxYearNum }));
  if (validatedSlips.length === 0) {
    addBatch('error', 'T2202', 1, 'E_NO_SLIPS', 'At least one <T2202Slip> record is required inside <T2202>.');
  }

  // Day-0 Patch #2 (hard lock): All slips' FilerAccountNumber must 100% match Summary FilerAccountNumber.
  const summaryRz = doc.summary?.filerAccount || '';
  for (const s of validatedSlips) {
    if (summaryRz && s.filerAccount && s.filerAccount !== summaryRz) {
      const iss = {
        severity: 'error',
        slipIndex: s.index,
        block: 'FilerAccountNumber',
        line: s.line,
        code: 'E_SLIP_RZ_MISMATCH',
        message: `Slip #${s.index} FilerAccountNumber (${s.filerAccount}) does not match T2202Summary FilerAccountNumber (${summaryRz}) — violates XSD keyref Slip_T2202BN_Not_Equal_Summary_BN.`
      };
      s.audit.issues.push(iss);
      s.audit.errorCount += 1;
      s.audit.pass = false;
    }
  }

  // O/A/C strict batch isolation
  const reportTypesPresent = [...new Set(validatedSlips.map((s) => s.reportType).filter((c) => ['O', 'A', 'C'].includes(c)))];
  if (reportTypesPresent.length > 1) {
    addBatch('error', 'ReportType', doc.summary?.line || 1, 'E_MIXED_REPORT_TYPES',
      `Batch mixes multiple SlipReportTypeCode values (${reportTypesPresent.join(', ')}). CRA requires Original (O), Amended (A), and Cancelled (C) slips in separate submissions — use Clean Split by Report Type.`);
  } else if (reportTypesPresent.length === 1 && doc.summary) {
    const rt = reportTypesPresent[0];
    if (rt === 'O' && doc.summary.reportType !== 'O') {
      addBatch('error', 'ReportType', doc.summary.line, 'E_SUMMARY_TYPE_MISMATCH', 'Original (O) slip batch requires SummaryReportTypeCode = "O".');
    } else if ((rt === 'A' || rt === 'C') && doc.summary.reportType !== 'A') {
      addBatch('error', 'ReportType', doc.summary.line, 'E_SUMMARY_TYPE_MISMATCH', `${rt === 'A' ? 'Amended (A)' : 'Cancelled (C)'} slip batch requires SummaryReportTypeCode = "A" per CRA T2202 rules.`);
    }
  }

  // Exact BigInt Summary tuition reconciliation across all slips
  let computedTotalCents = 0n;
  let allSlipsHaveTuition = true;
  for (const s of validatedSlips) {
    const cents = s.reportedTuitionCents ?? s.computedTuitionCents;
    if (cents === null) allSlipsHaveTuition = false;
    else computedTotalCents += cents;
  }
  if (reportedTotalCents !== null && allSlipsHaveTuition && validatedSlips.length > 0 && reportedTotalCents !== computedTotalCents) {
    addBatch('error', 'T2202Summary', doc.summary?.line || 1, 'E_SUMMARY_TUITION_MISMATCH',
      `Summary TotalEligibleTuitionFeeAmount (${formatPlainDecimal(reportedTotalCents)}) does not equal exact BigInt sum of ${validatedSlips.length} slip(s) (${formatPlainDecimal(computedTotalCents)}).`);
  }

  const allIssues = [...batchIssues];
  for (const s of validatedSlips) allIssues.push(...s.audit.issues);
  const cleanSlips = validatedSlips.filter((s) => s.audit.pass);
  const rejectedSlips = validatedSlips.filter((s) => !s.audit.pass);
  const totalErrors = allIssues.filter((i) => i.severity === 'error').length;
  const totalWarnings = allIssues.filter((i) => i.severity === 'warning').length;
  const totalInfos = allIssues.filter((i) => i.severity === 'info').length;
  const batchHasError = batchIssues.some((i) => i.severity === 'error');
  const fatalBatchErrors = batchIssues.filter((i) => i.severity === 'error' && !SPLITTABLE_BATCH_ERROR_CODES.has(i.code));
  const hasFatalEnvelopeError = fatalBatchErrors.length > 0;
  const canSplitClean = Boolean(!hasFatalEnvelopeError && doc.t619 && doc.summary && cleanSlips.length > 0);

  return {
    filename,
    byteSize,
    pass: totalErrors === 0,
    batchHasError,
    hasFatalEnvelopeError,
    canSplitClean,
    fatalBatchErrors,
    emptyTagCount: doc.emptyElements.length,
    t619: doc.t619,
    summary: doc.summary,
    slips: validatedSlips,
    cleanSlips,
    rejectedSlips,
    reportTypesPresent,
    isThirdPartyTransmitter: isThirdParty,
    computedTotalTuitionCents: computedTotalCents,
    reportedTotalTuitionCents: reportedTotalCents,
    batchIssues,
    allIssues,
    totalErrors,
    totalWarnings,
    totalInfos
  };
}
