import * as THREE from 'three';

// Coordinates are in the survey plan: X along the plot, Y across it, height above floor.
const DESIGNS = {
  warm: {
    description: 'Warm white render, charcoal stone and timber, anthracite window frames, with the project garden.',
    exterior: 0xe7e2d7, paving: 0xc9c4b8, fence: 0xd8d3c8,
    accent: 0x484744, wood: 0x9a6b45, slats: true,
  },
  dark: {
    description: 'Charcoal mineral cladding and warm timber, anthracite window frames, with the project garden.',
    exterior: 0xaaa79e, paving: 0xaaa9a4, fence: 0xb9b8b1,
    accent: 0x363b3d, wood: 0x93623c, slats: true,
  },
  natural: {
    description: 'Pale limestone and muted bronze details, anthracite window frames, with the project garden.',
    exterior: 0xe3ded0, paving: 0xd2c7b5, fence: 0xd6d0c0,
    accent: 0xb3a38b, wood: 0x71624f, slats: false,
  },
  stone: {
    description: 'Light stone panels, dark oxidised-stone accents, black roof edging and anthracite window frames, with the project garden.',
    exterior: 0xe5e0d1, paving: 0xd3cabb, fence: 0xdcd8cd,
    metal: 0x252928, entrance: 0x302a27,
  },
  graphite: {
    description: 'Graphite stone panels, fluted details, black accents, vertical timber and anthracite window frames, with the project garden.',
    exterior: 0x8c8f8e, paving: 0xc3c2bd, fence: 0xb9bab7,
    metal: 0x252928, entrance: 0x78523a,
  },
  portal: {
    description: 'Warm white frames, a dark entrance, vertical timber and anthracite window frames, with the project garden.',
    exterior: 0xeee9df, paving: 0xd1c9ba, fence: 0xe0dacf,
    metal: 0x252928, entrance: 0x302d29,
  },
};

function material(color, roughness = 0.9, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Glazed openings from the survey model. axis 'x': wall runs along X.
const WINDOWS = [
  ['x', 6.184, 7.082, 14.164, -1, 0.360, 2.710, false],
  ['x', 8.584, 9.784, 14.164, -1, 0.360, 2.710, false],
  ['y', 9.876, 10.774, 1.283, +1, 0.360, 2.310, false],
  ['y', 3.780, 5.180, 0.000, +1, 0.360, 2.310, true],
  ['x', 1.570, 2.270, 0.000, +1, 0.360, 2.310, false],
  ['x', 6.732, 7.434, 0.000, +1, 0.360, 2.310, false],
  ['y', 1.330, 3.171, 12.724, -1, 0.360, 2.310, true],
  ['y', 5.191, 7.031, 12.724, -1, 0.360, 2.310, true],
  ['y', 8.966, 9.864, 13.823, -1, 0.000, 2.200, false],
];

const FRAME_FACE = 0.075;
const FRAME_PROJ = 0.05;
const FRAME_BITE = 0.01;
const FRAME_SETBACK = 0.12;
const FRAME_DEPTH = 0.07;
const INNER_W = 0.055;
const LINING = 0.02;
const FRAME_COLOR = 0x4a5564;

function box(group, mat, x0, y0, h0, x1, y1, h1, name) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), mat);
  mesh.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function spanBox(group, mat, axis, a0, a1, t0, t1, h0, h1, name) {
  const lo = Math.min(t0, t1);
  const hi = Math.max(t0, t1);
  if (axis === 'x') box(group, mat, a0, lo, h0, a1, hi, h1, name);
  else box(group, mat, lo, a0, h0, hi, a1, h1, name);
}

