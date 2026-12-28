import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { createDesigns } from './designs.js';
import { createGarden } from './garden.js';

// Injected by build.mjs
const GLB_BASE64 = window.HOUSE_GLB;
const META = window.HOUSE_META;

const LAYER_LABELS = {
  House_Structure: 'Walls & floors',
  House_Roof: 'Roof, parapets & canopy',
  House_Openings: 'Windows & doors',
  Site_Ground: 'Ground',
  Site_Paving: 'Paving & walkways',
  Site_Planting: 'Planting beds & garden',
  Site_Boundary: 'Fences, pillars & gates',
  Site_Helpers: 'North arrow',
  Site_Context: 'Street (context)',
};

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.className = 'labels';
container.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd4e6);
scene.fog = new THREE.Fog(0xbfd4e6, 80, 220);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI - 0.01;

scene.add(new THREE.HemisphereLight(0xdfeaf5, 0x8f8a80, 1.5));
const sun = new THREE.DirectionalLight(0xfff3e0, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
const sc = sun.shadow.camera;
sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 140;
scene.add(sun, sun.target);

// Surroundings outside the plot so the scene doesn't float in the void
const outside = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x8c9a78, roughness: 1 }),
);
outside.rotation.x = -Math.PI / 2;
outside.position.y = -0.34;
outside.receiveShadow = true;
scene.add(outside);

// Plot geometry (glTF metres): plan (X, Y) -> (x, -z)
const [px0, py0, px1, py1] = META.plot_mm.map((v) => v / 1000);
const plotCenter = new THREE.Vector3((px0 + px1) / 2, 0, -(py0 + py1) / 2);
sun.target.position.copy(plotCenter);

const grid = new THREE.GridHelper(60, 60, 0x444444, 0x777777);
grid.position.set(plotCenter.x, -0.28, plotCenter.z);
grid.material.transparent = true;
grid.material.opacity = 0.35;
grid.visible = false;
scene.add(grid);

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------
const layers = {};
let model;

function base64ToArrayBuffer(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

new GLTFLoader().parse(base64ToArrayBuffer(GLB_BASE64), '', (gltf) => {
  model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      const glass = [].concat(o.material).some((m) => m.transparent);
      o.castShadow = !glass;
      o.receiveShadow = true;
    }
  });
  scene.add(model);
  const root = model.getObjectByName('House_Voievozilor3');
  for (const child of root.children) layers[child.name] = child;
  createGarden(layers);
  const designs = createDesigns(model, layers);
  const designSelect = document.getElementById('design');
  const applyDesign = () => {
    document.getElementById('design-description').textContent = designs.apply(designSelect.value);
  };
  designSelect.addEventListener('change', applyDesign);
  applyDesign();
  buildLayerUI();
  buildRoomLabels();
  setView('overview');
  updateSun();
}, (err) => {
  document.getElementById('status').textContent = 'Failed to load model: ' + err;
});

// ---------------------------------------------------------------------------
// Room labels
// ---------------------------------------------------------------------------
const labelGroup = new THREE.Group();
scene.add(labelGroup);

function buildRoomLabels() {
  for (const r of META.rooms) {
    const div = document.createElement('div');
    div.className = 'room-label';
    div.innerHTML = `<b>${r.nr}. ${r.name_en}</b><span>${r.name} · ${r.area_m2.toFixed(2)} m²</span>`;
    const lbl = new CSS2DObject(div);
    lbl.position.set(...r.center);
    labelGroup.add(lbl);
  }
  labelGroup.visible = false;
}

// ---------------------------------------------------------------------------
// Sun
// ---------------------------------------------------------------------------
const north = new THREE.Vector3(...META.north_gltf).normalize();
const east = new THREE.Vector3().crossVectors(north, new THREE.Vector3(0, 1, 0)).normalize();

