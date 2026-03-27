const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const cameraSelect = document.getElementById('camera-select');
const CAMERA_ID_KEY = 'beard-guard-camera-id';
const testSoundBtn = document.getElementById('test-sound-btn');
const sensitivitySlider = document.getElementById('sensitivity-slider');
const sensitivityValue = document.getElementById('sensitivity-value');
const meshToggle = document.getElementById('mesh-toggle');
// Auto-start elements
const AUTO_START_KEY = 'beard-guard-auto-start';
const autoStartToggle = document.getElementById('auto-start-toggle');
const todayCountEl = document.getElementById('today-count');
const chartCanvas = document.getElementById('chart-canvas');
const historyEmptyEl = document.getElementById('history-empty');
const historyHeader = document.getElementById('history-header');
const historyBody = document.getElementById('history-body');
const historySection = document.getElementById('history-section');

const CONSECUTIVE_FRAMES = 4;
const SESSION_LOG_KEY = 'beard-guard-session-log';
const SESSION_LOG_MAX = 1000;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const FACE_ZONE = { xMin: 0.45, xMax: 0.55, yMin: 0.45, yMax: 0.6 };
let chinDistanceThreshold = 0.08;
let showMeshOverlay = false;  // メッシュ表示を完全OFF（テスト用）
const DEBUG = true;
const ENABLE_PERF_LOGGING = false;
let frameCount = 0;
let lastPerfLog = 0;
let perfStats = {
  handDetection: [],
  faceDetection: [],
  canvasDraw: [],
  meshDraw: [],
};
let handExecutionCount = 0;
let faceExecutionCount = 0;

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

const FACE_CONTOURS = [
  [10, 338], [338, 297], [297, 332], [332, 284], [284, 251], [251, 389],
  [389, 356], [356, 454], [454, 323], [323, 361], [361, 288], [288, 397],
  [397, 365], [365, 379], [379, 378], [378, 400], [400, 377], [377, 152],
  [152, 148], [148, 176], [176, 149], [149, 150], [150, 136], [136, 172],
  [172, 58], [58, 132], [132, 93], [93, 234], [234, 127], [127, 162],
  [162, 21], [21, 54], [54, 103], [103, 67], [67, 109], [109, 10],
  [61, 146], [146, 91], [91, 181], [181, 84], [84, 17], [17, 314],
  [78, 95], [95, 88], [88, 178], [178, 87], [87, 14], [14, 317],
  [263, 249], [249, 390], [390, 373], [373, 374], [33, 7], [7, 163],
  [163, 144], [144, 145], [145, 153], [276, 283], [283, 282], [46, 53],
  [53, 52], [52, 65],
];

let stream = null;
let handLandmarker = null;
let faceLandmarker = null;
let animationId = null;
let consecutiveCount = 0;
let alarmInterval = null;
let audioContext = null;
let lastHandDetection = 0;
let lastFaceDetection = 0;
let cachedHandResults = { landmarks: [] };
let cachedFaceLandmarks = null;
const HAND_DETECTION_INTERVAL = 33; // ~30fps (1000ms / 30 = 33ms)
const FACE_DETECTION_INTERVAL = 100; // ~10fps (1000ms / 10 = 100ms)

async function loadCameraList() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const videoInputs = devices.filter((d) => d.kind === 'videoinput');
  cameraSelect.innerHTML = '';
  cameraSelect.disabled = false;

  if (videoInputs.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'カメラがありません';
    cameraSelect.appendChild(opt);
    return;
  }

  const savedId = localStorage.getItem(CAMERA_ID_KEY);
  let selectedIndex = 0;
  const savedIndex = videoInputs.findIndex((d) => d.deviceId === savedId);
  if (savedIndex >= 0) selectedIndex = savedIndex;

  videoInputs.forEach((d, i) => {
    const opt = document.createElement('option');
    opt.value = d.deviceId;
    opt.textContent = d.label || `カメラ ${i + 1}`;
    cameraSelect.appendChild(opt);
  });

  cameraSelect.selectedIndex = selectedIndex;
}

// Initialize auto-start checkbox from localStorage
function initializeAutoStart() {
  if (!autoStartToggle) {
    console.warn('Auto-start toggle element not found');
    return;
  }

  const autoStartEnabled = localStorage.getItem(AUTO_START_KEY) === 'true';
  autoStartToggle.checked = autoStartEnabled;
  console.log('Auto-start initialized:', autoStartEnabled);
}

