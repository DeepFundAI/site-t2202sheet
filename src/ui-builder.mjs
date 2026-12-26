// Tab 2 (Structured Form + Multi-Student CSV Bulk Import -> CRA T619 + T2202 XML Generator) with strict dirty-lock.

import { $, el, clearNode, triggerDownload } from './dom-utils.mjs';
import { SCHOOL_TYPE_CODES, FLYING_COURSE_CODES } from './t2202-spec.mjs';
import { buildT2202Xml } from './t2202-builder.mjs';
import { parseT2202StudentsCsv } from './csv-codec.mjs';
import { SAMPLE_CSV_BATCH } from './samples.mjs';

const DEFAULT_SESSIONS = [
  { startYm: '2601', endYm: '2604', tuitionRaw: '3450.50', ptRaw: '0', ftRaw: '4' },
  { startYm: '2609', endYm: '2612', tuitionRaw: '3625.25', ptRaw: '0', ftRaw: '4' }
];

const ENVELOPE_FIELD_IDS = new Set([
  'f_tx_type', 'f_tx_acct', 'f_tx_repid', 'f_sbmt_ref', 'f_lang', 'f_tx_name', 'f_tx_country',
  'f_cntc_nm', 'f_cntc_ac', 'f_cntc_phn', 'f_cntc_ext', 'f_cntc_email',
  'f_filer_rz', 'f_tax_year', 'f_rpt_type', 'f_inst_postal',
  'f_inst_name1', 'f_inst_name2', 'f_inst_addr1', 'f_inst_city', 'f_inst_prov', 'f_inst_country'
]);