function updateSun() {
  const az = THREE.MathUtils.degToRad(+document.getElementById('sun-az').value);
  const el = THREE.MathUtils.degToRad(+document.getElementById('sun-el').value);
  document.getElementById('sun-az-v').textContent = compass(+document.getElementById('sun-az').value);
  document.getElementById('sun-el-v').textContent = document.getElementById('sun-el').value + '°';
  // azimuth measured clockwise from north (seen from above)
  const horiz = north.clone().multiplyScalar(Math.cos(az)).add(east.clone().multiplyScalar(Math.sin(az)));
  const dir = horiz.multiplyScalar(Math.cos(el)).add(new THREE.Vector3(0, Math.sin(el), 0));
  sun.position.copy(plotCenter).addScaledVector(dir, 70);
  sun.intensity = 0.6 + 2.2 * Math.sin(el);
}

function compass(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return `${deg}° ${names[Math.round(deg / 45) % 8]}`;
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------
function planToWorld(X, Y, Z) {
  return new THREE.Vector3(X, Z, -Y);
}

const VIEWS = {
  overview: { pos: planToWorld(-14, -14, 22), target: planToWorld(9, 7, 0) },
  street: { pos: planToWorld(-13, 2.5, 2.2), target: planToWorld(3, 8, 1.8) },
  backyard: { pos: planToWorld(34, -2, 11), target: planToWorld(19, 7.5, 0.6) },
  driveway: { pos: planToWorld(6, 30, 8), target: planToWorld(7, 14, 1.8) },
  top: { pos: planToWorld(9.78, 7.1, 50), target: planToWorld(9.8, 7.1, 0) },
};

function setView(name) {
  const v = VIEWS[name];
  camera.position.copy(v.pos);
  controls.target.copy(v.target);
  controls.update();
}

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
function buildLayerUI() {
  const box = document.getElementById('layers');
  for (const [name, node] of Object.entries(layers)) {
    const id = 'layer-' + name;
    const row = document.createElement('label');
    row.innerHTML = `<input type="checkbox" id="${id}" checked> ${LAYER_LABELS[name] ?? name}`;
    row.querySelector('input').addEventListener('change', (e) => { node.visible = e.target.checked; });
    box.appendChild(row);
  }
}

document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
document.getElementById('sun-az').addEventListener('input', updateSun);
document.getElementById('sun-el').addEventListener('input', updateSun);
document.getElementById('opt-labels').addEventListener('change', (e) => { labelGroup.visible = e.target.checked; });
document.getElementById('opt-grid').addEventListener('change', (e) => { grid.visible = e.target.checked; });
document.getElementById('opt-shadows').addEventListener('change', (e) => { sun.castShadow = e.target.checked; });
document.getElementById('btn-screenshot').addEventListener('click', () => {
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.href = renderer.domElement.toDataURL('image/png');
  a.download = 'house_view.png';
  a.click();
});
document.getElementById('toggle-panel').addEventListener('click', () => {
  document.getElementById('panel').classList.toggle('collapsed');
});

// ---------------------------------------------------------------------------
// Picking & measuring
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const info = document.getElementById('info');
const measureGroup = new THREE.Group();
scene.add(measureGroup);
let measuring = false;
let measureStart = null;
const measureBtn = document.getElementById('btn-measure');

measureBtn.addEventListener('click', () => {
  measuring = !measuring;
  measureStart = null;
  measureBtn.classList.toggle('active', measuring);
  info.textContent = measuring ? 'Measure: click the first point' : 'Click on the model to see coordinates';
});
document.getElementById('btn-clear').addEventListener('click', clearMeasure);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') clearMeasure(); });

function clearMeasure() {
  measureGroup.clear();
  measureStart = null;
}

let downAt = null;
let lookPointer = null;
let looking = false;
const lookBtn = document.getElementById('btn-look');

lookBtn.addEventListener('click', () => {
  looking = !looking;
  if (looking) {
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
  }
  controls.enabled = !looking;
  lookPointer = null;
  downAt = null;
  lookBtn.classList.toggle('active', looking);
  lookBtn.setAttribute('aria-pressed', String(looking));
  renderer.domElement.style.cursor = looking ? 'grab' : '';
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary) return;
  downAt = [e.clientX, e.clientY];
  if (looking) {
    lookPointer = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    renderer.domElement.setPointerCapture(e.pointerId);
    renderer.domElement.style.cursor = 'grabbing';
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!looking || !lookPointer || e.pointerId !== lookPointer.id) return;
  const dx = e.clientX - lookPointer.x;
  const dy = e.clientY - lookPointer.y;
  lookPointer.x = e.clientX;
  lookPointer.y = e.clientY;
  if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) lookPointer.moved = true;
  const direction = controls.target.clone().sub(camera.position);
  const spherical = new THREE.Spherical().setFromVector3(direction);
  spherical.theta -= dx * 0.005;
  spherical.phi = THREE.MathUtils.clamp(spherical.phi + dy * 0.005, 0.01, Math.PI - 0.01);
  controls.target.copy(camera.position).add(new THREE.Vector3().setFromSpherical(spherical));
  camera.lookAt(controls.target);
});
renderer.domElement.addEventListener('pointerup', (e) => {
  const moved = lookPointer?.moved;
  if (lookPointer?.id === e.pointerId) {
    lookPointer = null;
    renderer.domElement.style.cursor = looking ? 'grab' : '';
  }
  if (downAt && !moved && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) <= 4) pick(e);
  downAt = null;
});
renderer.domElement.addEventListener('pointercancel', () => {
  lookPointer = null;
  downAt = null;
  renderer.domElement.style.cursor = looking ? 'grab' : '';
});
renderer.domElement.addEventListener('wheel', (e) => {
  if (!looking) return;
  e.preventDefault();
  const delta = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1);
  const distance = THREE.MathUtils.clamp(-delta * 0.003, -3, 3);
  const movement = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(distance);
  camera.position.add(movement);
  controls.target.add(movement);
}, { passive: false });

