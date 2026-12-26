// Tab 1 (CRA T619 + T2202 XML Auditor & Clean O/A/C Splitter) renderer & dirty-lock controller.

import { $, el, clearNode } from './dom-utils.mjs';
import { formatCad, maskSin } from './cents.mjs';

export function syncAuditExportButtons(validation, isDirty) {
  const cleanOBtn = $('dlCleanOXmlBtn');
  const cleanABtn = $('dlCleanAXmlBtn');
  const cleanCBtn = $('dlCleanCXmlBtn');
  const rejBtn = $('dlRejectedXmlBtn');
  const csvBtn = $('dlAuditCsvBtn');
  const pdfSingleBtn = $('dlSinglePdfBtn');
  const pdfBatchBtn = $('dlBatchPdfBtn');
  const dirtyBanner = $('auditDirtyNotice');

  if (dirtyBanner) dirtyBanner.hidden = !isDirty;
  const locked = Boolean(isDirty || !validation);
  const hasEnvelope = Boolean(validation?.t619 && validation?.summary);
  const canCleanSplit = Boolean(!locked && hasEnvelope && !validation?.hasFatalEnvelopeError);
  const cleanByType = (code) => (validation?.cleanSlips || []).filter((s) => s.reportType === code).length;

  if (cleanOBtn) cleanOBtn.disabled = !canCleanSplit || cleanByType('O') === 0;
  if (cleanABtn) cleanABtn.disabled = !canCleanSplit || cleanByType('A') === 0;
  if (cleanCBtn) cleanCBtn.disabled = !canCleanSplit || cleanByType('C') === 0;
  if (rejBtn) rejBtn.disabled = locked || !hasEnvelope || (validation?.rejectedSlips?.length || 0) === 0;
  if (csvBtn) csvBtn.disabled = locked || (validation?.slips?.length || 0) === 0;
  if (pdfSingleBtn) pdfSingleBtn.disabled = locked || (validation?.slips?.length || 0) === 0;
  if (pdfBatchBtn) pdfBatchBtn.disabled = locked || (validation?.slips?.length || 0) === 0;
}

function renderKpis(v) {
  const host = $('auditKpis');
  if (!host) return;
  clearNode(host);
  const items = [
    ['T2202 Slips', String(v.slips.length)],
    ['Clean / Rejected', `${v.cleanSlips.length} / ${v.rejectedSlips.length}`],
    ['Errors / Warnings', `${v.totalErrors} / ${v.totalWarnings}`],
    ['Total Tuition (BigInt)', formatCad(v.computedTotalTuitionCents)],
    ['Empty Tags / Size', `${v.emptyTagCount} / ${(v.byteSize / 1024).toFixed(1)} KB`]
  ];
  for (const [label, val] of items) {
    host.appendChild(el('div', { className: 'kpi' }, [
      el('div', { className: 'kpi-label', textContent: label }),
      el('div', { className: 'kpi-val', textContent: val })
    ]));
  }
}

function jumpToXmlLine(lineNum) {
  const ta = $('xmlInput');
  const strip = $('rawXmlStrip');
  if (!ta) return;
  const lines = ta.value.split('\n');
  const idx = Math.max(0, Math.min(lines.length - 1, (lineNum || 1) - 1));
  if (strip) {
    strip.hidden = false;
    const start = Math.max(0, idx - 1);
    const end = Math.min(lines.length, idx + 3);
    strip.textContent = lines.slice(start, end).map((ln, i) => `${String(start + i + 1).padStart(4, ' ')} | ${ln}`).join('\n');
  }
  let pos = 0;
  for (let i = 0; i < idx; i += 1) pos += lines[i].length + 1;
  ta.focus();
  ta.setSelectionRange(pos, pos + (lines[idx]?.length || 0));
}