function addWindowSurround(group, mat, axis, a0, a1, outer, inward, sill, head, mullion) {
  const outward = -inward;
  const face0 = outer + outward * FRAME_PROJ;
  const face1 = outer + inward * FRAME_BITE;
  const reveal1 = outer + inward * FRAME_SETBACK;
  const sash1 = outer + inward * (FRAME_SETBACK + FRAME_DEPTH);
  const left0 = a0 - FRAME_FACE;
  const left1 = a0 + FRAME_BITE;
  const right0 = a1 - FRAME_BITE;
  const right1 = a1 + FRAME_FACE;
  const bottom0 = Math.max(0, sill - FRAME_FACE);
  const bottom1 = sill + FRAME_BITE;
  const top0 = head - FRAME_BITE;
  const top1 = head + FRAME_FACE;

  spanBox(group, mat, axis, left0, left1, face0, face1, bottom0, top1, 'Window surround');
  spanBox(group, mat, axis, right0, right1, face0, face1, bottom0, top1, 'Window surround');
  spanBox(group, mat, axis, left1, right0, face0, face1, top0, top1, 'Window surround');
  spanBox(group, mat, axis, left1, right0, face0, face1, bottom0, bottom1, 'Window surround');

  const lining0 = outer + inward * 0.002;
  spanBox(group, mat, axis, a0 + 0.002, a0 + LINING, lining0, reveal1, sill, head, 'Window reveal lining');
  spanBox(group, mat, axis, a1 - LINING, a1 - 0.002, lining0, reveal1, sill, head, 'Window reveal lining');
  spanBox(group, mat, axis, a0 + LINING, a1 - LINING, lining0, reveal1, head - LINING, head - 0.002, 'Window reveal lining');
  if (sill > 0) {
    spanBox(group, mat, axis, a0 + LINING, a1 - LINING, lining0, reveal1, sill, sill + 0.004, 'Window reveal lining');
  }

  spanBox(group, mat, axis, a0, a0 + INNER_W, reveal1, sash1, sill, head, 'Window sash');
  spanBox(group, mat, axis, a1 - INNER_W, a1, reveal1, sash1, sill, head, 'Window sash');
  spanBox(group, mat, axis, a0 + INNER_W, a1 - INNER_W, reveal1, sash1, head - INNER_W, head, 'Window sash');
  spanBox(group, mat, axis, a0 + INNER_W, a1 - INNER_W, reveal1, sash1, sill, sill + INNER_W, 'Window sash');
  if (mullion) {
    const c = (a0 + a1) / 2;
    spanBox(group, mat, axis, c - INNER_W / 2, c + INNER_W / 2, reveal1, sash1, sill + INNER_W, head - INNER_W, 'Window sash');
  }
}

function createWindowFrames(layers) {
  const group = new THREE.Group();
  group.name = 'Concept window frames';
  layers.House_Openings.add(group);
  const frame = material(FRAME_COLOR, 0.48, 0.12);
  for (const opening of WINDOWS) addWindowSurround(group, frame, ...opening);
  group.visible = false;
  return group;
}

function createPortalConcept(layers) {
  const facade = new THREE.Group();
  const roof = new THREE.Group();
  facade.name = 'Concept facade';
  roof.name = 'Concept soffit';
  layers.House_Structure.add(facade);
  layers.House_Roof.add(roof);

  const white = material(0xeee9df);
  const stone = material(0x504b45);
  const wood = material(0xb27a4b);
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

  return [facade, roof];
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
  facade.name = 'Concept facade';
  roof.name = 'Concept roof edging';
  layers.House_Structure.add(facade);
  layers.House_Roof.add(roof);

  const lightStone = material(graphite ? 0x898c8b : 0xdcd5c6);
  const darkStone = material(graphite ? 0x454a4a : 0x746052);
  const lightJoint = material(graphite ? 0x5d6160 : 0xaaa398);
  const darkJoint = material(0x353330);
  const metal = material(0x292d2c);
  const wood = material(0xa4714d);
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

  return [facade, roof];
}

function createConcept(layers, design) {
  const facade = new THREE.Group();
  const roof = new THREE.Group();
  facade.name = 'Concept facade';
  roof.name = 'Concept soffit';
  layers.House_Structure.add(facade);
  layers.House_Roof.add(roof);

  const accent = material(design.accent);
  const wood = material(design.wood);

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

  return [facade, roof];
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
  const windowFrames = createWindowFrames(layers);
  const hiddenWhenDesigned = [];
  layers.House_Openings.traverse((node) => {
    if (!node.isMesh) return;
    const mat = node.material?.name;
    const opening = node.parent?.name ?? '';
    if (mat === 'Metal_Anthracite') hiddenWhenDesigned.push(node);
    if (mat === 'Window_Frame' && (opening.startsWith('Window_') || opening === 'Door_Living_Terrace')) {
      hiddenWhenDesigned.push(node);
    }
  });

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
        Window_Frame: FRAME_COLOR,
        Door_Wood_Orange: design.entrance,
      }[mat.name];
      if (color !== undefined) mat.color.setHex(color);
    }
    for (const [name, groups] of Object.entries(concepts)) {
      for (const group of groups) group.visible = name === id;
    }
    windowFrames.visible = Boolean(design);
    for (const node of hiddenWhenDesigned) node.visible = !design;
    return design?.description ?? 'Survey model with the project garden: lawns, borders, trees and the kitchen garden from the garden plan.';
  }
  return { apply };
}
