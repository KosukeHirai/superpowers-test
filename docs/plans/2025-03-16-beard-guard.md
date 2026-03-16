# Beard Guard Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** カメラで手が顔に近いことを検知し、音アラームで警告する Web アプリを構築する。

**Architecture:** `beard-guard/` 配下に HTML/CSS/JS を配置。MediaPipe Tasks Vision（HandLandmarker + FaceLandmarker）で手と顔を検出し、ランドマーク間の距離から「手が顔に近い」を判定。Web Audio API でアラーム音を生成。設計は `docs/plans/2025-03-16-beard-guard-design.md` を参照。

**Tech Stack:** HTML5, CSS3, Vanilla JavaScript, MediaPipe Tasks Vision (CDN), Web Audio API

---

## Task 1: HTML の骨組み

**Files:**
- Create: `beard-guard/index.html`

**Step 1: 作成**

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Beard Guard</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="container">
    <h1>Beard Guard</h1>
    <p class="status" id="status">準備中</p>
    <div class="video-container">
      <video id="video" autoplay playsinline></video>
      <canvas id="canvas"></canvas>
    </div>
    <div class="controls">
      <button type="button" id="start-btn">開始</button>
      <button type="button" id="stop-btn" disabled>停止</button>
    </div>
  </div>
  <script type="module" src="app.js"></script>
</body>
</html>
```

**Step 2: 確認**

ブラウザで `beard-guard/index.html` を開く。タイトル・ボタン・ビデオエリアが表示されること。

**Step 3: コミット**

```bash
git add beard-guard/index.html
git commit -m "feat(beard-guard): add HTML structure"
```

---

## Task 2: 基本スタイル

**Files:**
- Create: `beard-guard/styles.css`

**Step 1: 作成**

```css
* { box-sizing: border-box; }

body {
  font-family: system-ui, sans-serif;
  max-width: 640px;
  margin: 2rem auto;
  padding: 0 1rem;
}

.container {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
}

h1 { margin: 0 0 1rem; font-size: 1.5rem; }

.status {
  margin: 0 0 1rem;
  padding: 0.5rem;
  background: #e9ecef;
  border-radius: 4px;
  font-size: 0.9rem;
}

.status.alarm { background: #f8d7da; color: #842029; }
.status.detecting { background: #fff3cd; color: #664d03; }

.video-container {
  position: relative;
  width: 100%;
  aspect-ratio: 4/3;
  background: #000;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 1rem;
}

#video, #canvas {
  position: absolute;
  top: 0; left: 0;
  width: 100%; height: 100%;
  object-fit: cover;
}

#canvas { pointer-events: none; }

.controls {
  display: flex;
  gap: 0.5rem;
}

.controls button {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
}

#start-btn {
  background: #0d6efd;
  color: white;
}

#start-btn:hover:not(:disabled) { background: #0b5ed7; }

#stop-btn {
  background: #6c757d;
  color: white;
}

#stop-btn:hover:not(:disabled) { background: #5a6268; }

button:disabled { opacity: 0.5; cursor: not-allowed; }
```

**Step 2: 確認**

ブラウザで表示を確認。レイアウトが整っていること。

**Step 3: コミット**

```bash
git add beard-guard/styles.css
git commit -m "feat(beard-guard): add basic styles"
```

---

## Task 3: カメラ起動と MediaPipe 初期化

**Files:**
- Create: `beard-guard/app.js`

**Step 1: 作成**

MediaPipe Tasks Vision は ES モジュールで利用。CDN から読み込む場合、import map を使用。

`index.html` の `<head>` 内に追加：

```html
<script type="importmap">
{
  "imports": {
    "@mediapipe/tasks-vision": "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/dist/vision_bundle.js"
  }
}
</script>
```

※ 実際の CDN パスは [MediaPipe 公式](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker/web_js) を確認すること。

**Step 2: app.js の骨組み**

```javascript
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');

let stream = null;
let handLandmarker = null;
let faceLandmarker = null;
let animationId = null;

async function initCamera() {
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
  video.srcObject = stream;
  await video.play();
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
}

async function initModels() {
  const { HandLandmarker, FilesetResolver } = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/vision_bundle.js');
  const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm');
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task' },
    numHands: 2,
    runningMode: 'VIDEO',
  });
  // FaceLandmarker も同様に初期化（必要に応じて）
}

