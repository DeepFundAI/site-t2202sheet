// Built-in CRA T619 + T2202 XML & CSV samples (100% synthetic test data, zero real PII).
// Valid Canadian Luhn Mod-10 test SINs: 046454286 (starts with 0 - blocked! Use 130692544, 420000008, 608715319, 912345672).
// Let's verify Luhn:
// 130692544: 1 + 6 + 0 + (12->3) + 9 + 4 + 5 + 8 + 4 = 40 (PASS!)
// 420000008: 4 + 4 + 0 + 0 + 0 + 0 + 0 + 0 + 8 = 16 -> invalid. Let's use 420000002: 4+4+2=10 (PASS!)
// 608715319: 6 + 0 + 8 + (14->5) + 1 + (10->1) + 3 + 2 + 9 = 35 -> invalid. Let's use 608715314: 6+0+8+5+1+1+3+2+4=30 (PASS!)
// 512345675: 5 + 2 + 2 + 6 + 4 + (10->1) + 6 + (14->5) + 9 = 40 -> 512345679 (PASS!)
// 712345677: 7 + 2 + 2 + 6 + 4 + 1 + 6 + 5 + 7 = 40 -> 712345677 (PASS!)

export const SAMPLE_CLEAN_BILINGUAL_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Submission xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <T619>
    <TransmitterAccountNumber>
      <bn15>123456789RZ0001</bn15>
    </TransmitterAccountNumber>
    <sbmt_ref_id>T220226A</sbmt_ref_id>
    <summ_cnt>1</summ_cnt>
    <lang_cd>F</lang_cd>
    <TransmitterName>
      <l1_nm>CEGEP SAINT-LAURENT NORD</l1_nm>
    </TransmitterName>
    <TransmitterCountryCode>CAN</TransmitterCountryCode>
    <CNTC>
      <cntc_nm>Chantal Beaulieu</cntc_nm>
      <cntc_area_cd>514</cntc_area_cd>
      <cntc_phn_nbr>555-0192</cntc_phn_nbr>
      <cntc_email_area>registrar@example-cegep.ca</cntc_email_area>
    </CNTC>
  </T619>
  <Return>
    <T2202>
      <T2202Slip>
        <SlipReportTypeCode>O</SlipReportTypeCode>
        <FilerAccountNumber>123456789RZ0001</FilerAccountNumber>
        <PostSecondaryEducationalSchoolProgramName>Sciences informatiques et mathématiques appliquées</PostSecondaryEducationalSchoolProgramName>
        <PostSecondaryEducationalSchoolTypeCode>2</PostSecondaryEducationalSchoolTypeCode>
        <StudentName>
          <FamilyName>Côté-Bélanger</FamilyName>
          <GivenName>Éloïse</GivenName>
          <NameInitialText>M</NameInitialText>
        </StudentName>
        <SocialInsuranceNumber>130692544</SocialInsuranceNumber>
        <StudentNumber>STU-2026-0101</StudentNumber>
        <StudentAddress>
          <AddressLine1Text>420 Rue Sainte-Catherine Ouest</AddressLine1Text>
          <CityName>Montréal</CityName>
          <ProvinceStateCode>QC</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>H3B 1A7</PostalZipCode>
        </StudentAddress>
        <SchoolSession>
          <StartYearMonth>2601</StartYearMonth>
          <EndYearMonth>2604</EndYearMonth>
          <EligibleTuitionFeeAmount>3450.50</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>0</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>4</FullTimeStudentMonthCount>
        </SchoolSession>
        <SchoolSession>
          <StartYearMonth>2609</StartYearMonth>
          <EndYearMonth>2612</EndYearMonth>
          <EligibleTuitionFeeAmount>3625.25</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>0</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>4</FullTimeStudentMonthCount>
        </SchoolSession>
        <TotalEligibleTuitionFeeAmount>7075.75</TotalEligibleTuitionFeeAmount>
        <TotalPartTimeStudentMonthCount>0</TotalPartTimeStudentMonthCount>
        <TotalFullTimeStudentMonthCount>8</TotalFullTimeStudentMonthCount>
      </T2202Slip>
      <T2202Slip>
        <SlipReportTypeCode>O</SlipReportTypeCode>
        <FilerAccountNumber>123456789RZ0001</FilerAccountNumber>
        <PostSecondaryEducationalSchoolProgramName>Nursing &amp; Allied Health Diploma</PostSecondaryEducationalSchoolProgramName>
        <PostSecondaryEducationalSchoolTypeCode>2</PostSecondaryEducationalSchoolTypeCode>
        <StudentName>
          <FamilyName>Tremblay</FamilyName>
          <GivenName>Noël</GivenName>
        </StudentName>
        <SocialInsuranceNumber>420000002</SocialInsuranceNumber>
        <StudentNumber>STU-2026-0102</StudentNumber>
        <StudentAddress>
          <AddressLine1Text>88 Boulevard René-Lévesque Est</AddressLine1Text>
          <CityName>Québec</CityName>
          <ProvinceStateCode>QC</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>G1R 2B3</PostalZipCode>
        </StudentAddress>
        <SchoolSession>
          <StartYearMonth>2605</StartYearMonth>
          <EndYearMonth>2608</EndYearMonth>
          <EligibleTuitionFeeAmount>1980.00</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>4</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>0</FullTimeStudentMonthCount>
        </SchoolSession>
        <TotalEligibleTuitionFeeAmount>1980.00</TotalEligibleTuitionFeeAmount>
        <TotalPartTimeStudentMonthCount>4</TotalPartTimeStudentMonthCount>
        <TotalFullTimeStudentMonthCount>0</TotalFullTimeStudentMonthCount>
      </T2202Slip>
      <T2202Summary>
        <FilerAccountNumber>123456789RZ0001</FilerAccountNumber>
        <SummaryReportTypeCode>O</SummaryReportTypeCode>
        <TaxationYear>2026</TaxationYear>
        <TotalSlipCount>2</TotalSlipCount>
        <PostSecondaryEducationalInstitutionName>
          <NameLine1Text>Collège d'enseignement supérieur Saint-Laurent</NameLine1Text>
          <NameLine2Text>Campus Principal de Montréal</NameLine2Text>
        </PostSecondaryEducationalInstitutionName>
        <PostSecondaryEducationalInstitutionMailingAddress>
          <AddressLine1Text>1000 Avenue Sainte-Croix</AddressLine1Text>
          <CityName>Montréal</CityName>
          <ProvinceStateCode>QC</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>H4L 3X9</PostalZipCode>
        </PostSecondaryEducationalInstitutionMailingAddress>
        <ContactInformation>
          <ContactName>Chantal Beaulieu</ContactName>
          <ContactAreaCode>514</ContactAreaCode>
          <ContactPhoneNumber>555-0192</ContactPhoneNumber>
        </ContactInformation>
        <TotalEligibleTuitionFeeAmount>9055.75</TotalEligibleTuitionFeeAmount>
      </T2202Summary>
    </T2202>
  </Return>
