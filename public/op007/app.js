const STORE_KEY = 'afyra.op007.build01.v1';
const appState = { events: [], selectedId: null, activeTab: 'overview' };
const $ = (selector, root = document) => root.querySelector(selector);
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const nowLocalInput = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const fmt = value => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Not recorded';
const uid = () => (globalThis.crypto?.randomUUID?.() || 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
const selected = () => appState.events.find(event => event.id === appState.selectedId) || null;
const totalLoss = event => event.measurements.reduce((sum, item) => sum + Number(item.value || 0), 0);

// Build 02 alert evaluation is deliberately restricted to synthetic records.
// These are configurable research rules, not a clinically validated protocol implementation.
function evaluateSyntheticAlerts(event) {
  const loss = totalLoss(event);
  const latest = parameter => event.observations
    .filter(item => item.parameter === parameter && Number.isFinite(Number(item.value)))
    .sort((a, b) => new Date(b.measuredAt) - new Date(a.measuredAt))[0] || null;
  const pulse = latest('Pulse rate');
  const systolic = latest('Systolic blood pressure');
  const diastolic = latest('Diastolic blood pressure');
  const abnormal = [];
  if (pulse && Number(pulse.value) > 100) abnormal.push('Pulse rate >100 bpm');
  if (systolic && Number(systolic.value) < 100) abnormal.push('Systolic BP <100 mmHg');
  if (diastolic && Number(diastolic.value) < 60) abnormal.push('Diastolic BP <60 mmHg');
  if (pulse && systolic && Number(systolic.value) > 0 && Number(pulse.value) / Number(systolic.value) > 1) abnormal.push('Shock index >1 (pulse ÷ systolic BP)');
  const rules = [];
  if (loss >= 500) rules.push({ code: 'PPH-LOSS-500', title: 'Synthetic trigger: blood-loss threshold', reason: 'Recorded cumulative blood loss is at least 500 mL.' });
  if (loss >= 300 && abnormal.length) rules.push({ code: 'PPH-LOSS-300-HAEMO', title: 'Synthetic trigger: blood loss plus observation', reason: 'Recorded cumulative blood loss is at least 300 mL and at least one configured haemodynamic observation is outside the reference trigger.' });
  return { loss, abnormal, rules, latest: { pulse, systolic, diastolic } };
}
const addAudit = (event, action, detail) => event.audit.unshift({ id: uid(), action, detail, at: new Date().toISOString() });

function persist() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(appState.events));
    $('#metricStorage').textContent = 'Ready';
    $('#storageDetail').textContent = 'Saved in this browser';
  } catch {
    $('#metricStorage').textContent = 'Unavailable';
    $('#storageDetail').textContent = 'Browser storage failed';
    toast('Could not save. Check browser storage availability.');
  }
}
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    appState.events = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(appState.events)) appState.events = [];
  } catch {
    appState.events = [];
    toast('Saved data could not be read. A fresh local session has started.');
  }
  if (!appState.selectedId && appState.events.length) appState.selectedId = appState.events[0].id;
}
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2800);
}
function createEvent({ wardCode = 'SIM-MATERNITY', startedAt = nowLocalInput() } = {}) {
  const code = 'SIM-PPH-' + new Date().toISOString().replace(/[-:TZ.]/g, '').slice(2, 12) + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
  const event = {
    id: uid(), code, facilityCode: 'SIM-FACILITY-01', wardCode: wardCode.trim() || 'SIM-MATERNITY',
    startedAt: new Date(startedAt).toISOString(), createdAt: new Date().toISOString(), status: 'Open',
    measurements: [], observations: [], workflow: [], readiness: [
      { id: 'kit', label: 'PPH response kit', status: 'Not checked', checkedAt: null },
      { id: 'drape', label: 'Calibrated collection drape', status: 'Not checked', checkedAt: null },
      { id: 'txa', label: 'Tranexamic acid stock', status: 'Not checked', checkedAt: null },
      { id: 'uterotonic', label: 'Uterotonic stock', status: 'Not checked', checkedAt: null }
    ], audit: [], protocolRef: 'Not configured — clinical review required'
  };
  addAudit(event, 'Event created', 'Synthetic event record created in this browser.');
  appState.events.unshift(event);
  appState.selectedId = event.id;
  appState.activeTab = 'overview';
  persist();
  render();
}
function loadDemo() {
  if (appState.events.some(e => e.code === 'SIM-PPH-DEMO-001')) {
    appState.selectedId = appState.events.find(e => e.code === 'SIM-PPH-DEMO-001').id;
    render();
    toast('Demo scenario already exists.');
    return;
  }
  const start = new Date();
  start.setHours(start.getHours() - 1);
  const event = {
    id: uid(), code: 'SIM-PPH-DEMO-001', facilityCode: 'SIM-FACILITY-01', wardCode: 'SIM-MATERNITY',
    startedAt: start.toISOString(), createdAt: new Date().toISOString(), status: 'Open',
    measurements: [
      { id: uid(), value: 120, unit: 'mL', method: 'Calibrated drape', measuredAt: new Date(start.getTime() + 10 * 60000).toISOString(), enteredAt: new Date(start.getTime() + 11 * 60000).toISOString(), source: 'Synthetic demo entry' },
      { id: uid(), value: 85, unit: 'mL', method: 'Calibrated drape', measuredAt: new Date(start.getTime() + 25 * 60000).toISOString(), enteredAt: new Date(start.getTime() + 26 * 60000).toISOString(), source: 'Synthetic demo entry' },
      { id: uid(), value: 60, unit: 'mL', method: 'Gravimetric', measuredAt: new Date(start.getTime() + 40 * 60000).toISOString(), enteredAt: new Date(start.getTime() + 41 * 60000).toISOString(), source: 'Synthetic demo entry' }
    ],
    observations: [
      { id: uid(), parameter: 'Pulse rate', value: '96', unit: 'bpm', measuredAt: new Date(start.getTime() + 20 * 60000).toISOString(), enteredAt: new Date(start.getTime() + 21 * 60000).toISOString() }
    ],
    workflow: [
      { id: uid(), item: 'Measurement documentation reviewed', status: 'Documented', at: new Date(start.getTime() + 28 * 60000).toISOString(), note: 'Synthetic example only.' },
      { id: uid(), item: 'Clinical review recorded', status: 'Documented', at: new Date(start.getTime() + 35 * 60000).toISOString(), note: 'Synthetic example only.' }
    ],
    readiness: [
      { id: 'kit', label: 'PPH response kit', status: 'Available', checkedAt: new Date(start.getTime() + 5 * 60000).toISOString() },
      { id: 'drape', label: 'Calibrated collection drape', status: 'Available', checkedAt: new Date(start.getTime() + 5 * 60000).toISOString() },
      { id: 'txa', label: 'Tranexamic acid stock', status: 'Not checked', checkedAt: null },
      { id: 'uterotonic', label: 'Uterotonic stock', status: 'Not checked', checkedAt: null }
    ], audit: [], protocolRef: 'Not configured — clinical review required'
  };
  addAudit(event, 'Demo scenario loaded', 'All values are synthetic and do not represent a real patient or clinical case.');
  appState.events.unshift(event);
  appState.selectedId = event.id;
  appState.activeTab = 'overview';
  persist();
  render();
  toast('Synthetic demo scenario loaded.');
}
function renderMetrics() {
  $('#metricEvents').textContent = appState.events.length;
  $('#metricActive').textContent = appState.events.filter(e => e.status !== 'Closed').length;
  $('#metricMeasurements').textContent = appState.events.reduce((sum, e) => sum + e.measurements.length, 0);
}
function renderList() {
  const root = $('#eventList');
  if (!appState.events.length) {
    root.innerHTML = '<div class="empty-list">No simulated events yet. Create one or load the demo scenario.</div>';
    return;
  }
  root.innerHTML = appState.events.map(event => `
    <button class="event-item ${event.id === appState.selectedId ? 'selected' : ''}" data-event-id="${escapeHtml(event.id)}">
      <span class="event-item-top"><strong>${escapeHtml(event.code)}</strong><span class="mini-status ${event.status === 'Closed' ? 'closed' : ''}">${escapeHtml(event.status)}</span></span>
      <span class="event-item-meta">${escapeHtml(fmt(event.startedAt))}</span>
      <span class="event-item-meta">${event.measurements.length} measurement(s) · ${Math.round(totalLoss(event))} mL recorded</span>
    </button>`).join('');
  root.querySelectorAll('[data-event-id]').forEach(button => button.addEventListener('click', () => {
    appState.selectedId = button.dataset.eventId;
    appState.activeTab = 'overview';
    render();
  }));
}
function renderRecord() {
  const root = $('#recordPanel');
  const event = selected();
  if (!event) {
    root.innerHTML = '<div class="empty-state"><div class="empty-symbol">＋</div><h2>Start with a simulated event</h2><p>Create a synthetic record to explore the event workflow. No patient information is required or permitted.</p><button class="primary-btn" id="emptyCreateBtn">Create simulated event</button></div>';
    $('#emptyCreateBtn')?.addEventListener('click', openEventDialog);
    return;
  }
  const tabs = [['overview','Overview'],['measurements','Blood-loss log'],['observations','Observations'],['alerts','Alerts · simulation'],['workflow','Workflow log'],['readiness','Readiness'],['audit','Audit trail']];
  root.innerHTML = `
    <div class="record-head">
      <div><div class="record-eyebrow">SIMULATED EVENT / ${escapeHtml(event.code)}</div><h2>${escapeHtml(event.code)}</h2><div class="record-meta"><span>Facility: ${escapeHtml(event.facilityCode)}</span><span>Ward: ${escapeHtml(event.wardCode)}</span><span>Started: ${escapeHtml(fmt(event.startedAt))}</span></div></div>
      <div class="record-actions"><span class="record-status ${event.status === 'Closed' ? 'closed' : ''}">${escapeHtml(event.status)}</span><button class="secondary-btn small-btn" id="closeEventBtn">${event.status === 'Closed' ? 'Reopen record' : 'Close record'}</button></div>
    </div>
    <nav class="tabs" aria-label="Event record sections">${tabs.map(([id,label]) => `<button class="tab ${appState.activeTab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`).join('')}</nav>
    <div class="tab-content" id="tabContent">${tabContent(event)}</div>`;
  root.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    appState.activeTab = button.dataset.tab;
    renderRecord();
  }));
  $('#closeEventBtn').addEventListener('click', () => {
    event.status = event.status === 'Closed' ? 'Open' : 'Closed';
    addAudit(event, event.status === 'Closed' ? 'Record closed' : 'Record reopened', 'Record status changed by local prototype user.');
    persist(); render();
  });
  bindTabActions(event);
  if (event.status === 'Closed') {
    root.querySelectorAll('#tabContent input, #tabContent select, #tabContent button[type="submit"], #tabContent [data-remove-measurement], #tabContent [data-remove-observation]').forEach(control => { control.disabled = true; });
  }
}
function tabContent(event) {
  if (appState.activeTab === 'overview') return `
    <div class="summary-grid">
      <article class="summary-card"><span>CUMULATIVE BLOOD LOSS</span><strong>${totalLoss(event).toLocaleString()} <small>mL</small></strong><p>Arithmetic sum of recorded entries only.</p></article>
      <article class="summary-card"><span>MEASUREMENTS</span><strong>${event.measurements.length}</strong><p>Individual entries retained in the log.</p></article>
      <article class="summary-card"><span>OBSERVATIONS</span><strong>${event.observations.length}</strong><p>Manually entered synthetic values.</p></article>
      <article class="summary-card"><span>READINESS CHECKS</span><strong>${event.readiness.filter(x => x.status !== 'Not checked').length}/${event.readiness.length}</strong><p>Availability documentation only.</p></article>
    </div>
    <div class="content-grid">
      <section class="content-card"><div class="card-heading"><div><span class="eyebrow">EVENT SUMMARY</span><h3>Record details</h3></div><span class="pill">Synthetic</span></div><dl class="detail-list"><div><dt>Event code</dt><dd>${escapeHtml(event.code)}</dd></div><div><dt>Facility code</dt><dd>${escapeHtml(event.facilityCode)}</dd></div><div><dt>Ward code</dt><dd>${escapeHtml(event.wardCode)}</dd></div><div><dt>Started</dt><dd>${escapeHtml(fmt(event.startedAt))}</dd></div><div><dt>Created</dt><dd>${escapeHtml(fmt(event.createdAt))}</dd></div><div><dt>Protocol reference</dt><dd>${escapeHtml(event.protocolRef)}</dd></div></dl></section>
      <section class="content-card"><div class="card-heading"><div><span class="eyebrow">RECENT ACTIVITY</span><h3>Latest record changes</h3></div><button class="text-btn" data-goto="audit">View audit →</button></div>${event.audit.slice(0,4).map(a => `<div class="activity-row"><span class="activity-dot"></span><div><strong>${escapeHtml(a.action)}</strong><p>${escapeHtml(a.detail)}</p><small>${escapeHtml(fmt(a.at))}</small></div></div>`).join('') || '<p class="muted">No activity recorded.</p>'}</section>
    </div>
    <div class="calculation-note"><strong>Calculation note:</strong> cumulative blood loss is the sum of entered values. The prototype does not apply thresholds, interpret results or generate clinical alerts.</div>`;
  if (appState.activeTab === 'measurements') return `
    <div class="tab-intro"><div><span class="eyebrow">MEASUREMENT RECORD</span><h3>Blood-loss entries</h3><p>Record a measured quantity, method and measurement time. The total is arithmetic only.</p></div><div class="total-chip"><span>Current total</span><strong>${totalLoss(event).toLocaleString()} mL</strong></div></div>
    <form class="entry-form" id="measurementForm">
      <label>Measured volume (mL)<input name="value" type="number" min="0.1" max="100000" step="0.1" placeholder="e.g. 120" required /></label>
      <label>Measurement method<select name="method" required><option value="">Select method</option><option>Calibrated drape</option><option>Gravimetric</option><option>Other documented method</option></select></label>
      <label>Measurement time<input name="measuredAt" type="datetime-local" value="${nowLocalInput()}" required /></label>
      <label>Source note<select name="source"><option>Synthetic demo entry</option><option>Simulated manual entry</option><option>Simulated device interface</option></select></label>
      <div class="form-end"><span>Entry timestamp is captured automatically.</span><button class="primary-btn" type="submit">＋ Add measurement</button></div>
    </form>
    <div class="table-wrap"><table><thead><tr><th>Measurement time</th><th>Method</th><th>Volume</th><th>Entered at</th><th></th></tr></thead><tbody>${event.measurements.length ? event.measurements.map(m => `<tr><td>${escapeHtml(fmt(m.measuredAt))}</td><td>${escapeHtml(m.method)}</td><td><strong>${Number(m.value).toLocaleString()} mL</strong></td><td>${escapeHtml(fmt(m.enteredAt))}</td><td><button class="row-remove" data-remove-measurement="${escapeHtml(m.id)}" aria-label="Remove measurement">×</button></td></tr>`).join('') : '<tr><td colspan="5" class="empty-cell">No measurements recorded.</td></tr>'}</tbody></table></div>
    <div class="calculation-note">No clinical threshold is configured. Do not use this total to make patient-care decisions.</div>`;
  if (appState.activeTab === 'observations') return `
    <div class="tab-intro"><div><span class="eyebrow">OBSERVATION RECORD</span><h3>Manually entered observations</h3><p>For synthetic testing of data capture and timestamps only. No interpretation is performed.</p></div></div>
    <form class="entry-form" id="observationForm">
      <label>Parameter<select name="parameter" required><option value="">Select parameter</option><option>Pulse rate</option><option>Systolic blood pressure</option><option>Diastolic blood pressure</option><option>Respiratory rate</option><option>Temperature</option><option>Oxygen saturation</option><option>Other</option></select></label>
      <label>Value<input name="value" type="number" step="any" required placeholder="Enter synthetic value" /></label>
      <label>Unit<input name="unit" maxlength="12" required placeholder="e.g. bpm, mmHg, °C" /></label>
      <label>Measurement time<input name="measuredAt" type="datetime-local" value="${nowLocalInput()}" required /></label>
      <div class="form-end"><span>Values are displayed as entered.</span><button class="primary-btn" type="submit">＋ Add observation</button></div>
    </form>
    <div class="table-wrap"><table><thead><tr><th>Parameter</th><th>Value</th><th>Measurement time</th><th>Entered at</th><th></th></tr></thead><tbody>${event.observations.length ? event.observations.map(o => `<tr><td>${escapeHtml(o.parameter)}</td><td><strong>${escapeHtml(o.value)} ${escapeHtml(o.unit)}</strong></td><td>${escapeHtml(fmt(o.measuredAt))}</td><td>${escapeHtml(fmt(o.enteredAt))}</td><td><button class="row-remove" data-remove-observation="${escapeHtml(o.id)}" aria-label="Remove observation">×</button></td></tr>`).join('') : '<tr><td colspan="5" class="empty-cell">No observations recorded.</td></tr>'}</tbody></table></div>`;
  if (appState.activeTab === 'alerts') {
    const result = evaluateSyntheticAlerts(event);
    return `
      <div class="tab-intro"><div><span class="eyebrow">RULE ENGINE / SYNTHETIC TEST MODE</span><h3>Clinical alert simulation</h3><p>Rules are evaluated against this event's synthetic measurements and manually entered observations only.</p></div><span class="pill">SIMULATION ONLY</span></div>
      <div class="prototype-notice"><span class="notice-icon">!</span><p><strong>Not for clinical use.</strong> These provisional trigger rules are not a validated clinical decision-support device. No patient-care use, diagnosis, treatment recommendation or escalation instruction is provided. Live alerts remain disabled pending formal clinical approval, regulatory assessment and governed release.</p></div>
      <div class="summary-grid"><article class="summary-card"><span>CUMULATIVE RECORDED LOSS</span><strong>${result.loss.toLocaleString()} <small>mL</small></strong><p>Arithmetic sum of entered synthetic values.</p></article><article class="summary-card"><span>OBSERVATION TRIGGERS</span><strong>${result.abnormal.length}</strong><p>Configured comparisons met by latest entered values.</p></article></div>
      <section class="content-card"><div class="card-heading"><div><span class="eyebrow">EVALUATION OUTPUT</span><h3>${result.rules.length ? 'Synthetic rule trigger(s)' : 'No configured trigger met'}</h3></div><span class="pill">${result.rules.length} trigger(s)</span></div>
      ${result.rules.length ? result.rules.map(rule => `<div class="activity-row"><span class="activity-dot"></span><div><strong>${escapeHtml(rule.title)}</strong><p>${escapeHtml(rule.reason)}</p><small>Rule ID: ${escapeHtml(rule.code)}</small></div></div>`).join('') : '<p class="muted">No rule condition is met by the currently entered synthetic data. This does not indicate clinical safety or absence of risk.</p>'}
      </section>
      <section class="content-card"><div class="card-heading"><div><span class="eyebrow">OBSERVATION COMPARISON</span><h3>Latest available entries</h3></div></div><dl class="detail-list"><div><dt>Pulse rate</dt><dd>${result.latest.pulse ? escapeHtml(result.latest.pulse.value + ' ' + result.latest.pulse.unit) : 'Not entered'}</dd></div><div><dt>Systolic BP</dt><dd>${result.latest.systolic ? escapeHtml(result.latest.systolic.value + ' ' + result.latest.systolic.unit) : 'Not entered'}</dd></div><div><dt>Diastolic BP</dt><dd>${result.latest.diastolic ? escapeHtml(result.latest.diastolic.value + ' ' + result.latest.diastolic.unit) : 'Not entered'}</dd></div><div><dt>Configured comparison</dt><dd>${result.abnormal.length ? escapeHtml(result.abnormal.join('; ')) : 'No configured comparison met or insufficient entries'}</dd></div></dl></section>
      <div class="calculation-note"><strong>Reference basis for synthetic evaluation:</strong> WHO consolidated PPH guideline (2025) and Kenya Ministry of Health Basic Obstetric Protocols (2026). Rule version: OP007-PPH-SIM-0.1. This is a preliminary software translation; it requires clinical review before any clinical deployment. Missing or stale observations are not treated as normal.</div>`;
  }
  if (appState.activeTab === 'workflow') return `
    <div class="tab-intro"><div><span class="eyebrow">DOCUMENTATION TIMELINE</span><h3>Workflow log</h3><p>Record that a documentation or review activity was completed. This is not a clinical checklist or instruction.</p></div></div>
    <form class="entry-form workflow-form" id="workflowForm">
      <label>Documentation item<select name="item" required><option value="">Select item</option><option>Measurement documentation reviewed</option><option>Clinical review recorded</option><option>Response documentation updated</option><option>Shift handover documented</option><option>Event record reviewed</option><option>Other administrative note</option></select></label>
      <label>Record status<select name="status" required><option>Documented</option><option>Not documented</option><option>Not applicable</option></select></label>
      <label class="wide-field">Administrative note (no patient details)<input name="note" maxlength="160" placeholder="Optional synthetic note" /></label>
      <div class="form-end"><span>Timestamp captured when saved.</span><button class="primary-btn" type="submit">＋ Add log entry</button></div>
    </form>
    <div class="timeline">${event.workflow.length ? event.workflow.map(w => `<article class="timeline-item"><span class="timeline-mark"></span><div><div class="timeline-top"><strong>${escapeHtml(w.item)}</strong><span class="pill">${escapeHtml(w.status)}</span></div><p>${escapeHtml(w.note || 'No note supplied.')}</p><small>${escapeHtml(fmt(w.at))}</small></div></article>`).join('') : '<p class="muted">No workflow documentation entries yet.</p>'}</div>`;
  if (appState.activeTab === 'readiness') return `
    <div class="tab-intro"><div><span class="eyebrow">FACILITY READINESS</span><h3>Availability checks</h3><p>Capture simulated stock/readiness status. This is not an inventory, ordering or treatment recommendation tool.</p></div></div>
    <div class="readiness-list">${event.readiness.map(item => `<div class="readiness-row"><div><strong>${escapeHtml(item.label)}</strong><small>Last checked: ${escapeHtml(fmt(item.checkedAt))}</small></div><select data-readiness="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.label)} availability"><option ${item.status === 'Not checked' ? 'selected' : ''}>Not checked</option><option ${item.status === 'Available' ? 'selected' : ''}>Available</option><option ${item.status === 'Low' ? 'selected' : ''}>Low</option><option ${item.status === 'Unavailable' ? 'selected' : ''}>Unavailable</option></select></div>`).join('')}</div>
    <div class="calculation-note">Availability status is a manually entered simulation. It does not confirm physical stock or clinical suitability.</div>`;
  return `
    <div class="tab-intro"><div><span class="eyebrow">TRACEABILITY</span><h3>Audit trail</h3><p>Local record of changes made in this browser session and saved to browser storage.</p></div><button class="secondary-btn small-btn" id="exportEventBtn">Export event JSON</button></div>
    <div class="timeline audit-timeline">${event.audit.length ? event.audit.map(a => `<article class="timeline-item"><span class="timeline-mark"></span><div><div class="timeline-top"><strong>${escapeHtml(a.action)}</strong><small>${escapeHtml(fmt(a.at))}</small></div><p>${escapeHtml(a.detail)}</p></div></article>`).join('') : '<p class="muted">No audit entries.</p>'}</div>
    <div class="calculation-note">This is a browser-local demonstration audit log, not a tamper-proof or legally compliant clinical audit trail.</div>`;
}
function bindTabActions(event) {
  $('#tabContent').querySelectorAll('[data-goto]').forEach(button => button.addEventListener('click', () => { appState.activeTab = button.dataset.goto; renderRecord(); }));
  $('#measurementForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = Number(form.get('value'));
    if (!Number.isFinite(value) || value <= 0) return toast('Enter a valid positive volume.');
    event.measurements.push({ id: uid(), value, unit: 'mL', method: String(form.get('method')), measuredAt: new Date(String(form.get('measuredAt'))).toISOString(), enteredAt: new Date().toISOString(), source: String(form.get('source')) });
    addAudit(event, 'Blood-loss measurement added', String(value) + ' mL entered using ' + String(form.get('method')) + '.');
    persist(); render(); appState.activeTab = 'measurements'; renderRecord(); toast('Measurement recorded locally.');
  });
  $('#observationForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    event.observations.push({ id: uid(), parameter: String(form.get('parameter')), value: String(form.get('value')), unit: String(form.get('unit')).trim(), measuredAt: new Date(String(form.get('measuredAt'))).toISOString(), enteredAt: new Date().toISOString() });
    addAudit(event, 'Observation added', String(form.get('parameter')) + ' observation entered.');
    persist(); render(); appState.activeTab = 'observations'; renderRecord(); toast('Observation recorded locally.');
  });
  $('#workflowForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const item = String(form.get('item'));
    const status = String(form.get('status'));
    const note = String(form.get('note') || '').trim();
    event.workflow.unshift({ id: uid(), item, status, note, at: new Date().toISOString() });
    addAudit(event, 'Workflow documentation updated', item + ': ' + status + '.');
    persist(); render(); appState.activeTab = 'workflow'; renderRecord(); toast('Workflow entry recorded.');
  });
  $('#tabContent').querySelectorAll('[data-readiness]').forEach(select => select.addEventListener('change', () => {
    const item = event.readiness.find(x => x.id === select.dataset.readiness);
    if (!item) return;
    item.status = select.value; item.checkedAt = new Date().toISOString();
    addAudit(event, 'Readiness status updated', item.label + ': ' + item.status + '.');
    persist(); render();
    appState.activeTab = 'readiness'; renderRecord();
  }));
  $('#tabContent').querySelectorAll('[data-remove-measurement]').forEach(button => button.addEventListener('click', () => {
    const item = event.measurements.find(x => x.id === button.dataset.removeMeasurement);
    if (!item || !confirm('Remove this synthetic measurement entry? The change will be added to the audit trail.')) return;
    event.measurements = event.measurements.filter(x => x.id !== item.id);
    addAudit(event, 'Measurement removed', 'A synthetic measurement entry was removed by the local prototype user.');
    persist(); render(); appState.activeTab = 'measurements'; renderRecord();
  }));
  $('#tabContent').querySelectorAll('[data-remove-observation]').forEach(button => button.addEventListener('click', () => {
    const item = event.observations.find(x => x.id === button.dataset.removeObservation);
    if (!item || !confirm('Remove this synthetic observation entry?')) return;
    event.observations = event.observations.filter(x => x.id !== item.id);
    addAudit(event, 'Observation removed', 'A synthetic observation entry was removed.');
    persist(); render(); appState.activeTab = 'observations'; renderRecord();
  }));
  $('#exportEventBtn')?.addEventListener('click', () => downloadJson(event, event.code + '.json'));
}
function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.click();
  URL.revokeObjectURL(url);
}
function openEventDialog() {
  $('#eventForm').elements.startedAt.value = nowLocalInput();
  $('#eventDialog').showModal();
}
function render() {
  renderMetrics(); renderList(); renderRecord();
}
$('#newEventBtn').addEventListener('click', openEventDialog);
$('#emptyCreateBtn')?.addEventListener('click', openEventDialog);
$('#closeEventDialog').addEventListener('click', () => $('#eventDialog').close());
$('#cancelEvent').addEventListener('click', () => $('#eventDialog').close());
$('#eventForm').addEventListener('submit', e => {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  createEvent({ wardCode: String(form.get('wardCode')), startedAt: String(form.get('startedAt')) });
  $('#eventDialog').close();
});
$('#loadDemoBtn').addEventListener('click', loadDemo);
$('#exportAllBtn').addEventListener('click', () => {
  if (!appState.events.length) return toast('There are no synthetic records to export.');
  downloadJson({ exportedAt: new Date().toISOString(), prototype: 'AFYRA OP-007 Build 01', dataType: 'synthetic demonstration data', events: appState.events }, 'afyra-op007-synthetic-records.json');
});
$('#clearAllBtn').addEventListener('click', () => {
  if (!confirm('Clear all OP-007 prototype records stored in this browser? This cannot be undone.')) return;
  appState.events = []; appState.selectedId = null; appState.activeTab = 'overview';
  persist(); render(); toast('Browser-local prototype data cleared.');
});
load();
render();
