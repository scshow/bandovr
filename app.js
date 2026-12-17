import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const stage = document.querySelector("#stage");
const loading = document.querySelector("#loading");
const errorBox = document.querySelector("#error");
const intro = document.querySelector("#intro");
const hud = document.querySelector("#hud");
const foodInfo = document.querySelector("#foodInfo");
const titleEl = document.querySelector("#foodTitle");
const descEl = document.querySelector("#foodDesc");
const progressEl = document.querySelector("#gazeProgress");
const toast = document.querySelector("#toast");

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1200);
camera.position.set(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setSize(Math.max(stage.clientWidth, 1), Math.max(stage.clientHeight, 1), false);
stage.appendChild(renderer.domElement);

const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);
const clock = new THREE.Clock();
const textureLoader = new THREE.TextureLoader();
let motionEnabled = false;
let deviceOrientation = null;
const screenQuaternion = new THREE.Quaternion();
const cameraCorrection = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
let stereoMode = false;
const stereoCamera = new THREE.StereoCamera();
stereoCamera.aspect = 0.5;
stereoCamera.eyeSep = 0.064;
let activeFood = null;
let gazeTarget = null;
let gazeStart = 0;
let pointerDown = false;
let lastX = 0, lastY = 0;
let yaw = 0, pitch = 0;
let dragMoved = false;

const panorama = new THREE.Mesh(
  new THREE.SphereGeometry(500, 72, 48),
  new THREE.MeshBasicMaterial({ color: 0x777777, side: THREE.BackSide })
);
scene.add(panorama);

textureLoader.load("./assets/banquet-panorama.jpg", texture => {
  texture.colorSpace = THREE.SRGBColorSpace;
  panorama.material.map = texture;
  panorama.material.color.set(0xffffff);
  panorama.material.needsUpdate = true;
  loading.classList.add("hidden");
}, undefined, () => {
  loading.textContent = "全景背景載入失敗，請確認 assets/banquet-panorama.jpg 路徑。";
  errorBox.classList.remove("hidden");
});

const foodItems = [
  { id: 1, title: "海味珍饌", desc: "宴席海鮮料理・欣賞動態美食展示", file: "./assets/food-1.gif", angle: -0.95, y: -1.15 },
  { id: 2, title: "鮮蝦佳餚", desc: "宴席特色蝦料理・欣賞動態美食展示", file: "./assets/food-2.gif", angle: -0.25, y: -1.25 },
  { id: 3, title: "暖心湯品", desc: "經典宴席湯品・欣賞動態美食展示", file: "./assets/food-3.gif", angle: 0.55, y: -1.1 },
  { id: 4, title: "招牌料理", desc: "辦桌特色佳餚・欣賞動態美食展示", file: "./assets/food-4.gif", angle: 1.25, y: -1.2 }
];

const hotspotGroup = new THREE.Group();
scene.add(hotspotGroup);
const foodGroup = new THREE.Group();
scene.add(foodGroup);

function makeLabelTexture(text, sub = "凝視 2 秒") {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 192;
  const ctx = c.getContext("2d");
  ctx.clearRect(0,0,c.width,c.height);
  ctx.fillStyle = "rgba(45,8,16,.88)";
  roundRect(ctx, 8, 8, 496, 176, 38); ctx.fill();
  ctx.strokeStyle = "#f6d17d"; ctx.lineWidth = 6;
  roundRect(ctx, 8, 8, 496, 176, 38); ctx.stroke();
  ctx.fillStyle = "#ffe1a0"; ctx.font = "bold 48px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(text, 256, 88);
  ctx.fillStyle = "#fff5e6"; ctx.font = "30px sans-serif";
  ctx.fillText(sub, 256, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}

function positionAt(angle, radius, y) {
  return new THREE.Vector3(Math.sin(angle)*radius, y, -Math.cos(angle)*radius);
}

const hotspotMeshes = [];
foodItems.forEach(item => {
  const group = new THREE.Group();
  group.position.copy(positionAt(item.angle, 5.2, item.y));
  group.lookAt(0, item.y, 0);
  const disk = new THREE.Mesh(
    new THREE.CircleGeometry(0.31, 40),
    new THREE.MeshBasicMaterial({ color: 0xf5c65e, transparent: true, opacity: .96, side: THREE.DoubleSide })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.42, 40),
    new THREE.MeshBasicMaterial({ color: 0xfff0bb, side: THREE.DoubleSide })
  );
  ring.position.z = 0.012;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, .58),
    new THREE.MeshBasicMaterial({ map: makeLabelTexture(item.title), transparent: true, side: THREE.DoubleSide })
  );
  label.position.y = .62;
  group.add(disk, ring, label);
  group.userData = { kind: "food", item };
  hotspotGroup.add(group);
  hotspotMeshes.push(group);
});