</Submission>
`;

export const SAMPLE_CPA_MIXED_DEFECTS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Submission xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <T619>
    <TransmitterAccountNumber>
      <bn15>987654321RP0001</bn15>
    </TransmitterAccountNumber>
    <sbmt_ref_id>CPA2026B</sbmt_ref_id>
    <summ_cnt>1</summ_cnt>
    <lang_cd>E</lang_cd>
    <TransmitterName>
      <l1_nm>MAPLE LEAF CPA LLP</l1_nm>
    </TransmitterName>
    <TransmitterCountryCode>CAN</TransmitterCountryCode>
    <CNTC>
      <cntc_nm>Jordan Patel</cntc_nm>
      <cntc_area_cd>416</cntc_area_cd>
      <cntc_phn_nbr>555-0148</cntc_phn_nbr>
      <cntc_email_area>filings@mapleleaf-cpa.example</cntc_email_area>
    </CNTC>
  </T619>
  <Return>
    <T2202>
      <T2202Slip>
        <SlipReportTypeCode>O</SlipReportTypeCode>
        <FilerAccountNumber>123456789RZ0001</FilerAccountNumber>
        <PostSecondaryEducationalSchoolProgramName>Bachelor of Commerce (Honours)</PostSecondaryEducationalSchoolProgramName>
        <PostSecondaryEducationalSchoolTypeCode>1</PostSecondaryEducationalSchoolTypeCode>
        <StudentName>
          <FamilyName>Singh</FamilyName>
          <GivenName>Priya</GivenName>
        </StudentName>
        <SocialInsuranceNumber>608715314</SocialInsuranceNumber>
        <StudentNumber>U-2026-8801</StudentNumber>
        <StudentAddress>
          <AddressLine1Text>210 King Street West</AddressLine1Text>
          <CityName>Toronto</CityName>
          <ProvinceStateCode>ON</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>M5H 3T9</PostalZipCode>
        </StudentAddress>
        <SchoolSession>
          <StartYearMonth>2601</StartYearMonth>
          <EndYearMonth>2604</EndYearMonth>
          <EligibleTuitionFeeAmount>4120.00</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>0</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>4</FullTimeStudentMonthCount>
        </SchoolSession>
        <TotalEligibleTuitionFeeAmount>4120.00</TotalEligibleTuitionFeeAmount>
        <TotalPartTimeStudentMonthCount>0</TotalPartTimeStudentMonthCount>
        <TotalFullTimeStudentMonthCount>4</TotalFullTimeStudentMonthCount>
      </T2202Slip>
      <T2202Slip>
        <SlipReportTypeCode>A</SlipReportTypeCode>
        <FilerAccountNumber>123456789RP0001</FilerAccountNumber>
        <PostSecondaryEducationalSchoolProgramName>Diploma in Cloud Operations</PostSecondaryEducationalSchoolProgramName>
        <PostSecondaryEducationalSchoolTypeCode>2</PostSecondaryEducationalSchoolTypeCode>
        <StudentName>
          <FamilyName>McAllister</FamilyName>
          <GivenName>Devon</GivenName>
        </StudentName>
        <SocialInsuranceNumber>123456789</SocialInsuranceNumber>
        <StudentNumber/>
        <StudentAddress>
          <AddressLine1Text>55 Burrard Street</AddressLine1Text>
          <CityName>Vancouver</CityName>
          <ProvinceStateCode>BC</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>V6C 2G8</PostalZipCode>
        </StudentAddress>
        <SchoolSession>
          <StartYearMonth>2601</StartYearMonth>
          <EndYearMonth>2605</EndYearMonth>
          <EligibleTuitionFeeAmount>3100.00</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>2</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>3</FullTimeStudentMonthCount>
        </SchoolSession>
        <SchoolSession>
          <StartYearMonth>2604</StartYearMonth>
          <EndYearMonth>2612</EndYearMonth>
          <EligibleTuitionFeeAmount>2900.00</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>1</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>8</FullTimeStudentMonthCount>
        </SchoolSession>
        <TotalEligibleTuitionFeeAmount>6000.00</TotalEligibleTuitionFeeAmount>
        <TotalPartTimeStudentMonthCount>3</TotalPartTimeStudentMonthCount>
        <TotalFullTimeStudentMonthCount>11</TotalFullTimeStudentMonthCount>
      </T2202Slip>
      <T2202Summary>
        <FilerAccountNumber>123456789RZ0001</FilerAccountNumber>
        <SummaryReportTypeCode>O</SummaryReportTypeCode>
        <TaxationYear>2026</TaxationYear>
        <TotalSlipCount>2</TotalSlipCount>
        <PostSecondaryEducationalInstitutionName>
          <NameLine1Text>Northern Polytechnic Institute</NameLine1Text>
        </PostSecondaryEducationalInstitutionName>
        <PostSecondaryEducationalInstitutionMailingAddress>
          <AddressLine1Text>500 University Avenue</AddressLine1Text>
          <CityName>Toronto</CityName>
          <ProvinceStateCode>ON</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>M5G 1V7</PostalZipCode>
        </PostSecondaryEducationalInstitutionMailingAddress>
        <TotalEligibleTuitionFeeAmount>10120.00</TotalEligibleTuitionFeeAmount>
      </T2202Summary>
    </T2202>
  </Return>
</Submission>
`;

