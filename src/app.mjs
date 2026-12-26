// T2202Sheet Local v1.0.1 Main Application Controller (100% Browser RAM, Zero Network).

import { $, revokeAllBlobUrls, triggerDownload } from './dom-utils.mjs';
import { validateT2202Xml } from './t2202-validator.mjs';
import { splitT2202Xml } from './t2202-builder.mjs';
import { exportT2202AuditCsv } from './csv-codec.mjs';
import { SAMPLE_CLEAN_BILINGUAL_XML, SAMPLE_CPA_MIXED_DEFECTS_XML, SAMPLE_FLYING_4SESSIONS_XML } from './samples.mjs';
import { renderAuditResult, syncAuditExportButtons } from './ui-audit.mjs';
import { createBuilderController } from './ui-builder.mjs';
import { createPdfController } from './ui-pdf.mjs';
import { initPricingModal } from './ui-pricing.mjs';

const state = {
  filename: 'sample-clean-bilingual.xml',
  validation: null,
  isDirty: false,
  revealSin: false
};

function activateTab(tabName) {
  const tabs = [
    ['audit', 'tabAuditBtn', 'panelAudit'],
    ['builder', 'tabBuilderBtn', 'panelBuilder'],
    ['pdf', 'tabPdfBtn', 'panelPdf']
  ];
  for (const [key, btnId, panelId] of tabs) {
    const active = key === tabName;
    const btn = $(btnId);
    const panel = $(panelId);
    if (btn) { btn.classList.toggle('active', active); btn.setAttribute('aria-selected', String(active)); }
    if (panel) panel.hidden = !active;
  }
}

const pdfCtrl = createPdfController({ getState: () => state });

function runAudit(xmlText, filename) {
  try {
    state.filename = filename || state.filename || 'pasted-t2202.xml';
    state.validation = validateT2202Xml(xmlText, { filename: state.filename });
    state.isDirty = false;
    renderAuditResult(state.validation, {
      revealSin: state.revealSin,
      onSelectPdfSlip: (idx) => {
        pdfCtrl.selectSlip(idx);
        activateTab('pdf');
      }
    });
    pdfCtrl.renderPreview();
  } catch (err) {
    state.validation = null;
    state.isDirty = true;
    const box = $('auditStatusBanner');
    if (box) { box.className = 'notice notice-err'; box.textContent = `Unexpected parser error: ${err?.message || String(err)}`; }
    syncAuditExportButtons(null, true);
  }
}

const builderCtrl = createBuilderController({
  onSendToAudit: (xml, fname) => {
    if ($('xmlInput')) $('xmlInput').value = xml;
    activateTab('audit');
    runAudit(xml, fname);
  }
});

function loadBuiltInSample(key) {
  let xml = SAMPLE_CLEAN_BILINGUAL_XML;
  let fname = 'sample-clean-bilingual.xml';
  if (key === 'cpa_mixed') { xml = SAMPLE_CPA_MIXED_DEFECTS_XML; fname = 'sample-cpa-mixed-defects.xml'; }
  else if (key === 'flying4') { xml = SAMPLE_FLYING_4SESSIONS_XML; fname = 'sample-flying-4sessions.xml'; }
  if ($('xmlInput')) $('xmlInput').value = xml;
  runAudit(xml, fname);
}

function clearAllRam() {
  revokeAllBlobUrls();
  state.filename = '';
  state.validation = null;
  state.isDirty = false;
  state.revealSin = false;
  if ($('xmlInput')) $('xmlInput').value = '';
  if ($('xmlFileInput')) $('xmlFileInput').value = '';
  if ($('revealSinToggle')) $('revealSinToggle').checked = false;
  if ($('pdfRevealSinToggle')) $('pdfRevealSinToggle').checked = false;
  renderAuditResult(null);
  builderCtrl.clearAll();
  pdfCtrl.reset();
  pdfCtrl.renderPreview();
  const box = $('auditStatusBanner');
  if (box) { box.className = 'notice notice-ok'; box.textContent = 'RAM Cleared — All student SINs, T2202 XML buffers, form inputs, previews, and Blob URLs have been wiped from browser memory.'; }
}

