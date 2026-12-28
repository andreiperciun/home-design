import * as THREE from 'three';

// Coordinates are in the survey plan: X along the plot, Y across it, height above floor.
const DESIGNS = {
  warm: {
    description: 'Warm white render, charcoal stone and timber; a lawn courtyard with a compact concept pool.',
    exterior: 0xe7e2d7, paving: 0xc9c4b8, fence: 0xd8d3c8,
    accent: 0x484744, wood: 0x9a6b45, grass: 0x728a4b, gravel: 0xa39a84,
    shrubs: 0x4e663d, flowers: 0xc2aa76, trees: 0x657d49, pool: true, slats: true,
  },
  dark: {
    description: 'Charcoal mineral cladding and warm timber; structured gravel beds and ornamental grasses, without a pool.',
    exterior: 0xaaa79e, paving: 0xaaa9a4, fence: 0xb9b8b1,
    accent: 0x363b3d, wood: 0x93623c, grass: 0x6d7f50, gravel: 0xaaa89b,
    shrubs: 0x495c43, flowers: 0xc3b28a, trees: 0x596c50, pool: false, slats: true,
  },
  natural: {
    description: 'Pale limestone and muted bronze details; a greener garden with flowering borders, without a pool.',
    exterior: 0xe3ded0, paving: 0xd2c7b5, fence: 0xd6d0c0,
    accent: 0xb3a38b, wood: 0x71624f, grass: 0x799456, gravel: 0xbdb09b,
    shrubs: 0x58754b, flowers: 0xb390a5, trees: 0x6a884f, pool: false, slats: false,
  },
  stone: {
    description: 'Light stone panels, dark oxidised-stone accents and black roof edging, with lawn, grasses and a pool.',
    exterior: 0xe5e0d1, paving: 0xd3cabb, fence: 0xdcd8cd,
    metal: 0x252928, entrance: 0x302a27,
  },
  graphite: {
    description: 'Graphite stone panels, fluted details, black accents and vertical timber; a lawn courtyard with a concept pool.',
    exterior: 0x8c8f8e, paving: 0xc3c2bd, fence: 0xb9bab7,
    metal: 0x252928, entrance: 0x78523a,
  },
  portal: {
    description: 'Warm white frames, a dark entrance and vertical timber; stepping stones and lush planting without a pool.',
    exterior: 0xeee9df, paving: 0xd1c9ba, fence: 0xe0dacf,
    metal: 0x252928, entrance: 0x302d29,
  },
};

function material(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function box(group, mat, x0, y0, h0, x1, y1, h1, name) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), mat);
  mesh.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function shrub(group, mat, x, y, radius, height) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat);
  mesh.scale.set(radius, height, radius);
  mesh.position.set(x, -0.29 + height * 0.7, -y);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'Concept planting';
  group.add(mesh);
}

function tree(group, foliage, trunk, x, y, scale = 1) {
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.09 * scale, 1.8 * scale, 7), trunk);
  stem.position.set(x, -0.29 + 0.9 * scale, -y);
  stem.castShadow = true;
  stem.name = 'Concept tree';
  group.add(stem);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), foliage);
  crown.scale.set(1.05 * scale, 0.85 * scale, 1.0 * scale);
  crown.position.set(x, -0.29 + 2.25 * scale, -y);
  crown.castShadow = true;
  crown.receiveShadow = true;
  crown.name = 'Concept tree';
  group.add(crown);
}

