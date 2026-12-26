// Official-style bilingual EN/FR layout sections for T2202 Reference Copy PDF (US Letter 612x792pt).
// Explicit column geometry with zero overlap and full WinAnsi French diacritic support.

import { formatCad, maskSin } from './cents.mjs';
import { SCHOOL_TYPE_CODES, FLYING_COURSE_CODES, SLIP_REPORT_TYPES, formatYmDisplay } from './t2202-spec.mjs';
import {
  lineCmd, rectCmd, txtCmd, rightTxtCmd, diagonalWatermarkCmd, clipText, wrapTextLines
} from './pdf-t2202-primitives.mjs';

export const LEFT = 28;
export const RIGHT = 584;
export const FULL_W = RIGHT - LEFT;

function box(cmds, x, y, w, h, title) {
  cmds.push('0.95 0.96 0.99 rg', rectCmd(x, y, w, 14, true));
  cmds.push('0.55 0.61 0.70 RG 0.6 w', rectCmd(x, y, w, h, false), lineCmd(x, y + 14, x + w, y + 14));
  cmds.push('0.10 0.20 0.36 rg', txtCmd('F2', 7.1, x + 5, y + 10.2, title));
  cmds.push('0.07 0.09 0.14 rg');
}

export function drawT2202Page(cmds, { slip, summary, t619, isThirdParty, revealSin, pageNum, totalPages }) {
  const taxYear = summary?.taxationYear || '2026';

  // Top Header Banner (y=22..64)
  cmds.push('0.10 0.21 0.36 rg', rectCmd(LEFT, 22, FULL_W, 42, true));
  cmds.push('0.76 0.13 0.18 rg', rectCmd(LEFT, 22, 7, 42, true));
  cmds.push('1 1 1 rg',
    txtCmd('F2', 10.4, LEFT + 13, 35.5, 'T2202 TUITION AND ENROLMENT CERTIFICATE (REFERENCE COPY)'),
    txtCmd('F1', 7.6, LEFT + 13, 47.5, "Certificat pour frais de scolarité et d'inscription - Copie de référence (Non officiel)")
  );
  cmds.push('0.80 0.14 0.18 rg', rectCmd(LEFT + 13, 51.5, 222, 10.5, true));
  cmds.push('1 1 1 rg', txtCmd('F2', 6.8, LEFT + 17, 59.2, 'REFERENCE COPY - NOT AN OFFICIAL CRA FORM'));
  cmds.push('1 1 1 rg',
    rightTxtCmd('F4', 9.0, RIGHT - 8, 36, `Tax Year ${taxYear}`),
    rightTxtCmd('F1', 7.5, RIGHT - 8, 50, `Page ${pageNum} of ${totalPages}`)
  );

  // Row 1: Educational Institution & Filer Account (y=72..146, h=74)
  const y1 = 72;
  box(cmds, LEFT, y1, 336, 74, "DESIGNATED EDUCATIONAL INSTITUTION / ÉTABLISSEMENT D'ENSEIGNEMENT");
  const instName = summary?.institutionName?.display || 'Educational Institution (Missing Summary)';
  const instLines = wrapTextLines(instName, 58, 2);
  instLines.forEach((ln, idx) => cmds.push(txtCmd('F2', 8.3, LEFT + 6, y1 + 26 + idx * 11.5, ln)));
  const ia = summary?.institutionAddress;
  const instAddr = ia ? [ia.line1, ia.line2, ia.city, ia.province, ia.postal, ia.country].filter(Boolean).join(', ') : '-';
  wrapTextLines(instAddr, 66, 2).forEach((ln, idx) => cmds.push(txtCmd('F1', 7.4, LEFT + 6, y1 + 51 + idx * 10, ln)));

  box(cmds, LEFT + 344, y1, 212, 74, 'CRA RZ ACCOUNT / COMPTE ARC & TYPE');
  cmds.push(txtCmd('F4', 10.2, LEFT + 350, y1 + 28, clipText(slip.filerAccount || '-', 22)));
  const schoolLbl = `${slip.schoolTypeCode || '-'} - ${SCHOOL_TYPE_CODES[slip.schoolTypeCode] || 'Unknown'}`;
  cmds.push(txtCmd('F1', 7.3, LEFT + 350, y1 + 41, clipText(`School Type: ${schoolLbl}`, 42)));
  if (slip.schoolTypeCode === '5') {
    const flyLbl = `${slip.flyingCourseCode || '-'} - ${FLYING_COURSE_CODES[slip.flyingCourseCode] || 'Required'}`;
    cmds.push(txtCmd('F1', 7.1, LEFT + 350, y1 + 52, clipText(`Flight Course: ${flyLbl}`, 42)));
  } else {
    const rptLbl = `${slip.reportType || '-'} (${SLIP_REPORT_TYPES[slip.reportType] || 'Invalid'})`;
    cmds.push(txtCmd('F1', 7.1, LEFT + 350, y1 + 52, clipText(`Report Type: ${rptLbl}`, 42)));
  }
  if (slip.audit?.pass) {
    cmds.push('0.05 0.48 0.31 rg', txtCmd('F2', 7.8, LEFT + 350, y1 + 65, `AUDIT: CLEAN (0 Errors, ${slip.audit.warningCount} Warn)`));
  } else {
    cmds.push('0.75 0.12 0.22 rg', txtCmd('F2', 7.8, LEFT + 350, y1 + 65, `AUDIT: REJECTED (${slip.audit?.errorCount ?? 0} Errors)`));
  }

  // Row 2: Student Info & SIN (y=154..228, h=74)
  const y2 = 154;
  box(cmds, LEFT, y2, 336, 74, "STUDENT NAME & MAILING ADDRESS / NOM ET ADRESSE DE L'ÉTUDIANT");
  const stuLines = wrapTextLines(slip.studentName?.fullName || '-', 56, 2);
  stuLines.forEach((ln, idx) => cmds.push(txtCmd('F2', 8.6, LEFT + 6, y2 + 26 + idx * 11.5, ln)));
  const sa = slip.address;
  const stuAddr = sa ? [sa.line1, sa.line2, sa.city, sa.province, sa.postal, sa.country].filter(Boolean).join(', ') : '-';
  wrapTextLines(stuAddr, 66, 2).forEach((ln, idx) => cmds.push(txtCmd('F1', 7.4, LEFT + 6, y2 + 51 + idx * 10, ln)));

  box(cmds, LEFT + 344, y2, 212, 74, 'SIN / NAS & STUDENT NUMBER / MATRICULE');
  cmds.push(txtCmd('F4', 10.2, LEFT + 350, y2 + 28, clipText(maskSin(slip.sin, revealSin), 26)));
  cmds.push('0.30 0.36 0.46 rg', txtCmd('F1', 7.1, LEFT + 350, y2 + 40, `Student #: ${clipText(slip.studentNumber || 'Not Provided', 26)}`));
  const txId = t619?.account?.bn15 || t619?.account?.bn9 || t619?.repId || '-';
  cmds.push(txtCmd('F1', 7.0, LEFT + 350, y2 + 52, clipText(`T619 Transmitter: ${txId}`, 38)));
  cmds.push(txtCmd('F1', 6.9, LEFT + 350, y2 + 64, isThirdParty ? 'Filing Mode: Third-Party CPA / Rep' : 'Filing Mode: Direct Institution'));

  // Row 3: Program Name (y=236..286, h=50)
  const y3 = 236;
  box(cmds, LEFT, y3, FULL_W, 50, 'NAME OF PROGRAM OR COURSE / NOM DU PROGRAMME OU DU COURS');
  wrapTextLines(slip.programName || '-', 96, 2).forEach((ln, idx) => {
    cmds.push(txtCmd('F2', 8.4, LEFT + 6, y3 + 27 + idx * 12, ln));
  });

  // Row 4: School Sessions 1-4 Table (y=294..486, h=192)
  const y4 = 294;
  cmds.push('0.10 0.20 0.36 rg', txtCmd('F2', 8.4, LEFT, y4 + 10, "STUDY PERIODS (UP TO 4 SESSIONS) / PÉRIODES D'ÉTUDES (MAX 4 SESSIONS)"));
  const tblY = y4 + 16;
  const headH = 22;
  const rowH = 29;
  const totalH = headH + 4 * rowH + 26;

  cmds.push('0.88 0.92 0.97 rg', rectCmd(LEFT, tblY, FULL_W, headH, true));
  cmds.push('0.50 0.58 0.68 RG 0.6 w', rectCmd(LEFT, tblY, FULL_W, totalH, false));
  cmds.push('0.10 0.20 0.36 rg',
    txtCmd('F2', 7.4, LEFT + 8, tblY + 14, 'Session'),
    txtCmd('F2', 7.4, LEFT + 76, tblY + 14, 'From / De (Box 19)'),
    txtCmd('F2', 7.4, LEFT + 178, tblY + 14, 'To / À (Box 20)'),
    rightTxtCmd('F2', 7.4, LEFT + 382, tblY + 14, 'Eligible Tuition / Frais (Box 26)'),
    rightTxtCmd('F2', 7.4, LEFT + 468, tblY + 14, 'Part-Time (Box 24)'),
    rightTxtCmd('F2', 7.4, RIGHT - 10, tblY + 14, 'Full-Time (Box 25)')
  );

  for (let i = 0; i < 4; i += 1) {
    const ry = tblY + headH + i * rowH;
    if (i % 2 === 1) cmds.push('0.97 0.98 0.99 rg', rectCmd(LEFT + 0.5, ry, FULL_W - 1, rowH, true));
    cmds.push('0.78 0.83 0.89 RG 0.4 w', lineCmd(LEFT, ry, RIGHT, ry));
    const ses = slip.parsedSessions?.[i];
    cmds.push('0.25 0.32 0.42 rg', txtCmd('F3', 8.2, LEFT + 8, ry + 18, `Session ${i + 1}`));
    if (!ses) {
      cmds.push('0.58 0.63 0.70 rg', txtCmd('F1', 7.6, LEFT + 76, ry + 18, '-'));
      continue;
    }
    const amtTxt = ses.hasTuitionTag ? formatCad(ses.tuitionCents) : '$0.00';
    cmds.push('0.07 0.09 0.14 rg',
      txtCmd('F4', 8.6, LEFT + 76, ry + 18, `${formatYmDisplay(ses.startYm, taxYear)} (${ses.startYm})`),
      txtCmd('F4', 8.6, LEFT + 178, ry + 18, `${formatYmDisplay(ses.endYm, taxYear)} (${ses.endYm})`),
      rightTxtCmd('F4', 8.8, LEFT + 382, ry + 18, amtTxt),
      rightTxtCmd('F4', 8.8, LEFT + 468, ry + 18, `${ses.ptMonths ?? ses.ptRaw} mo`),
      rightTxtCmd('F4', 8.8, RIGHT - 10, ry + 18, `${ses.ftMonths ?? ses.ftRaw} mo`)
    );
  }

  const totY = tblY + headH + 4 * rowH;
  const slipTuitionCents = slip.reportedTuitionCents ?? slip.computedTuitionCents;
  const totAmtTxt = slipTuitionCents !== null ? formatCad(slipTuitionCents) : (slip.totalTuitionRaw || 'INVALID');
  const totPtTxt = String(slip.reportedPt ?? slip.computedPt ?? slip.totalPtRaw ?? '0');
  const totFtTxt = String(slip.reportedFt ?? slip.computedFt ?? slip.totalFtRaw ?? '0');
  cmds.push('0.91 0.94 0.99 rg', rectCmd(LEFT + 0.5, totY, FULL_W - 1, 25.5, true));
  cmds.push('0.35 0.48 0.68 RG 0.8 w', lineCmd(LEFT, totY, RIGHT, totY));
  cmds.push('0.10 0.20 0.36 rg',
    txtCmd('F2', 8.3, LEFT + 8, totY + 16, 'TOTALS / TOTAUX (BOX A / B / C)'),
    rightTxtCmd('F4', 9.2, LEFT + 382, totY + 16, totAmtTxt),
    rightTxtCmd('F4', 9.2, LEFT + 468, totY + 16, `${totPtTxt} mo`),
    rightTxtCmd('F4', 9.2, RIGHT - 10, totY + 16, `${totFtTxt} mo`)
  );

  // Row 5: Box A / B / C Summary Cards (y=498..582, h=84)
  const y5 = 498;
  box(cmds, LEFT, y5, 240, 84, 'BOX A / CASE A - TOTAL ELIGIBLE TUITION');
  cmds.push('0.10 0.20 0.36 rg', txtCmd('F4', 13.5, LEFT + 10, y5 + 46, clipText(`${totAmtTxt} CAD`, 24)));
  cmds.push('0.35 0.42 0.52 rg', txtCmd('F1', 7.1, LEFT + 10, y5 + 68, 'Total des frais de scolarité admissibles'));

  box(cmds, LEFT + 248, y5, 150, 84, 'BOX B / CASE B - PART-TIME');
  cmds.push('0.10 0.20 0.36 rg', txtCmd('F4', 14.5, LEFT + 258, y5 + 46, `${totPtTxt} month(s)`));
  cmds.push('0.35 0.42 0.52 rg', txtCmd('F1', 7.1, LEFT + 258, y5 + 68, 'Nombre de mois à temps partiel'));

  box(cmds, LEFT + 406, y5, 150, 84, 'BOX C / CASE C - FULL-TIME');
  cmds.push('0.10 0.20 0.36 rg', txtCmd('F4', 14.5, LEFT + 416, y5 + 46, `${totFtTxt} month(s)`));
  cmds.push('0.35 0.42 0.52 rg', txtCmd('F1', 7.1, LEFT + 416, y5 + 68, 'Nombre de mois à temps plein'));

  // Row 6: Bilingual Filing & Compliance Notice (y=596..726, h=130)
  const y6 = 596;
  box(cmds, LEFT, y6, FULL_W, 130, 'COMPLIANCE & PRIVACY NOTICE / AVIS DE CONFORMITÉ ET CONFIDENTIALITÉ');
  const notes = [
    'EN: REFERENCE COPY - NOT AN OFFICIAL CRA FORM. Generated strictly in browser RAM (CSP connect-src none; zero SIN/PII upload).',
    '    Designated educational institutions must validate the final XML against the official CRA schema package (xmlschm1-26-3 / 1-27-1)',
    '    and file electronically via CRA Internet File Transfer (IFT). Keep this copy for internal audit and student Schedule 11 review.',
    'FR: COPIE DE RÉFÉRENCE - NE CONSTITUE PAS UN FORMULAIRE OFFICIEL DE L\'ARC. Produit à 100 % dans la mémoire du navigateur.',
    '    Les établissements d\'enseignement agréés doivent valider le fichier XML final à l\'aide du schéma officiel de l\'ARC avant la',
    '    transmission électronique par Transfert de fichiers par Internet (TFI). Conservez cette copie pour vérification et annexe 11.'
  ];
  notes.forEach((ln, idx) => {
    const isHdr = idx === 0 || idx === 3;
    cmds.push(isHdr ? '0.68 0.11 0.16 rg' : '0.20 0.26 0.35 rg');
    cmds.push(txtCmd(isHdr ? 'F2' : 'F1', 7.3, LEFT + 8, y6 + 29 + idx * 15.5, ln));
  });

  // Footer (y=752..780)
  cmds.push('0.62 0.68 0.76 RG 0.6 w', lineCmd(LEFT, 750, RIGHT, 750));
  cmds.push('0.25 0.31 0.40 rg',
    txtCmd('F2', 6.9, LEFT, 762, 'REFERENCE COPY - NOT AN OFFICIAL CRA FORM | NOT affiliated with, endorsed by, or certified by the Canada Revenue Agency (CRA).'),
    txtCmd('F1', 6.6, LEFT, 773, `T2202Sheet Local (t2202.deepfundai.com) | CRA T619 + T2202 XML Schema Aligned | Slip #${slip.index} | Page ${pageNum} of ${totalPages}`)
  );

  // Translucent diagonal overlay watermark (14% opacity) — continuous & crisp without obscuring numbers.
  cmds.push(diagonalWatermarkCmd(78, 565, 21, 'REFERENCE COPY - NOT AN OFFICIAL CRA FORM'));
}
