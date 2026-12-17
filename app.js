const API_URL = 'https://script.google.com/macros/s/AKfycbzvkpdd8Fr4gfvs5NJOMFzEgLp8Iy2TOr-VblXwo2wMj5troai53QanPHpOVZkQMNow1Q/exec';

const state = {
  manpower: [],
  units: [],
  routes: [],
  fleetSettings: [],
  supportSettings: [],
  supportDraft: []
};

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const el = {
  opDate: document.getElementById('opDate'),
  opDay: document.getElementById('opDay'),
  opShift: document.getElementById('opShift'),
  opDispatcher: document.getElementById('opDispatcher'),
  syncStatus: document.getElementById('syncStatus'),
  refreshBtn: document.getElementById('refreshBtn'),
  printBtn: document.getElementById('printBtn'),
  alertBanner: document.getElementById('alertBanner'),
  metaFleetLabel: document.getElementById('metaFleetLabel'),
  metaSupportLabel: document.getElementById('metaSupportLabel'),

  kpiFleetBlocks: document.getElementById('kpiFleetBlocks'),
  kpiFleetSub: document.getElementById('kpiFleetSub'),
  kpiHaulingUnits: document.getElementById('kpiHaulingUnits'),
  kpiHaulingSub: document.getElementById('kpiHaulingSub'),
  kpiSupportUnits: document.getElementById('kpiSupportUnits'),
  kpiSupportSub: document.getElementById('kpiSupportSub'),
  kpiMasterSummary: document.getElementById('kpiMasterSummary'),

  fleetBuilderForm: document.getElementById('fleetBuilderForm'),
  fleetSlotSelect: document.getElementById('fleetSlotSelect'),
  fleetMaterial: document.getElementById('fleetMaterial'),
  routeSelect: document.getElementById('routeSelect'),
  frontPitInput: document.getElementById('frontPitInput'),
  captainPtInput: document.getElementById('captainPtInput'),
  excaUnitSelect: document.getElementById('excaUnitSelect'),
  excaOpSelect: document.getElementById('excaOpSelect'),
  truckKmInput: document.getElementById('truckKmInput'),
  truckPickerList: document.getElementById('truckPickerList'),
  saveFleetBtn: document.getElementById('saveFleetBtn'),
  clearFleetBtn: document.getElementById('clearFleetBtn'),
  fleetGridContainer: document.getElementById('fleetGridContainer'),
  routeValidationBody: document.getElementById('routeValidationBody'),

  supportForm: document.getElementById('supportForm'),
  supportCategory: document.getElementById('supportCategory'),
  supportUnitSelect: document.getElementById('supportUnitSelect'),
  supportOpSelect: document.getElementById('supportOpSelect'),
  supportLastPos: document.getElementById('supportLastPos'),
  supportKet: document.getElementById('supportKet'),
  supportDraftBody: document.getElementById('supportDraftBody'),
  saveSupportBtn: document.getElementById('saveSupportBtn'),
  supportRouteBody: document.getElementById('supportRouteBody')
};

function notify(msg, type = 'success') {
  el.alertBanner.textContent = msg;
  el.alertBanner.className = `alert ${type}`;
}

function hideNotify() {
  el.alertBanner.className = 'alert hidden';
  el.alertBanner.textContent = '';
}

function setStatus(text, ok = false) {
  el.syncStatus.textContent = text;
  el.syncStatus.className = ok ? 'status-pill ok' : 'status-pill';
}

function todayStr() {
  const now = new Date();
  const off = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - off).toISOString().slice(0, 10);
}