export function renderAuditResult(validation, { revealSin = false, onSelectPdfSlip } = {}) {
  const statusBox = $('auditStatusBanner');
  const issuesBody = $('issuesTableBody');
  const slipsBody = $('slipsTableBody');
  const strip = $('rawXmlStrip');
  if (strip) { strip.hidden = true; strip.textContent = ''; }

  if (!validation) {
    if (statusBox) { statusBox.className = 'notice'; statusBox.textContent = 'Load a sample or paste a CRA T619 + T2202 XML file and click Validate XML.'; }
    clearNode($('auditKpis'));
    clearNode(issuesBody);
    clearNode(slipsBody);
    syncAuditExportButtons(null, false);
    return;
  }

  renderKpis(validation);
  if (statusBox) {
    const cpaNote = validation.isThirdPartyTransmitter ? ' · Third-Party CPA T619 detected (permitted).' : '';
    if (validation.pass) {
      statusBox.className = 'notice notice-ok';
      statusBox.textContent = `PASS — ${validation.cleanSlips.length} clean T2202 slip(s) validated against CRA XSD rules (${validation.totalWarnings} warning(s), 0 empty tags)${cpaNote}`;
    } else if (!validation.hasFatalEnvelopeError && validation.cleanSlips.length > 0 && validation.t619 && validation.summary) {
      statusBox.className = 'notice notice-warn';
      statusBox.textContent = `PARTIAL — ${validation.cleanSlips.length} CLEAN and ${validation.rejectedSlips.length} REJECTED slip(s) (${validation.totalErrors} error(s)). Export Clean O/A/C XML to isolate CRA-ready records with 0 empty tags.${cpaNote}`;
    } else if (validation.hasFatalEnvelopeError) {
      const fatalCnt = validation.fatalBatchErrors?.length || 1;
      statusBox.className = 'notice notice-err';
      statusBox.textContent = `BLOCKED — ${fatalCnt} fatal envelope/structure error(s) (${validation.totalErrors} total error(s)). Clean O/A/C XML export is disabled until envelope and structure defects are fixed.`;
    } else {
      statusBox.className = 'notice notice-err';
      statusBox.textContent = `BLOCKED — 0 CLEAN slips (${validation.totalErrors} blocking error(s)). Fix issues below before exporting.`;
    }
  }

  clearNode(issuesBody);
  if (validation.allIssues.length === 0) {
    issuesBody.appendChild(el('tr', {}, [
      el('td', { colspan: '5', className: 'status-ok', textContent: '0 errors and 0 warnings detected across T619, T2202Summary, and all T2202Slip records.' })
    ]));
  } else {
    for (const iss of validation.allIssues) {
      const sevClass = iss.severity === 'error' ? 'sev-err' : (iss.severity === 'warning' ? 'sev-warn' : 'sev-info');
      const tr = el('tr', { className: 'issue-row', title: 'Click to inspect XML line' }, [
        el('td', { 'data-label': 'Severity', className: sevClass, textContent: iss.severity.toUpperCase() }),
        el('td', { 'data-label': 'Slip #', className: 'mono', textContent: iss.slipIndex ? `#${iss.slipIndex}` : 'Batch' }),
        el('td', { 'data-label': 'Block', className: 'mono', textContent: `${iss.block} (L${iss.line || 1})` }),
        el('td', { 'data-label': 'Code', className: 'mono', textContent: iss.code }),
        el('td', { 'data-label': 'Detail', textContent: iss.message })
      ]);
      tr.addEventListener('click', () => jumpToXmlLine(iss.line));
      issuesBody.appendChild(tr);
    }
  }

  clearNode(slipsBody);
  for (const s of validation.slips) {
    const viewBtn = el('button', { type: 'button', className: 'btn', textContent: 'Preview PDF' });
    viewBtn.addEventListener('click', () => { if (onSelectPdfSlip) onSelectPdfSlip(s.index - 1); });
    const tuitionCents = s.reportedTuitionCents ?? s.computedTuitionCents;
    slipsBody.appendChild(el('tr', {}, [
      el('td', { 'data-label': 'Slip #', className: 'mono', textContent: `#${s.index} (${s.reportType || '-'})` }),
      el('td', { 'data-label': 'Status', className: s.audit.pass ? 'status-ok' : 'status-err', textContent: s.audit.pass ? 'CLEAN' : `REJECTED (${s.audit.errorCount})` }),
      el('td', { 'data-label': 'Student', textContent: s.studentName.fullName }),
      el('td', { 'data-label': 'SIN', className: 'mono', textContent: maskSin(s.sin, revealSin) }),
      el('td', { 'data-label': 'Sessions / Mo', className: 'mono', textContent: `${s.parsedSessions.length}s · PT:${s.reportedPt ?? '-'} FT:${s.reportedFt ?? '-'}` }),
      el('td', { 'data-label': 'Tuition (CAD)', className: 'num', textContent: tuitionCents !== null ? formatCad(tuitionCents) : 'INVALID' }),
      el('td', { 'data-label': 'School Type', className: 'mono', textContent: s.schoolTypeCode || '-' }),
      el('td', { 'data-label': 'Action' }, [viewBtn])
    ]));
  }

  syncAuditExportButtons(validation, false);
}
