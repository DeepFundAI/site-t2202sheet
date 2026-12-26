// Structured DOM extractor for CRA <Submission>/<T619>/<Return><T2202>/<T2202Slip>/<T2202Summary>.

import { parseStrictXml, findEmptyElements } from './xml-parser.mjs';

function child(node, tag) {
  if (!node) return null;
  return node.children.find((c) => c.tag === tag) || null;
}

function childrenOf(node, tag) {
  if (!node) return [];
  return node.children.filter((c) => c.tag === tag);
}

function textOf(node, tag) {
  const c = child(node, tag);
  return c ? c.text.trim() : '';
}

const SUBMISSION_SINGLE_TAGS = ['T619'];
const T619_SINGLE_TAGS = [
  'TransmitterAccountNumber', 'TransmitterRepID', 'sbmt_ref_id', 'summ_cnt',
  'lang_cd', 'TransmitterName', 'TransmitterCountryCode', 'CNTC'
];
const T619_ACCT_SINGLE_TAGS = ['bn15', 'bn9', 'trust', 'nr4'];
const T619_REP_SINGLE_TAGS = ['RepID'];
const T619_NAME_SINGLE_TAGS = ['l1_nm', 'l2_nm'];
const T619_CNTC_SINGLE_TAGS = [
  'cntc_nm', 'cntc_area_cd', 'cntc_phn_nbr', 'cntc_extn_nbr',
  'cntc_email_area', 'sec_cntc_email_area'
];
const T2202_SINGLE_TAGS = ['T2202Summary'];
const SLIP_SINGLE_TAGS = [
  'SlipReportTypeCode', 'FilerAccountNumber', 'PostSecondaryEducationalSchoolProgramName',
  'PostSecondaryEducationalSchoolTypeCode', 'FlyingSchoolClubCourseTypeCode',
  'StudentName', 'SocialInsuranceNumber', 'StudentNumber', 'StudentAddress',
  'TotalEligibleTuitionFeeAmount', 'TotalPartTimeStudentMonthCount', 'TotalFullTimeStudentMonthCount'
];
const STUDENT_NAME_SINGLE_TAGS = ['FamilyName', 'GivenName', 'NameInitialText'];
const ADDRESS_SINGLE_TAGS = [
  'AddressLine1Text', 'AddressLine2Text', 'CityName',
  'ProvinceStateCode', 'CountryCode', 'PostalZipCode'
];
const SESSION_SINGLE_TAGS = [
  'StartYearMonth', 'EndYearMonth', 'EligibleTuitionFeeAmount',
  'PartTimeStudentMonthCount', 'FullTimeStudentMonthCount'
];
const SUMMARY_SINGLE_TAGS = [
  'FilerAccountNumber', 'SummaryReportTypeCode', 'FilerAmendmentNote', 'TaxationYear',
  'TotalSlipCount', 'PostSecondaryEducationalInstitutionName',
  'PostSecondaryEducationalInstitutionMailingAddress', 'ContactInformation',
  'TotalEligibleTuitionFeeAmount'
];
const INST_NAME_SINGLE_TAGS = ['NameLine1Text', 'NameLine2Text', 'NameLine3Text'];
const SUMMARY_CNTC_SINGLE_TAGS = [
  'ContactName', 'ContactAreaCode', 'ContactPhoneNumber', 'ContactExtensionNumber'
];

function collectDuplicateSingleTags(node, tags, blockLabel, parentPath, out) {
  if (!node) return;
  for (const tag of tags) {
    const matches = childrenOf(node, tag);
    if (matches.length > 1) {
      out.push({
        block: blockLabel || tag,
        parent: parentPath,
        tag,
        count: matches.length,
        line: matches[1].line
      });
    }
  }
}

function parseAddress(addrNode) {
  if (!addrNode) return null;
  return {
    line: addrNode.line,
    childTags: addrNode.children.map((c) => c.tag),
    line1: textOf(addrNode, 'AddressLine1Text'),
    line2: textOf(addrNode, 'AddressLine2Text'),
    city: textOf(addrNode, 'CityName'),
    province: textOf(addrNode, 'ProvinceStateCode'),
    country: textOf(addrNode, 'CountryCode'),
    postal: textOf(addrNode, 'PostalZipCode')
  };
}

function parseT619(t619Node) {
  if (!t619Node) return null;
  const acctNode = child(t619Node, 'TransmitterAccountNumber');
  const repNode = child(t619Node, 'TransmitterRepID');
  const nameNode = child(t619Node, 'TransmitterName');
  const cntcNode = child(t619Node, 'CNTC');
  return {
    line: t619Node.line,
    account: {
      bn15: textOf(acctNode, 'bn15'),
      bn9: textOf(acctNode, 'bn9'),
      trust: textOf(acctNode, 'trust'),
      nr4: textOf(acctNode, 'nr4'),
      line: acctNode?.line || t619Node.line
    },
    repId: textOf(repNode, 'RepID'),
    sbmtRefId: textOf(t619Node, 'sbmt_ref_id'),
    summCnt: textOf(t619Node, 'summ_cnt'),
    langCd: textOf(t619Node, 'lang_cd'),
    transmitterName: textOf(nameNode, 'l1_nm'),
    countryCode: textOf(t619Node, 'TransmitterCountryCode'),
    contact: cntcNode ? {
      line: cntcNode.line,
      name: textOf(cntcNode, 'cntc_nm'),
      areaCode: textOf(cntcNode, 'cntc_area_cd'),
      phone: textOf(cntcNode, 'cntc_phn_nbr'),
      ext: textOf(cntcNode, 'cntc_extn_nbr'),
      email: textOf(cntcNode, 'cntc_email_area'),
      secEmail: textOf(cntcNode, 'sec_cntc_email_area')
    } : null
  };
}