function syncDayAndLabels() {
  const dateVal = el.opDate.value || todayStr();
  const dt = new Date(`${dateVal}T00:00:00`);
  el.opDay.value = Number.isNaN(dt.getTime()) ? '' : HARI_ID[dt.getDay()];
  const infoText = `${el.opDay.value}, ${dateVal} | SHIFT: ${el.opShift.value}`;
  el.metaFleetLabel.textContent = infoText;
  el.metaSupportLabel.textContent = infoText;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function getActiveShiftAllocations() {
  const d = el.opDate.value;
  const s = el.opShift.value;
  const usedUnits = new Set();
  const usedOperators = new Set();

  state.fleetSettings
    .filter((f) => String(f.date || '').slice(0, 10) === d && String(f.shift) === s && String(f.status || 'ACTIVE').toUpperCase() === 'ACTIVE')
    .forEach((f) => {
      if (f.excavator_code) usedUnits.add(String(f.excavator_code).trim());
      if (f.excavator_operator) usedOperators.add(String(f.excavator_operator).trim());
      parseJsonArray(f.trucks_json).forEach((t) => {
        if (t.unit_code) usedUnits.add(String(t.unit_code).trim());
        if (t.operator_name) usedOperators.add(String(t.operator_name).trim());
      });
    });

  return { usedUnits, usedOperators };
}

function renderDashboardKpi() {
  const d = el.opDate.value;
  const s = el.opShift.value;

  const activeFleets = state.fleetSettings.filter(
    (f) => String(f.date || '').slice(0, 10) === d && String(f.shift) === s && String(f.status || 'ACTIVE').toUpperCase() === 'ACTIVE'
  );

  let excaCount = 0;
  let truckCount = 0;
  activeFleets.forEach((f) => {
    if (f.excavator_code) excaCount += 1;
    truckCount += parseJsonArray(f.trucks_json).length;
  });

  const savedSupport = state.supportSettings.filter(
    (item) => String(item.date || '').slice(0, 10) === d && String(item.shift) === s
  );
  const totalSupport = savedSupport.length + state.supportDraft.length;

  const hadirCount = state.manpower.filter(
    (m) => String(m.status_absensi || 'HADIR').toUpperCase() === 'HADIR'
  ).length;

  el.kpiFleetBlocks.textContent = String(activeFleets.length);
  el.kpiFleetSub.textContent = `Shift ${s} · ${d || '-'}`;

  el.kpiHaulingUnits.textContent = String(excaCount + truckCount);
  el.kpiHaulingSub.textContent = `${excaCount} EX · ${truckCount} HD`;

  el.kpiSupportUnits.textContent = String(totalSupport);
  el.kpiSupportSub.textContent = `${savedSupport.length} tersimpan · ${state.supportDraft.length} draft`;

  el.kpiMasterSummary.textContent = `${state.routes.length} / ${hadirCount}`;
}

function renderRoutes() {
  el.routeSelect.innerHTML = '<option value="">-- Pilih Rute Master atau Ketik Manual --</option>';
  state.routes.forEach((r) => {
    const opt = document.createElement('option');
    opt.value = r.route_code || '';
    opt.textContent = `${r.front_pit} -> ${r.disposal} (${r.distance_km || '-'} KM)`;
    opt.dataset.front = r.front_pit || '';
    opt.dataset.km = r.distance_km ? `KM - ${r.distance_km}` : 'KM - 0070';
    el.routeSelect.appendChild(opt);
  });

  const rowsHtml = state.routes.length
    ? state.routes.map((r) => `
      <tr>
        <td><strong>${escapeHtml(r.route_code)}</strong></td>
        <td>${escapeHtml(r.front_pit)} -> ${escapeHtml(r.disposal)}</td>
        <td>${escapeHtml(r.validation_rule || '')} (${escapeHtml(r.distance_km || '')} KM)</td>
      </tr>
    `).join('')
    : '<tr><td colspan="3" class="muted center">Belum ada data rute master.</td></tr>';

  el.routeValidationBody.innerHTML = rowsHtml;
  el.supportRouteBody.innerHTML = rowsHtml;
}

function renderFleetSelectors() {
  const { usedUnits, usedOperators } = getActiveShiftAllocations();

  const hadirOps = state.manpower.filter((m) => String(m.status_absensi || 'HADIR').toUpperCase() === 'HADIR');
  const readyExca = state.units.filter((u) => String(u.unit_type).toUpperCase() === 'EXCAVATOR' && String(u.base_status || 'READY').toUpperCase() === 'READY' && !usedUnits.has(String(u.unit_code).trim()));
  const readyTrucks = state.units.filter((u) => String(u.unit_type).toUpperCase() === 'DUMP_TRUCK' && String(u.base_status || 'READY').toUpperCase() === 'READY' && !usedUnits.has(String(u.unit_code).trim()));

  el.excaUnitSelect.innerHTML = '<option value="">-- Pilih Excavator --</option>';
  readyExca.forEach((u) => {
    const opt = document.createElement('option');
    opt.value = u.unit_code;
    opt.dataset.sn = u.sn || '';
    opt.textContent = `${u.unit_code} (${u.model || ''} | SN: ${u.sn || '-'})`;
    el.excaUnitSelect.appendChild(opt);
  });

  el.excaOpSelect.innerHTML = '<option value="">-- Pilih Operator --</option>';
  hadirOps.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.nama;
    const busy = usedOperators.has(String(m.nama).trim());
    opt.textContent = busy ? `${m.nama} (Sudah terpakai shift ini)` : `${m.nama} (${m.jabatan || ''})`;
    el.excaOpSelect.appendChild(opt);
  });

  el.truckPickerList.innerHTML = '';
  if (!readyTrucks.length) {
    el.truckPickerList.innerHTML = '<p class="muted">Tidak ada Dump Truck ready yang tersisa untuk shift ini.</p>';
    return;
  }

  readyTrucks.forEach((u) => {
    const card = document.createElement('div');
    card.className = 'truck-row-card';

    const opOptions = ['<option value="">-- Pilih Operator --</option>'].concat(
      hadirOps.map((m) => `<option value="${escapeHtml(m.nama)}">${escapeHtml(m.nama)}</option>`)
    ).join('');

    card.innerHTML = `
      <div class="truck-row-top">
        <input type="checkbox" class="truck-check" value="${escapeHtml(u.unit_code)}" data-sn="${escapeHtml(u.sn || '')}" />
        <span>${escapeHtml(u.unit_code)} <small class="muted">(${escapeHtml(u.sn || '-')})</small></span>
      </div>
      <select class="truck-op-select">${opOptions}</select>
    `;
    el.truckPickerList.appendChild(card);
  });
}

