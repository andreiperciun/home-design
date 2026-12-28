#!/usr/bin/env python3
"""Parametric 3D model of the house at str. Voievozilor 3, Cricova, and its plot.

Sources (see README.md):
  * Proiect/2024-04-09-RELEVEU-09.04.2024.pdf  as-built survey; walls extracted from the PDF vectors (1:70)
  * Proiect/proiect_casa.pdf, Cricova-12.pdf  original project: roof levels, parapets (helper only)
  * Proiect/Cricova-9-10.pdf                  site plan: plot size, gates (helper only)
  * Poze/*.jpg                                photos: main source of truth for openings and yard

Plan coordinate system (millimetres, same as the survey):
  X  along the house, from the street (X < 0) towards the back yard
  Y  across the house; Y = 0 is the outer face of the bedroom wing (neighbour side),
     Y grows towards the side driveway
  Z  height; 0 = finished interior floor (+-0.000 = 153.15 m abs.)
  Origin = street-side outer corner of the bedroom wing (master bathroom corner).

Exported files use metres, Y-up:  gltf(x, y, z) = (X/1000, Z/1000, -Y/1000).

Run:  python3 generate_house.py  ->  output/house.glb, output/house.obj (+.mtl), output/rooms.json
No third-party dependencies.
"""
import json
import math
import os
import struct

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")

# ---------------------------------------------------------------------------
# Levels (mm). Room heights from the survey; roof/parapet levels from the project
# sections (+3.05/+3.80 bedroom wing, +3.55/+4.30 living volume), confirmed by photos.
# ---------------------------------------------------------------------------
GROUND = -300           # soil level around the house
PAVING = -150           # top of concrete walkways / driveway
FOUNDATION = -600       # bottom of the ground block
LOW_SLAB_BOTTOM = 2850  # bedroom wing: walls go up to the slab
LOW_ROOF = 3050         # bedroom wing: roof surface
LOW_PARAPET = 3800
TALL_SLAB_BOTTOM = 3350  # living volume
TALL_ROOF = 3550
TALL_PARAPET = 4300
COPING = 40              # anthracite metal coping on parapets
CANOPY_SOFFIT = 2600     # entrance canopy underside (photo)
BEAM_BOTTOM = 2550       # Hgr=2550 beam at the tall/low junction over entrance + hall
PARAPET_T = 300

FRAME_SETBACK = 120      # window frame distance from the facade (deep reveals in photos)
FRAME_DEPTH = 70
FRAME_W = 60

# Volumes (outer faces, mm)
LOW = (0, 0, 12724, 8054)                   # bedroom wing (incl. entrance canopy)
TALL = (1283, 8054, 18611, 14164)           # living, office, tech room, storage, covered terrace
CANOPY = (0, 6442, 1283, 8054)              # open area under the entrance canopy
TERRACE_OUT = (13823, 8051, 18611, 11965)   # covered terrace incl. its openings (outdoor)

# ---------------------------------------------------------------------------
# Walls (x0, y0, x1, y1), extracted from the survey PDF (gray filled paths,
# 1 pt = 24.6925 mm), tiny slivers merged.
# ---------------------------------------------------------------------------
WALLS = [
    # living volume
    (9784, 13864, 18611, 14164), (7082, 13864, 8584, 14164), (5283, 13864, 6184, 14164),
    (1283, 13864, 4433, 14164),
    (5283, 13266, 5532, 13864), (18371, 13254, 18611, 13864), (5283, 12226, 5532, 12365),
    (1283, 12226, 1585, 13864), (18371, 12164, 18611, 12353), (13482, 12164, 13823, 13864),
    (1283, 12024, 5532, 12226), (13482, 11965, 18611, 12164), (18371, 11761, 18611, 11965),
    (1283, 10774, 1585, 12024), (13482, 9864, 13823, 11965), (18371, 9849, 18611, 11761),
    (5283, 8975, 5532, 12024), (1283, 8975, 1585, 9876), (5182, 8815, 5532, 8975),
    (1283, 8815, 4285, 8975), (13482, 8326, 13823, 8966),
    (7612, 8054, 12724, 8326), (12724, 8054, 13823, 8326),  # split where it becomes a facade
    (17802, 8054, 18611, 8261), (1283, 8054, 1585, 8815), (5283, 8054, 5532, 8815),
    # bedroom wing
    (5283, 7479, 5532, 8054), (12421, 7031, 12724, 8054), (1283, 6581, 1585, 6756),
    (1283, 6442, 5532, 6581), (0, 6140, 1585, 6442), (5283, 6036, 5532, 6442),
    (7612, 5345, 7787, 8054), (0, 5180, 299, 6140), (12421, 4320, 12724, 5191),
    (7612, 4320, 7787, 4442), (7612, 4157, 12724, 4320), (7612, 4080, 8353, 4157),
    (7612, 3953, 7787, 4080), (12421, 3171, 12724, 4157), (299, 3046, 4424, 3182),
    (0, 3046, 299, 3182), (7612, 2892, 7787, 3052), (5283, 2892, 5532, 5135),
    (7014, 2690, 7787, 2892), (5283, 2690, 6214, 2892), (5283, 2267, 5532, 2690),
    (4723, 2101, 5532, 2267), (2738, 2101, 3458, 2267), (12421, 302, 12724, 1330),
    (7612, 302, 7787, 2690), (5283, 302, 5532, 2101), (2738, 302, 2910, 2101),
    (0, 302, 299, 3046), (7434, 0, 12724, 302), (2270, 0, 6732, 302), (0, 0, 1570, 302),
    # master bedroom street window: survey opening is 2.0 m, photos show ~1.4 m -> wall infill
    (0, 3182, 299, 3780),
]

