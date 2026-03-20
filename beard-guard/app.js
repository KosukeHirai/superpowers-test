const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const cameraSelect = document.getElementById('camera-select');
const CAMERA_ID_KEY = 'beard-guard-camera-id';

const DETECTION_THRESHOLD = 0.25;
const CONSECUTIVE_FRAMES = 8;
const FACE_CENTER_X = 0.5;
const FACE_CENTER_Y = 0.45;

let stream = null;
let handLandmarker = null;
let animationId = null;
let consecutiveCount = 0;
let alarmInterval = null;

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

async function initHandLandmarker() {
  const { HandLandmarker, FilesetResolver } = await import(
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
}

function isHandNearFace(landmarks) {
  if (!landmarks?.length) return false;
  const hand = landmarks[0];
  const indexTip = hand[8];
  const dx = indexTip.x - FACE_CENTER_X;
  const dy = indexTip.y - FACE_CENTER_Y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist < DETECTION_THRESHOLD;
}

function playAlarm() {
  if (alarmInterval) return;
  alarmInterval = setInterval(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 800;
      osc.type = 'sine';
      gain.gain.value = 0.2;
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (_) {}
  }, 400);
}

function stopAlarm() {
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
}

function detectLoop() {
  if (!video.videoWidth || !handLandmarker) {
    animationId = requestAnimationFrame(detectLoop);
    return;
  }

  const results = handLandmarker.detectForVideo(video, performance.now());
  const near = isHandNearFace(results.landmarks);

  if (near) {
    consecutiveCount++;
    if (consecutiveCount >= CONSECUTIVE_FRAMES) {
      statusEl.textContent = '手が顔に近いです！';
      statusEl.className = 'status alarm';
      playAlarm();
    }
  } else {
    consecutiveCount = 0;
    statusEl.textContent = '監視中';
    statusEl.className = 'status';
    stopAlarm();
  }

  ctx.drawImage(video, 0, 0);
  animationId = requestAnimationFrame(detectLoop);
}

startBtn.addEventListener('click', async () => {
  try {
    startBtn.disabled = true;
    statusEl.textContent = 'カメラ起動中...';
    await initCamera();
    statusEl.textContent = 'モデル読み込み中...';
    await initHandLandmarker();
    statusEl.textContent = '監視中';
    statusEl.className = 'status';
    stopBtn.disabled = false;
    detectLoop();
  } catch (e) {
    statusEl.textContent = 'エラー: ' + e.message;
    startBtn.disabled = false;
  }
});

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
