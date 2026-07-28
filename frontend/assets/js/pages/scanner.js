// QR Attendance Scanner (SRS FR-SC*). Runs fully in the browser:
//   • Device pairing: exchanges a device_id + api_key for a device JWT.
//   • Live camera scanning via the native BarcodeDetector, falling back to the
//     vendored jsQR decoder — no external service, works on localhost.
//   • Geo-tagged scans posted to /api/transport/scan with the device token.
//   • Offline-first: failed posts are queued in localStorage and flushed via
//     /api/transport/scan/batch when connectivity returns or on "Sync now".
import { h, clear, icons, toast, spinner } from '../ui.js';

const DEVICE_KEY = 'erp_scan_device';
const QUEUE_KEY = 'erp_scan_queue';

// ---- tiny device-token aware fetch helpers -------------------------------
async function rawJson(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch('/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch (_) {}
  return { status: res.status, ok: res.ok, data };
}
const unwrap = (r) => (r.data && typeof r.data === 'object' && 'data' in r.data ? r.data.data : r.data);

// ---- persisted state ------------------------------------------------------
const loadDevice = () => { try { return JSON.parse(localStorage.getItem(DEVICE_KEY)); } catch { return null; } };
const saveDevice = (d) => (d ? localStorage.setItem(DEVICE_KEY, JSON.stringify(d)) : localStorage.removeItem(DEVICE_KEY));
const loadQueue = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY)) || []; } catch { return []; } };
const saveQueue = (q) => localStorage.setItem(QUEUE_KEY, JSON.stringify(q));

