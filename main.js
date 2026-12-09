import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// Misure configurabili. L'immagine cover.jpg deve contenere retro, dorso e fronte
// in orizzontale, con 5 mm di abbondanza esterna e interna per lato.
const PANEL_MM = 315;
const PANEL_HEIGHT_MM = 315;
const BLEED_MM = 5;
const BOARD_THICKNESS_MM = 1.5;
const SPINE_THICKNESS_MM = 3.5;
const RECORD_DIAMETER_MM = 302;
const RECORD_THICKNESS_MM = 1.5;
const FIT_CLEARANCE_MM = 0.05;
const LABEL_DIAMETER_MM = 100;
const CENTER_HOLE_MM = 7.24;
const OPEN_DURATION_MS = 1200;
const INITIAL_CAMERA_SCALE = 1.15;

const mm = (value) => value / 1000;
const panelWidth = mm(PANEL_MM);
const panelHeight = mm(PANEL_HEIGHT_MM);
const boardThickness = mm(BOARD_THICKNESS_MM);
const spineThickness = mm(SPINE_THICKNESS_MM);
const recordThickness = mm(RECORD_THICKNESS_MM);
const fitClearance = mm(FIT_CLEARANCE_MM);
const recordCenterZ = boardThickness / 2 + fitClearance + recordThickness / 2;
const hingeZ = recordCenterZ;
const spineDepth = 2 * hingeZ + boardThickness;
const sheetWidthMm = PANEL_MM * 2 + SPINE_THICKNESS_MM + BLEED_MM * 2;
const sheetHeightMm = PANEL_HEIGHT_MM + BLEED_MM * 2;

const canvas = document.querySelector("#scene");
const loading = document.querySelector("#loading");
const openButton = document.querySelector("#open-toggle");
const themeButton = document.querySelector("#theme-toggle");
const themeMeta = document.querySelector('meta[name="theme-color"]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 20);
camera.position.set(0.7, 0.43, 0.95).multiplyScalar(INITIAL_CAMERA_SCALE);
camera.lookAt(0, 0, 0);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI;
controls.minDistance = 0.62;
controls.maxDistance = 2.2;
controls.enablePan = false;
controls.target.set(0, 0, 0);
controls.update();

scene.add(new THREE.HemisphereLight(0xffffff, 0x777783, 2.1));

const keyLight = new THREE.DirectionalLight(0xffffff, 3.1);
keyLight.position.set(-0.45, 0.8, 0.8);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdce6ff, 1.15);
fillLight.position.set(0.7, 0.25, -0.6);
scene.add(fillLight);

const mockup = new THREE.Group();
mockup.rotation.set(-0.035, -0.07, 0.025);
scene.add(mockup);

const boardMaterial = new THREE.MeshStandardMaterial({
  color: 0xf7f6f1,
  roughness: 0.88,
  metalness: 0,
});
const whiteInnerMaterial = boardMaterial;
function makeCoverMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0,
  });
}
const coverMaterial = makeCoverMaterial();
const backCoverMaterial = makeCoverMaterial();
const spineCoverMaterial = makeCoverMaterial();
const movingRightEdgeMaterial = makeCoverMaterial();
const movingTopEdgeMaterial = makeCoverMaterial();
const movingBottomEdgeMaterial = makeCoverMaterial();
const fixedLeftEdgeMaterial = makeCoverMaterial();
const fixedTopEdgeMaterial = makeCoverMaterial();
const fixedBottomEdgeMaterial = makeCoverMaterial();

function makeFallbackTexture() {
  const checker = document.createElement("canvas");
  checker.width = 512;
  checker.height = 256;
  const context = checker.getContext("2d");
  const tileSize = 32;
  for (let y = 0; y < checker.height; y += tileSize) {
    for (let x = 0; x < checker.width; x += tileSize) {
      context.fillStyle = ((x / tileSize + y / tileSize) % 2) ? "#c8c8c8" : "#ededed";
      context.fillRect(x, y, tileSize, tileSize);
    }
  }
  context.fillStyle = "#555";
  context.font = "bold 20px new-order, sans-serif";
  context.textAlign = "center";
  context.fillText("INSERISCI assets/cover.jpg", checker.width / 2, checker.height / 2);
  const texture = new THREE.CanvasTexture(checker);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function loadCoverTexture() {
  return new Promise((resolve) => {
    new THREE.TextureLoader().load(
      "./assets/cover.jpg",
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        resolve(texture);
      },
      undefined,
      () => {
        console.warn("Impossibile caricare assets/cover.jpg: uso la texture segnaposto.");
        resolve(makeFallbackTexture());
      },
    );
  });
}