startBtn.addEventListener('click', async () => {
  try {
    statusEl.textContent = 'カメラ起動中...';
    await initCamera();
    await initModels();
    statusEl.textContent = '監視中';
    startBtn.disabled = true;
    stopBtn.disabled = false;
    detectLoop();
  } catch (e) {
    statusEl.textContent = 'エラー: ' + e.message;
  }
});

stopBtn.addEventListener('click', () => {
  if (stream) stream.getTracks().forEach(t => t.stop());
  if (animationId) cancelAnimationFrame(animationId);
  startBtn.disabled = false;
  stopBtn.disabled = true;
  statusEl.textContent = '停止';
});

function detectLoop() {
  // Task 4 で実装
}
```

**注意:** MediaPipe の CDN パス・モデルパスはバージョンにより変わる。公式ドキュメントで確認すること。

**Step 3: 確認**

開始ボタンでカメラが起動し、映像が表示されること。MediaPipe の読み込みに失敗する場合は、npm でローカルインストールする方式に変更を検討。

**Step 4: コミット**

```bash
git add beard-guard/index.html beard-guard/app.js
git commit -m "feat(beard-guard): add camera and MediaPipe init"
```

---

## Task 4: 手が顔に近い検知ロジック

**Files:**
- Modify: `beard-guard/app.js`

**Step 1: 検知ロジックを追加**

FaceLandmarker が重い場合、HandLandmarker のみで「手が画面中央（顔がある想定エリア）に近い」で代用する簡易版も可。

```javascript
const DETECTION_THRESHOLD = 0.15;  // 正規化座標での距離閾値
const CONSECUTIVE_FRAMES = 10;     // 連続 N フレームで検知
let consecutiveCount = 0;
let alarmPlaying = false;

function isHandNearFace(handLandmarks, faceLandmarks) {
  if (!handLandmarks?.length || !faceLandmarks?.length) return false;
  const handTip = handLandmarks[0][8];  // 人差し指先
  const chin = faceLandmarks[0][152];    // あご付近
  const dx = handTip.x - chin.x;
  const dy = handTip.y - chin.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist < DETECTION_THRESHOLD;
}

// FaceLandmarker を使わない簡易版: 手が画面中央付近（顔がある想定）にあるか
function isHandNearCenter(handLandmarks) {
  if (!handLandmarks?.length) return false;
  const tip = handLandmarks[0][8];
  const cx = 0.5, cy = 0.5;
  const dx = tip.x - cx, dy = tip.y - cy;
  return Math.sqrt(dx*dx + dy*dy) < 0.25;
}
```

**Step 2: detectLoop を実装**

```javascript
function detectLoop() {
  if (!video.videoWidth) {
    animationId = requestAnimationFrame(detectLoop);
    return;
  }
  const results = handLandmarker.detectForVideo(video, performance.now());
  const near = isHandNearCenter(results.landmarks);
  if (near) {
    consecutiveCount++;
    if (consecutiveCount >= CONSECUTIVE_FRAMES) {
      statusEl.textContent = '手が顔に近いです！';
      statusEl.classList.add('alarm');
      playAlarm();
    }
  } else {
    consecutiveCount = 0;
    statusEl.textContent = '監視中';
    statusEl.classList.remove('alarm');
    stopAlarm();
  }
  animationId = requestAnimationFrame(detectLoop);
}
```

**Step 3: 確認**

手を画面中央に近づけると「手が顔に近いです！」と表示されること。

**Step 4: コミット**

```bash
git add beard-guard/app.js
git commit -m "feat(beard-guard): add hand-near-face detection"
```

---

## Task 5: アラーム音

**Files:**
- Modify: `beard-guard/app.js`

**Step 1: Web Audio API でアラームを実装**

```javascript
let alarmInterval = null;

function playAlarm() {
  if (alarmInterval) return;
  alarmInterval = setInterval(() => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 800;
    osc.type = 'sine';
    gain.gain.value = 0.3;
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }, 500);
}

function stopAlarm() {
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
}
```

**Step 2: 確認**

検知時にビープ音が鳴り、手が離れると止まること。

**Step 3: コミット**

```bash
git add beard-guard/app.js
git commit -m "feat(beard-guard): add alarm sound"
```

---

## Task 6: README 更新

**Files:**
- Modify: `README.md`

**Step 1: Beard Guard の説明を追加**

```markdown
## Beard Guard

`beard-guard/index.html` をブラウザで開いて使用。カメラで手が顔に近いことを検知し、アラームで警告。MediaPipe 使用。HTTPS または localhost で動作。
```

**Step 2: コミット**

```bash
git add README.md
git commit -m "docs: add Beard Guard usage to README"
```