function parseSlip(slipNode, index) {
  const duplicateTags = [];
  collectDuplicateSingleTags(slipNode, SLIP_SINGLE_TAGS, '', 'T2202Slip', duplicateTags);

  const nameNodes = childrenOf(slipNode, 'StudentName');
  nameNodes.forEach((n) => collectDuplicateSingleTags(n, STUDENT_NAME_SINGLE_TAGS, 'StudentName', 'T2202Slip/StudentName', duplicateTags));
  const addrNodes = childrenOf(slipNode, 'StudentAddress');
  addrNodes.forEach((n) => collectDuplicateSingleTags(n, ADDRESS_SINGLE_TAGS, 'StudentAddress', 'T2202Slip/StudentAddress', duplicateTags));
  const sessionNodes = childrenOf(slipNode, 'SchoolSession');
  sessionNodes.forEach((sn, sIdx) => collectDuplicateSingleTags(sn, SESSION_SINGLE_TAGS, `Session #${sIdx + 1}`, `T2202Slip/SchoolSession[${sIdx + 1}]`, duplicateTags));

  const nameNode = nameNodes[0] || null;
  const sessions = sessionNodes.map((sn, sIdx) => ({
    index: sIdx + 1,
    line: sn.line,
    childTags: sn.children.map((c) => c.tag),
    startYm: textOf(sn, 'StartYearMonth'),
    endYm: textOf(sn, 'EndYearMonth'),
    tuitionRaw: textOf(sn, 'EligibleTuitionFeeAmount'),
    hasTuitionTag: Boolean(child(sn, 'EligibleTuitionFeeAmount')),
    ptRaw: textOf(sn, 'PartTimeStudentMonthCount'),
    ftRaw: textOf(sn, 'FullTimeStudentMonthCount')
  }));
  const fam = textOf(nameNode, 'FamilyName');
  const giv = textOf(nameNode, 'GivenName');
  const ini = textOf(nameNode, 'NameInitialText');
  const fullName = [giv, ini ? `${ini}.` : '', fam].filter(Boolean).join(' ') || fam || '(Unnamed Student)';

  return {
    index,
    line: slipNode.line,
    rawXml: slipNode.rawXml,
    duplicateTags,
    childTags: slipNode.children.map((c) => c.tag),
    reportType: textOf(slipNode, 'SlipReportTypeCode'),
    filerAccount: textOf(slipNode, 'FilerAccountNumber'),
    programName: textOf(slipNode, 'PostSecondaryEducationalSchoolProgramName'),
    schoolTypeCode: textOf(slipNode, 'PostSecondaryEducationalSchoolTypeCode'),
    flyingCourseCode: textOf(slipNode, 'FlyingSchoolClubCourseTypeCode'),
    hasFlyingCourseTag: Boolean(child(slipNode, 'FlyingSchoolClubCourseTypeCode')),
    studentName: {
      line: nameNode?.line || slipNode.line,
      childTags: nameNode ? nameNode.children.map((c) => c.tag) : [],
      familyName: fam,
      givenName: giv,
      initial: ini,
      fullName
    },
    sin: textOf(slipNode, 'SocialInsuranceNumber'),
    studentNumber: textOf(slipNode, 'StudentNumber'),
    address: parseAddress(child(slipNode, 'StudentAddress')),
    sessions,
    totalTuitionRaw: textOf(slipNode, 'TotalEligibleTuitionFeeAmount'),
    hasTotalTuitionTag: Boolean(child(slipNode, 'TotalEligibleTuitionFeeAmount')),
    totalPtRaw: textOf(slipNode, 'TotalPartTimeStudentMonthCount'),
    totalFtRaw: textOf(slipNode, 'TotalFullTimeStudentMonthCount')
  };
}