function makeGifCanvasTexture(url) {
  const canvas = document.createElement("canvas");
  canvas.width = 480; canvas.height = 360;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  let animator = null;
  // gifler draws decoded GIF frames onto this canvas, keeping the GIF animated as a 3D texture.
  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/gifler@0.1.0/gifler.min.js";
  script.onload = () => {
    if (window.gifler) {
      try {
        window.gifler(url).get(anim => {
          animator = anim;
          anim.animateInCanvas(canvas);
          tex.needsUpdate = true;
        });
      } catch(e) { drawFallback(); }
    } else drawFallback();
  };
  script.onerror = drawFallback;
  document.head.appendChild(script);
  function drawFallback() {
    const img = new Image();
    img.onload = () => { ctx.clearRect(0,0,480,360); ctx.drawImage(img,0,0,480,360); tex.needsUpdate = true; };
    img.src = url;
  }
  return tex;
}

let currentPanel = null;
function openFood(item) {
  if (activeFood) return;
  activeFood = item;
  hotspotGroup.visible = false;
  const panel = new THREE.Group();
  const texture = makeGifCanvasTexture(item.file);
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 1.62),
    new THREE.MeshBasicMaterial({ color: 0xffffff, map: texture, side: THREE.DoubleSide })
  );
  const backing = new THREE.Mesh(
    new THREE.PlaneGeometry(2.28, 1.75),
    new THREE.MeshBasicMaterial({ color: 0x4b111b, side: THREE.DoubleSide })
  );
  backing.position.z = -0.025;
  const title = new THREE.Mesh(
    new THREE.PlaneGeometry(2.28, .36),
    new THREE.MeshBasicMaterial({ map: makeLabelTexture(item.title, "囍宴料理展示"), transparent: true, side: THREE.DoubleSide })
  );
  title.position.y = .98;
  const close = new THREE.Mesh(
    new THREE.PlaneGeometry(.72, .34),
    new THREE.MeshBasicMaterial({ map: makeLabelTexture("關閉", "返回會場"), transparent: true, side: THREE.DoubleSide })
  );
  close.position.set(1.12, .98, .02);
  close.scale.set(.55,.55,1);
  close.userData = { kind: "close" };
  panel.add(backing, frame, title, close);
  // Position panel near the selected banquet table, facing toward the viewer.
  panel.position.copy(positionAt(item.angle, 3.55, -1.15));
  panel.lookAt(camera.position);
  panel.userData = { item };
  foodGroup.add(panel);
  currentPanel = panel;
  titleEl.textContent = item.title;
  descEl.textContent = item.desc;
  foodInfo.classList.remove("hidden");
  toast.textContent = "料理動畫已開啟；凝視展示牌右上角可關閉";
}

function closeFood() {
  if (!activeFood) return;
  foodGroup.clear();
  activeFood = null;
  currentPanel = null;
  hotspotGroup.visible = true;
  foodInfo.classList.add("hidden");
  toast.textContent = "將視線移到料理圖示";
}

function getTargets() {
  if (activeFood && currentPanel) return currentPanel.children.filter(o => o.userData.kind === "close");
  return hotspotMeshes.filter(o => o.visible);
}