export const SAMPLE_FLYING_4SESSIONS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Submission xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <T619>
    <TransmitterAccountNumber>
      <bn15>555444333RZ0002</bn15>
    </TransmitterAccountNumber>
    <sbmt_ref_id>FLY2026X</sbmt_ref_id>
    <summ_cnt>1</summ_cnt>
    <lang_cd>E</lang_cd>
    <TransmitterName>
      <l1_nm>PACIFIC COAST AVIATION ACADEMY</l1_nm>
    </TransmitterName>
    <TransmitterCountryCode>CAN</TransmitterCountryCode>
    <CNTC>
      <cntc_nm>Capt. René Gagnon</cntc_nm>
      <cntc_area_cd>604</cntc_area_cd>
      <cntc_phn_nbr>555-0188</cntc_phn_nbr>
      <cntc_email_area>flightops@pacific-aviation.example</cntc_email_area>
    </CNTC>
  </T619>
  <Return>
    <T2202>
      <T2202Slip>
        <SlipReportTypeCode>O</SlipReportTypeCode>
        <FilerAccountNumber>555444333RZ0002</FilerAccountNumber>
        <PostSecondaryEducationalSchoolProgramName>Integrated Commercial Pilot Licence &amp; Multi-Engine Instrument Rating Intensive Aviation Cohort 2026</PostSecondaryEducationalSchoolProgramName>
        <PostSecondaryEducationalSchoolTypeCode>5</PostSecondaryEducationalSchoolTypeCode>
        <FlyingSchoolClubCourseTypeCode>2</FlyingSchoolClubCourseTypeCode>
        <StudentName>
          <FamilyName>Gagnon-Lefebvre</FamilyName>
          <GivenName>François</GivenName>
          <NameInitialText>J</NameInitialText>
        </StudentName>
        <SocialInsuranceNumber>000000000</SocialInsuranceNumber>
        <StudentNumber>FLT-2026-9904</StudentNumber>
        <StudentAddress>
          <AddressLine1Text>4380 Agar Drive Hangar 12</AddressLine1Text>
          <CityName>Richmond</CityName>
          <ProvinceStateCode>BC</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>V7B 1A3</PostalZipCode>
        </StudentAddress>
        <SchoolSession>
          <StartYearMonth>2601</StartYearMonth>
          <EndYearMonth>2603</EndYearMonth>
          <EligibleTuitionFeeAmount>12450.00</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>0</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>3</FullTimeStudentMonthCount>
        </SchoolSession>
        <SchoolSession>
          <StartYearMonth>2604</StartYearMonth>
          <EndYearMonth>2606</EndYearMonth>
          <EligibleTuitionFeeAmount>14200.50</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>1</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>2</FullTimeStudentMonthCount>
        </SchoolSession>
        <SchoolSession>
          <StartYearMonth>2607</StartYearMonth>
          <EndYearMonth>2609</EndYearMonth>
          <EligibleTuitionFeeAmount>11890.25</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>0</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>3</FullTimeStudentMonthCount>
        </SchoolSession>
        <SchoolSession>
          <StartYearMonth>2610</StartYearMonth>
          <EndYearMonth>2612</EndYearMonth>
          <EligibleTuitionFeeAmount>9999.25</EligibleTuitionFeeAmount>
          <PartTimeStudentMonthCount>1</PartTimeStudentMonthCount>
          <FullTimeStudentMonthCount>2</FullTimeStudentMonthCount>
        </SchoolSession>
        <TotalEligibleTuitionFeeAmount>48540.00</TotalEligibleTuitionFeeAmount>
        <TotalPartTimeStudentMonthCount>2</TotalPartTimeStudentMonthCount>
        <TotalFullTimeStudentMonthCount>10</TotalFullTimeStudentMonthCount>
      </T2202Slip>
      <T2202Summary>
        <FilerAccountNumber>555444333RZ0002</FilerAccountNumber>
        <SummaryReportTypeCode>O</SummaryReportTypeCode>
        <TaxationYear>2026</TaxationYear>
        <TotalSlipCount>1</TotalSlipCount>
        <PostSecondaryEducationalInstitutionName>
          <NameLine1Text>Pacific Coast Professional Flight Training &amp; Commercial Aviation Academy Inc.</NameLine1Text>
          <NameLine2Text>Transport Canada Approved Integrated Pilot School - South Terminal</NameLine2Text>
        </PostSecondaryEducationalInstitutionName>
        <PostSecondaryEducationalInstitutionMailingAddress>
          <AddressLine1Text>4380 Agar Drive Suite 200</AddressLine1Text>
          <CityName>Richmond</CityName>
          <ProvinceStateCode>BC</ProvinceStateCode>
          <CountryCode>CAN</CountryCode>
          <PostalZipCode>V7B 1A3</PostalZipCode>
        </PostSecondaryEducationalInstitutionMailingAddress>
        <TotalEligibleTuitionFeeAmount>48540.00</TotalEligibleTuitionFeeAmount>
      </T2202Summary>
    </T2202>
  </Return>
</Submission>
`;

export const SAMPLE_CSV_BATCH = [
  'report_type,filer_rz,program_name,school_type,flying_code,family_name,given_name,initial,sin,student_number,addr1,city,province,country,postal,s1_start,s1_end,s1_tuition,s1_pt,s1_ft,s2_start,s2_end,s2_tuition,s2_pt,s2_ft',
  'O,123456789RZ0001,"Génie logiciel et cybersécurité",1,,Côté,Éloïse,M,130692544,STU-001,"420 Rue Sainte-Catherine",Montréal,QC,CAN,H3B 1A7,2601,2604,3500.00,0,4,2609,2612,3500.00,0,4',
  'O,123456789RZ0001,"Commercial Flight Rating",5,2,Tremblay,Noël,,420000002,STU-002,"88 Rue Saint-Jean",Québec,QC,CAN,G1R 1N6,2605,2608,12500.50,1,3,,,,,'
].join('\n');