// Ritaglia UV usando le misure fisiche: si salta il bleed sul lato visibile e si
// assegna ai pannelli soltanto la loro porzione di stampa, lasciando bleed/dorso
// alle rispettive zone. Texture.offset/repeat lavora in coordinate normalizzate.
function cropCover(texture, startXmm, widthMm, startYmm = BLEED_MM, heightMm = PANEL_HEIGHT_MM) {
  const cropped = texture.clone();
  cropped.repeat.set(widthMm / sheetWidthMm, heightMm / sheetHeightMm);
  cropped.offset.set(startXmm / sheetWidthMm, startYmm / sheetHeightMm);
  cropped.needsUpdate = true;
  return cropped;
}

const frontTexturePromise = loadCoverTexture();

const fixedPanel = new THREE.Mesh(
  new THREE.BoxGeometry(panelWidth, panelHeight, boardThickness),
  [boardMaterial, fixedLeftEdgeMaterial, fixedTopEdgeMaterial, fixedBottomEdgeMaterial, whiteInnerMaterial, backCoverMaterial],
);
fixedPanel.position.set(spineThickness / 2 + panelWidth / 2, 0, 0);
mockup.add(fixedPanel);

const hinge = new THREE.Group();
hinge.position.set(spineThickness / 2, 0, hingeZ);
mockup.add(hinge);

const movingPanel = new THREE.Mesh(
  new THREE.BoxGeometry(panelWidth, panelHeight, boardThickness),
  [movingRightEdgeMaterial, boardMaterial, movingTopEdgeMaterial, movingBottomEdgeMaterial, coverMaterial, whiteInnerMaterial],
);
movingPanel.position.x = panelWidth / 2;
// In chiusura il pannello poggia sopra il disco; ruotando di mezzo giro torna
// sul piano interno senza attraversare né cartoncino né vinile.
movingPanel.position.z = hingeZ;
hinge.add(movingPanel);

const spineTexturePromise = frontTexturePromise.then((texture) =>
  cropCover(texture, BLEED_MM + PANEL_MM, SPINE_THICKNESS_MM),
);
const spine = new THREE.Mesh(
  new THREE.BoxGeometry(spineThickness, panelHeight, spineDepth),
  [boardMaterial, boardMaterial, boardMaterial, boardMaterial, spineCoverMaterial, spineCoverMaterial],
);
mockup.add(spine);

const recordGrooveMap = (() => {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 1024;
  textureCanvas.height = 1024;
  const context = textureCanvas.getContext("2d");
  context.fillStyle = "#bdbdbd";
  context.fillRect(0, 0, 1024, 1024);
  const center = 512;
  for (let radius = 175; radius < 507; radius += 3) {
    context.strokeStyle = radius % 6 === 0 ? "#a4a4a4" : "#d4d4d4";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
})();

function makeAnnulusGeometry(outerRadius, innerRadius, depth) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 128,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

const recordRadius = mm(RECORD_DIAMETER_MM) / 2;
const holeRadius = mm(CENTER_HOLE_MM) / 2;
const recordMaterial = new THREE.MeshStandardMaterial({
  color: 0xc1c6ce,
  roughness: 0.28,
  metalness: 0.14,
  roughnessMap: recordGrooveMap,
});
const record = new THREE.Mesh(
  makeAnnulusGeometry(recordRadius, holeRadius, recordThickness),
  recordMaterial,
);
record.position.set(
  spineThickness / 2 + panelWidth / 2,
  0,
  recordCenterZ,
);
mockup.add(record);

const labelRadius = mm(LABEL_DIAMETER_MM) / 2;
const label = new THREE.Mesh(
  makeAnnulusGeometry(labelRadius, holeRadius, mm(0.12)),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }),
);
label.position.set(record.position.x, record.position.y, record.position.z + recordThickness / 2 + mm(0.06));
mockup.add(label);

mockup.updateMatrixWorld(true);
const recordTarget = record.getWorldPosition(new THREE.Vector3());
const spineTarget = spine.getWorldPosition(new THREE.Vector3());
const cameraOffset = camera.position.clone().sub(controls.target);
controls.target.copy(recordTarget);
camera.position.copy(recordTarget).add(cameraOffset);
camera.lookAt(recordTarget);
controls.update();
const orbitTargetFrom = recordTarget.clone();
const orbitTargetTo = recordTarget.clone();

let isOpen = false;
let animationStart = 0;
let animationFrom = 0;
let animationTo = 0;
let dampingFrames = 0;
let renderQueued = false;

function requestRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(renderFrame);
}

function renderFrame(now) {
  renderQueued = false;
  if (animationStart) {
    const progress = Math.min((now - animationStart) / OPEN_DURATION_MS, 1);
    const eased = progress < 0.5
      ? 4 * progress ** 3
      : 1 - ((-2 * progress + 2) ** 3) / 2;
    hinge.rotation.y = animationFrom + (animationTo - animationFrom) * eased;
    const nextTarget = orbitTargetFrom.clone().lerp(orbitTargetTo, eased);
    const cameraShift = nextTarget.clone().sub(controls.target);
    controls.target.copy(nextTarget);
    camera.position.add(cameraShift);
    if (progress === 1) animationStart = 0;
  }

  controls.update();
  renderer.render(scene, camera);

  if (animationStart || dampingFrames > 0) {
    if (dampingFrames > 0) dampingFrames -= 1;
    requestRender();
  }
}