function createPortalConcept(layers) {
  const facade = new THREE.Group();
  const roof = new THREE.Group();
  const garden = new THREE.Group();
  facade.name = 'Concept facade';
  roof.name = 'Concept soffit';
  garden.name = 'Concept garden';
  layers.House_Structure.add(facade);
  layers.House_Roof.add(roof);
  layers.Site_Planting.add(garden);

  const white = material(0xeee9df);
  const stone = material(0x504b45);
  const wood = material(0xb27a4b);
  const grass = material(0x788f4c);
  const gravel = material(0x8d8578);
  const paving = material(0xd8d0c0);
  const foliage = material(0x536d3d);
  const leaves = material(0x71884d);
  const trunk = material(0x665342);
  const light = new THREE.MeshBasicMaterial({ color: 0xffdba0 });

  // Frames and accents sit on solid wall and above the existing openings.
  box(facade, stone, -0.04, 0.35, 0, -0.02, 3.60, 2.84, 'Timber screen backing');
  for (let y = 0.40; y < 3.55; y += 0.13) {
    box(facade, wood, -0.075, y, 0.06, -0.04, Math.min(y + 0.09, 3.55), 2.84, 'Vertical timber screen');
  }
  box(facade, stone, 1.253, 8.08, 0, 1.273, 9.876, 3.34, 'Dark entrance accent');
  box(facade, stone, 1.31, 14.169, 0, 4.40, 14.189, 3.34, 'Dark driveway accent');
  for (const [y0, y1] of [[0.04, 0.28], [5.86, 6.12]]) {
    box(facade, white, -0.10, y0, 0, -0.02, y1, 2.84, 'White facade frame');
  }
  box(roof, white, -0.10, 0.04, 2.84, -0.02, 6.12, 3.08, 'White facade frame');
  box(roof, white, 1.18, 8.08, 3.34, 1.26, 14.14, 3.58, 'White entrance frame');
  box(facade, white, 1.18, 13.90, 0, 1.26, 14.14, 3.34, 'White entrance frame');
  box(roof, white, 0.03, 6.46, 2.59, 1.25, 8.03, 2.60, 'Entrance soffit');
  for (const y of [6.68, 7.24, 7.80]) {
    box(roof, light, 0.60, y, 2.575, 0.70, y + 0.10, 2.59, 'Concept soffit light');
  }

  box(garden, grass, -4.62, -1.0, -0.30, -0.81, 6.38, -0.275, 'Front lawn');
  box(garden, grass, 13.75, -1.45, -0.30, 24.35, 6.50, -0.275, 'Rear lawn');
  box(garden, grass, 19.90, 8.40, -0.30, 24.20, 14.50, -0.275, 'Back garden lawn');
  box(garden, gravel, -4.62, 8.02, -0.28, -0.82, 8.88, -0.265, 'Entrance planting bed');
  box(garden, gravel, 14.05, -1.43, -0.275, 24.30, -0.72, -0.255, 'Rear planting border');
  box(garden, gravel, 7.10, 15.26, -0.30, 18.45, 16.54, -0.275, 'Driveway planting border');
  for (let x = -4.30; x < -1.0; x += 0.82) {
    box(garden, paving, x, 4.85, -0.275, x + 0.55, 6.15, -0.245, 'Concept stepping stone');
    shrub(garden, foliage, x + 0.26, 8.45, 0.30, 0.45);
  }
  for (let x = 14.6; x < 24.2; x += 1.0) shrub(garden, foliage, x, -1.06, 0.25, 0.35);
  for (let x = 7.8; x < 18.4; x += 1.3) shrub(garden, foliage, x, 15.88, 0.35, 0.50);
  tree(garden, leaves, trunk, -2.65, 1.5, 0.85);
  tree(garden, leaves, trunk, 21.3, 3.3, 1.05);
  tree(garden, leaves, trunk, 22.0, 11.2, 0.8);
  return [facade, roof, garden];
}

function stonePanel(group, mat, joint, axis, plane, a0, a1, h0, h1, outward, name, panelWidth = 1.2, panelHeight = 0.6) {
  const face = (a, b, low, high, depth0, depth1, faceMaterial, faceName) => {
    if (axis === 'x') box(group, faceMaterial, depth0, a, low, depth1, b, high, faceName);
    else box(group, faceMaterial, a, depth0, low, b, depth1, high, faceName);
  };
  face(a0, a1, h0, h1, plane - 0.01, plane + 0.01, mat, name);
  const jointPlane = plane + outward * 0.012;
  for (let h = panelHeight; h < h1; h += panelHeight) {
    if (h > h0 + 0.02) face(a0, a1, h, h + 0.008, jointPlane - 0.002, jointPlane + 0.002, joint, 'Stone panel joint');
  }
  for (let a = Math.ceil(a0 / panelWidth) * panelWidth; a < a1 - 0.02; a += panelWidth) {
    if (a > a0 + 0.02) face(a, a + 0.008, h0, h1, jointPlane - 0.002, jointPlane + 0.002, joint, 'Stone panel joint');
  }
}

