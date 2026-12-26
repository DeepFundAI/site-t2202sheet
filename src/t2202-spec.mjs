// Official CRA T619 + T2202 XML Schema Contract (Verified against xmlschm1-26-3 & xmlschm1-27-1:
// T619_T2202.xsd, t2202.xsd, complex.xsd, simple.xsd, cracommonstructures.xsd).

export const CRA_SCHEMA_VERSIONS = Object.freeze(['xmlschm1-26-3 (202601)', 'xmlschm1-27-1 (2027)']);

export const SCHOOL_TYPE_CODES = Object.freeze({
  '1': 'University',
  '2': 'College',
  '3': 'Other educational institution (post-secondary level)',
  '4': 'Certified by the Minister of ESDC',
  '5': 'Flying school or club'
});

export const FLYING_COURSE_CODES = Object.freeze({
  '1': "Private pilot's licence",
  '2': "Commercial pilot's licence",
  '3': 'Civil flying instructor rating',
  '4': 'Helicopter category rating',
  '5': 'Instrument rating',
  '6': 'Other'
});

export const SLIP_REPORT_TYPES = Object.freeze({
  O: 'Original',
  A: 'Amended',
  C: 'Cancelled'
});

export const SUMMARY_REPORT_TYPES = Object.freeze({
  O: 'Original',
  A: 'Amended (used for Amended or Cancelled slip batches)'
});

export const CANADIAN_PROVINCES = new Set([
  'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT',
  'AL', 'LB', 'MA', 'NF', 'NN', 'PQ', 'QU', 'SA', 'US', 'ZZ'
]);

export const US_STATES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID',
  'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
  'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
  'PR', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
]);

// Exact XSD <xsd:sequence> child ordering for T2202SlipType (t2202.xsd v1.26 & v1.27).
export const T2202_SLIP_SEQUENCE = Object.freeze([
  'SlipReportTypeCode',
  'FilerAccountNumber',
  'PostSecondaryEducationalSchoolProgramName',
  'PostSecondaryEducationalSchoolTypeCode',
  'FlyingSchoolClubCourseTypeCode',
  'StudentName',
  'SocialInsuranceNumber',
  'StudentNumber',
  'StudentAddress',
  'SchoolSession',
  'TotalEligibleTuitionFeeAmount',
  'TotalPartTimeStudentMonthCount',
  'TotalFullTimeStudentMonthCount'
]);

export const T2202_ADDRESS_SEQUENCE = Object.freeze([
  'AddressLine1Text',
  'AddressLine2Text',
  'CityName',
  'ProvinceStateCode',
  'CountryCode',
  'PostalZipCode'
]);

export const T2202_STUDENT_NAME_SEQUENCE = Object.freeze([
  'FamilyName',
  'GivenName',
  'NameInitialText'
]);

export const T2202_INST_NAME_SEQUENCE = Object.freeze([
  'NameLine1Text',
  'NameLine2Text',
  'NameLine3Text'
]);

export const T2202_SESSION_SEQUENCE = Object.freeze([
  'StartYearMonth',
  'EndYearMonth',
  'EligibleTuitionFeeAmount',
  'PartTimeStudentMonthCount',
  'FullTimeStudentMonthCount'
]);

// Official regexes verified from simple.xsd & complex.xsd
export const RE_BN_RZ = /^\d{9}RZ\d{4}$/;          // BNRZType: strictly uppercase RZ
export const RE_BN15 = /^\d{9}[A-Z]{2}\d{4}$/;      // bnType
export const RE_BN9 = /^\d{9}$/;                    // bnRootType
export const RE_TRUST = /^[A-Z]\d{8}$/;             // trustType
export const RE_NR4 = /^[A-Z]{3}\d{6}$/;            // nrType
export const RE_REP_ID = /^[A-Za-z0-9]{1,7}$/;      // char7Type
export const RE_SBMT_REF = /^[A-Za-z0-9]{1,8}$/;    // char8Type (no spaces/hyphens)
export const RE_YYMM = /^(\d{2})(0[1-9]|1[0-2])$/;  // YYMMType in complex.xsd
export const RE_YYYYMM = /^(\d{4})(0[1-9]|1[0-2])$/;
export const RE_AREA_CD = /^\d{3}$/;                // PhoneAreaCodeType / numeric3Type
export const RE_PHONE_DASH = /^\d{3}-\d{4}$/;       // phoneType / PhoneNumberType
export const RE_COUNTRY3 = /^[A-Z]{3}$/;            // CountryCodeType / countryType
export const RE_POSTAL = /^[A-Za-z0-9 \-]{1,10}$/;  // pcType
export const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const RE_TAX_YEAR = /^\d{4}$/;               // sdt:YearType
export const RE_NAME_INITIAL = /^[A-Za-z\u00C0-\u024F]$/;

export function isValidProvState(code) {
  const c = String(code ?? '').trim().toUpperCase();
  return CANADIAN_PROVINCES.has(c) || US_STATES.has(c);
}

// Converts YYMM (e.g. "2601") into comparable integer YYYY*12 + MM using taxationYear century.
export function parseSessionYm(raw, taxYearNum = 2026) {
  const s = String(raw ?? '').trim();
  const m = RE_YYMM.exec(s);
  if (m) {
    const yy = Number.parseInt(m[1], 10);
    const mm = Number.parseInt(m[2], 10);
    const century = Math.floor((taxYearNum || 2026) / 100) * 100;
    const yyyy = century + yy;
    return { ok: true, format: 'YYMM', raw: s, yyyy, mm, ordinal: yyyy * 12 + mm };
  }
  const m6 = RE_YYYYMM.exec(s);
  if (m6) {
    const yyyy = Number.parseInt(m6[1], 10);
    const mm = Number.parseInt(m6[2], 10);
    return {
      ok: false,
      format: 'YYYYMM',
      raw: s,
      yyyy,
      mm,
      ordinal: yyyy * 12 + mm,
      suggestedYymm: `${String(yyyy).slice(-2)}${String(mm).padStart(2, '0')}`
    };
  }
  return { ok: false, format: 'INVALID', raw: s, yyyy: null, mm: null, ordinal: null };
}

export function normalizeToYymm(raw) {
  const s = String(raw ?? '').trim();
  if (RE_YYMM.test(s)) return s;
  const m6 = RE_YYYYMM.exec(s);
  if (m6) return `${m6[1].slice(-2)}${m6[2]}`;
  const mDash = /^(\d{4})-(\d{2})$/.exec(s);
  if (mDash && Number(mDash[2]) >= 1 && Number(mDash[2]) <= 12) return `${mDash[1].slice(-2)}${mDash[2]}`;
  return s;
}

export function formatYmDisplay(yymm, taxYear = '2026') {
  const s = String(yymm ?? '').trim();
  if (RE_YYMM.test(s)) {
    const century = String(taxYear || '2026').slice(0, 2);
    return `${century}${s.slice(0, 2)}-${s.slice(2, 4)}`;
  }
  if (RE_YYYYMM.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}`;
  return s || '-';
}
