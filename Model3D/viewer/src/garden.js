// The garden from Garden/ANA.pdf (lawn and planting zones) and the renders next to it (species and placing).
// Coordinates are survey plan metres: X from the street to the rear, Y from the bedroom side to the driveway side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GROUND = -0.30;
const BED = -0.27;          // mulch and lawn on soil
const ON_PAVING = -0.14;    // beds laid over the modelled paving (top is -0.15)

// [x0, y0, x1, y1], scaled from the plan between the house faces and plot boundaries.
const LAWNS = [
  ['Front lawn', [[-2.61, -0.92, -0.96, 1.61], [-3.81, 1.61, -0.96, 5.65]]],
  ['Rear lawn', [[19.08, -1.44, 23.0, 0], [13.55, 0, 23.0, 4.04], [13.55, 4.04, 22.08, 6.91]]],
];
const BEDS = [
  // bedroom-side boundary, from the street to the rear corner
  [-4.65, -2.6, 13.55, -0.92], [13.55, -2.6, 19.08, 0], [19.08, -2.6, 23.0, -1.44],
  // rear boundary
  [23.0, -2.6, 24.64, 4.04], [22.08, 4.04, 24.64, 6.91],
  // front garden: along the street fence and between the lawn and the entrance walkway
  [-4.65, -0.92, -3.81, 5.65], [-3.81, -0.92, -2.61, 1.61], [-4.65, 5.65, -0.96, 6.4],
];
// Walkways on the plan are already the paving in the base model. A second slab at the
// same height flickers, so they are not drawn again here.

// Seeded, so the planting looks the same on every load.
let seed = 7;
const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (b - a) * (seed / 2147483647);
};