function createStoneConcept(layers, graphite = false) {
  const facade = new THREE.Group();
  const roof = new THREE.Group();
  const garden = new THREE.Group();
  facade.name = 'Concept facade';
  roof.name = 'Concept roof edging';
  garden.name = 'Concept garden';
  layers.House_Structure.add(facade);
  layers.House_Roof.add(roof);
  layers.Site_Planting.add(garden);

  const lightStone = material(graphite ? 0x898c8b : 0xdcd5c6);
  const darkStone = material(graphite ? 0x454a4a : 0x746052);
  const lightJoint = material(graphite ? 0x5d6160 : 0xaaa398);
  const darkJoint = material(0x353330);
  const metal = material(0x292d2c);
  const wood = material(0xa4714d);
  const grass = material(0x718c48);
  const gravel = material(0x777a76);
  const paving = material(0xd5ccbc);
  const water = material(0x315e67, 0.25);
  const planting = material(0xa6a078);
  const leaves = material(0x70834e);
  const trunk = material(0x665342);
  const panel = (axis, plane, a0, a1, h0, h1, dark = false, outward = axis === 'x' ? -1 : 1) => {
    stonePanel(facade, dark ? darkStone : lightStone, dark ? darkJoint : lightJoint,
      axis, plane, a0, a1, h0, h1, outward, dark ? 'Dark stone cladding' : 'Light stone cladding',
      graphite ? 0.6 : 1.2, graphite ? 1.2 : 0.6);
  };

  // Cladding follows solid portions of the existing walls, leaving openings clear.
  panel('x', -0.02, 0.03, 3.78, 0, 2.84);
  panel('x', -0.02, 5.18, 6.14, 0, 2.84);
  panel('x', -0.02, 3.78, 5.18, 0, 0.34);
  panel('x', -0.02, 3.78, 5.18, 2.32, 2.84);
  panel('x', 1.263, 8.08, 9.876, 0, 3.34, true);
  panel('x', 1.263, 10.774, 14.14, 0, 3.34, true);
  panel('x', 1.263, 9.876, 10.774, 0, 0.34, true);
  panel('x', 1.263, 9.876, 10.774, 2.32, 3.34, true);
  for (const [a0, a1] of [[1.31, 4.40], [5.283, 6.184], [7.082, 8.584], [9.784, 18.59]]) {
    panel('y', 14.184, a0, a1, 0, 3.34, a0 === 1.31);
  }
  for (const [a0, a1] of [[6.184, 7.082], [8.584, 9.784]]) {
    panel('y', 14.184, a0, a1, 0, 0.34);
    panel('y', 14.184, a0, a1, 2.72, 3.34);
  }
  panel('y', 14.184, 4.433, 5.283, 2.21, 3.34);
  for (const [a0, a1] of [[0.03, 1.57], [2.27, 6.732], [7.434, 12.70]]) {
    panel('y', -0.02, a0, a1, 0, 2.84, false, -1);
  }
  for (const [a0, a1] of [[1.57, 2.27], [6.732, 7.434]]) {
    panel('y', -0.02, a0, a1, 0, 0.34, false, -1);
    panel('y', -0.02, a0, a1, 2.32, 2.84, false, -1);
  }
  for (const [a0, a1] of [[0.31, 1.33], [3.171, 5.191], [7.031, 8.03]]) {
    panel('x', 12.744, a0, a1, 0, 2.84, false, 1);
  }
  for (const [a0, a1] of [[1.33, 3.171], [5.191, 7.031]]) {
    panel('x', 12.744, a0, a1, 0, 0.34, false, 1);
    panel('x', 12.744, a0, a1, 2.32, 2.84, false, 1);
  }
  for (const [a0, a1] of [[8.326, 8.966], [9.864, 11.965]]) {
    panel('x', 13.843, a0, a1, 0, 3.34, false, 1);
  }
  for (const [a0, a1] of [[9.849, 12.353], [13.254, 14.14]]) {
    panel('x', 18.631, a0, a1, 0, 3.34, false, 1);
  }
  panel('x', 18.631, 12.353, 13.254, 2.11, 3.34, false, 1);
  box(facade, metal, -0.035, 0.03, 0, -0.03, 6.14, 0.14, 'Dark stone plinth');
  box(facade, metal, 0.03, -0.035, 0, 12.70, -0.03, 0.14, 'Dark stone plinth');
  box(facade, metal, 12.754, 0.31, 0, 12.759, 8.03, 0.14, 'Dark stone plinth');

  if (graphite) {
    // Timber accents occupy solid wall beside the existing windows.
    for (let y = 2.92; y < 3.70; y += 0.12) {
      box(facade, wood, -0.065, y, 0.14, -0.035, Math.min(y + 0.095, 3.70), 2.84, 'Vertical timber accent');
    }
    for (let y = 8.12; y < 9.16; y += 0.12) {
      box(facade, wood, 1.218, y, 0.14, 1.248, Math.min(y + 0.095, 9.16), 3.34, 'Vertical timber accent');
    }
    // Short groups of grooves suggest the fluted stone panels in the references.
    for (let y = 1.25; y < 1.73; y += 0.065) {
      box(facade, lightJoint, -0.037, y, 1.25, -0.033, y + 0.012, 2.45, 'Fluted stone detail');
    }
    for (let x = 7.34; x < 7.85; x += 0.065) {
      box(facade, lightJoint, x, 14.197, 1.25, x + 0.012, 14.201, 2.45, 'Fluted stone detail');
    }
  }

  // Dark metal parapet fascia follows the two existing roof volumes.
  for (const [x0, y0, x1, y1, h0, h1] of [
    [-0.025, -0.025, 12.749, 0, 3.05, 3.80],
    [-0.025, 0, 0, 8.054, 3.05, 3.80],
    [12.724, 0, 12.749, 8.054, 3.05, 3.80],
    [0, 8.054, 1.283, 8.079, 3.05, 3.80],
    [1.258, 8.054, 1.283, 14.164, 3.55, 4.30],
    [18.611, 8.054, 18.636, 14.164, 3.55, 4.30],
    [1.283, 14.164, 18.611, 14.189, 3.55, 4.30],
    [1.283, 8.029, 18.611, 8.054, 3.55, 4.30],
  ]) box(roof, metal, x0, y0, graphite ? h1 - 0.18 : h0, x1, y1, h1, 'Black parapet fascia');
  const soffit = graphite ? wood : metal;
  box(roof, soffit, 0.03, 6.46, 2.59, 1.25, 8.03, 2.60, graphite ? 'Timber entrance soffit' : 'Dark entrance soffit');
  box(roof, soffit, 13.86, 8.08, 3.34, 18.57, 11.93, 3.35, graphite ? 'Timber terrace soffit' : 'Dark terrace soffit');

  box(garden, grass, -4.62, -1.0, -0.30, -0.81, 6.38, -0.275, 'Front lawn');
  box(garden, grass, 13.75, -1.45, -0.30, 24.35, 6.50, -0.275, 'Rear lawn');
  box(garden, gravel, -4.62, 8.02, -0.28, -0.82, 8.88, -0.265, 'Entrance gravel bed');
  box(garden, gravel, 14.05, -1.43, -0.275, 24.30, -0.72, -0.255, 'Rear gravel border');
  box(garden, gravel, 7.1, 15.26, -0.30, 18.45, 16.54, -0.275, 'Driveway gravel border');
  for (let x = -4.25; x < -1; x += 0.85) shrub(garden, planting, x, 8.45, 0.27, 0.45);
  for (let x = 14.6; x < 24.2; x += 1.25) shrub(garden, planting, x, -1.06, 0.24, 0.40);
  for (let x = 7.8; x < 18.4; x += 1.3) shrub(garden, planting, x, 15.88, 0.32, 0.52);
  tree(garden, leaves, trunk, -2.65, 2.5, 0.85);
  tree(garden, leaves, trunk, 21.3, 3.3, 1.05);
  box(garden, paving, 19.90, 8.30, -0.30, 24.20, 14.70, -0.20, 'Concept pool surround');
  box(garden, water, 20.25, 8.65, -0.20, 23.85, 14.35, -0.18, 'Concept pool water');
  return [facade, roof, garden];
}