function syncSinReveal(checked) {
  state.revealSin = Boolean(checked);
  if ($('revealSinToggle')) $('revealSinToggle').checked = state.revealSin;
  if ($('pdfRevealSinToggle')) $('pdfRevealSinToggle').checked = state.revealSin;
  if (state.validation) {
    renderAuditResult(state.validation, {
      revealSin: state.revealSin,
      onSelectPdfSlip: (idx) => { pdfCtrl.selectSlip(idx); activateTab('pdf'); }
    });
    syncAuditExportButtons(state.validation, state.isDirty);
    pdfCtrl.renderPreview();
  }
}

function downloadCleanType(reportType) {
  if (state.isDirty || !state.validation) return;
  const res = splitT2202Xml(state.validation, { mode: 'clean', reportType });
  if (res.ok) {
    triggerDownload(res.xml, `t2202sheet-clean-${reportType}.xml`, 'application/xml;charset=utf-8');
  } else {
    const box = $('auditStatusBanner');
    if (box) { box.className = 'notice notice-err'; box.textContent = `Clean Split (${reportType}) blocked: ${res.error}`; }
  }
}

function wireEvents() {
  $('tabAuditBtn')?.addEventListener('click', () => activateTab('audit'));
  $('tabBuilderBtn')?.addEventListener('click', () => activateTab('builder'));
  $('tabPdfBtn')?.addEventListener('click', () => { activateTab('pdf'); pdfCtrl.renderPreview(); });

  $('validateBtn')?.addEventListener('click', () => runAudit($('xmlInput')?.value || '', state.filename));
  $('xmlInput')?.addEventListener('input', () => {
    state.isDirty = true;
    syncAuditExportButtons(state.validation, true);
    pdfCtrl.renderPreview();
  });

  $('xmlFileInput')?.addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    if ($('xmlInput')) $('xmlInput').value = text;
    runAudit(text, f.name);
  });

  $('sampleSelect')?.addEventListener('change', (ev) => {
    if (ev.target.value) loadBuiltInSample(ev.target.value);
  });
  $('loadSampleBtn')?.addEventListener('click', () => loadBuiltInSample($('sampleSelect')?.value || 'clean'));

  $('dlCleanOXmlBtn')?.addEventListener('click', () => downloadCleanType('O'));
  $('dlCleanAXmlBtn')?.addEventListener('click', () => downloadCleanType('A'));
  $('dlCleanCXmlBtn')?.addEventListener('click', () => downloadCleanType('C'));
  $('dlRejectedXmlBtn')?.addEventListener('click', () => {
    if (state.isDirty || !state.validation) return;
    const res = splitT2202Xml(state.validation, { mode: 'rejected', reportType: 'ALL' });
    if (res.ok) triggerDownload(res.xml, 't2202sheet-rejected.xml', 'application/xml;charset=utf-8');
  });
  $('dlAuditCsvBtn')?.addEventListener('click', () => {
    if (state.isDirty || !state.validation) return;
    const csv = exportT2202AuditCsv(state.validation, { revealSin: state.revealSin });
    triggerDownload(csv, 't2202sheet-audit.csv', 'text/csv;charset=utf-8');
  });

  $('revealSinToggle')?.addEventListener('change', (ev) => syncSinReveal(ev.target.checked));
  $('pdfRevealSinToggle')?.addEventListener('change', (ev) => syncSinReveal(ev.target.checked));
  $('clearRamBtn')?.addEventListener('click', clearAllRam);
}

function bootstrap() {
  initPricingModal();
  builderCtrl.init();
  pdfCtrl.init();
  wireEvents();

  const params = new URLSearchParams(window.location.search);
  const tab = params.get('tab');
  const sample = params.get('sample') || 'clean';
  const validSamples = ['clean', 'cpa_mixed', 'flying4'];
  if ($('sampleSelect') && validSamples.includes(sample)) $('sampleSelect').value = sample;
  loadBuiltInSample(validSamples.includes(sample) ? sample : 'clean');
  if (tab === 'builder' || tab === 'pdf') activateTab(tab);
  else activateTab('audit');
}

bootstrap();