function setOpen(nextOpen) {
  if (isOpen === nextOpen && !animationStart) return;
  isOpen = nextOpen;
  animationFrom = hinge.rotation.y;
  animationTo = isOpen ? -Math.PI : 0;
  orbitTargetFrom.copy(controls.target);
  orbitTargetTo.copy(isOpen ? spineTarget : recordTarget);
  animationStart = performance.now();
  openButton.textContent = isOpen ? "Close" : "Open";
  openButton.setAttribute("aria-expanded", String(isOpen));
  requestRender();
}

openButton.addEventListener("click", () => setOpen(!isOpen));
controls.addEventListener("change", requestRender);
controls.addEventListener("start", () => {
  dampingFrames = -1;
});
controls.addEventListener("end", () => {
  dampingFrames = 60;
  requestRender();
});

let pointerStart = null;
canvas.addEventListener("pointerdown", (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener("pointerup", (event) => {
  if (!pointerStart) return;
  const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  pointerStart = null;
  if (moved > 6) return;

  const bounds = canvas.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
    -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects([movingPanel, fixedPanel], false)[0];
  if (hit && hit.face && Math.abs(hit.face.normal.z) > 0.5) setOpen(!isOpen);
});
canvas.addEventListener("pointercancel", () => {
  pointerStart = null;
});

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === "dark";
  const background = dark ? 0x1c1c1e : 0xe9e9e9;
  scene.background = new THREE.Color(background);
  themeButton.innerHTML = `<span aria-hidden="true">${dark ? "☀" : "☾"}</span>`;
  themeButton.setAttribute("aria-label", dark ? "Attiva tema chiaro" : "Attiva tema scuro");
  themeMeta.setAttribute("content", dark ? "#1c1c1e" : "#e9e9e9");
  localStorage.setItem("gatefold-theme", theme);
  requestRender();
}

const savedTheme = localStorage.getItem("gatefold-theme");
const initialTheme = savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
applyTheme(initialTheme);
themeButton.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

function resize() {
  const width = Math.max(canvas.clientWidth, 1);
  const height = Math.max(canvas.clientHeight, 1);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  requestRender();
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", resize);
resize();

Promise.all([frontTexturePromise, spineTexturePromise]).then(([texture, spineTexture]) => {
  const frontTexture = cropCover(texture, BLEED_MM + PANEL_MM + SPINE_THICKNESS_MM, PANEL_MM);
  const backTexture = cropCover(texture, BLEED_MM, PANEL_MM);
  const frontTopBleed = cropCover(texture, BLEED_MM + PANEL_MM + SPINE_THICKNESS_MM, PANEL_MM, BLEED_MM + PANEL_HEIGHT_MM, BLEED_MM);
  const frontBottomBleed = cropCover(texture, BLEED_MM + PANEL_MM + SPINE_THICKNESS_MM, PANEL_MM, 0, BLEED_MM);
  const frontSideBleed = cropCover(texture, BLEED_MM + PANEL_MM + SPINE_THICKNESS_MM + PANEL_MM, BLEED_MM);
  const backTopBleed = cropCover(texture, BLEED_MM, PANEL_MM, BLEED_MM + PANEL_HEIGHT_MM, BLEED_MM);
  const backBottomBleed = cropCover(texture, BLEED_MM, PANEL_MM, 0, BLEED_MM);
  const backSideBleed = cropCover(texture, 0, BLEED_MM);
  movingPanel.material[4].map = frontTexture;
  movingPanel.material[4].needsUpdate = true;
  backCoverMaterial.map = backTexture;
  backCoverMaterial.needsUpdate = true;
  spineCoverMaterial.map = spineTexture;
  spineCoverMaterial.needsUpdate = true;
  movingRightEdgeMaterial.map = frontSideBleed;
  movingTopEdgeMaterial.map = frontTopBleed;
  movingBottomEdgeMaterial.map = frontBottomBleed;
  fixedLeftEdgeMaterial.map = backSideBleed;
  fixedTopEdgeMaterial.map = backTopBleed;
  fixedBottomEdgeMaterial.map = backBottomBleed;
  [
    movingRightEdgeMaterial,
    movingTopEdgeMaterial,
    movingBottomEdgeMaterial,
    fixedLeftEdgeMaterial,
    fixedTopEdgeMaterial,
    fixedBottomEdgeMaterial,
  ].forEach((material) => { material.needsUpdate = true; });
  spine.material[4].needsUpdate = true;
  spine.material[5].needsUpdate = true;
  loading.hidden = true;
  requestRender();
});

requestRender();