function createConcept(layers, design) {
  const facade = new THREE.Group();
  const roof = new THREE.Group();
  const garden = new THREE.Group();
  facade.name = 'Concept facade';
  roof.name = 'Concept soffit';
  garden.name = 'Concept garden';
  layers.House_Structure.add(facade);
  layers.House_Roof.add(roof);
  layers.Site_Planting.add(garden);

  const accent = material(design.accent);
  const wood = material(design.wood);
  const grass = material(design.grass);
  const gravel = material(design.gravel);
  const foliage = material(design.shrubs);
  const flowers = material(design.flowers);
  const treeLeaves = material(design.trees);
  const trunk = material(0x665342);

  // Solid wall areas only, avoiding doors, windows and their reveals.
  box(facade, accent, -0.025, 0.10, 0, -0.005, 3.03, 2.84, 'Street facade accent');
  box(facade, accent, 1.31, 14.169, 0, 4.40, 14.189, 3.34, 'Driveway facade accent');
  box(roof, wood, 0.03, 6.46, 2.59, 1.25, 8.03, 2.60, 'Timber entrance soffit');
  box(roof, wood, 13.86, 8.08, 3.34, 18.57, 11.93, 3.35, 'Timber terrace soffit');
  if (design.slats) {
    for (let y = 0.25; y < 2.95; y += 0.16) {
      box(facade, wood, -0.06, y, 0.05, -0.025, y + 0.055, 2.80, 'Vertical timber batten');
    }
  } else {
    // Fine horizontal joints suggest large-format limestone panels.
    const joint = material(0x998e7e);
    for (const h of [0.72, 1.42, 2.12]) {
      box(facade, joint, -0.030, 0.10, h, -0.025, 3.03, h + 0.008, 'Stone panel joint');
      box(facade, joint, 1.31, 14.189, h, 4.40, 14.194, h + 0.008, 'Stone panel joint');
    }
  }

  // Lawn and planting are conceptual overlays on the existing plot, not new survey geometry.
  box(garden, grass, -4.62, -1.0, -0.30, -0.81, 6.38, -0.275, 'Front lawn');
  box(garden, grass, 13.75, -1.45, -0.30, 24.35, 6.50, -0.275, 'Rear lawn');
  box(garden, gravel, -4.62, 8.02, -0.28, -0.82, 8.88, -0.265, 'Entrance planting bed');
  box(garden, gravel, -4.62, 8.90, -0.28, -3.92, 10.68, -0.265, 'Entrance planting bed');
  box(garden, gravel, 14.05, -1.43, -0.275, 24.30, -0.72, -0.255, 'Rear boundary border');
  box(garden, gravel, 7.1, 15.26, -0.30, 18.45, 16.54, -0.275, 'Driveway boundary border');
  for (let x = -4.25; x < -1; x += 0.62) shrub(garden, foliage, x, 8.45, 0.23, 0.32);
  for (let x = 14.6; x < 24.2; x += 1.0) shrub(garden, flowers, x, -1.06, 0.23, 0.34);
  for (let x = 7.7; x < 18.4; x += 1.0) shrub(garden, foliage, x, 15.88, 0.35, 0.48);
  tree(garden, treeLeaves, trunk, -2.65, 2.5, 0.85);
  tree(garden, treeLeaves, trunk, 21.3, 3.3, 1.05);

  if (design.pool) {
    const coping = material(0xd5d0c5);
    const water = material(0x5b9b9b, 0.25);
    box(garden, coping, 19.90, 8.30, -0.30, 24.20, 14.70, -0.20, 'Concept pool surround');
    box(garden, water, 20.25, 8.65, -0.20, 23.85, 14.35, -0.18, 'Concept pool water');
  } else if (design === DESIGNS.dark) {
    box(garden, gravel, 20.0, 8.40, -0.30, 24.2, 14.5, -0.27, 'Gravel garden');
    for (let x = 20.6; x < 24; x += 1.1) {
      for (let y = 9.0; y < 14.1; y += 1.3) shrub(garden, flowers, x, y, 0.29, 0.55);
    }
  } else {
    box(garden, grass, 19.9, 8.40, -0.30, 24.2, 14.5, -0.275, 'Back garden lawn');
    for (let y = 8.9; y < 14.3; y += 0.75) shrub(garden, flowers, 23.8, y, 0.28, 0.38);
    tree(garden, treeLeaves, trunk, 22.0, 11.2, 0.8);
  }
  return [facade, roof, garden];
}