function noiseTexture(base, spread) {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const k = 1 + rnd(-spread, spread);
    data.set([...base.map((c) => Math.min(255, c * k)), 255], i * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createGarden(layers) {
  seed = 7;
  const garden = new THREE.Group();
  const verge = new THREE.Group();
  garden.name = 'Project garden';
  verge.name = 'Project verge planting';
  layers.Site_Planting.add(garden);
  layers.Site_Context.add(verge);

  const lawnMat = new THREE.MeshStandardMaterial({ map: noiseTexture([96, 142, 48], 0.22), roughness: 1 });
  const mulchMat = new THREE.MeshStandardMaterial({ map: noiseTexture([104, 62, 48], 0.4), roughness: 1 });
  const soilMat = new THREE.MeshStandardMaterial({ map: noiseTexture([112, 82, 58], 0.3), roughness: 1 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xcfe6ea, roughness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false,
  });

  // Plant parts are merged per name and colour to keep the draw calls low.
  const buckets = new Map();
  let target = garden;
  function add(name, color, geometry, position, rotation, scale) {
    const matrix = new THREE.Matrix4().compose(
      position,
      new THREE.Quaternion().setFromEuler(rotation ?? new THREE.Euler()),
      scale ?? new THREE.Vector3(1, 1, 1),
    );
    const part = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    part.deleteAttribute('uv');
    part.applyMatrix4(matrix);
    const key = `${target.name}|${name}|${color}`;
    if (!buckets.has(key)) buckets.set(key, { group: target, name, color, parts: [] });
    buckets.get(key).parts.push(part);
  }

  const at = (x, y, h) => new THREE.Vector3(x, h, -y);
  const size = (x, y, z) => new THREE.Vector3(x, y, z);
  const spin = () => new THREE.Euler(rnd(0, 6.3), rnd(0, 6.3), rnd(0, 6.3));
  const leafGeo = new THREE.OctahedronGeometry(1, 0);
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const ballGeo = new THREE.IcosahedronGeometry(1, 3);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const stemGeo = new THREE.CylinderGeometry(0.7, 1, 1, 6);
  const coneGeo = new THREE.ConeGeometry(1, 1, 9);

  const block = (name, color, x0, y0, h0, x1, y1, h1) =>
    add(name, color, unitBox, at((x0 + x1) / 2, (y0 + y1) / 2, (h0 + h1) / 2), null, size(x1 - x0, h1 - h0, y1 - y0));

  function surface(name, mat, x0, y0, x1, y1, top, bottom = GROUND) {
    const geometry = new THREE.BoxGeometry(x1 - x0, top - bottom, y1 - y0);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.copy(at((x0 + x1) / 2, (y0 + y1) / 2, (top + bottom) / 2));
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      geometry.attributes.uv.setXY(i, (position.getX(i) + mesh.position.x) / 1.5, (position.getZ(i) + mesh.position.z) / 1.5);
    }
    mesh.name = name;
    mesh.receiveShadow = true;
    garden.add(mesh);
  }

  // A cloud of small leaves around an ellipsoid.
  function foliage(name, color, x, y, h, rx, ry, count, leaf) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection.call
        ? new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize() : null;
      v.multiplyScalar(rnd(0.7, 1.05));
      add(name, color, leafGeo, at(x + v.x * rx, y + v.z * rx, h + v.y * ry), spin(),
        size(leaf * rnd(0.7, 1.3), leaf * 0.45, leaf * rnd(0.6, 1.1)));
    }
  }

  function shrub(name, color, x, y, r, height, { bloom, base = BED, leaf = 0.065 } = {}) {
    const h = base + height * 0.5;
    add(name, color, blobGeo, at(x, y, h), spin(), size(r * 0.68, r * 0.68, r * 0.68).min(size(r, height * 0.4, r)));
    foliage(name, color, x, y, h, r, height * 0.5, Math.round(90 + r * r * 500), Math.min(leaf, r * 0.35));
    if (!bloom) return;
    for (let i = 0; i < Math.round(8 + r * 28); i++) {
      const a = rnd(0, 6.3);
      const d = Math.sqrt(rnd()) * 0.95;
      add(`${name} flowers`, bloom, blobGeo,
        at(x + Math.cos(a) * d * r, y + Math.sin(a) * d * r, h + Math.sqrt(1 - d * d) * height * 0.5), spin(),
        size(0.055, 0.045, 0.055));
    }
  }

  function ball(name, color, x, y, r, base = BED) {
    add(name, color, ballGeo, at(x, y, base + r * 0.85), null, size(r, r, r));
    foliage(name, color, x, y, base + r * 0.85, r, r, Math.round(r * 500), 0.035);
  }

  function grass(name, color, x, y, r, height, base = BED) {
    for (let i = 0; i < 90; i++) {
      const a = rnd(0, 6.3);
      const lean = rnd(0.05, 0.75);
      const length = height * rnd(0.65, 1);
      const reach = Math.sin(lean) * length / 2;
      add(name, color, coneGeo,
        at(x + Math.cos(a) * (reach + r * 0.15), y + Math.sin(a) * (reach + r * 0.15), base + Math.cos(lean) * length / 2),
        new THREE.Euler(-Math.sin(a) * lean, 0, -Math.cos(a) * lean), size(0.012, length, 0.012));
    }
  }

  // Salvia and lavender: a leafy cushion with upright flower spikes.
  function spikes(name, bloom, x, y, r, height, base = BED) {
    shrub(name, 0x687b52, x, y, r, height * 0.55, { base, leaf: 0.045 });
    for (let i = 0; i < Math.round(r * 100); i++) {
      const px = x + rnd(-r, r) * 0.8;
      const py = y + rnd(-r, r) * 0.8;
      add(`${name} flowers`, bloom, coneGeo, at(px, py, base + height * rnd(0.6, 0.9)),
        new THREE.Euler(rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2)), size(0.028, height * 0.45, 0.028));
    }
  }

  function trunk(name, color, x, y, height, radius, base = BED) {
    add(name, color, stemGeo, at(x, y, base + height / 2), null, size(radius, height, radius));
  }

  function tree(name, color, x, y, height, r, { bloom, bark = 0x5d4a3a, base = BED } = {}) {
    const centre = base + height - r * 0.85;
    trunk(`${name} trunk`, bark, x, y, centre - base, 0.04 + height * 0.015, base);
    const clumps = [[0, 0, 0, 0.7], [0, 0, 0.45, 0.55]];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + rnd(0, 0.5);
      clumps.push([Math.cos(a) * 0.55, Math.sin(a) * 0.55, rnd(-0.35, 0.25), rnd(0.4, 0.55)]);
    }
    for (const [dx, dy, dz, k] of clumps) {
      const [cx, cy, ch] = [x + dx * r, y + dy * r, centre + dz * r];
      foliage(name, color, cx, cy, ch, k * r, k * r * 0.85, Math.round(110 * r), 0.085);
      if (bloom) foliage(`${name} flowers`, bloom, cx, cy, ch, k * r, k * r * 0.85, Math.round(35 * r), 0.05);
    }
  }

  function conifer(name, color, x, y, height, r, base = BED) {
    trunk(`${name} trunk`, 0x5d4a3a, x, y, height * 0.3, 0.06, base);
    add(name, color, coneGeo, at(x, y, base + height * 0.5), null, size(r * 0.55, height * 0.9, r * 0.55));
    for (let i = 0; i < Math.round(260 + height * r * 400); i++) {
      const t = 1 - Math.sqrt(rnd());
      const a = rnd(0, 6.3);
      const d = r * (1 - t) * rnd(0.75, 1.05) + 0.02;
      add(name, color, leafGeo, at(x + Math.cos(a) * d, y + Math.sin(a) * d, base + 0.1 + t * (height - 0.12)),
        new THREE.Euler(rnd(-0.4, 0.4), -a, rnd(-0.6, -0.1)), size(0.09, 0.035, 0.045));
    }
  }

  function birch(x, y, height) {
    trunk('Birch trunk', 0xe4e1d8, x, y, height * 0.8, 0.055);
    for (let h = 0.4; h < height * 0.6; h += rnd(0.2, 0.4)) {
      add('Birch bark marks', 0x3d3b36, stemGeo, at(x, y, BED + h), null, size(0.057, 0.035, 0.057));
    }
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const spread = 0.38 * (1 - t * 0.75);
      foliage('Birch', 0x6f8f3c, x + rnd(-spread, spread), y + rnd(-spread, spread),
        BED + height * (0.36 + t * 0.6), 0.2, 0.34, 55, 0.055);
    }
  }

  // --- Ground: lawns and mulch beds from the plan. Paving stays in the base model. --------------
  for (const [name, rects] of LAWNS) for (const r of rects) surface(name, lawnMat, ...r, BED);
  for (const r of BEDS) surface('Planting bed', mulchMat, ...r, BED + 0.001);

  // --- Bedroom-side boundary (Y = -2.6) ----------------------------------------------------------
  const wallY = -1.85;
  shrub('Climbing shrub', 0x52633f, 23.3, -1.9, 0.4, 1.5, { bloom: 0x9b5a78 });
  tree('Magnolia (pink)', 0x6f8350, 22.1, wallY, 2.7, 0.8, { bloom: 0xd99ac0 });
  shrub('Dark-leaved shrub', 0x4a3f43, 20.9, wallY, 0.5, 0.9);
  shrub('White peony', 0x4f7440, 19.9, -1.75, 0.45, 0.8, { bloom: 0xf2efe6 });
  conifer('Golden arborvitae', 0xa3a640, 18.9, -1.95, 2.1, 0.42);
  shrub('Panicle hydrangea', 0x6c8a4a, 18.0, wallY, 0.5, 1.0, { bloom: 0xf1eede });
  shrub('Weeping conifer', 0x6f9447, 17.25, -1.6, 0.45, 0.9);
  tree('Japanese maple', 0x7a2632, 16.45, -1.75, 2.3, 0.9);
  shrub('Mountain pine', 0x3f6b35, 17.0, -1.1, 0.42, 0.5);
  shrub('Golden spirea', 0xc5a52e, 16.0, -0.95, 0.42, 0.55);
  conifer('Blue spruce', 0x8fa9ad, 15.1, wallY, 3.3, 0.85);
  ball('Boxwood', 0x34512c, 14.95, -0.7, 0.42);
  for (const x of [13.8, 12.75, 11.7]) conifer('Thuja', 0x456b38, x, -1.9, 2.4, 0.42);
  for (const x of [10.6, 10.15, 9.7]) grass('Golden sedge', 0xc4bc55, x, -1.35, 0.25, 0.4);
  shrub('Variegated dogwood', 0x9bb07a, 9.7, -2.0, 0.55, 1.2, { bloom: 0xf1eede });
  shrub('Astilbe', 0x55723d, 8.8, -1.55, 0.35, 0.55, { bloom: 0xa93f72 });
  shrub('Hosta', 0x8fb0a0, 8.2, -1.3, 0.35, 0.35, { leaf: 0.11 });
  grass('Miscanthus', 0xb9b47c, 7.2, -1.8, 0.45, 1.25);
  shrub('Green shrub', 0x44682f, 6.2, -1.6, 0.45, 0.6);
  shrub('White-edged dogwood', 0x8aa86a, 5.2, -1.85, 0.65, 1.35);
  shrub('Pink hydrangea', 0x4d7a3b, 4.0, -1.6, 0.5, 0.8, { bloom: 0xd67fb0 });
  shrub('Oakleaf hydrangea', 0x54813a, 3.0, -1.8, 0.5, 1.15, { bloom: 0xf1eede });
  shrub('Barberry', 0x3f4f38, 2.2, -2.05, 0.28, 1.35);
  ball('Dwarf pine', 0x7b9a45, 1.4, -1.6, 0.4);
  shrub('Blue juniper', 0x8fb3a6, 0.5, -1.6, 0.45, 0.65);
  shrub('Silver-leaved shrub', 0x93a878, -0.5, -1.75, 0.5, 1.15);
  shrub('Pink spirea', 0x6d8a48, -1.3, -1.35, 0.38, 0.4, { bloom: 0xe3a1ae });
  tree('Japanese maple', 0x842838, -2.5, -1.7, 2.4, 0.9);
  shrub('Peony', 0x3f6b35, -2.3, -1.1, 0.4, 0.55, { bloom: 0xd98ab0 });
  ball('Blue spruce (globe)', 0x9fc0bd, -3.6, -1.75, 0.45);

  // --- Rear boundary (X = 24.64) -----------------------------------------------------------------
  ball('Blue spruce (globe)', 0xa9c3c6, 23.9, -1.0, 0.42);
  shrub('Dappled willow', 0xaebf98, 23.9, 0.0, 0.45, 0.6, { base: 1.0 });
  trunk('Dappled willow trunk', 0x6d5a45, 23.9, 0.0, 1.4, 0.04);
  for (const [x, y] of [[23.5, 0.8], [23.55, 1.5]]) shrub('Pink spirea', 0x6d8a48, x, y, 0.42, 0.55, { bloom: 0xe8a7b8 });
  tree('Columnar hornbeam', 0x4d7c33, 24.0, 2.0, 2.6, 0.55);
  grass('Feather grass', 0xd1c98b, 23.8, 3.0, 0.45, 1.1);
  ball('Golden spirea (globe)', 0x9aa73a, 23.4, 3.7, 0.38);
  shrub('White-edged dogwood', 0x8fae66, 23.7, 4.7, 0.65, 1.15, { bloom: 0xeef0e2 });
  tree('Black elder', 0x3d3338, 24.0, 5.55, 2.5, 0.65);
  shrub('Red barberry', 0x8c3f33, 22.9, 6.2, 0.45, 0.65);
  shrub('Green shrub', 0x6f9447, 23.95, 6.4, 0.38, 0.55);

  // --- Flower island where the rear lawn meets the terrace path ----------------------------------
  for (const r of [[13.55, 3.0, 14.75, 5.85], [13.55, 5.85, 16.7, 6.91]]) surface('Flower island', mulchMat, ...r, BED + 0.006);
  [[14.1, 3.35], [14.15, 4.15], [14.1, 4.95], [14.05, 5.75], [14.3, 6.4], [15.1, 6.35], [15.9, 6.4]].forEach(([x, y], i) => {
    if (i % 2) shrub('Stonecrop', 0x7d9460, x, y, 0.4, 0.42, { bloom: 0xd99a9c });
    else spikes('Lavender', 0x7d6bb0, x, y, 0.4, 0.62);
  });
  for (const [x, y] of [[14.5, 3.75], [14.55, 5.35], [15.5, 6.05], [16.35, 6.55]]) shrub('Catmint', 0x8aa68c, x, y, 0.24, 0.28, { bloom: 0x8f82bd });

  // --- Front garden ------------------------------------------------------------------------------
  shrub('Annabelle hydrangea', 0x4a7a32, -4.1, -0.35, 0.55, 0.9, { bloom: 0xc3d98a });
  grass('Japanese forest grass', 0xb4bd4c, -3.65, 0.35, 0.3, 0.4);
  // evergreen magnolia: dense, dark and conical, with a few white flowers
  trunk('Magnolia trunk', 0x4c3d31, -4.1, 1.8, 1.0, 0.08);
  for (let i = 0; i < 7; i++) {
    const r = 0.82 - i * 0.09;
    foliage('Evergreen magnolia', 0x2f4a2c, -4.05 + rnd(-0.08, 0.08), 1.8 + rnd(-0.12, 0.12), 0.45 + i * 0.35, r, 0.4, 210, 0.09);
    foliage('Magnolia flowers', 0xf3efe2, -4.05, 1.8, 0.45 + i * 0.35, r * 1.02, 0.35, 6, 0.06);
  }
  shrub('White-edged dogwood', 0x9db38c, -4.15, 3.2, 0.45, 1.0);
  grass('Zebra grass', 0x9aae62, -3.75, 2.75, 0.35, 0.75);
  for (const y of [3.85, 4.6]) spikes('Salvia', 0x6655a8, -4.1, y, 0.35, 0.65);
  shrub('Stonecrop', 0x7d9460, -3.55, 1.0, 0.25, 0.3, { bloom: 0xd99a9c });
  spikes('Allium', 0x8a4f9e, -4.25, -0.95, 0.22, 1.0);
  // between the lawn and the entrance walkway
  [-4.15, -3.5, -2.85, -2.2, -1.55].forEach((x, i) => {
    if (i % 2) shrub('White hydrangea', 0x5f8a45, x, 5.98, 0.38, 0.6, { bloom: 0xf4f1e7 });
    else spikes('Salvia', 0x6655a8, x, 5.95, 0.33, 0.55);
  });
  for (const x of [-3.8, -2.5]) shrub('Stonecrop', 0x7d9460, x, 5.6, 0.24, 0.28, { bloom: 0xe3a1a6 });
  grass('Blue fescue', 0x9fb78a, -1.2, 5.9, 0.25, 0.35);

  // L-shaped entrance bed (the soil is part of the base model)
  for (const r of [[-4.65, 8.0, -0.8, 8.9], [-4.65, 8.9, -3.9, 10.7]]) surface('Entrance planting bed', mulchMat, ...r, -0.262);
  [-3.4, -2.75, -2.1, -1.45].forEach((x, i) => {
    if (i % 2) spikes('Salvia', 0x6655a8, x, 8.4, 0.34, 0.6);
    else shrub('White hydrangea', 0x5f8a45, x, 8.45, 0.38, 0.62, { bloom: 0xf4f1e7 });
  });
  shrub('Stonecrop', 0x7d9460, -1.05, 8.4, 0.26, 0.32, { bloom: 0xe3a1a6 });
  tree('Redbud', 0xc977ae, -4.2, 9.35, 3.1, 1.15, { bloom: 0xeab0d6 });
  for (const y of [8.75, 9.6, 10.45]) grass('Sedge', 0x7f9444, -4.15, y, 0.3, 0.38);
  for (const y of [10.0, 10.35]) ball('Boxwood', 0x2f4a27, -4.35, y, 0.28);
  spikes('Allium', 0x8a4f9e, -4.4, 10.55, 0.18, 1.0);

  // --- Driveway-side boundary (Y = 16.84) --------------------------------------------------------
  surface('Driveway border', mulchMat, 3.8, 15.45, 19.34, 16.84, ON_PAVING);
  const border = { base: ON_PAVING };
  shrub('Ninebark', 0xa08a3c, 4.3, 16.3, 0.45, 1.1, border);
  shrub('Golden juniper', 0xc3b63c, 4.9, 15.95, 0.5, 0.65, border);
  conifer('Columnar juniper', 0x3f5f33, 5.7, 16.35, 2.1, 0.26, ON_PAVING);
  shrub('Smoke bush', 0x7c7f48, 6.6, 16.25, 0.55, 1.15, border);
  shrub('Hosta', 0x4f9a6c, 7.0, 15.8, 0.35, 0.35, { ...border, leaf: 0.11 });
  ball('Boxwood', 0x446b2d, 7.9, 16.1, 0.45, ON_PAVING);
  shrub('Hosta', 0x8fb04a, 8.6, 15.8, 0.34, 0.32, { ...border, leaf: 0.11 });
  shrub('Variegated shrub', 0x93a868, 9.3, 16.2, 0.45, 0.8, border);
  shrub('Barberry', 0x86463c, 10.0, 15.8, 0.42, 0.38, border);
  tree('Linden', 0x4f8a2f, 10.9, 16.0, 3.8, 1.25, border);
  shrub('Pink hydrangea', 0x4d7a3b, 11.5, 16.0, 0.6, 0.75, { ...border, bloom: 0xb98ac9 });
  ball('Boxwood', 0x446b2d, 12.5, 16.35, 0.34, ON_PAVING);
  shrub('Blue spruce (dwarf)', 0x86b3a0, 13.2, 15.95, 0.55, 0.75, border);
  conifer('Golden arborvitae', 0x7d8f3a, 14.2, 16.3, 1.5, 0.36, ON_PAVING);
  shrub('Barberry', 0x6e3a42, 14.7, 15.8, 0.42, 0.45, border);
  shrub('Blue juniper', 0x86b3a0, 15.6, 16.15, 0.45, 0.7, border);
  tree('Variegated dogwood tree', 0xc4bd96, 16.5, 16.1, 2.8, 0.85, { ...border, bloom: 0xe4c3bd });
  shrub('Pink hydrangea', 0x4d7a3b, 17.2, 15.95, 0.55, 0.75, { ...border, bloom: 0xc99ad0 });
  shrub('Golden spirea', 0xa8ad3c, 18.1, 16.25, 0.55, 0.85, border);
  shrub('Hosta', 0x6fae86, 18.8, 15.85, 0.42, 0.42, { ...border, leaf: 0.12 });

  // --- Kitchen garden behind the terrace ---------------------------------------------------------
  surface('Kitchen garden soil', soilMat, 19.34, 6.91, 24.64, 16.84, BED);
  surface('Kitchen garden soil', soilMat, 22.08, 6.91, 23.0, 6.92, BED);
  const wood = 0xa9713f;
  const earth = 0x4b3426;
  const raisedBed = (x0, y0, x1, y1) => {
    const top = BED + 0.25;
    for (const [a, b, c, d] of [[x0, y0, x1, y0 + 0.05], [x0, y1 - 0.05, x1, y1], [x0, y0, x0 + 0.05, y1], [x1 - 0.05, y0, x1, y1]]) {
      block('Raised bed', wood, a, b, BED, c, d, top);
    }
    block('Raised bed soil', earth, x0 + 0.05, y0 + 0.05, BED, x1 - 0.05, y1 - 0.05, top - 0.05);
    return top - 0.05;
  };
  // two rows of blueberries (afini), then two of raspberries (zmeura)
  [7.01, 8.26, 9.51, 10.76].forEach((y, row) => {
    const soil = raisedBed(19.57, y, 22.31, y + 0.77);
    for (let x = 19.95; x < 22.2; x += 0.65) {
      if (row < 2) shrub('Blueberry', 0x6e9a72, x, y + 0.38, 0.3, 0.6, { base: soil, bloom: 0x4a5a9c });
      else {
        trunk('Raspberry cane', 0x8a6a45, x, y + 0.38, 1.2, 0.015, soil);
        shrub('Raspberry', 0x4f8235, x, y + 0.38, 0.3, 1.1, { base: soil, bloom: 0xb52f4a });
      }
    }
  });
  for (const x of [19.53, 20.72]) {
    for (const y of [12.33, 13.57]) {
      const soil = raisedBed(x, y, x + 0.73, y + 0.77);
      for (const [dx, dy] of [[0.22, 0.24], [0.52, 0.22], [0.24, 0.55], [0.5, 0.52]]) {
        shrub('Vegetables and herbs', x > 20 ? 0x4f8a3c : 0x6f9a68, x + dx, y + dy, 0.17, 0.2, { base: soil, leaf: 0.06 });
      }
    }
  }
  for (const [y, x1] of [[11.72, 24.4], [14.62, 21.6]]) {
    for (let x = 19.5; x < x1 - 0.3; x += 0.42) block('Stepping stone', 0x9c9a94, x, y, BED, x + 0.34, y + 0.45, BED + 0.03);
  }
  for (const [x, y] of [[23.55, 7.95], [23.55, 10.4], [20.35, 15.85]]) tree('Fruit tree', 0x55803a, x, y, 2.8, 1.05);

  // greenhouse (sera), 3 x 4.5 m on the plan, ridge along Y
  const [gx0, gy0, gx1, gy1, gm] = [21.72, 12.3, 24.47, 16.53, 23.095];
  const [eave, ridge] = [BED + 1.8, BED + 2.45];
  const beam = (a, b) => {
    const direction = b.clone().sub(a);
    const rotation = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()));
    add('Greenhouse frame', 0xe9ebe8, unitBox, a.clone().add(b).multiplyScalar(0.5), rotation, size(0.05, direction.length(), 0.05));
  };
  for (let i = 0; i <= 3; i++) {
    const y = gy0 + (gy1 - gy0) * i / 3;
    for (const x of [gx0, gx1]) {
      beam(at(x, y, BED), at(x, y, eave));
      beam(at(x, y, eave), at(gm, y, ridge));
    }
  }
  for (const [x, h] of [[gx0, BED + 0.05], [gx1, BED + 0.05], [gx0, eave], [gx1, eave], [gm, ridge]]) beam(at(x, gy0, h), at(x, gy1, h));
  for (const y of [gy0, gy1]) beam(at(gx0, y, eave), at(gx1, y, eave));
  const pane = (points) => {
    const geometry = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 0, 2, 3].map((i) => points[i]));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, glass);
    mesh.name = 'Greenhouse glass';
    garden.add(mesh);
  };
  for (const x of [gx0, gx1]) {
    pane([at(x, gy0, BED), at(x, gy1, BED), at(x, gy1, eave), at(x, gy0, eave)]);
    pane([at(x, gy0, eave), at(x, gy1, eave), at(gm, gy1, ridge), at(gm, gy0, ridge)]);
  }
  for (const y of [gy0, gy1]) {
    pane([at(gx0, y, BED), at(gx1, y, BED), at(gx1, y, eave), at(gx0, y, eave)]);
    pane([at(gx0, y, eave), at(gx1, y, eave), at(gm, y, ridge), at(gm, y, ridge)]);
  }

  // --- Verge outside the street fence: birches and grasses, open at the pedestrian gate ----------
  target = verge;
  for (const [y0, y1, birches] of [[-2.4, 6.1, [-1.8, 0.0, 1.8, 3.6, 5.4]], [8.35, 11.3, [8.9, 10.6]]]) {
    block('Verge planting bed', 0x3f2b22, -5.75, y0, GROUND - 0.02, -5.15, y1, BED);
    for (const y of birches) birch(-5.55, y, 3.4);
    for (let y = y0 + 0.3; y < y1 - 0.2; y += 0.55) grass('Feather grass', 0xcdc990, -5.38, y, 0.2, 0.55);
  }

  const materials = new Map();
  for (const { group, name, color, parts } of buckets.values()) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }));
    const mesh = new THREE.Mesh(mergeGeometries(parts), materials.get(color));
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return { groups: [garden, verge] };
}
