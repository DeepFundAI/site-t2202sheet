// Tab 3 (Bilingual T2202 Reference Copy Vector PDF Preview & Single/Batch Download) renderer.

import { $, el, clearNode, triggerDownload } from './dom-utils.mjs';
import { formatCad, maskSin } from './cents.mjs';
import { SCHOOL_TYPE_CODES, FLYING_COURSE_CODES, formatYmDisplay } from './t2202-spec.mjs';
import { generateT2202ReferencePdf } from './pdf-t2202.mjs';

export function createPdfController({ getState }) {
  let selectedIdx = 0;

  const populateSelector = (slips) => {
    const sel = $('pdfSlipSelect');
    if (!sel) return;
    clearNode(sel);
    slips.forEach((s, idx) => {
      const amt = s.reportedTuitionCents ?? s.computedTuitionCents;
      sel.appendChild(el('option', {
        value: String(idx),
        textContent: `Slip #${s.index} — ${s.studentName.fullName} (${amt !== null ? formatCad(amt) : 'ERR'}, ${s.audit.pass ? 'CLEAN' : 'REJECTED'})`
      }));
    });
    if (selectedIdx >= slips.length) selectedIdx = 0;
    sel.value = String(selectedIdx);
  };

  const renderPreview = () => {
    const { validation, isDirty, revealSin } = getState();
    const host = $('pdfPreviewHost');
    const info = $('pdfMetaBanner');
    if (!host) return;
    clearNode(host);

    if (!validation || validation.slips.length === 0) {
      if (info) { info.className = 'notice'; info.textContent = 'Validate a CRA T2202 XML file in Tab 1 (or send a generated XML from Tab 2) to preview and export bilingual Reference PDF.'; }
      return;
    }

    populateSelector(validation.slips);
    const slip = validation.slips[selectedIdx] || validation.slips[0];
    const taxYear = validation.summary?.taxationYear || '2026';

    if (info) {
      info.className = isDirty ? 'notice notice-warn' : 'notice notice-ok';
      info.textContent = isDirty
        ? 'Tab 1 XML was edited — re-run Validate XML in Tab 1 to unlock PDF export.'
        : `Ready: Slip #${slip.index} (${slip.studentName.fullName}) · Tax Year ${taxYear} · SIN ${revealSin ? 'Unmasked' : 'Masked (***-***-XXX)'} · Batch PDF: ${validation.slips.length} page(s).`;
    }

    const ia = validation.summary?.institutionAddress;
    const sa = slip.address;
    const tuitionCents = slip.reportedTuitionCents ?? slip.computedTuitionCents;
    const sheet = el('div', { className: 't2202-sheet' }, [
      el('div', { className: 't2202-banner' }, [
        el('span', { textContent: "T2202 TUITION & ENROLMENT CERTIFICATE / CERTIFICAT POUR FRAIS DE SCOLARITÉ" }),
        el('span', { textContent: `Tax Year ${taxYear} · ${slip.audit.pass ? 'CLEAN' : 'REJECTED'}` })
      ]),
      el('p', {
        className: 't2202-sheet-disclaimer',
        textContent: "REFERENCE COPY — NOT AN OFFICIAL CRA FORM | Copie de référence — ne constitue pas un formulaire officiel de l'ARC."
      }),
      el('div', { className: 't2202-grid' }, [
        el('div', { className: 't2202-box' }, [
          el('strong', { textContent: 'Designated Educational Institution & RZ Account' }),
          `${validation.summary?.institutionName?.display || '-'} | RZ: ${slip.filerAccount || '-'} | ${ia ? [ia.line1, ia.city, ia.province, ia.postal].filter(Boolean).join(', ') : '-'}`
        ]),
        el('div', { className: 't2202-box' }, [
          el('strong', { textContent: 'Student Name, SIN / NAS & Student Number' }),
          `${slip.studentName.fullName} | SIN: ${maskSin(slip.sin, revealSin)} | Student #: ${slip.studentNumber || 'None'}`
        ]),
        el('div', { className: 't2202-box' }, [
          el('strong', { textContent: 'Program Name & School Type' }),
          `${slip.programName || '-'} | Type ${slip.schoolTypeCode || '-'} (${SCHOOL_TYPE_CODES[slip.schoolTypeCode] || 'Invalid'})${slip.schoolTypeCode === '5' ? ` · Flight Course: ${FLYING_COURSE_CODES[slip.flyingCourseCode] || slip.flyingCourseCode || '-'}` : ''}`
        ]),
        el('div', { className: 't2202-box' }, [
          el('strong', { textContent: 'Student Mailing Address & Box A / B / C Totals' }),
          `${sa ? [sa.line1, sa.city, sa.province, sa.postal].filter(Boolean).join(', ') : '-'} | Box A: ${tuitionCents !== null ? formatCad(tuitionCents) : 'INVALID'} | Box B (PT): ${slip.reportedPt ?? '-'} | Box C (FT): ${slip.reportedFt ?? '-'}`
        ])
      ])
    ]);

    const tbody = el('tbody', {}, (slip.parsedSessions || []).map((ses) => el('tr', {}, [
      el('td', { className: 'mono', textContent: `Session ${ses.index}` }),
      el('td', { className: 'mono', textContent: `${formatYmDisplay(ses.startYm, taxYear)} (${ses.startYm})` }),
      el('td', { className: 'mono', textContent: `${formatYmDisplay(ses.endYm, taxYear)} (${ses.endYm})` }),
      el('td', { className: 'num', textContent: ses.hasTuitionTag ? formatCad(ses.tuitionCents) : '$0.00' }),
      el('td', { className: 'num', textContent: String(ses.ptMonths ?? ses.ptRaw) }),
      el('td', { className: 'num', textContent: String(ses.ftMonths ?? ses.ftRaw) })
    ])));
    const tbl = el('table', {}, [
      el('thead', {}, [el('tr', {}, [
        el('th', { textContent: 'Session' }),
        el('th', { textContent: 'From (Box 19)' }),
        el('th', { textContent: 'To (Box 20)' }),
        el('th', { className: 'num', textContent: 'Eligible Tuition (Box 26)' }),
        el('th', { className: 'num', textContent: 'PT (Box 24)' }),
        el('th', { className: 'num', textContent: 'FT (Box 25)' })
      ])]),
      tbody
    ]);
    sheet.appendChild(el('div', { className: 'table-wrap' }, [tbl]));
    sheet.appendChild(el('p', {
      className: 't2202-sheet-note',
      textContent: 'Downloaded PDF is 100% pure-code WinAnsi vector (supports Canadian French accents éèêëàâçîïôùûü) with diagonal REFERENCE COPY watermark.'
    }));
    host.appendChild(sheet);
  };

  const init = () => {
    $('pdfSlipSelect')?.addEventListener('change', (ev) => {
      selectedIdx = Number.parseInt(ev.target.value, 10) || 0;
      renderPreview();
    });
    $('dlSinglePdfBtn')?.addEventListener('click', () => {
      const { validation, isDirty, revealSin } = getState();
      if (isDirty || !validation || validation.slips.length === 0) return;
      const slip = validation.slips[selectedIdx] || validation.slips[0];
      const pdf = generateT2202ReferencePdf([slip], {
        summary: validation.summary,
        t619: validation.t619,
        isThirdParty: validation.isThirdPartyTransmitter,
        revealSin
      });
      triggerDownload(pdf.bytes, `t2202-reference-slip-${slip.index}.pdf`, 'application/pdf');
    });
    $('dlBatchPdfBtn')?.addEventListener('click', () => {
      const { validation, isDirty, revealSin } = getState();
      if (isDirty || !validation || validation.slips.length === 0) return;
      const pdf = generateT2202ReferencePdf(validation.slips, {
        summary: validation.summary,
        t619: validation.t619,
        isThirdParty: validation.isThirdPartyTransmitter,
        revealSin
      });
      triggerDownload(pdf.bytes, `t2202-reference-batch-${validation.slips.length}.pdf`, 'application/pdf');
    });
  };

  const selectSlip = (idx) => {
    selectedIdx = idx;
    renderPreview();
  };

  const reset = () => {
    selectedIdx = 0;
    clearNode($('pdfSlipSelect'));
    clearNode($('pdfPreviewHost'));
  };

  return { init, renderPreview, selectSlip, reset };
}