export function createDesigns(model, layers) {
  const originalColors = new Map();
  model.traverse((node) => {
    if (!node.isMesh) return;
    for (const mat of [].concat(node.material)) {
      if (mat.color && !originalColors.has(mat)) originalColors.set(mat, mat.color.clone());
    }
  });
  const concepts = Object.fromEntries(Object.entries(DESIGNS).map(([id, design]) =>
    [id, id === 'portal' ? createPortalConcept(layers) :
      id === 'stone' || id === 'graphite' ? createStoneConcept(layers, id === 'graphite') : createConcept(layers, design)]));

  function apply(id) {
    const design = DESIGNS[id];
    if (!design && id !== 'base') throw new Error(`Unknown design concept: ${id}`);
    for (const [mat, original] of originalColors) {
      mat.color.copy(original);
      if (!design) continue;
      const color = {
        Plaster_Exterior: design.exterior,
        Paving_Concrete: design.paving,
        Concrete_Pillar: design.fence,
        Fence_Block: design.fence,
        Metal_Anthracite: design.metal,
        Window_Frame: design.metal,
        Door_Wood_Orange: design.entrance,
      }[mat.name];
      if (color !== undefined) mat.color.setHex(color);
    }
    for (const [name, groups] of Object.entries(concepts)) {
      for (const group of groups) group.visible = name === id;
    }
    return design?.description ?? 'Original model without concept finishes or landscaping.';
  }
  return { apply };
}