export function createBuilderController({ onSendToAudit }) {
  let sessions = DEFAULT_SESSIONS.map((s) => ({ ...s }));
  let csvBatchSlips = null;
  let csvTextMode = false;
  let generatedXml = '';
  let isDirty = true;

  const syncSourceModeUi = () => {
    const badge = $('builderSourceModeBadge');
    const singleBtn = $('useSingleFormBtn');
    if (badge) {
      if (csvTextMode) {
        badge.className = 'pill pill-warn';
        const cntLabel = Array.isArray(csvBatchSlips) ? `${csvBatchSlips.length} slip(s)` : 'pending parse on Generate';
        badge.textContent = `CSV Batch (${cntLabel})`;
      } else {
        badge.className = 'pill pill-ok';
        badge.textContent = 'Single Student Form (1 slip)';
      }
    }
    if (singleBtn) singleBtn.disabled = !csvTextMode;
  };

  const setDirty = (dirty, showNotice = dirty) => {
    isDirty = dirty;
    const dlBtn = $('dlBuiltXmlBtn');
    const sendBtn = $('sendBuiltToAuditBtn');
    const dirtyNote = $('builderDirtyNotice');
    if (dlBtn) dlBtn.disabled = dirty || !generatedXml;
    if (sendBtn) sendBtn.disabled = dirty || !generatedXml;
    if (dirtyNote) dirtyNote.hidden = !dirty || !showNotice;
  };

  const renderSessions = () => {
    const host = $('builderSessionsHost');
    if (!host) return;
    clearNode(host);
    sessions.forEach((ses, idx) => {
      const makeField = (labelText, key, ph) => {
        const inp = el('input', { type: 'text', value: ses[key] ?? '', placeholder: ph, 'aria-label': `Session ${idx + 1} ${labelText}` });
        inp.addEventListener('input', () => {
          sessions[idx][key] = inp.value;
          csvBatchSlips = null;
          csvTextMode = false;
          syncSourceModeUi();
          setDirty(true, true);
        });
        return el('div', { className: 'field' }, [el('label', { textContent: labelText }), inp]);
      };
      host.appendChild(el('div', { className: 'session-card' }, [
        el('div', { className: 'session-head' }, [el('span', { textContent: `School Session #${idx + 1} (YYMM)` })]),
        el('div', { className: 'form-grid' }, [
          makeField('Start (YYMM) *', 'startYm', '2601'),
          makeField('End (YYMM) *', 'endYm', '2604'),
          makeField('Eligible Tuition (CAD)', 'tuitionRaw', '3450.50'),
          makeField('Part-Time Months (0-12) *', 'ptRaw', '0'),
          makeField('Full-Time Months (0-12) *', 'ftRaw', '4')
        ])
      ]));
    });
  };

  const readEnvelope = () => {
    const v = (id) => ($(id)?.value ?? '').trim();
    const txType = v('f_tx_type') || 'bn15';
    const txAcctVal = v('f_tx_acct');
    const account = { bn15: '', bn9: '', trust: '', nr4: '' };
    if (txAcctVal) account[txType] = txAcctVal;
    return {
      t619: {
        account,
        repId: v('f_tx_repid'),
        sbmtRefId: v('f_sbmt_ref'),
        langCd: v('f_lang') || 'E',
        transmitterName: v('f_tx_name'),
        countryCode: v('f_tx_country') || 'CAN',
        contact: {
          name: v('f_cntc_nm'),
          areaCode: v('f_cntc_ac'),
          phone: v('f_cntc_phn'),
          ext: v('f_cntc_ext'),
          email: v('f_cntc_email'),
          secEmail: ''
        }
      },
      summary: {
        filerAccount: v('f_filer_rz'),
        reportType: v('f_rpt_type') === 'O' ? 'O' : 'A',
        amendmentNote: '',
        taxationYear: v('f_tax_year'),
        institutionName: { line1: v('f_inst_name1'), line2: v('f_inst_name2'), line3: '' },
        institutionAddress: {
          line1: v('f_inst_addr1'), line2: '', city: v('f_inst_city'),
          province: v('f_inst_prov'), country: v('f_inst_country') || 'CAN', postal: v('f_inst_postal')
        },
        contact: v('f_cntc_nm') ? { name: v('f_cntc_nm'), areaCode: v('f_cntc_ac'), phone: v('f_cntc_phn'), ext: '' } : null
      }
    };
  };

  const readSingleSlip = () => {
    const v = (id) => ($(id)?.value ?? '').trim();
    return {
      reportType: v('f_rpt_type') || 'O',
      filerAccount: v('f_filer_rz'),
      programName: v('f_prog_name'),
      schoolTypeCode: v('f_school_type'),
      flyingCourseCode: v('f_flying_code'),
      studentName: { familyName: v('f_stu_fam'), givenName: v('f_stu_giv'), initial: v('f_stu_ini') },
      sin: v('f_stu_sin'),
      studentNumber: v('f_stu_nbr'),
      address: {
        line1: v('f_stu_addr1'), line2: '', city: v('f_stu_city'),
        province: v('f_stu_prov'), country: v('f_stu_country') || 'CAN', postal: v('f_stu_postal')
      },
      sessions: sessions.map((s) => ({ ...s }))
    };
  };

  const renderStatus = (ok, title, lines = []) => {
    const box = $('builderStatusBox');
    if (!box) return;
    clearNode(box);
    box.className = ok ? 'notice notice-ok' : 'notice notice-err';
    box.appendChild(el('strong', { textContent: title }));
    if (lines.length > 0) {
      box.appendChild(el('ul', { className: 'mt-12' }, lines.map((ln) => el('li', { textContent: ln }))));
    }
  };

  const populateSelects = () => {
    const stSel = $('f_school_type');
    if (stSel && stSel.options.length === 0) {
      Object.entries(SCHOOL_TYPE_CODES).forEach(([code, desc]) => {
        stSel.appendChild(el('option', { value: code, textContent: `${code} - ${desc}` }));
      });
    }
    const flSel = $('f_flying_code');
    if (flSel && flSel.options.length === 0) {
      flSel.appendChild(el('option', { value: '', textContent: 'Omit (Required only if School Type = 5)' }));
      Object.entries(FLYING_COURSE_CODES).forEach(([code, desc]) => {
        flSel.appendChild(el('option', { value: code, textContent: `${code} - ${desc}` }));
      });
    }
  };

  const loadDefaults = () => {
    const defaults = {
      f_tx_type: 'bn15', f_tx_acct: '123456789RZ0001', f_tx_repid: '', f_sbmt_ref: 'T220226A',
      f_lang: 'F', f_tx_name: 'CEGEP SAINT-LAURENT NORD', f_tx_country: 'CAN',
      f_cntc_nm: 'Chantal Beaulieu', f_cntc_ac: '514', f_cntc_phn: '555-0192', f_cntc_ext: '', f_cntc_email: 'registrar@example-cegep.ca',
      f_filer_rz: '123456789RZ0001', f_tax_year: '2026', f_rpt_type: 'O',
      f_inst_name1: "Collège d'enseignement supérieur Saint-Laurent", f_inst_name2: 'Campus Principal de Montréal',
      f_inst_addr1: '1000 Avenue Sainte-Croix', f_inst_city: 'Montréal', f_inst_prov: 'QC', f_inst_country: 'CAN', f_inst_postal: 'H4L 3X9',
      f_prog_name: 'Sciences informatiques et mathématiques appliquées', f_school_type: '2', f_flying_code: '',
      f_stu_fam: 'Côté-Bélanger', f_stu_giv: 'Éloïse', f_stu_ini: 'M', f_stu_sin: '130692544', f_stu_nbr: 'STU-2026-0101',
      f_stu_addr1: '420 Rue Sainte-Catherine Ouest', f_stu_city: 'Montréal', f_stu_prov: 'QC', f_stu_country: 'CAN', f_stu_postal: 'H3B 1A7'
    };
    Object.entries(defaults).forEach(([id, val]) => { const n = $(id); if (n) n.value = val; });
    sessions = DEFAULT_SESSIONS.map((s) => ({ ...s }));
    csvBatchSlips = null;
    csvTextMode = false;
    generatedXml = '';
    renderSessions();
    syncSourceModeUi();
    setDirty(true, false);
  };

  const clearAll = () => {
    document.querySelectorAll('#panelBuilder input, #panelBuilder textarea').forEach((n) => { n.value = ''; });
    sessions = [{ startYm: '', endYm: '', tuitionRaw: '', ptRaw: '', ftRaw: '' }];
    csvBatchSlips = null;
    csvTextMode = false;
    generatedXml = '';
    renderSessions();
    syncSourceModeUi();
    const out = $('builderOutputXml');
    if (out) out.value = '';
    const box = $('builderStatusBox');
    if (box) { box.className = 'notice'; box.textContent = 'RAM cleared. Fill institution/student fields or import CSV, then click Generate CRA T2202 XML.'; }
    setDirty(true, false);
  };

  const init = () => {
    populateSelects();
    loadDefaults();

    document.querySelectorAll('#panelBuilder input, #panelBuilder select, #panelBuilder textarea').forEach((n) => {
      if (n.id === 'builderOutputXml' || n.id === 'csvBatchInput' || n.type === 'file') return;
      const evt = n.tagName === 'SELECT' ? 'change' : 'input';
      const isEnvelopeField = ENVELOPE_FIELD_IDS.has(n.id) || Boolean(n.closest('#builderEnvelopeSection'));
      if (isEnvelopeField) {
        n.addEventListener(evt, () => {
          syncSourceModeUi();
          setDirty(true, true);
        });
      } else {
        n.addEventListener(evt, () => {
          csvBatchSlips = null;
          csvTextMode = false;
          syncSourceModeUi();
          setDirty(true, true);
        });
      }
    });

    $('useSingleFormBtn')?.addEventListener('click', () => {
      csvBatchSlips = null;
      csvTextMode = false;
      syncSourceModeUi();
      setDirty(true, true);
    });

    $('csvBatchInput')?.addEventListener('input', () => {
      csvBatchSlips = null;
      csvTextMode = true;
      syncSourceModeUi();
      setDirty(true, true);
    });

    $('addSessionBtn')?.addEventListener('click', () => {
      if (sessions.length < 4) { sessions.push({ startYm: '', endYm: '', tuitionRaw: '', ptRaw: '0', ftRaw: '0' }); csvBatchSlips = null; csvTextMode = false; renderSessions(); syncSourceModeUi(); setDirty(true, true); }
    });
    $('removeSessionBtn')?.addEventListener('click', () => {
      if (sessions.length > 1) { sessions.pop(); csvBatchSlips = null; csvTextMode = false; renderSessions(); syncSourceModeUi(); setDirty(true, true); }
    });
    $('loadSampleCsvBtn')?.addEventListener('click', () => {
      if ($('csvBatchInput')) $('csvBatchInput').value = SAMPLE_CSV_BATCH;
      csvBatchSlips = null;
      csvTextMode = true;
      syncSourceModeUi();
      setDirty(true, true);
    });
    $('csvFileInput')?.addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      if ($('csvBatchInput')) $('csvBatchInput').value = await f.text();
      csvBatchSlips = null;
      csvTextMode = true;
      syncSourceModeUi();
      setDirty(true, true);
    });
    $('importCsvBatchBtn')?.addEventListener('click', () => {
      csvTextMode = true;
      try {
        const defaultRpt = ($('f_rpt_type')?.value || 'O').trim().toUpperCase();
        const recs = parseT2202StudentsCsv($('csvBatchInput')?.value || '', $('f_filer_rz')?.value || '', defaultRpt);
        csvBatchSlips = recs;
        syncSourceModeUi();
        renderStatus(true, `Parsed ${recs.length} student row(s) from CSV (default report type: ${defaultRpt}). Click "Generate CRA T2202 XML" to strictly validate and build clean XML (0 empty tags).`);
        setDirty(true, true);
      } catch (err) {
        csvBatchSlips = null;
        generatedXml = '';
        if ($('builderOutputXml')) $('builderOutputXml').value = '';
        syncSourceModeUi();
        renderStatus(false, `CSV Import Blocked: ${err.message}`);
        setDirty(true, false);
      }
    });

    $('generateXmlBtn')?.addEventListener('click', () => {
      try {
        const { t619, summary } = readEnvelope();
        let slips;
        if (csvTextMode) {
          try {
            const defaultRpt = ($('f_rpt_type')?.value || 'O').trim().toUpperCase();
            const recs = parseT2202StudentsCsv($('csvBatchInput')?.value || '', $('f_filer_rz')?.value || '', defaultRpt);
            csvBatchSlips = recs;
            slips = recs;
            syncSourceModeUi();
          } catch (err) {
            csvBatchSlips = null;
            generatedXml = '';
            if ($('builderOutputXml')) $('builderOutputXml').value = '';
            syncSourceModeUi();
            renderStatus(false, `Generation Blocked — CSV Parse Error (zero silent fallback): ${err.message}`);
            setDirty(true, false);
            return;
          }
        } else {
          slips = [readSingleSlip()];
        }
        const res = buildT2202Xml({ t619, summary, slips });
        if (!res.ok) {
          generatedXml = '';
          if ($('builderOutputXml')) $('builderOutputXml').value = '';
          renderStatus(false, `Generation Blocked — ${res.errors.length} CRA XSD / business error(s) (zero silent fallback):`, res.errors.slice(0, 12));
          setDirty(true, false);
          return;
        }
        generatedXml = res.xml;
        if ($('builderOutputXml')) $('builderOutputXml').value = generatedXml;
        const warnCnt = res.validation?.totalWarnings || 0;
        renderStatus(true, `Generated CRA-compliant T619 + T2202 XML with ${slips.length} slip(s) — 0 errors, 0 empty tags (${warnCnt} warning(s)).`);
        setDirty(false, false);
      } catch (err) {
        generatedXml = '';
        if ($('builderOutputXml')) $('builderOutputXml').value = '';
        renderStatus(false, `Unexpected generation error: ${err?.message || String(err)}`);
        setDirty(true, false);
      }
    });

    $('dlBuiltXmlBtn')?.addEventListener('click', () => {
      if (!isDirty && generatedXml) triggerDownload(generatedXml, 't2202sheet-generated.xml', 'application/xml;charset=utf-8');
    });
    $('sendBuiltToAuditBtn')?.addEventListener('click', () => {
      if (!isDirty && generatedXml && onSendToAudit) onSendToAudit(generatedXml, 't2202sheet-generated.xml');
    });
  };

  return { init, clearAll, loadDefaults };
}
