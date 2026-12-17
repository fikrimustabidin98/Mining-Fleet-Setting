const API_URL = 'https://script.google.com/macros/s/AKfycbxLbHDj1WrkZIrv2ffYEx-raFDKce4-AhK6jU2wuJYU1HHXtO4hQXgmS5rTRrkIKARNBA/exec';

const state = {
  units: [],
  fleets: [],
  selectedTrucks: new Set()
};

const el = {
  dateInput: document.getElementById('dateInput'),
  shiftInput: document.getElementById('shiftInput'),
  frontInput: document.getElementById('frontInput'),
  materialInput: document.getElementById('materialInput'),
  excavatorSelect: document.getElementById('excavatorSelect'),
  excavatorHint: document.getElementById('excavatorHint'),
  actorInput: document.getElementById('actorInput'),
  trucksContainer: document.getElementById('trucksContainer'),
  ratioSummary: document.getElementById('ratioSummary'),
  fleetForm: document.getElementById('fleetForm'),
  submitBtn: document.getElementById('submitBtn'),
  resetBtn: document.getElementById('resetBtn'),
  refreshBtn: document.getElementById('refreshBtn'),
  syncStatus: document.getElementById('syncStatus'),
  alertBox: document.getElementById('alertBox'),
  fleetTableBody: document.getElementById('fleetTableBody'),
  fleetCount: document.getElementById('fleetCount')
};

function showAlert(message, type = 'success') {
  el.alertBox.textContent = message;
  el.alertBox.className = `alert alert-${type}`;
}

function clearAlert() {
  el.alertBox.className = 'alert hidden';
  el.alertBox.textContent = '';
}

function setSyncStatus(text, ok = false) {
  el.syncStatus.textContent = text;
  el.syncStatus.className = `badge ${ok ? 'badge-ok' : 'badge-neutral'}`;
}

function todayISO() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

function parseTrucksField(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : String(raw).split(',').map(s => s.trim()).filter(Boolean);
  } catch (_) {
    return String(raw).split(',').map(s => s.trim()).filter(Boolean);
  }
}

function getAllocatedUnitCodes(targetDate, targetShift) {
  const usedExcavators = new Set();
  const usedTrucks = new Set();

  state.fleets.forEach((f) => {
    const sameDate = String(f.date || '').slice(0, 10) === targetDate;
    const sameShift = String(f.shift || '') === targetShift;
    const isActive = String(f.status || 'ACTIVE').toUpperCase() === 'ACTIVE';

    if (sameDate && sameShift && isActive) {
      if (f.excavator_code) usedExcavators.add(String(f.excavator_code).trim());
      parseTrucksField(f.assigned_trucks).forEach((t) => usedTrucks.add(String(t).trim()));
    }
  });

  return { usedExcavators, usedTrucks };
}

function renderUnitSelectors() {
  const selectedDate = el.dateInput.value;
  const selectedShift = el.shiftInput.value;
  const { usedExcavators, usedTrucks } = getAllocatedUnitCodes(selectedDate, selectedShift);

  const prevExca = el.excavatorSelect.value;

  const readyExcavators = state.units.filter((u) => {
    const isExca = String(u.unit_type || '').toUpperCase() === 'EXCAVATOR';
    const isReady = String(u.base_status || 'READY').toUpperCase() === 'READY';
    const code = String(u.unit_code || '').trim();
    return isExca && isReady && code && !usedExcavators.has(code);
  });

  el.excavatorSelect.innerHTML = '';
  if (!readyExcavators.length) {
    el.excavatorSelect.innerHTML = '<option value="">-- Tidak ada excavator ready --</option>';
  } else {
    el.excavatorSelect.innerHTML = '<option value="">-- Pilih Excavator --</option>';
    readyExcavators.forEach((u) => {
      const opt = document.createElement('option');
      opt.value = u.unit_code;
      opt.textContent = `${u.unit_code} (${u.model || 'Unit'})`;
      el.excavatorSelect.appendChild(opt);
    });
    if (readyExcavators.some((u) => u.unit_code === prevExca)) {
      el.excavatorSelect.value = prevExca;
    }
  }

  const readyTrucks = state.units.filter((u) => {
    const isTruck = String(u.unit_type || '').toUpperCase() === 'TRUCK';
    const isReady = String(u.base_status || 'READY').toUpperCase() === 'READY';
    const code = String(u.unit_code || '').trim();
    return isTruck && isReady && code && !usedTrucks.has(code);
  });

  // Bersihkan truck yang sudah tidak tersedia untuk tanggal & shift ini
  const validTruckCodes = new Set(readyTrucks.map((u) => String(u.unit_code).trim()));
  Array.from(state.selectedTrucks).forEach((code) => {
    if (!validTruckCodes.has(code)) state.selectedTrucks.delete(code);
  });

  el.trucksContainer.innerHTML = '';
  if (!readyTrucks.length) {
    el.trucksContainer.innerHTML = '<p class="muted">Tidak ada dump truck tersedia untuk tanggal &amp; shift ini.</p>';
  } else {
    readyTrucks.forEach((u) => {
      const code = String(u.unit_code).trim();
      const label = document.createElement('label');
      label.className = 'truck-item';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = code;
      cb.checked = state.selectedTrucks.has(code);
      cb.addEventListener('change', () => {
        if (cb.checked) state.selectedTrucks.add(code);
        else state.selectedTrucks.delete(code);
        updateRatioSummary();
      });

      const info = document.createElement('span');
      info.innerHTML = `<span class="truck-code">${code}</span><span class="truck-meta">${u.model || '-'} • ${u.capacity_ton || '-'} T</span>`;

      label.appendChild(cb);
      label.appendChild(info);
      el.trucksContainer.appendChild(label);
    });
  }

  updateExcavatorHint();
  updateRatioSummary();
}