# Exterior openings, placed in gaps between survey walls.
#   kind: window | door | glassdoor | open
#   axis 'x': wall runs along X (opening a0..a1 in X, wall thickness t0..t1 in Y); 'y': vice versa
#   outer: coordinate of the facade plane; inward: +1/-1 direction into the house
EXT_OPENINGS = [
    # name,                  kind,       axis, a0,    a1,    t0,    t1,    outer, inward, sill, head, panel
    ("Door_Technical",       "door",      "x", 4433,  5283,  13864, 14164, 14164, -1, 0,   2200, "Door_Anthracite"),
    ("Window_Living_1",      "window",    "x", 6184,  7082,  13864, 14164, 14164, -1, 360, 2710, None),
    ("Window_Living_2",      "window",    "x", 8584,  9784,  13864, 14164, 14164, -1, 360, 2710, None),
    ("Window_Office",        "window",    "y", 9876,  10774, 1283,  1585,  1283,  +1, 360, 2310, None),
    ("Door_Entrance",        "door",      "y", 6756,  8054,  1283,  1585,  1283,  +1, 0,   2300, "Door_Wood_Orange"),
    ("Window_MasterBedroom", "window",    "y", 3780,  5180,  0,     299,   0,     +1, 360, 2310, None),
    ("Window_MasterBath",    "window",    "x", 1570,  2270,  0,     302,   0,     +1, 360, 2310, None),
    ("Window_SharedBath",    "window",    "x", 6732,  7434,  0,     302,   0,     +1, 360, 2310, None),
    ("Window_GirlRoom",      "window",    "y", 1330,  3171,  12421, 12724, 12724, -1, 360, 2310, None),
    ("Window_BoyRoom",       "window",    "y", 5191,  7031,  12421, 12724, 12724, -1, 360, 2310, None),
    ("Opening_Terrace_Front", "open",     "x", 13823, 17802, 8054,  8261,  8054,  +1, 0,   2750, None),
    ("Opening_Terrace_Side", "open",      "y", 8261,  9849,  18371, 18611, 18611, -1, 0,   2750, None),
    ("Door_Living_Terrace",  "glassdoor", "y", 8966,  9864,  13482, 13823, 13823, -1, 0,   2200, None),
    ("Door_Storage",         "door",      "y", 12353, 13254, 18371, 18611, 18611, -1, 0,   2100, "Door_Wood"),
]

# Interior door openings (lintel only, no door leaf): axis, a0, a1, t0, t1, head
INT_DOORS = [
    ("y", 12365, 13266, 5283, 5532, 2200),   # tech room -> living
    ("x", 4285, 5182, 8815, 8975, 2200),     # entrance -> office
    ("y", 6581, 7479, 5283, 5532, 2200),     # entrance -> hall
    ("y", 5135, 6036, 5283, 5532, 2200),     # hall -> master bedroom
    ("x", 6214, 7014, 2690, 2892, 2200),     # hall -> shared bathroom
    ("x", 4424, 5283, 3046, 3182, 2300),     # master bedroom -> dressing
    ("y", 2267, 3046, 2738, 2910, 2200),     # dressing -> master bathroom
    ("y", 3052, 3953, 7612, 7787, 2200),     # hall -> girl's room
    ("y", 4442, 5345, 7612, 7787, 2200),     # hall -> boy's room
]

ROOMS = [
    # nr, name (RO), name (EN), area m2 (survey), interior (x0, y0, x1, y1), ceiling mm
    (1, "Antreu", "Entrance", 8.60, (1585, 6581, 5283, 8815), 2550),
    (2, "Hol", "Hall", 12.00, (5532, 2892, 7612, 8054), 2550),
    (3, "Living cu bucătărie și sufragerie", "Living + kitchen + dining", 44.10, (5532, 8326, 13482, 13864), 3040),
    (4, "Birou", "Office", 11.30, (1585, 8975, 5283, 12024), 2800),
    (5, "Cameră tehnică", "Technical room", 6.53, (1585, 12226, 5283, 13864), 2800),
    (6, "Cameră pentru băiat", "Boy's room", 17.32, (7787, 4320, 12421, 8054), 2550),
    (7, "Cameră pentru fată", "Girl's room", 17.84, (7787, 302, 12421, 4157), 2550),
    (8, "Baie comună", "Shared bathroom", 4.86, (5532, 302, 7612, 2690), 2535),
    (9, "Dormitor matrimonial", "Master bedroom", 15.88, (299, 3182, 5283, 6140), 2550),
    (10, "Dressing matrimonial", "Master dressing", 6.58, (2910, 302, 5283, 3046), 2550),
    (11, "Baie matrimonială", "Master bathroom", 6.70, (299, 302, 2738, 3046), 2550),
    (12, "Terasă acoperită", "Covered terrace", 18.23, (13823, 8261, 18371, 11965), 2750),
    (13, "Depozit", "Storage", 7.95, (13823, 12164, 18371, 13864), 2800),
]