function updateGaze(now) {
  raycaster.setFromCamera(center, camera);
  const targets = getTargets();
  const hits = raycaster.intersectObjects(targets, true);
  let target = null;
  if (hits.length) {
    let obj = hits[0].object;
    while (obj && !obj.userData.kind) obj = obj.parent;
    target = obj;
  }
  if (!target) {
    gazeTarget = null; gazeStart = 0; progressEl.style.opacity = "0";
    return;
  }
  if (target !== gazeTarget) {
    gazeTarget = target; gazeStart = now;
  }
  const progress = Math.min(1, (now - gazeStart) / 2000);
  progressEl.style.opacity = "1";
  progressEl.style.transform = `rotate(${progress * 360 - 45}deg)`;
  progressEl.style.borderTopColor = "#ffd46e";
  progressEl.style.borderRightColor = progress > .5 ? "#ffd46e" : "transparent";
  if (progress >= 1) {
    if (target.userData.kind === "food") openFood(target.userData.item);
    else if (target.userData.kind === "close") closeFood();
    gazeTarget = null; gazeStart = 0; progressEl.style.opacity = "0";
  }
}

function handleTap() {
  raycaster.setFromCamera(center, camera);
  const hits = raycaster.intersectObjects(getTargets(), true);
  if (!hits.length) return;
  let obj = hits[0].object;
  while (obj && !obj.userData.kind) obj = obj.parent;
  if (!obj) return;
  if (obj.userData.kind === "food") openFood(obj.userData.item);
  if (obj.userData.kind === "close") closeFood();
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(Math.max(w, 1), Math.max(h, 1), false);
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => {
  setTimeout(() => {
    resize();
    if (intro.classList.contains("hidden")) {
      setStereoMode(window.innerWidth > window.innerHeight);
      if (window.innerWidth <= window.innerHeight) {
        toast.textContent = "請將手機橫向旋轉以使用左右眼 VR 模式";
      }
    }
  }, 250);
});