function pick(e) {
  if (!model) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([model, outside], true).filter((h) => isVisible(h.object));
  if (!hits.length) return;
  const h = hits[0];
  const p = h.point;
  const planTxt = `X ${(p.x).toFixed(2)} m, Y ${(-p.z).toFixed(2)} m, height ${(p.y).toFixed(2)} m`;
  const name = h.object === outside ? 'outside plot' : h.object.name;
  if (!measuring) {
    info.textContent = `${name} — ${planTxt}`;
    return;
  }
  addMarker(p);
  if (!measureStart) {
    measureStart = p.clone();
    info.textContent = 'Measure: click the second point';
    return;
  }
  const d = measureStart.distanceTo(p);
  const dh = Math.hypot(p.x - measureStart.x, p.z - measureStart.z);
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([measureStart, p]),
    new THREE.LineBasicMaterial({ color: 0xff2d55, depthTest: false }),
  );
  line.renderOrder = 10;
  measureGroup.add(line);
  const div = document.createElement('div');
  div.className = 'measure-label';
  div.textContent = `${d.toFixed(2)} m`;
  const lbl = new CSS2DObject(div);
  lbl.position.copy(measureStart).lerp(p, 0.5);
  measureGroup.add(lbl);
  info.textContent = `Distance ${d.toFixed(2)} m (horizontal ${dh.toFixed(2)} m, vertical ${Math.abs(p.y - measureStart.y).toFixed(2)} m)`;
  measureStart = null;
}

function addMarker(p) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2d55, depthTest: false }));
  m.renderOrder = 11;
  m.position.copy(p);
  measureGroup.add(m);
}

function isVisible(o) {
  for (let n = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}

// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop(() => {
  if (controls.enabled) controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
});

function lookFrom(pos, target) {
  camera.position.copy(pos);
  controls.target.copy(target);
  controls.update();
}

window.__viewer = { setView, lookFrom, planToWorld, scene, camera, controls, layers, renderer };