function parseSummary(sumNode) {
  if (!sumNode) return null;
  const instNameNode = child(sumNode, 'PostSecondaryEducationalInstitutionName');
  const cntcNode = child(sumNode, 'ContactInformation');
  const line1 = textOf(instNameNode, 'NameLine1Text');
  const line2 = textOf(instNameNode, 'NameLine2Text');
  const line3 = textOf(instNameNode, 'NameLine3Text');
  return {
    line: sumNode.line,
    filerAccount: textOf(sumNode, 'FilerAccountNumber'),
    reportType: textOf(sumNode, 'SummaryReportTypeCode'),
    amendmentNote: textOf(sumNode, 'FilerAmendmentNote'),
    taxationYear: textOf(sumNode, 'TaxationYear'),
    totalSlipCountRaw: textOf(sumNode, 'TotalSlipCount'),
    institutionName: {
      line: instNameNode?.line || sumNode.line,
      childTags: instNameNode ? instNameNode.children.map((c) => c.tag) : [],
      line1,
      line2,
      line3,
      display: [line1, line2, line3].filter(Boolean).join(' ')
    },
    institutionAddress: parseAddress(child(sumNode, 'PostSecondaryEducationalInstitutionMailingAddress')),
    contact: cntcNode ? {
      line: cntcNode.line,
      name: textOf(cntcNode, 'ContactName'),
      areaCode: textOf(cntcNode, 'ContactAreaCode'),
      phone: textOf(cntcNode, 'ContactPhoneNumber'),
      ext: textOf(cntcNode, 'ContactExtensionNumber')
    } : null,
    totalTuitionRaw: textOf(sumNode, 'TotalEligibleTuitionFeeAmount')
  };
}

export function parseT2202Document(xmlText) {
  const { root, errors: syntaxErrors } = parseStrictXml(xmlText);
  const emptyElements = root ? findEmptyElements(root) : [];
  const batchDuplicateTags = [];
  const t619Nodes = root?.tag === 'Submission' ? childrenOf(root, 'T619') : [];
  const t619Node = t619Nodes[0] || null;
  const returnNodes = root?.tag === 'Submission' ? childrenOf(root, 'Return') : [];
  const t2202Nodes = [];
  const otherReturnTypes = [];

  if (root?.tag === 'Submission') {
    collectDuplicateSingleTags(root, SUBMISSION_SINGLE_TAGS, 'Submission', 'Submission', batchDuplicateTags);
    for (const t6 of t619Nodes) {
      collectDuplicateSingleTags(t6, T619_SINGLE_TAGS, 'T619', 'Submission/T619', batchDuplicateTags);
      childrenOf(t6, 'TransmitterAccountNumber').forEach((n) => collectDuplicateSingleTags(n, T619_ACCT_SINGLE_TAGS, 'T619', 'T619/TransmitterAccountNumber', batchDuplicateTags));
      childrenOf(t6, 'TransmitterRepID').forEach((n) => collectDuplicateSingleTags(n, T619_REP_SINGLE_TAGS, 'T619', 'T619/TransmitterRepID', batchDuplicateTags));
      childrenOf(t6, 'TransmitterName').forEach((n) => collectDuplicateSingleTags(n, T619_NAME_SINGLE_TAGS, 'T619', 'T619/TransmitterName', batchDuplicateTags));
      childrenOf(t6, 'CNTC').forEach((n) => collectDuplicateSingleTags(n, T619_CNTC_SINGLE_TAGS, 'T619/CNTC', 'T619/CNTC', batchDuplicateTags));
    }
  }

  for (const rn of returnNodes) {
    for (const ch of rn.children) {
      if (ch.tag === 'T2202') t2202Nodes.push(ch);
      else otherReturnTypes.push({ tag: ch.tag, line: ch.line });
    }
  }

  const primaryT2202 = t2202Nodes[0] || null;
  if (primaryT2202) {
    collectDuplicateSingleTags(primaryT2202, T2202_SINGLE_TAGS, 'T2202', 'Return/T2202', batchDuplicateTags);
    const sumNodes = childrenOf(primaryT2202, 'T2202Summary');
    for (const sn of sumNodes) {
      collectDuplicateSingleTags(sn, SUMMARY_SINGLE_TAGS, 'T2202Summary', 'T2202/T2202Summary', batchDuplicateTags);
      childrenOf(sn, 'PostSecondaryEducationalInstitutionName').forEach((n) => collectDuplicateSingleTags(n, INST_NAME_SINGLE_TAGS, 'T2202Summary', 'T2202Summary/PostSecondaryEducationalInstitutionName', batchDuplicateTags));
      childrenOf(sn, 'PostSecondaryEducationalInstitutionMailingAddress').forEach((n) => collectDuplicateSingleTags(n, ADDRESS_SINGLE_TAGS, 'T2202Summary', 'T2202Summary/PostSecondaryEducationalInstitutionMailingAddress', batchDuplicateTags));
      childrenOf(sn, 'ContactInformation').forEach((n) => collectDuplicateSingleTags(n, SUMMARY_CNTC_SINGLE_TAGS, 'T2202Summary/Contact', 'T2202Summary/ContactInformation', batchDuplicateTags));
    }
  }

  const slipNodes = primaryT2202 ? childrenOf(primaryT2202, 'T2202Slip') : [];
  const summaryNode = primaryT2202 ? child(primaryT2202, 'T2202Summary') : null;

  return {
    root,
    syntaxErrors,
    emptyElements,
    batchDuplicateTags,
    t619: parseT619(t619Node),
    returnCount: returnNodes.length,
    t2202ReturnCount: t2202Nodes.length,
    extraReturnLine: t2202Nodes[1]?.line || returnNodes[1]?.line || 1,
    otherReturnTypes,
    slips: slipNodes.map((sn, i) => parseSlip(sn, i + 1)),
    summary: parseSummary(summaryNode)
  };
}