# ---------------------------------------------------------------------------
# Plot (site plan Cricova-9-10, re-fitted around the as-built house) and yard
# ---------------------------------------------------------------------------
PLOT = (-5000, -2600, 24640, 16844)   # street line X=-5000; side strips 2.60 m / 2.68 m; depth 29.64 m
NORTH = (-0.866, 0.5)                 # plan direction of north (site plan arrow)

# Front yard (overhead photos IMG_20261228_134414/134428, plus 132318, 120909, 120851).
# Street fence: concrete pillars on a low base wall, X = PLOT[0] .. FENCE_IN.
FENCE_IN = PLOT[0] + 350
FENCE_PILLARS = [(-2600, -2250), (-800, -450), (1600, 1950), (4000, 4350),
                 (6400, 6750), (7650, 8000),             # pedestrian gate (0.9 m opening)
                 (9375, 9725), (11105, 11455),           # P2; P3 = left post of the driveway gate
                 (16494, 16844)]                         # corner post; driveway gate 11455..16494
FENCE_GATES = [(6750, 7650), (11455, 16494)]
WALK_Y0, WALK_Y1 = 6400, 8000    # walkway from the pedestrian gate, aligned with the gate pillars
FRONT_STRIP_X0 = -800            # paved strip along the house front (bedroom wing + entrance)
# L-shaped planting bed (sunken soil) between the walkway and the car pad:
#   long arm  - beside the walkway, from the fence base to the front strip
#   short arm - along the fence base towards the driveway gate
PLANTING_BEDS = [
    (FENCE_IN, WALK_Y1, FRONT_STRIP_X0, 8900),   # long arm, 0.9 m wide
    (FENCE_IN, 8900, FENCE_IN + 750, 10700),     # short arm, 0.75 m wide
]

PAVING_RECTS = [
    (FENCE_IN, WALK_Y0, FRONT_STRIP_X0, WALK_Y1),   # entrance walkway (gate steps on top of it)
    (FRONT_STRIP_X0, 0, 0, WALK_Y1),                # strip along the bedroom wing / entrance canopy
    (FRONT_STRIP_X0, WALK_Y1, 1283, 8900),          # strip in front of the office, joins the car pad
    (FENCE_IN + 750, 8900, 1283, PLOT[3]),          # car pad
    (PLOT[0], 10700, FENCE_IN + 750, PLOT[3]),      # car pad up to the driveway gate
    (1283, 14164, 7000, PLOT[3]),  # driveway continues along the side (car parked there in photos)
    (7000, 14164, 18611, 15164),   # 1 m walkway along the side facade
    (18611, 8054, 19611, 15164),   # walkway along the back facade
    (13724, 6554, 19611, 8054),    # patio in front of the covered terrace
    (12724, -1000, 13724, 8054),   # walkway behind the bedroom wing
    (FRONT_STRIP_X0, -1000, 12724, 0),  # walkway along the neighbour-side facade
]

# ---------------------------------------------------------------------------
# Materials: name -> (r, g, b, alpha, metallic, roughness)
# ---------------------------------------------------------------------------
MATERIALS = {
    "Plaster_Exterior": (0.53, 0.52, 0.50, 1, 0.0, 0.9),
    "Plaster_Interior": (0.90, 0.88, 0.84, 1, 0.0, 0.9),
    "Floor_Interior":   (0.72, 0.70, 0.66, 1, 0.0, 0.8),
    "Concrete_Floor":   (0.66, 0.65, 0.62, 1, 0.0, 0.9),
    "Roof_Membrane":    (0.30, 0.31, 0.32, 1, 0.0, 0.8),
    "Metal_Anthracite": (0.17, 0.18, 0.19, 1, 0.6, 0.45),
    "Window_Frame":     (0.17, 0.18, 0.19, 1, 0.3, 0.5),
    "Glass":            (0.55, 0.66, 0.72, 0.30, 0.0, 0.05),
    "Door_Wood_Orange": (0.80, 0.47, 0.17, 1, 0.0, 0.6),
    "Door_Wood":        (0.52, 0.34, 0.20, 1, 0.0, 0.7),
    "Door_Anthracite":  (0.20, 0.21, 0.22, 1, 0.4, 0.5),
    "Paving_Concrete":  (0.70, 0.69, 0.66, 1, 0.0, 0.9),
    "Ground_Soil":      (0.45, 0.39, 0.30, 1, 0.0, 1.0),
    "Concrete_Pillar":  (0.62, 0.61, 0.58, 1, 0.0, 0.9),
    "Fence_Block":      (0.74, 0.71, 0.64, 1, 0.0, 0.95),
    "Helper_Red":       (0.80, 0.10, 0.10, 1, 0.0, 0.6),
    "Planting_Soil":    (0.33, 0.25, 0.17, 1, 0.0, 1.0),
    "Grass_Verge":      (0.38, 0.47, 0.27, 1, 0.0, 1.0),
    "Asphalt":          (0.33, 0.33, 0.34, 1, 0.0, 0.95),
}


# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------
class Model:
    def __init__(self):
        self.objects = []

    def obj(self, layer, name, extras=None):
        o = {"layer": layer, "name": name, "prims": {}, "extras": extras or {}}
        self.objects.append(o)
        return o


def _prim(o, mat):
    return o["prims"].setdefault(mat, ([], [], []))


def add_quad(o, mat, p0, p1, p2, p3, n):
    pos, nor, idx = _prim(o, mat)
    base = len(pos)
    pos.extend([p0, p1, p2, p3])
    nor.extend([n] * 4)
    idx.extend([base, base + 1, base + 2, base, base + 2, base + 3])


def box_faces(x0, y0, z0, x1, y1, z1):
    """Yield (normal, 4 corners counter-clockwise seen from outside, face centre)."""
    cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
    yield (1, 0, 0), [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (x1, cy, cz)
    yield (-1, 0, 0), [(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], (x0, cy, cz)
    yield (0, 1, 0), [(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], (cx, y1, cz)
    yield (0, -1, 0), [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (cx, y0, cz)
    yield (0, 0, 1), [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (cx, cy, z1)
    yield (0, 0, -1), [(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], (cx, cy, z0)


def add_box(o, mat, x0, y0, z0, x1, y1, z1):
    """mat: material name, or callable(normal, face_centre) -> material name."""
    x0, x1 = sorted((x0, x1))
    y0, y1 = sorted((y0, y1))
    z0, z1 = sorted((z0, z1))
    if x1 - x0 <= 0 or y1 - y0 <= 0 or z1 - z0 <= 0:
        return
    for n, quad, c in box_faces(x0, y0, z0, x1, y1, z1):
        add_quad(o, mat(n, c) if callable(mat) else mat, *quad, n)


def add_prism(o, mat, poly, z0, z1):
    """Extrude a convex counter-clockwise polygon [(x, y), ...] between z0 and z1."""
    pos, nor, idx = _prim(o, mat)
    for z, n, pts in ((z1, (0, 0, 1), poly), (z0, (0, 0, -1), poly[::-1])):
        base = len(pos)
        for x, y in pts:
            pos.append((x, y, z))
            nor.append(n)
        for i in range(1, len(pts) - 1):
            idx.extend([base, base + i, base + i + 1])
    for i in range(len(poly)):
        (ax, ay), (bx, by) = poly[i], poly[(i + 1) % len(poly)]
        ln = math.hypot(bx - ax, by - ay)
        add_quad(o, mat, (ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1),
                 ((by - ay) / ln, -(bx - ax) / ln, 0))


def inside(rect, x, y):
    return rect[0] < x < rect[2] and rect[1] < y < rect[3]


def indoor(x, y, z):
    """True if a point is inside the closed envelope (picks interior vs exterior plaster)."""
    if inside(TERRACE_OUT, x, y):
        return False
    if inside(TALL, x, y):
        return z < TALL_SLAB_BOTTOM
    if inside(LOW, x, y) and not inside(CANOPY, x, y):
        return z < LOW_SLAB_BOTTOM
    return False


def plaster(only_inner=None):
    """Per-face material: exterior plaster if the face looks outdoors.
    only_inner: for an outer wall skin, the normal of the single face that may be interior."""
    def pick(n, c):
        if only_inner is not None and tuple(n) != only_inner:
            return "Plaster_Exterior"
        p = (c[0] + n[0] * 10, c[1] + n[1] * 10, c[2] + n[2] * 10)
        return "Plaster_Interior" if indoor(*p) else "Plaster_Exterior"
    return pick


def slab_bottom_at(x, y):
    """Wall top (= slab underside) for a wall whose centre is at (x, y)."""
    t = TALL
    return TALL_SLAB_BOTTOM if (t[0] - 1 <= x <= t[2] + 1 and t[1] <= y <= t[3] + 1) else LOW_SLAB_BOTTOM


def add_wall(o, x0, y0, z0, x1, y1, z1):
    """Wall block. Facade walls get an outer skin (FRAME_SETBACK thick) so that window reveals
    are exterior-coloured up to the frame and interior-coloured behind it."""
    if z0 < LOW_SLAB_BOTTOM < z1:  # split so faces above the low roof are classified separately
        add_wall(o, x0, y0, z0, x1, y1, LOW_SLAB_BOTTOM)
        add_wall(o, x0, y0, LOW_SLAB_BOTTOM, x1, y1, z1)
        return
    zc = (z0 + z1) / 2
    long_x = (x1 - x0) >= (y1 - y0)
    if long_x:
        cx = (x0 + x1) / 2
        out_hi, out_lo = not indoor(cx, y1 + 10, zc), not indoor(cx, y0 - 10, zc)
        thick = y1 - y0
    else:
        cy = (y0 + y1) / 2
        out_hi, out_lo = not indoor(x1 + 10, cy, zc), not indoor(x0 - 10, cy, zc)
        thick = x1 - x0
    if out_hi == out_lo or thick <= FRAME_SETBACK + 20:
        add_box(o, plaster(), x0, y0, z0, x1, y1, z1)
        return
    s = FRAME_SETBACK
    if long_x and out_hi:
        add_box(o, plaster((0, -1, 0)), x0, y1 - s, z0, x1, y1, z1)
        add_box(o, plaster(), x0, y0, z0, x1, y1 - s, z1)
    elif long_x:
        add_box(o, plaster((0, 1, 0)), x0, y0, z0, x1, y0 + s, z1)
        add_box(o, plaster(), x0, y0 + s, z0, x1, y1, z1)
    elif out_hi:
        add_box(o, plaster((-1, 0, 0)), x1 - s, y0, z0, x1, y1, z1)
        add_box(o, plaster(), x0, y0, z0, x1 - s, y1, z1)
    else:
        add_box(o, plaster((1, 0, 0)), x0, y0, z0, x0 + s, y1, z1)
        add_box(o, plaster(), x0 + s, y0, z0, x1, y1, z1)


def span(axis, a0, a1, t0, t1, z0, z1):
    """Box coordinates for a wall-aligned span: a0..a1 along the wall, t0..t1 across it."""
    return (a0, t0, z0, a1, t1, z1) if axis == "x" else (t0, a0, z0, t1, a1, z1)


def span_centre(axis, a0, a1, t0, t1):
    a, t = (a0 + a1) / 2, (t0 + t1) / 2
    return (a, t) if axis == "x" else (t, a)


# ---------------------------------------------------------------------------
# House
# ---------------------------------------------------------------------------
def build_house(m):
    walls = m.obj("House_Structure", "Walls")
    for x0, y0, x1, y1 in WALLS:
        add_wall(walls, x0, y0, GROUND, x1, y1, slab_bottom_at((x0 + x1) / 2, (y0 + y1) / 2))

    # Hgr=2550 beam + living-volume wall above the low roof, over the entrance and hall
    for x0, x1 in ((1585, 5283), (5532, 7612)):
        add_box(walls, plaster(), x0, 8054, BEAM_BOTTOM, x1, 8326, LOW_SLAB_BOTTOM)
        add_box(walls, plaster(), x0, 8054, LOW_SLAB_BOTTOM, x1, 8326, TALL_SLAB_BOTTOM)

    # interior door lintels
    for ax, a0, a1, t0, t1, head in INT_DOORS:
        top = slab_bottom_at(*span_centre(ax, a0, a1, t0, t1))
        add_box(walls, plaster(), *span(ax, a0, a1, t0, t1, head, top))

    # floors: inset from facades (no coplanar faces); door gaps get thresholds
    fl = m.obj("House_Structure", "Floor_Interior")
    for r in [(150, 150, 1283, 6292), (1433, 150, 12574, 8054), (1433, 8054, 12724, 14014),
              (12724, 8204, 13823, 14014), (13823, 12064, 18461, 14014)]:
        add_box(fl, "Floor_Interior", r[0], r[1], GROUND, r[2], r[3], 0)
    add_box(m.obj("House_Structure", "Floor_Terrace"), "Concrete_Floor", 13823, 8031, GROUND, 18631, 11965, -20)
    add_box(m.obj("House_Structure", "Entrance_Platform"), "Concrete_Floor", *CANOPY[:2], GROUND, *CANOPY[2:], -50)

    # roof slabs (underside = ceiling, edges = facade) and the entrance canopy
    roof = m.obj("House_Roof", "Roof_Slabs")
    add_box(roof, plaster(), LOW[0], LOW[1], LOW_SLAB_BOTTOM, CANOPY[2], LOW[3], LOW_ROOF)  # split at canopy edge
    add_box(roof, plaster(), CANOPY[2], LOW[1], LOW_SLAB_BOTTOM, LOW[2], LOW[3], LOW_ROOF)
    add_box(roof, plaster(), TALL[0], TALL[1], TALL_SLAB_BOTTOM, TALL[2], TALL[3], TALL_ROOF)
    add_box(roof, plaster(), CANOPY[0], CANOPY[1], CANOPY_SOFFIT, CANOPY[2], CANOPY[3], LOW_SLAB_BOTTOM)

    # parapets, coping and membrane (non-overlapping segments to avoid z-fighting)
    T, e = PARAPET_T, 25
    lx0, ly0, lx1, ly1 = LOW
    tx0, ty0, tx1, ty1 = TALL
    low_par = [(lx0, ly0, lx1, ly0 + T), (lx1 - T, ly0 + T, lx1, ly1), (lx0, ly0 + T, lx0 + T, ly1),
               (lx0 + T, ly1 - T, tx0, ly1)]
    tall_par = [(tx0, ty0, tx1, ty0 + T), (tx0, ty1 - T, tx1, ty1), (tx0, ty0 + T, tx0 + T, ty1 - T),
                (tx1 - T, ty0 + T, tx1, ty1 - T)]
    low_cop = [(lx0 - e, ly0 - e, lx1 + e, ly0 + T + e), (lx1 - T - e, ly0 + T + e, lx1 + e, ly1),
               (lx0 - e, ly0 + T + e, lx0 + T + e, ly1 + e), (lx0 + T + e, ly1 - T - e, tx0, ly1 + e)]
    tall_cop = [(tx0 - e, ty0 - e, tx1 + e, ty0 + T + e), (tx0 - e, ty1 - T - e, tx1 + e, ty1 + e),
                (tx0 - e, ty0 + T + e, tx0 + T + e, ty1 - T - e),
                (tx1 - T - e, ty0 + T + e, tx1 + e, ty1 - T - e)]
    par = m.obj("House_Roof", "Parapets")
    cop = m.obj("House_Roof", "Parapet_Coping")
    for rects, zr, zp, crects in ((low_par, LOW_ROOF, LOW_PARAPET, low_cop),
                                  (tall_par, TALL_ROOF, TALL_PARAPET, tall_cop)):
        for r in rects:
            add_box(par, "Plaster_Exterior", r[0], r[1], zr, r[2], r[3], zp)
        for r in crects:
            add_box(cop, "Metal_Anthracite", r[0], r[1], zp, r[2], r[3], zp + COPING)
    mem = m.obj("House_Roof", "Roof_Membrane")
    for r in [(lx0 + T, ly0 + T, lx1 - T, ly1 - T), (tx0, ly1 - T, lx1 - T, ly1)]:
        add_box(mem, "Roof_Membrane", r[0], r[1], LOW_ROOF, r[2], r[3], LOW_ROOF + 20)
    add_box(mem, "Roof_Membrane", tx0 + T, ty0 + T, TALL_ROOF, tx1 - T, ty1 - T, TALL_ROOF + 20)

    # exterior openings: wall infill (lintel/sill), frames, glass, door panels
    for name, kind, ax, a0, a1, t0, t1, outer, inward, sill, head, panel in EXT_OPENINGS:
        top = slab_bottom_at(*span_centre(ax, a0, a1, t0, t1))
        add_wall(walls, *span(ax, a0, a1, t0, t1, head, top))
        if sill > 0:
            add_wall(walls, *span(ax, a0, a1, t0, t1, GROUND, sill))
        elif kind != "open":
            add_box(m.obj("House_Structure", name + "_Threshold"), "Concrete_Floor",
                    *span(ax, a0, a1, t0, t1, GROUND, 0))
        if kind == "open":
            continue
        o = m.obj("House_Openings", name, {"width_mm": a1 - a0, "sill_mm": sill, "head_mm": head})
        f0, f1 = outer + inward * FRAME_SETBACK, outer + inward * (FRAME_SETBACK + FRAME_DEPTH)
        lo, hi = min(f0, f1), max(f0, f1)
        mid_t = (lo + hi) / 2
        fw, fr = FRAME_W, "Window_Frame"
        add_box(o, fr, *span(ax, a0, a0 + fw, lo, hi, sill, head))
        add_box(o, fr, *span(ax, a1 - fw, a1, lo, hi, sill, head))
        add_box(o, fr, *span(ax, a0 + fw, a1 - fw, lo, hi, head - fw, head))
        if kind == "door":
            add_box(o, panel, *span(ax, a0 + fw, a1 - fw, mid_t - 25, mid_t + 25, 0, head - fw))
            continue
        add_box(o, fr, *span(ax, a0 + fw, a1 - fw, lo, hi, sill, sill + fw))
        if a1 - a0 > 1100 and name != "Window_Living_2":  # two sashes
            c = (a0 + a1) / 2
            add_box(o, fr, *span(ax, c - fw / 2, c + fw / 2, lo, hi, sill + fw, head - fw))
        add_box(o, "Glass", *span(ax, a0 + fw, a1 - fw, mid_t - 6, mid_t + 6, sill + fw, head - fw))
        if kind == "window":  # exterior metal sill
            s0, s1 = outer + inward * FRAME_SETBACK, outer - inward * 40
            add_box(o, "Metal_Anthracite", *span(ax, a0 - 20, a1 + 20, min(s0, s1), max(s0, s1), sill - 30, sill))


# ---------------------------------------------------------------------------
# Site
# ---------------------------------------------------------------------------
def build_site(m):
    px0, py0, px1, py1 = PLOT
    add_box(m.obj("Site_Ground", "Ground"), "Ground_Soil", px0, py0, FOUNDATION, px1, py1, GROUND)

    pv = m.obj("Site_Paving", "Paving_Concrete")
    for r in PAVING_RECTS:
        add_box(pv, "Paving_Concrete", r[0], r[1], GROUND, r[2], r[3], PAVING)

    bed = m.obj("Site_Planting", "Planting_Bed_L")
    for r in PLANTING_BEDS:
        add_box(bed, "Planting_Soil", r[0], r[1], GROUND, r[2], r[3], GROUND + 20)

    # neighbour boundary walls
    fb = m.obj("Site_Boundary", "Boundary_Walls")
    add_box(fb, "Fence_Block", px0 + 500, py1, GROUND, px1 + 200, py1 + 200, 1500)   # driveway side
    add_box(fb, "Fence_Block", px0 + 500, py0 - 200, GROUND, px1 + 200, py0, 1700)   # bedroom side
    add_box(fb, "Fence_Block", px1, py0, GROUND, px1 + 200, py1, 1500)               # rear

    # street fence: pillars on a low base wall, open at the gates; gate canopy and steps (photos)
    sf = m.obj("Site_Boundary", "Street_Fence_And_Gates")
    for y0, y1 in FENCE_PILLARS:
        add_box(sf, "Concrete_Pillar", px0, y0, GROUND, FENCE_IN, y1, 2100)
    for (_, a), (b, _) in zip(FENCE_PILLARS, FENCE_PILLARS[1:]):
        if (a, b) not in FENCE_GATES:
            add_box(sf, "Concrete_Pillar", px0, a, GROUND, FENCE_IN, b, 300)
    add_box(sf, "Concrete_Pillar", px0 - 100, WALK_Y0 - 100, 2100, FENCE_IN + 100, WALK_Y1 + 100, 2250)
    gy0, gy1 = FENCE_GATES[0]
    add_box(sf, "Paving_Concrete", px0, gy0, GROUND, FENCE_IN, gy1, 150)                 # threshold
    add_box(sf, "Paving_Concrete", FENCE_IN, WALK_Y0, PAVING, FENCE_IN + 300, WALK_Y1, 150)  # step 2
    add_box(sf, "Paving_Concrete", FENCE_IN + 300, WALK_Y0, PAVING, FENCE_IN + 600, WALK_Y1, 0)  # step 1

    # north arrow lying on the front garden
    na = m.obj("Site_Helpers", "North_Arrow")
    cx, cy, L, w = -3000, 1500, 1500, 90
    nx, ny = NORTH
    qx, qy = -ny, nx
    tail = (cx - nx * L / 2, cy - ny * L / 2)
    neck = (cx + nx * L * 0.2, cy + ny * L * 0.2)
    tip = (cx + nx * L / 2, cy + ny * L / 2)
    shaft = [(tail[0] - qx * w, tail[1] - qy * w), (neck[0] - qx * w, neck[1] - qy * w),
             (neck[0] + qx * w, neck[1] + qy * w), (tail[0] + qx * w, tail[1] + qy * w)]
    head = [(neck[0] - qx * 300, neck[1] - qy * 300), tip, (neck[0] + qx * 300, neck[1] + qy * 300)]
    for poly in (shaft, head):
        if _signed_area(poly) < 0:
            poly.reverse()
        add_prism(na, "Helper_Red", poly, GROUND, GROUND + 30)

    # context outside the plot: grass verge with the sidewalk strip and the street (photos)
    ctx = m.obj("Site_Context", "Street_And_Verge")
    add_box(ctx, "Grass_Verge", px0 - 1800, py0 - 3000, FOUNDATION, px0, py1 + 3000, GROUND - 20)
    add_box(ctx, "Asphalt", px0 - 7800, py0 - 3000, FOUNDATION, px0 - 1800, py1 + 3000, GROUND - 20)


def _signed_area(poly):
    n = len(poly)
    return sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)) / 2


# ---------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------
def to_gltf(p):
    return (p[0] / 1000.0, p[2] / 1000.0, -p[1] / 1000.0)


def to_gltf_n(n):
    return (float(n[0]), float(n[2]), float(-n[1]))


def write_glb(m, path):
    mat_names = list(MATERIALS)
    materials = []
    for name in mat_names:
        r, g, b, a, metal, rough = MATERIALS[name]
        mat = {"name": name, "pbrMetallicRoughness": {
            "baseColorFactor": [r, g, b, a], "metallicFactor": metal, "roughnessFactor": rough}}
        if a < 1:
            mat["alphaMode"] = "BLEND"
            mat["doubleSided"] = True
        materials.append(mat)

    bin_data = bytearray()
    views, accessors, meshes, nodes = [], [], [], []

    def add_view(data, target):
        while len(bin_data) % 4:
            bin_data.append(0)
        views.append({"buffer": 0, "byteOffset": len(bin_data), "byteLength": len(data), "target": target})
        bin_data.extend(data)
        return len(views) - 1

    layers = {}
    for o in m.objects:
        prims = []
        for mat, (pos, nor, idx) in o["prims"].items():
            if not idx:
                continue
            gp = [to_gltf(p) for p in pos]
            gn = [to_gltf_n(n) for n in nor]
            pv = add_view(b"".join(struct.pack("<3f", *p) for p in gp), 34962)
            nv = add_view(b"".join(struct.pack("<3f", *n) for n in gn), 34962)
            iv = add_view(struct.pack("<%dI" % len(idx), *idx), 34963)
            accessors += [
                {"bufferView": pv, "componentType": 5126, "count": len(gp), "type": "VEC3",
                 "min": [min(p[i] for p in gp) for i in range(3)],
                 "max": [max(p[i] for p in gp) for i in range(3)]},
                {"bufferView": nv, "componentType": 5126, "count": len(gn), "type": "VEC3"},
                {"bufferView": iv, "componentType": 5125, "count": len(idx), "type": "SCALAR"},
            ]
            a = len(accessors)
            prims.append({"attributes": {"POSITION": a - 3, "NORMAL": a - 2}, "indices": a - 1,
                          "material": mat_names.index(mat)})
        if not prims:
            continue
        meshes.append({"name": o["name"], "primitives": prims})
        node = {"name": o["name"], "mesh": len(meshes) - 1}
        if o["extras"]:
            node["extras"] = o["extras"]
        nodes.append(node)
        layers.setdefault(o["layer"], []).append(len(nodes) - 1)

    layer_nodes = []
    for layer, children in layers.items():
        nodes.append({"name": layer, "children": children})
        layer_nodes.append(len(nodes) - 1)
    nodes.append({"name": "House_Voievozilor3", "children": layer_nodes,
                  "extras": {"units": "metres", "origin": "street-side outer corner of the bedroom wing",
                             "north": [NORTH[0], 0, -NORTH[1]]}})

    gltf = {
        "asset": {"version": "2.0", "generator": "generate_house.py"},
        "scene": 0, "scenes": [{"name": "House", "nodes": [len(nodes) - 1]}],
        "nodes": nodes, "meshes": meshes, "materials": materials,
        "accessors": accessors, "bufferViews": views,
        "buffers": [{"byteLength": len(bin_data)}],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    while len(bin_data) % 4:
        bin_data.append(0)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_data)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
        f.write(struct.pack("<II", len(bin_data), 0x004E4942) + bin_data)


def write_obj(m, path):
    mtl_path = os.path.splitext(path)[0] + ".mtl"
    with open(mtl_path, "w") as f:
        for name, (r, g, b, a, metal, rough) in MATERIALS.items():
            f.write(f"newmtl {name}\nKd {r:.3f} {g:.3f} {b:.3f}\nKa 0 0 0\nKs 0.05 0.05 0.05\n"
                    f"Ns {max(1, (1 - rough) * 200):.0f}\nd {a:.2f}\nillum 2\n\n")
    vi = 1
    with open(path, "w") as f:
        f.write(f"# House Voievozilor 3 - metres, Y up\nmtllib {os.path.basename(mtl_path)}\n")
        for o in m.objects:
            f.write(f"o {o['layer']}__{o['name']}\n")
            for mat, (pos, nor, idx) in o["prims"].items():
                f.writelines("v %.4f %.4f %.4f\n" % to_gltf(p) for p in pos)
                f.writelines("vn %.0f %.0f %.0f\n" % to_gltf_n(n) for n in nor)
                f.write(f"usemtl {mat}\n")
                for i in range(0, len(idx), 3):
                    a, b, c = (idx[i + k] + vi for k in range(3))
                    f.write(f"f {a}//{a} {b}//{b} {c}//{c}\n")
                vi += len(pos)


def write_rooms(path):
    rooms = []
    for nr, ro, en, area, (x0, y0, x1, y1), h in ROOMS:
        rooms.append({"nr": nr, "name": ro, "name_en": en, "area_m2": area, "ceiling_m": h / 1000,
                      "center": to_gltf(((x0 + x1) / 2, (y0 + y1) / 2, 1200)), "interior_mm": [x0, y0, x1, y1]})
    meta = {"rooms": rooms, "plot_mm": PLOT,
            "north_gltf": [NORTH[0], 0, -NORTH[1]],
            "levels_m": {"floor": 0, "paving": PAVING / 1000, "ground": GROUND / 1000,
                         "low_roof": LOW_ROOF / 1000, "low_parapet": LOW_PARAPET / 1000,
                         "tall_roof": TALL_ROOF / 1000, "tall_parapet": TALL_PARAPET / 1000}}
    with open(path, "w") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    m = Model()
    build_house(m)
    build_site(m)
    write_glb(m, os.path.join(OUT_DIR, "house.glb"))
    write_obj(m, os.path.join(OUT_DIR, "house.obj"))
    write_rooms(os.path.join(OUT_DIR, "rooms.json"))
    tris = sum(len(p[2]) // 3 for o in m.objects for p in o["prims"].values())
    print(f"objects: {len(m.objects)}, triangles: {tris}")
    print("written to", OUT_DIR, ":", ", ".join(sorted(os.listdir(OUT_DIR))))


if __name__ == "__main__":
    main()