export function scannerPage(container, ctx) {
  const state = {
    device: loadDevice(),      // { token, id, name, route }
    eventType: 'board',
    stopCode: '',
    stops: [],
    stream: null,
    detector: null,
    rafId: null,
    scanning: false,
    lastText: '',
    lastAt: 0,
    lastPos: null,
    lastPosAt: 0,
    destroyed: false,
  };

  container.appendChild(h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, 'Scan Attendance'), h('div', { class: 'sub' }, 'Pair a scanner device, then scan employee QR codes to record boarding & alighting')]),
  ]));

  const statusBar = h('div', { class: 'toolbar', style: 'align-items:center' });
  const host = h('div', {});
  container.appendChild(statusBar);
  container.appendChild(host);

  // ---- connectivity + queue status pills ----
  function renderStatusBar() {
    clear(statusBar);
    const online = navigator.onLine;
    const q = loadQueue();
    statusBar.appendChild(h('span', { class: `status-pill ${online ? 'online' : 'offline'}` }, [
      h('i', { 'data-lucide': online ? 'wifi' : 'wifi-off' }), online ? 'Online' : 'Offline',
    ]));
    statusBar.appendChild(h('span', { class: `status-pill ${q.length ? 'pending' : 'clear'}` }, [
      h('i', { 'data-lucide': 'inbox' }), `${q.length} queued`,
    ]));
    statusBar.appendChild(h('div', { class: 'spacer' }));
    if (q.length) {
      statusBar.appendChild(h('button', { class: 'btn btn-sm btn-primary', onClick: syncQueue }, [h('i', { 'data-lucide': 'refresh-cw' }), 'Sync now']));
    }
    if (state.device) {
      statusBar.appendChild(h('button', { class: 'btn btn-sm btn-ghost', onClick: disconnect }, [h('i', { 'data-lucide': 'log-out' }), 'Disconnect device']));
    }
    icons();
  }

  // ---- device pairing view ----
  function renderPairing() {
    clear(host);
    const idInput = h('input', { type: 'text', placeholder: 'e.g. DEV-3A', id: 'sc_dev_id' });
    const keyInput = h('input', { type: 'password', placeholder: 'Device API key', id: 'sc_dev_key' });
    const connectBtn = h('button', { class: 'btn btn-primary' }, [h('i', { 'data-lucide': 'plug' }), 'Connect device']);
    connectBtn.addEventListener('click', async () => {
      const device_id = idInput.value.trim();
      const api_key = keyInput.value.trim();
      if (!device_id || !api_key) return toast('warning', 'Missing details', 'Enter the device ID and API key.');
      connectBtn.disabled = true;
      try {
        const r = await rawJson('POST', '/transport/auth/device-token', { device_id, api_key });
        if (!r.ok) throw new Error((r.data && r.data.error) || 'Pairing failed');
        const d = unwrap(r);
        state.device = { token: d.token, id: d.device.id, name: d.device.name, route: d.device.route };
        saveDevice(state.device);
        toast('success', 'Device connected', `${state.device.id}${state.device.route ? ' · route ' + state.device.route : ''}`);
        await loadStops();
        renderScanner();
        renderStatusBar();
      } catch (e) {
        connectBtn.disabled = false;
        toast('error', 'Pairing failed', e.message);
      }
    });

    host.appendChild(h('div', { class: 'card', style: 'max-width:480px;margin:0 auto' }, [
      h('div', { class: 'modal-header' }, [h('h3', {}, [h('i', { 'data-lucide': 'scan-line', style: 'vertical-align:-3px;margin-right:6px' }), 'Pair scanner device'])]),
      h('p', { class: 'muted', style: 'margin-top:0' }, 'Enter the credentials issued on the Scanner Devices page. The device stays paired on this browser until you disconnect.'),
      h('div', { class: 'field' }, [h('label', {}, 'Device ID'), idInput]),
      h('div', { class: 'field' }, [h('label', {}, 'API key'), keyInput]),
      h('div', { style: 'margin-top:10px' }, [connectBtn]),
    ]));
    icons();
  }

  async function loadStops() {
    if (!state.device || !state.device.route) { state.stops = []; return; }
    try {
      const r = await rawJson('GET', `/transport/routes/${encodeURIComponent(state.device.route)}/stops`, null, state.device.token);
      state.stops = r.ok ? (unwrap(r) || []) : [];
    } catch (_) { state.stops = []; }
  }

  // ---- scanner view ----
  let video, overlay, canvas, resultCard, startBtn, stopBtn;

  function renderScanner() {
    clear(host);
    const d = state.device;

    const typeSeg = h('div', { class: 'seg' }, [
      h('button', { class: state.eventType === 'board' ? 'active' : '', dataset: { t: 'board' }, onClick: () => setType('board') }, 'Boarding'),
      h('button', { class: state.eventType === 'alight' ? 'active' : '', dataset: { t: 'alight' }, onClick: () => setType('alight') }, 'Alighting'),
    ]);

    const stopSel = h('select', { style: 'min-width:200px' }, [
      h('option', { value: '' }, state.stops.length ? 'Stop (optional)' : 'No stops configured'),
      ...state.stops.map((s) => h('option', { value: s.code || s.id, selected: state.stopCode === (s.code || s.id) ? 'selected' : null }, `${s.stopSequence != null ? s.stopSequence + '. ' : ''}${s.stopName}`)),
    ]);
    stopSel.addEventListener('change', () => { state.stopCode = stopSel.value; });

    startBtn = h('button', { class: 'btn btn-primary', onClick: startCamera }, [h('i', { 'data-lucide': 'camera' }), 'Start camera']);
    stopBtn = h('button', { class: 'btn btn-ghost', style: 'display:none', onClick: stopCamera }, [h('i', { 'data-lucide': 'camera-off' }), 'Stop camera']);

    video = h('video', { playsinline: 'true', muted: 'true' });
    canvas = document.createElement('canvas');
    overlay = h('div', { class: 'scan-reticle' });
    const videoWrap = h('div', { class: 'scanner-video-wrap' }, [video, overlay, h('div', { class: 'scan-hint' }, 'Point the camera at an employee QR code')]);

    resultCard = h('div', { class: 'scan-result-host' });

    // Manual fallback (paste decoded QR JSON) for devices without a camera.
    const manualInput = h('input', { type: 'text', placeholder: 'Paste QR content or type employee ID…', id: 'sc_manual' });
    const manualBtn = h('button', { class: 'btn btn-ghost', onClick: () => { submitFromText(manualInput.value.trim(), true); manualInput.value = ''; } }, [h('i', { 'data-lucide': 'keyboard' }), 'Submit']);

    host.appendChild(h('div', { class: 'scanner-grid' }, [
      h('div', { class: 'card' }, [
        h('div', { class: 'device-bar' }, [
          h('div', {}, [h('div', { class: 'device-id' }, [h('i', { 'data-lucide': 'scan-line' }), ' ', d.id]), h('div', { class: 'muted', style: 'font-size:12px' }, `${d.name || 'Scanner'}${d.route ? ' · Route ' + d.route : ' · No route assigned'}`)]),
          h('div', { class: 'flex gap-8', style: 'align-items:center' }, [typeSeg]),
        ]),
        h('div', { class: 'flex gap-8', style: 'flex-wrap:wrap;align-items:center;margin:10px 0' }, [stopSel, h('div', { class: 'spacer' }), startBtn, stopBtn]),
        videoWrap,
        h('div', { class: 'manual-row' }, [manualInput, manualBtn]),
      ]),
      h('div', { class: 'card' }, [
        h('div', { class: 'modal-header' }, [h('h3', {}, [h('i', { 'data-lucide': 'badge-check', style: 'vertical-align:-3px;margin-right:6px' }), 'Last scan'])]),
        resultCard,
      ]),
    ]));
    showIdleResult();
    icons();
  }

  function setType(t) {
    state.eventType = t;
    host.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('active', b.dataset.t === t));
  }

  // ---- camera + decoding ----
  async function startCamera() {
    if (state.scanning) return;
    try {
      state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) {
      return toast('error', 'Camera unavailable', 'Grant camera permission or use manual entry. ' + e.message);
    }
    video.srcObject = state.stream;
    await video.play().catch(() => {});
    state.scanning = true;
    startBtn.style.display = 'none';
    stopBtn.style.display = '';
    overlay.classList.add('active');
    if ('BarcodeDetector' in window) {
      try { state.detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (_) { state.detector = null; }
    }
    // Warm up a GPS fix in the background.
    requestPosition();
    if (state.posTimer) clearInterval(state.posTimer);
    state.posTimer = setInterval(postPosition, 15000);
    scanLoop();
  }

  // Report the device's GPS as the vehicle position so the Live Map updates
  // while the scanner is running on a route.
  async function postPosition() {
    if (!state.device || !state.lastPos) { requestPosition(); return; }
    try {
      await rawJson('POST', `/transport/vehicles/${encodeURIComponent(state.device.route || 'bus')}/position`, { lat: state.lastPos.lat, lng: state.lastPos.lng }, state.device.token);
    } catch (_) {}
  }

  function stopCamera() {
    state.scanning = false;
    if (state.rafId) { cancelAnimationFrame(state.rafId); state.rafId = null; }
    if (state.posTimer) { clearInterval(state.posTimer); state.posTimer = null; }
    if (state.stream) { state.stream.getTracks().forEach((t) => t.stop()); state.stream = null; }
    if (video) { video.srcObject = null; }
    if (startBtn) startBtn.style.display = '';
    if (stopBtn) stopBtn.style.display = 'none';
    if (overlay) overlay.classList.remove('active');
  }

  async function scanLoop() {
    if (!state.scanning || state.destroyed) return;
    let text = null;
    try {
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        if (state.detector) {
          const codes = await state.detector.detect(video);
          if (codes && codes.length) text = codes[0].rawValue;
        } else if (window.jsQR) {
          const w = video.videoWidth, hgt = video.videoHeight;
          if (w && hgt) {
            canvas.width = w; canvas.height = hgt;
            const cctx = canvas.getContext('2d', { willReadFrequently: true });
            cctx.drawImage(video, 0, 0, w, hgt);
            const img = cctx.getImageData(0, 0, w, hgt);
            const code = window.jsQR(img.data, w, hgt, { inversionAttempts: 'dontInvert' });
            if (code) text = code.data;
          }
        }
      }
    } catch (_) {}
    if (text) onDecoded(text);
    state.rafId = requestAnimationFrame(scanLoop);
  }

  function onDecoded(text) {
    const now = Date.now();
    if (text === state.lastText && now - state.lastAt < 3000) return; // debounce same code
    state.lastText = text;
    state.lastAt = now;
    submitFromText(text, false);
  }

  // ---- geolocation (cached briefly to avoid re-prompting every scan) ----
  function requestPosition() {
    if (!navigator.geolocation) return;
    if (state.lastPos && Date.now() - state.lastPosAt < 30000) return;
    navigator.geolocation.getCurrentPosition(
      (p) => { state.lastPos = { lat: p.coords.latitude, lng: p.coords.longitude }; state.lastPosAt = Date.now(); },
      () => {},
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  }

  // Parse a decoded QR (compact JSON) or a raw employee id, then submit.
  function parsePayload(text) {
    if (!text) return null;
    const t = text.trim();
    if (t.startsWith('{')) {
      try {
        const o = JSON.parse(t);
        if (o.eid && o.sig) return { employee_id: o.eid, qr_signature: o.sig, v: o.v || 1, name: o.name, dept: o.dept };
      } catch (_) { return null; }
    }
    return null;
  }

  async function submitFromText(text, isManual) {
    const parsed = parsePayload(text);
    if (!parsed) {
      showResult({ status: 'invalid_signature', error: isManual ? 'Paste the full QR content (JSON), not just an ID.' : 'Unrecognised QR code' }, null);
      return;
    }
    requestPosition();
    const event = {
      event_id: (crypto.randomUUID && crypto.randomUUID()) || `evt-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      employee_id: parsed.employee_id,
      qr_signature: parsed.qr_signature,
      v: parsed.v,
      event_type: state.eventType,
      route_id: state.device.route || '',
      stop_id: state.stopCode || '',
      device_id: state.device.id,
      gps: state.lastPos || undefined,
      scanned_at: new Date().toISOString(),
    };
    showResult({ status: 'pending' }, parsed);
    try {
      const r = await rawJson('POST', '/transport/scan', event, state.device.token);
      if (r.status === 401 && (!r.data || r.data.status !== 'invalid_signature') && r.data && /token/i.test(r.data.error || '')) {
        // device token expired
        showResult({ status: 'error', error: 'Device session expired — reconnect the device.' }, parsed);
        disconnect();
        return;
      }
      showResult(r.data || { status: 'error', error: 'No response' }, parsed);
    } catch (e) {
      // Offline / network failure → queue for later sync.
      const q = loadQueue();
      q.push(event);
      saveQueue(q);
      renderStatusBar();
      showResult({ status: 'queued', employee: { name: parsed.name, employee_id: parsed.employee_id } }, parsed);
    }
  }

  // ---- offline queue flush ----
  async function syncQueue() {
    const q = loadQueue();
    if (!q.length) return;
    if (!state.device) return toast('warning', 'No device', 'Reconnect a device to sync.');
    try {
      const r = await rawJson('POST', '/transport/scan/batch', { events: q.map((e) => ({ ...e, offline_batch: true })) }, state.device.token);
      if (!r.ok) throw new Error((r.data && r.data.error) || 'Sync failed');
      saveQueue([]);
      renderStatusBar();
      const out = unwrap(r) || {};
      toast('success', 'Queue synced', `${out.processed || q.length} events uploaded`);
    } catch (e) {
      toast('error', 'Sync failed', e.message);
    }
  }

  // ---- result overlay ----
  const TONE = {
    ok: { cls: 'ok', icon: 'check-circle', label: 'Boarded' },
    flagged: { cls: 'warn', icon: 'alert-triangle', label: 'Flagged (out of geofence)' },
    duplicate: { cls: 'warn', icon: 'copy', label: 'Duplicate — already scanned' },
    queued: { cls: 'warn', icon: 'inbox', label: 'Queued offline' },
    pending: { cls: 'muted', icon: 'loader', label: 'Checking…' },
    invalid_signature: { cls: 'bad', icon: 'x-circle', label: 'Invalid QR signature' },
    revoked: { cls: 'bad', icon: 'ban', label: 'QR revoked' },
    employee_not_found: { cls: 'bad', icon: 'user-x', label: 'Employee not found' },
    employee_inactive: { cls: 'bad', icon: 'user-x', label: 'Employee inactive' },
    not_assigned: { cls: 'bad', icon: 'route-off', label: 'Not assigned to this route' },
    bad_request: { cls: 'bad', icon: 'x-circle', label: 'Bad scan' },
    error: { cls: 'bad', icon: 'x-circle', label: 'Error' },
  };

  function showIdleResult() {
    clear(resultCard);
    resultCard.appendChild(h('div', { class: 'scan-idle' }, [h('i', { 'data-lucide': 'qr-code' }), h('div', {}, 'Waiting for a scan…')]));
    icons();
  }

  function showResult(res, parsed) {
    const status = res.status || (res.error ? 'error' : 'ok');
    const tone = TONE[status] || TONE.error;
    const emp = res.employee || (parsed ? { name: parsed.name, employee_id: parsed.employee_id, department: parsed.dept } : {});
    const eventType = res.event_type === 'alight' ? 'Alighted' : (res.event_type === 'board' ? 'Boarded' : tone.label);
    const label = status === 'ok' ? eventType : tone.label;

    clear(resultCard);
    resultCard.appendChild(h('div', { class: `scan-result ${tone.cls}` }, [
      h('div', { class: 'sr-icon' }, [h('i', { 'data-lucide': tone.icon })]),
      h('div', { class: 'sr-body' }, [
        h('div', { class: 'sr-name' }, (emp && (emp.name || emp.employee_id)) || 'Unknown'),
        h('div', { class: 'sr-sub' }, [emp && emp.employee_id ? emp.employee_id : '', emp && emp.department ? ' · ' + emp.department : ''].join('')),
        h('div', { class: 'sr-status' }, label),
        res.error ? h('div', { class: 'sr-err' }, res.error) : null,
        (res.vehicle_count != null) ? h('div', { class: 'sr-count' }, [h('i', { 'data-lucide': 'users' }), ` Onboard: ${res.vehicle_count}${res.vehicle_capacity ? ' / ' + res.vehicle_capacity : ''}`]) : null,
      ]),
    ]));
    icons();
    if (status === 'ok' || status === 'flagged') {
      resultCard.querySelector('.scan-result').classList.add('flash');
    }
  }

  function disconnect() {
    stopCamera();
    state.device = null;
    saveDevice(null);
    renderPairing();
    renderStatusBar();
  }

  // ---- connectivity listeners ----
  const onOnline = () => { renderStatusBar(); const q = loadQueue(); if (q.length) syncQueue(); };
  const onOffline = () => renderStatusBar();
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  // ---- initial render ----
  renderStatusBar();
  if (state.device && state.device.token) {
    host.appendChild(spinner());
    loadStops().then(() => { if (!state.destroyed) { renderScanner(); } });
  } else {
    renderPairing();
  }

  // ---- cleanup on navigation away ----
  return function cleanup() {
    state.destroyed = true;
    stopCamera();
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}