function renderSupportSelectors() {
  const hadirOps = state.manpower.filter((m) => String(m.status_absensi || 'HADIR').toUpperCase() === 'HADIR');
  const supportUnits = state.units.filter((u) => String(u.unit_type).toUpperCase() !== 'EXCAVATOR' && String(u.unit_type).toUpperCase() !== 'DUMP_TRUCK');

  el.supportUnitSelect.innerHTML = '<option value="">-- Pilih Unit Support --</option>';
  supportUnits.forEach((u) => {
    const opt = document.createElement('option');
    opt.value = u.unit_code;
    opt.dataset.sn = u.sn || '';
    opt.textContent = `${u.unit_code} [${u.unit_type}] (SN: ${u.sn || '-'})`;
    el.supportUnitSelect.appendChild(opt);
  });

  el.supportOpSelect.innerHTML = '<option value="">-- Tanpa Operator (Unmanned) --</option>';
  hadirOps.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.nama;
    opt.textContent = `${m.nama} (${m.jabatan || ''})`;
    el.supportOpSelect.appendChild(opt);
  });
}

function renderFleetGrid() {
  const d = el.opDate.value;
  const s = el.opShift.value;
  const matching = state.fleetSettings.filter(
    (f) => String(f.date || '').slice(0, 10) === d && String(f.shift) === s
  );

  if (!matching.length) {
    el.fleetGridContainer.innerHTML = '<p class="muted">Belum ada blok fleet tersimpan untuk tanggal &amp; shift ini.</p>';
    return;
  }

  el.fleetGridContainer.innerHTML = matching.map((f) => {
    const trucks = parseJsonArray(f.trucks_json);
    const truckRowsHtml = trucks.map((t) => `
      <tr>
        <td><strong>${escapeHtml(t.unit_code)}</strong></td>
        <td>${escapeHtml(t.operator_name || '-')}</td>
        <td>${escapeHtml(t.sn || '-')}</td>
        <td>${escapeHtml(t.km || '-')}</td>
      </tr>
    `).join('');

    return `
      <article class="fleet-block">
        <div class="fleet-block-head">
          <span>${escapeHtml(f.fleet_slot)} - ${escapeHtml(f.material)}</span>
          <span>${escapeHtml(f.setting_id)}</span>
        </div>
        <div class="fleet-block-sub">${escapeHtml(f.front_pit)}</div>
        <table>
          <thead>
            <tr>
              <th>Unit</th>
              <th>Operator</th>
              <th>SN</th>
              <th>Ket/KM</th>
            </tr>
          </thead>
          <tbody>
            <tr style="background:#eff6ff;">
              <td><strong>${escapeHtml(f.excavator_code)}</strong> (EX)</td>
              <td><strong>${escapeHtml(f.excavator_operator || '-')}</strong></td>
              <td>${escapeHtml(f.excavator_sn || '-')}</td>
              <td>LOADER</td>
            </tr>
            ${truckRowsHtml}
          </tbody>
        </table>
        <div class="fleet-block-foot">
          <span>${escapeHtml(f.captain_pt || 'CAPTAIN / PT')}</span>
          <span>Total: ${escapeHtml(f.total_units || (1 + trucks.length))} Unit</span>
        </div>
      </article>
    `;
  }).join('');
}