function updateExcavatorHint() {
  const code = el.excavatorSelect.value;
  const found = state.units.find((u) => String(u.unit_code) === code);
  el.excavatorHint.textContent = found
    ? `Model: ${found.model || '-'} | Kapasitas: ${found.capacity_ton || '-'} Ton`
    : '';
}

function updateRatioSummary() {
  const truckCount = state.selectedTrucks.size;
  const excaCode = el.excavatorSelect.value;
  const ratioText = excaCode ? `${truckCount} : 1` : '-';
  el.ratioSummary.textContent = `Truck terpilih: ${truckCount} | Rasio DT:EX: ${ratioText}`;
}

function renderFleetTable() {
  el.fleetCount.textContent = `${state.fleets.length} fleet`;

  if (!state.fleets.length) {
    el.fleetTableBody.innerHTML = '<tr><td colspan="8" class="muted center">Belum ada data fleet tersimpan.</td></tr>';
    return;
  }

  const rowsHtml = [...state.fleets].reverse().map((f) => {
    const trucks = parseTrucksField(f.assigned_trucks).join(', ') || '-';
    const dateStr = String(f.date || '').slice(0, 10) || '-';
    return `
      <tr>
        <td><strong>${escapeHtml(f.fleet_id || '-')}</strong></td>
        <td>${escapeHtml(dateStr)}</td>
        <td>${escapeHtml(f.shift || '-')}</td>
        <td>${escapeHtml(f.front_pit || '-')}</td>
        <td>${escapeHtml(f.material || '-')}</td>
        <td>${escapeHtml(f.excavator_code || '-')}</td>
        <td>${escapeHtml(trucks)}</td>
        <td>${escapeHtml(f.status || 'ACTIVE')}</td>
      </tr>
    `;
  }).join('');

  el.fleetTableBody.innerHTML = rowsHtml;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchState() {
  setSyncStatus('Memuat...');
  try {
    const res = await fetch(`${API_URL}?action=state`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Gagal memuat data dari Apps Script.');
    }
    state.units = Array.isArray(data.units) ? data.units : [];
    state.fleets = Array.isArray(data.fleets) ? data.fleets : [];

    renderUnitSelectors();
    renderFleetTable();
    setSyncStatus('Terhubung', true);
  } catch (err) {
    setSyncStatus('Error', false);
    showAlert(`Gagal mengambil data: ${err.message}`, 'error');
  }
}

el.fleetForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert();

  const excavatorCode = el.excavatorSelect.value;
  const trucks = Array.from(state.selectedTrucks);

  if (!excavatorCode) {
    showAlert('Pilih 1 unit excavator terlebih dahulu.', 'error');
    return;
  }
  if (!trucks.length) {
    showAlert('Pilih minimal 1 unit dump truck untuk menyusun fleet.', 'error');
    return;
  }

  const payload = {
    action: 'CREATE_FLEET',
    date: el.dateInput.value,
    shift: el.shiftInput.value,
    front_pit: el.frontInput.value.trim(),
    material: el.materialInput.value,
    excavator_code: excavatorCode,
    trucks,
    status: 'ACTIVE',
    updated_by: el.actorInput.value.trim() || 'dispatcher'
  };

  el.submitBtn.disabled = true;
  el.submitBtn.textContent = 'Menyimpan...';

  try {
    // Menggunakan text/plain agar tidak memicu CORS preflight pada Web App Apps Script
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const result = await res.json();
    if (!result.ok) {
      throw new Error(result.error || 'Penyimpanan gagal.');
    }

    showAlert(`Fleet berhasil disimpan dengan ID: ${result.fleet_id}`, 'success');
    state.selectedTrucks.clear();
    el.frontInput.value = '';
    await fetchState();
  } catch (err) {
    showAlert(`Gagal menyimpan fleet: ${err.message}`, 'error');
  } finally {
    el.submitBtn.disabled = false;
    el.submitBtn.textContent = 'Simpan Fleet';
  }
});

el.resetBtn.addEventListener('click', () => {
  state.selectedTrucks.clear();
  el.excavatorSelect.value = '';
  clearAlert();
  renderUnitSelectors();
});

el.dateInput.addEventListener('change', renderUnitSelectors);
el.shiftInput.addEventListener('change', renderUnitSelectors);
el.excavatorSelect.addEventListener('change', updateExcavatorHint);
el.excavatorSelect.addEventListener('change', updateRatioSummary);
el.refreshBtn.addEventListener('click', fetchState);

// Inisialisasi awal
el.dateInput.value = todayISO();
fetchState();