async function initCamera() {
  const deviceId = cameraSelect.value;
  const constraints = {
    video: deviceId
      ? { deviceId: { exact: deviceId }, width: 640, height: 480 }
      : { facingMode: 'user', width: 640, height: 480 },
  };
  stream = await navigator.mediaDevices.getUserMedia(constraints);
  video.srcObject = stream;
  await new Promise((resolve) => {
    video.onloadedmetadata = () => {
      video.play().then(resolve);
    };
  });
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
}

async function initModels() {
  const { HandLandmarker, FaceLandmarker, FilesetResolver } = await import(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/+esm'
  );
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm'
  );
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    },
    numHands: 2,
    runningMode: 'VIDEO',
  });
  try {
    faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
      },
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
      runningMode: 'VIDEO',
    });
  } catch (_) {
    faceLandmarker = null;
  }
}

function isHandNearFace(handLandmarks, faceLandmarks) {
  if (!handLandmarks?.length) return false;

  const fingerTips = [
    handLandmarks[0][4],
    handLandmarks[0][8],
    handLandmarks[0][12],
    handLandmarks[0][16],
    handLandmarks[0][20],
  ];

  if (faceLandmarks?.length) {
    const chin = faceLandmarks[0][152];
    const faceCenter = { x: chin.x, y: chin.y };
    for (const tip of fingerTips) {
      const dx = tip.x - faceCenter.x;
      const dy = tip.y - faceCenter.y;
      if (Math.sqrt(dx * dx + dy * dy) < chinDistanceThreshold) return true;
    }
  }

  for (const tip of fingerTips) {
    if (
      tip.x >= FACE_ZONE.xMin &&
      tip.x <= FACE_ZONE.xMax &&
      tip.y >= FACE_ZONE.yMin &&
      tip.y <= FACE_ZONE.yMax
    ) {
      return true;
    }
  }
  return false;
}

function playBeep() {
  if (audioContext) {
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.connect(gain);
    gain.connect(audioContext.destination);
    osc.frequency.value = 800;
    osc.type = 'sine';
    gain.gain.value = 0.4;
    osc.start(audioContext.currentTime);
    osc.stop(audioContext.currentTime + 0.2);
  }
}

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function loadSessionLog() {
  try {
    const raw = localStorage.getItem(SESSION_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (d) => typeof d === 'string' && ISO_DATE_REGEX.test(d)
    );
    return valid.slice(-SESSION_LOG_MAX);
  } catch {
    return [];
  }
}

function saveSessionLog(log) {
  const trimmed = Array.isArray(log)
    ? log.slice(-SESSION_LOG_MAX)
    : [];
  try {
    localStorage.setItem(SESSION_LOG_KEY, JSON.stringify(trimmed));
  } catch (e) {
    if (e.name === 'QuotaExceededError') {
      const fallback = trimmed.slice(0, Math.floor(trimmed.length / 2));
      try {
        localStorage.setItem(SESSION_LOG_KEY, JSON.stringify(fallback));
      } catch (_) {
        localStorage.removeItem(SESSION_LOG_KEY);
      }
    }
  }
}

function getTodayCount() {
  const today = getTodayStr();
  return loadSessionLog().filter((d) => d === today).length;
}

function seedDummyData() {
  const log = [];
  const today = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    if (Math.random() < 0.2) continue;
    const count = Math.floor(Math.random() * 12) + 1;
    for (let j = 0; j < count; j++) log.push(dateStr);
  }
  saveSessionLog(log);
  updateTodayCountDisplay();
  renderHistory();
}

function getCountsByDate() {
  const log = loadSessionLog();
  const counts = {};
  for (const d of log) {
    counts[d] = (counts[d] || 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[0].localeCompare(a[0]));
}

function getChartData(days = 14) {
  const counts = {};
  for (const d of loadSessionLog()) {
    counts[d] = (counts[d] || 0) + 1;
  }
  const today = new Date();
  const data = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    data.push({ date: dateStr, count: counts[dateStr] ?? null });
  }
  return data;
}

function formatDateStr(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${y}年${m}月${d}日`;
}

function formatDateShort(isoDate) {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${m}/${d}`;
}

function logDetection() {
  const log = loadSessionLog();
  log.push(getTodayStr());
  saveSessionLog(log);
  updateTodayCountDisplay();
  renderHistory();
}

function updateTodayCountDisplay() {
  todayCountEl.textContent = `今日の検知: ${getTodayCount()}回`;
}

function renderHistory() {
  const data = getChartData();
  const hasData = data.some((d) => d.count !== null);
  historyEmptyEl.style.display = hasData ? 'none' : 'block';
  chartCanvas.style.display = hasData ? 'block' : 'none';
  if (!hasData) return;
  if (!historySection.classList.contains('history-expanded')) return;
  requestAnimationFrame(() => drawLineChart(chartCanvas, data));
}