renderer.domElement.addEventListener("pointerdown", e => {
  pointerDown = true; dragMoved = false; lastX = e.clientX; lastY = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener("pointermove", e => {
  if (!pointerDown || motionEnabled) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  if (Math.abs(dx)+Math.abs(dy) > 2) dragMoved = true;
  yaw -= dx * .004;
  pitch = THREE.MathUtils.clamp(pitch - dy * .003, -1.35, 1.35);
  camera.rotation.order = "YXZ";
  camera.rotation.set(pitch, yaw, 0);
  lastX = e.clientX; lastY = e.clientY;
});
renderer.domElement.addEventListener("pointerup", () => {
  if (pointerDown && !dragMoved) handleTap();
  pointerDown = false;
});
renderer.domElement.addEventListener("pointercancel", () => pointerDown = false);

function setStereoMode(enabled) {
  stereoMode = enabled;
  document.body.classList.toggle("vr-mode", stereoMode);
  document.querySelector("#vrBtn").classList.toggle("active", stereoMode);
  document.querySelector("#vrBtn").textContent = stereoMode ? "◉ 一般觀看模式" : "◉ VR 眼鏡模式";
  toast.textContent = stereoMode
    ? "左右眼 VR 模式：請將手機橫向放入眼鏡"
    : "已返回一般全景模式";
}

document.querySelector("#enterBtn").addEventListener("click", () => {
  intro.classList.add("hidden");
  hud.classList.remove("hidden");
  // 只有橫向畫面才自動分割左右眼；直向先維持單眼，避免畫面被壓窄。
  const landscape = window.innerWidth > window.innerHeight;
  setStereoMode(landscape);
  if (!landscape) {
    toast.textContent = "請先將手機橫向旋轉，即可進入左右眼 VR 畫面";
  }
});
document.querySelector("#closeFoodBtn").addEventListener("click", closeFood);
document.querySelector("#helpBtn").addEventListener("click", () => document.querySelector("#helpPanel").classList.remove("hidden"));
document.querySelector("#helpClose").addEventListener("click", () => document.querySelector("#helpPanel").classList.add("hidden"));
document.querySelector("#resetBtn").addEventListener("click", () => {
  yaw = 0; pitch = 0;
  camera.rotation.set(0,0,0);
  if (motionEnabled) {
    window.removeEventListener("deviceorientation", onDeviceOrientation, true);
    motionEnabled = false;
    document.querySelector("#motionBtn").classList.remove("active");
    document.querySelector("#motionBtn").textContent = "⌖ 啟用手機感應";
  }
  yaw = 0; pitch = 0;
});
document.querySelector("#motionBtn").addEventListener("click", enableMotion);
document.querySelector("#vrBtn").addEventListener("click", () => {
  setStereoMode(!stereoMode);
});

// VR 全螢幕觀看時，提供鍵盤 Esc／雙擊畫面返回一般模式的方式。
window.addEventListener("keydown", event => {
  if (event.key === "Escape" && stereoMode) setStereoMode(false);
});
renderer.domElement.addEventListener("dblclick", () => {
  if (stereoMode) setStereoMode(false);
});

async function enableMotion() {
  try {
    if (typeof DeviceOrientationEvent !== "undefined" &&
        typeof DeviceOrientationEvent.requestPermission === "function") {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission !== "granted") throw new Error("未取得手機動作感應權限。");
    }
    window.addEventListener("deviceorientation", onDeviceOrientation, true);
    motionEnabled = true;
    document.querySelector("#motionBtn").classList.add("active");
    document.querySelector("#motionBtn").textContent = "✓ 手機感應已啟用";
    toast.textContent = "手機感應已啟用，請轉動手機環視";
  } catch (err) {
    errorBox.textContent = "無法啟用手機感應：" + (err.message || err) + "。請使用 HTTPS 網址並允許感應器權限。";
    errorBox.classList.remove("hidden");
  }
}

function onDeviceOrientation(event) {
  if (event.alpha == null || event.beta == null || event.gamma == null) return;
  const alpha = THREE.MathUtils.degToRad(event.alpha);
  const beta = THREE.MathUtils.degToRad(event.beta);
  const gamma = THREE.MathUtils.degToRad(event.gamma);
  const euler = new THREE.Euler(beta, alpha, -gamma, "YXZ");
  const orient = THREE.MathUtils.degToRad(
    (screen.orientation && screen.orientation.angle !== undefined)
      ? screen.orientation.angle
      : (window.orientation || 0)
  );
  screenQuaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -orient);
  camera.quaternion.setFromEuler(euler).multiply(cameraCorrection).multiply(screenQuaternion);
}

function renderStereo() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const halfW = Math.floor(w / 2);

  // 使用 Three.js StereoCamera 建立左右眼視角，呈現標準並排立體畫面。
  stereoCamera.aspect = 0.5;
  stereoCamera.eyeSep = 0.064;
  stereoCamera.update(camera);

  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, halfW, h);
  renderer.setScissor(0, 0, halfW, h);
  renderer.render(scene, stereoCamera.cameraL);

  renderer.setViewport(halfW, 0, w - halfW, h);
  renderer.setScissor(halfW, 0, w - halfW, h);
  renderer.render(scene, stereoCamera.cameraR);

  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
}

function animate(now) {
  requestAnimationFrame(animate);
  if (currentPanel) currentPanel.lookAt(camera.position);
  if (!stereoMode) {
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, stage.clientWidth, stage.clientHeight);
    renderer.render(scene, camera);
  } else renderStereo();
  if (!intro.classList.contains("hidden")) return;
  updateGaze(now);
}
requestAnimationFrame(animate);

// Friendly error if opened directly as file:// instead of HTTPS/local server.
if (location.protocol === "file:") {
  errorBox.textContent = "請透過 GitHub Pages HTTPS 網址，或使用本機伺服器預覽；直接雙擊 index.html 會被瀏覽器限制載入模組。";
  errorBox.classList.remove("hidden");
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) resize();
});