function renderSupportTable() {
  const d = el.opDate.value;
  const s = el.opShift.value;
  const savedForShift = state.supportSettings.filter(
    (item) => String(item.date || '').slice(0, 10) === d && String(item.shift) === s
  );
  const combined = [...savedForShift, ...state.supportDraft];

  if (!combined.length) {
    el.supportDraftBody.innerHTML = '<tr><td colspan="6" class="muted center">Belum ada item support untuk tanggal &amp; shift ini.</td></tr>';
    return;
  }

  el.supportDraftBody.innerHTML = combined.map((item) => `
    <tr>
      <td><strong>${escapeHtml(item.category)}</strong></td>
      <td><strong>${escapeHtml(item.unit_code)}</strong></td>
      <td>${escapeHtml(item.operator_name || 'UNMANNED')}</td>
      <td>${escapeHtml(item.sn || '-')}</td>
      <td>${escapeHtml(item.last_position || '-')}</td>
      <td>${escapeHtml(item.keterangan || '-')}</td>
    </tr>
  `).join('');
}

function refreshViews() {
  syncDayAndLabels();
  renderDashboardKpi();
  renderFleetSelectors();
  renderFleetGrid();
  renderSupportTable();
}

async function loadAllData() {
  setStatus('Memuat...');
  try {
    const res = await fetch(`${API_URL}?action=all`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Gagal memuat data.');

    state.manpower = data.manpower || [];
    state.units = data.units || [];
    state.routes = data.routes || [];
    state.fleetSettings = data.fleetSettings || [];
    state.supportSettings = data.supportSettings || [];

    renderRoutes();
    renderSupportSelectors();
    refreshViews();
    setStatus('Terhubung ke Sheets', true);
  } catch (err) {
    setStatus('Error', false);
    notify(`Gagal memuat data: ${err.message}`, 'error');
  }
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

el.routeSelect.addEventListener('change', () => {
  const opt = el.routeSelect.selectedOptions[0];
  if (opt && opt.dataset.front) {
    el.frontPitInput.value = opt.dataset.front;
    if (opt.dataset.km) el.truckKmInput.value = opt.dataset.km;
  }
});

el.fleetBuilderForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideNotify();

  const excaCode = el.excaUnitSelect.value;
  const excaOpt = el.excaUnitSelect.selectedOptions[0];
  const excaOp = el.excaOpSelect.value;
  const defaultKm = el.truckKmInput.value.trim() || 'KM - 0070';

  const selectedTrucks = [];
  el.truckPickerList.querySelectorAll('.truck-row-card').forEach((card) => {
    const cb = card.querySelector('.truck-check');
    const opSel = card.querySelector('.truck-op-select');
    if (cb && cb.checked) {
      selectedTrucks.push({
        unit_code: cb.value,
        sn: cb.dataset.sn || '',
        operator_name: opSel ? opSel.value : '',
        km: defaultKm
      });
    }
  });

  if (!excaCode) {
    notify('Pilih 1 unit Excavator terlebih dahulu.', 'error');
    return;
  }

  const payload = {
    record_type: 'FLEET',
    date: el.opDate.value,
    day_name: el.opDay.value,
    shift: el.opShift.value,
    fleet_slot: el.fleetSlotSelect.value,
    front_pit: el.frontPitInput.value.trim(),
    material: el.fleetMaterial.value,
    captain_pt: el.captainPtInput.value.trim(),
    excavator_code: excaCode,
    excavator_operator: excaOp,
    excavator_sn: excaOpt ? (excaOpt.dataset.sn || '') : '',
    trucks: selectedTrucks,
    status: 'ACTIVE',
    updated_by: el.opDispatcher.value.trim() || 'dispatcher'
  };

  el.saveFleetBtn.disabled = true;
  el.saveFleetBtn.textContent = 'Menyimpan...';

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'Gagal menyimpan fleet.');

    notify(`Blok fleet tersimpan (${out.setting_id}).`, 'success');
    await loadAllData();
  } catch (err) {
    notify(`Error simpan fleet: ${err.message}`, 'error');
  } finally {
    el.saveFleetBtn.disabled = false;
    el.saveFleetBtn.textContent = 'Simpan Blok Fleet ke Sheets';
  }
});