function drawLineChart(el, data) {
  const dpr = window.devicePixelRatio || 1;
  const rect = el.getBoundingClientRect();
  el.width = rect.width * dpr;
  el.height = rect.height * dpr;
  el.style.width = rect.width + 'px';
  el.style.height = rect.height + 'px';
  const ctx = el.getContext('2d');
  ctx.scale(dpr, dpr);
  const w = rect.width;
  const h = rect.height;
  const pad = { top: 20, right: 20, bottom: 36, left: 36 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const maxCount = Math.max(...data.map((d) => d.count ?? 0), 1);
  const yMax = Math.ceil(maxCount * 1.1) || 1;
  ctx.clearRect(0, 0, w, h);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#6c757d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const step = Math.max(data.length - 1, 1);
  for (let i = 0; i < data.length; i++) {
    const x = pad.left + (i / step) * plotW;
    ctx.fillText(formatDateShort(data[i].date), x, h - pad.bottom + 6);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= yMax; v += Math.max(1, Math.ceil(yMax / 5))) {
    const y = pad.top + plotH - (v / yMax) * plotH;
    ctx.fillText(String(v), pad.left - 6, y);
  }
  ctx.strokeStyle = '#e9ecef';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + plotH);
  ctx.lineTo(pad.left + plotW, pad.top + plotH);
  ctx.stroke();
  const points = data.map((d, i) => {
    const x = pad.left + (i / step) * plotW;
    const y =
      d.count !== null
        ? pad.top + plotH - (d.count / yMax) * plotH
        : null;
    return { x, y, count: d.count };
  });
  ctx.strokeStyle = '#0d6efd';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let lastValid = null;
  for (const p of points) {
    if (p.y !== null) {
      if (lastValid !== null) {
        ctx.beginPath();
        ctx.moveTo(lastValid.x, lastValid.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      lastValid = p;
    } else {
      lastValid = null;
    }
  }
  ctx.fillStyle = '#0d6efd';
  for (const p of points) {
    if (p.y !== null) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function playAlarm() {
  if (alarmInterval) return;
  if (!audioContext) return;
  logDetection();
  playBeep();
  alarmInterval = setInterval(playBeep, 500);
}

function stopAlarm() {
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
}

function toCanvas(x, y) {
  return {
    x: x * canvas.width,
    y: y * canvas.height,
  };
}

function drawLandmarkMesh(landmarks, connections, isFace = false) {
  if (!landmarks?.length) return;
  const pts = landmarks[0].map((l) => toCanvas(l.x, l.y));

  ctx.save();
  ctx.shadowColor = '#00d4ff';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.85)';
  ctx.lineWidth = 2;

  if (connections?.length) {
    for (const [a, b] of connections) {
      if (pts[a] && pts[b]) {
        ctx.beginPath();
        ctx.moveTo(pts[a].x, pts[a].y);
        ctx.lineTo(pts[b].x, pts[b].y);
        ctx.stroke();
      }
    }
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.shadowColor = '#00d4ff';
  ctx.shadowBlur = isFace ? 8 : 12;
  const radius = isFace ? 1.5 : 3;
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function detectLoop() {
  if (!video.videoWidth || !handLandmarker) {
    animationId = requestAnimationFrame(detectLoop);
    return;
  }

  const loopStart = performance.now();
  const ts = loopStart;

  // Debug log for first few frames
  if (ENABLE_PERF_LOGGING && frameCount < 5) {
    console.log(`[PERF] Frame ${frameCount + 1} starting...`);
  }

  // Hand detection timing (throttled to 20fps via frame counter)
  let handResults = cachedHandResults;
  const handStart = performance.now();
  if (frameCount % 3 === 0) {  // Every 3 frames = 20fps at 60fps
    handResults = handLandmarker.detectForVideo(video, ts);
    cachedHandResults = handResults;
    const handTime = performance.now() - handStart;
    if (ENABLE_PERF_LOGGING) {
      perfStats.handDetection.push(handTime);
      handExecutionCount++;
    }
  } else {
    if (ENABLE_PERF_LOGGING) perfStats.handDetection.push(0); // Skipped frame
  }

  // Face detection timing (throttled to 5fps via frame counter)
  let faceLandmarks = cachedFaceLandmarks;
  const faceStart = performance.now();
  if (faceLandmarker && frameCount % 12 === 0) {  // Every 12 frames = 5fps at 60fps
    try {
      const fr = faceLandmarker.detectForVideo(video, ts);
      faceLandmarks = fr.faceLandmarks ?? fr.landmarks ?? null;
      cachedFaceLandmarks = faceLandmarks;
    } catch (_) {}
    const faceTime = performance.now() - faceStart;
    if (ENABLE_PERF_LOGGING) {
      perfStats.faceDetection.push(faceTime);
      faceExecutionCount++;
    }
  } else {
    if (ENABLE_PERF_LOGGING) perfStats.faceDetection.push(0); // Skipped frame
  }

  const near = isHandNearFace(handResults.landmarks, faceLandmarks);

  if (near) {
    consecutiveCount++;
    if (consecutiveCount >= CONSECUTIVE_FRAMES) {
      statusEl.textContent = '手が顔に近いです！';
      statusEl.className = 'status alarm';
      playAlarm();
    } else if (DEBUG) {
      statusEl.textContent = `接近中 (${consecutiveCount}/${CONSECUTIVE_FRAMES})`;
      statusEl.className = 'status detecting';
    }
  } else {
    consecutiveCount = 0;
    if (DEBUG && handResults.landmarks?.length) {
      const tip = handResults.landmarks[0][8];
      statusEl.textContent = `監視中 (手: ${tip.x.toFixed(2)}, ${tip.y.toFixed(2)})`;
    } else {
      statusEl.textContent = '監視中';
    }
    statusEl.className = 'status';
    stopAlarm();
  }

  // Canvas draw timing
  const canvasStart = performance.now();
  ctx.drawImage(video, 0, 0);
  const canvasTime = performance.now() - canvasStart;
  if (ENABLE_PERF_LOGGING) perfStats.canvasDraw.push(canvasTime);

  // Mesh draw timing
  const meshStart = performance.now();
  if (showMeshOverlay) {
    if (faceLandmarks?.length) {
      drawLandmarkMesh(faceLandmarks, FACE_CONTOURS, true);
    }
    if (handResults.landmarks?.length) {
      for (const hand of handResults.landmarks) {
        drawLandmarkMesh([hand], HAND_CONNECTIONS, false);
      }
    }
  }
  const meshTime = performance.now() - meshStart;
  if (ENABLE_PERF_LOGGING) perfStats.meshDraw.push(meshTime);

  // Log performance stats every 60 frames (~1 second at 60fps)
  frameCount++;
  if (ENABLE_PERF_LOGGING && (frameCount === 60 || frameCount === 120)) {
    // First log after 60 frames
    const avg = (arr) => arr.length ? (arr.reduce((a,b) => a+b, 0) / arr.length).toFixed(2) : '0';
    const max = (arr) => arr.length ? Math.max(...arr).toFixed(2) : '0';
    const nonZeroAvg = (arr) => {
      const nonZero = arr.filter(x => x > 0);
      return nonZero.length ? (nonZero.reduce((a,b) => a+b, 0) / nonZero.length).toFixed(2) : '0';
    };
    console.log(`[PERF] Frame ${frameCount}:`);
    console.log(`  Hand detection: executed=${handExecutionCount}/60, avg=${nonZeroAvg(perfStats.handDetection)}ms (when executed), max=${max(perfStats.handDetection)}ms`);
    console.log(`  Face detection: executed=${faceExecutionCount}/60, avg=${nonZeroAvg(perfStats.faceDetection)}ms (when executed), max=${max(perfStats.faceDetection)}ms`);
    console.log(`  Canvas draw:    avg=${avg(perfStats.canvasDraw)}ms, max=${max(perfStats.canvasDraw)}ms`);
    console.log(`  Mesh draw:      avg=${avg(perfStats.meshDraw)}ms, max=${max(perfStats.meshDraw)}ms`);
    console.log(`  Overall avg per frame: ${(parseFloat(avg(perfStats.handDetection)) + parseFloat(avg(perfStats.faceDetection)) + parseFloat(avg(perfStats.canvasDraw)) + parseFloat(avg(perfStats.meshDraw))).toFixed(2)}ms`);
    // Reset counters for next measurement
    handExecutionCount = 0;
    faceExecutionCount = 0;
    perfStats = { handDetection: [], faceDetection: [], canvasDraw: [], meshDraw: [] };
  }

  animationId = requestAnimationFrame(detectLoop);
}

startBtn.addEventListener('click', async () => {
  try {
    console.log('[PERF] Starting BeardGuard with performance monitoring enabled');
    console.log('[PERF] Resolution: 640x480, Hand detection: ~20fps, Face detection: ~5fps');
    frameCount = 0;
    handExecutionCount = 0;
    faceExecutionCount = 0;
    lastHandDetection = 0;
    lastFaceDetection = 0;
    cachedHandResults = { landmarks: [] };
    cachedFaceLandmarks = null;
    perfStats = { handDetection: [], faceDetection: [], canvasDraw: [], meshDraw: [] };
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }
    startBtn.disabled = true;
    statusEl.textContent = 'カメラ起動中...';
    await initCamera();
    statusEl.textContent = 'モデル読み込み中...';
    await initModels();
    statusEl.textContent = '監視中';
    statusEl.className = 'status';
    stopBtn.disabled = false;
    console.log('[PERF] Detection loop starting now...');
    detectLoop();
  } catch (e) {
    statusEl.textContent = 'エラー: ' + e.message;
    startBtn.disabled = false;
  }
});

testSoundBtn.addEventListener('click', () => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  playBeep();
});

{
  const saved = localStorage.getItem('beard-guard-sensitivity');
  if (saved !== null) {
    const val = parseFloat(saved);
    if (!Number.isNaN(val) && val >= 0.01 && val <= 0.2) {
      chinDistanceThreshold = val;
      sensitivitySlider.value = val;
      sensitivityValue.textContent = val.toFixed(2);
    }
  }
}

sensitivitySlider.addEventListener('input', () => {
  const val = parseFloat(sensitivitySlider.value);
  chinDistanceThreshold = val;
  sensitivityValue.textContent = val.toFixed(2);
  localStorage.setItem('beard-guard-sensitivity', String(val));
});

{
  const saved = localStorage.getItem('beard-guard-show-mesh');
  if (saved !== null) {
    showMeshOverlay = saved === 'true';
    meshToggle.checked = showMeshOverlay;
  }
}

meshToggle.addEventListener('change', () => {
  showMeshOverlay = meshToggle.checked;
  localStorage.setItem('beard-guard-show-mesh', String(showMeshOverlay));
});

updateTodayCountDisplay();

{
  const expanded = localStorage.getItem('beard-guard-history-expanded') === 'true';
  historyHeader.setAttribute('aria-expanded', String(expanded));
  historySection.classList.toggle('history-expanded', expanded);
}

renderHistory();

historyHeader.addEventListener('click', () => {
  const expanded = historyHeader.getAttribute('aria-expanded') === 'true';
  const next = !expanded;
  historyHeader.setAttribute('aria-expanded', String(next));
  historySection.classList.toggle('history-expanded', next);
  localStorage.setItem('beard-guard-history-expanded', String(next));
  if (next) setTimeout(() => renderHistory(), 350);
});

if (new URLSearchParams(location.search).get('seed') === '1') {
  seedDummyData();
}

stopBtn.addEventListener('click', () => {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
  stopAlarm();
  video.srcObject = null;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  startBtn.disabled = false;
  stopBtn.disabled = true;
  statusEl.textContent = '停止';
  statusEl.className = 'status';
});

cameraSelect.addEventListener('change', async () => {
  const id = cameraSelect.value;
  if (id) {
    localStorage.setItem(CAMERA_ID_KEY, id);
  } else {
    localStorage.removeItem(CAMERA_ID_KEY);
  }

  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
    try {
      statusEl.textContent = 'カメラ切替中...';
      await initCamera();
      statusEl.textContent = '監視中';
      statusEl.className = 'status';
    } catch (e) {
      statusEl.textContent = 'エラー: ' + e.message;
    }
  }
});

loadCameraList();
initializeAutoStart();

// Handle auto-start toggle changes
if (autoStartToggle) {
  autoStartToggle.addEventListener('change', () => {
    const enabled = autoStartToggle.checked;
    localStorage.setItem(AUTO_START_KEY, String(enabled));
    console.log('Auto-start preference saved:', enabled);

    // Send to main process via IPC
    if (window.electron && window.electron.ipcRenderer) {
      window.electron.ipcRenderer.send('set-auto-start', enabled);
    } else {
      console.error('Electron IPC not available');
      alert('自動起動の設定に失敗しました: IPC通信が利用できません');
      // Revert checkbox
      autoStartToggle.checked = !enabled;
      localStorage.setItem(AUTO_START_KEY, String(!enabled));
    }
  });
}

// Listen for auto-start result from main process
if (window.electron && window.electron.ipcRenderer) {
  window.electron.ipcRenderer.on('set-auto-start-result', (result) => {
    if (!result.success) {
      console.error('Auto-start setting failed:', result.error);
      alert('自動起動の設定に失敗しました: ' + result.error);
      // Revert checkbox to previous state
      const currentState = autoStartToggle.checked;
      autoStartToggle.checked = !currentState;
      localStorage.setItem(AUTO_START_KEY, String(!currentState));
    } else {
      console.log('Auto-start setting successful');
    }
  });
}