el.clearFleetBtn.addEventListener('click', () => {
  el.excaUnitSelect.value = '';
  el.excaOpSelect.value = '';
  el.truckPickerList.querySelectorAll('.truck-check').forEach((cb) => {
    cb.checked = false;
  });
  hideNotify();
});

el.supportForm.addEventListener('submit', (e) => {
  e.preventDefault();
  hideNotify();

  const unitCode = el.supportUnitSelect.value;
  if (!unitCode) {
    notify('Pilih unit support terlebih dahulu.', 'error');
    return;
  }
  const unitOpt = el.supportUnitSelect.selectedOptions[0];

  state.supportDraft.push({
    category: el.supportCategory.value,
    unit_code: unitCode,
    operator_name: el.supportOpSelect.value,
    sn: unitOpt ? (unitOpt.dataset.sn || '') : '',
    last_position: el.supportLastPos.value.trim(),
    keterangan: el.supportKet.value.trim()
  });

  el.supportLastPos.value = '';
  el.supportKet.value = '';
  renderDashboardKpi();
  renderSupportTable();
});

el.saveSupportBtn.addEventListener('click', async () => {
  hideNotify();
  if (!state.supportDraft.length) {
    notify('Tambahkan minimal 1 item support ke daftar terlebih dahulu.', 'error');
    return;
  }

  el.saveSupportBtn.disabled = true;
  el.saveSupportBtn.textContent = 'Menyimpan...';

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        record_type: 'SUPPORT',
        date: el.opDate.value,
        day_name: el.opDay.value,
        shift: el.opShift.value,
        items: state.supportDraft,
        updated_by: el.opDispatcher.value.trim() || 'dispatcher'
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'Gagal menyimpan support.');

    state.supportDraft = [];
    notify(`Berhasil menyimpan ${out.saved_ids.length} item support ke Sheets.`, 'success');
    await loadAllData();
  } catch (err) {
    notify(`Error simpan support: ${err.message}`, 'error');
  } finally {
    el.saveSupportBtn.disabled = false;
    el.saveSupportBtn.textContent = 'Simpan Semua Support ke Sheets';
  }
});

el.opDate.addEventListener('change', refreshViews);
el.opShift.addEventListener('change', refreshViews);
el.refreshBtn.addEventListener('click', loadAllData);
el.printBtn.addEventListener('click', () => window.print());

el.opDate.value = todayStr();
syncDayAndLabels();
loadAllData();
