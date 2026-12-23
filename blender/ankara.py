"""Algoritma Ekspresi · duraklar arasında camdan görünen gece Ankara'sı (Blender 5.x)

Kocatepe Camii, Atakule ve tepeye tırmanan şehir.
  blender -b -P blender/ankara.py -- [örnek sayısı] [önizleme.png]
Çıktı: blender/ankara.blend ve blender/ankara.glb

Eksenler: +X trenin gidiş yönü, +Y camdan dışarısı, Z yukarı. 1 birim = 10 metre.
Bütün yüzeylerin son rengi (renk x ışık) köşelere karekök(değer / 4) olarak yazılır.
"""
import math
import os
import random
import sys

import bpy
import bmesh  # bpy'den sonra gelmeli
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from metro import Builder, rgba  # noqa: E402

MOSQUE = (0, 42)
TOWER = (-1.6, 84)
R = random.Random(6)
LAMPS = []          # sokak lambaları: x, y, z, r, g, b, boy

STONE = {"tas": "#e9dcc0", "kubbe": "#a9b0a6", "kulah": "#6f7a80", "zemin_tas": "#b9ab90"}
GLOW = {"sicak": (2.6, 1.55, .55), "yesil": (.55, 2.2, .5), "altin": (2.2, 1.5, .5), "mor": (.55, .32, 2.6),
        "mavi": (.12, .38, 3.0), "beyaz": (2.4, 2.1, 2.9), "kirmizi": (3, .2, .15), "beton": (.13, .10, .30), "kafes": (1.15, 1.0, 1.35)}


def terrain(x, y):
    t = max(0, min(1, (y - 46) / 42))
    t = t * t * (3 - 2 * t)
    return 10.2 * t + .5 * math.sin(x * .13 + y * .05) * t - .02 * abs(x) * t


# ------------------------------------------------------------ yardımcılar
def lathe(b, mat, cx, cy, prof, n=28, a0=0.0, a1=2 * math.pi):
    """(yarıçap, yükseklik) profilini Z çevresinde döndürür"""
    t = bmesh.new()
    t.loops.layers.uv.new("UVMap")
    full = abs(a1 - a0 - 2 * math.pi) < 1e-6
    k = n if full else n + 1
    rows = [[t.verts.new((cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n), z)) for i in range(k)] for r, z in prof]
    for r0, r1 in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % k
            t.faces.new((r0[i], r0[j], r1[j], r1[i]))
    b.merge(mat, t)


def dome(b, cx, cy, z, r, h=None, mat="kubbe", n=28, a0=0.0, a1=2 * math.pi, alem=True):
    h = h or r * .86
    lathe(b, mat, cx, cy, [(max(r * math.cos(q), .004), z + h * math.sin(q)) for q in [math.pi / 2 * i / 10 for i in range(11)]], n, a0, a1)
    if alem:
        lathe(b, "altin", cx, cy, [(.01, z + h), (.035 * r + .02, z + h + .06 * r + .03), (.012, z + h + .14 * r + .05), (.004, z + h + .3 * r + .08)], 8)


def arches(b, x0, x1, y, z0, h, n, mat="sicak", axis="x", sign=-1):
    """Cephe boyunca kemerli, içi ışıklı pencereler"""
    step = (x1 - x0) / n
    w = step * .52
    for i in range(n):
        c = x0 + step * (i + .5)
        pts = [(c - w / 2, z0), (c + w / 2, z0), (c + w / 2, z0 + h - w / 2)]
        pts += [(c + w / 2 * math.cos(q), z0 + h - w / 2 + w / 2 * math.sin(q)) for q in [math.pi * k / 6 for k in range(1, 6)]]
        pts += [(c - w / 2, z0 + h - w / 2)]
        b.quad(mat, [(p, y + sign * .012, z) if axis == "x" else (y + sign * .012, p, z) for p, z in pts])


# ------------------------------------------------------------ Kocatepe Camii
def build_mosque():
    b = Builder("kocatepe")
    X, Y = MOSQUE
    box = lambda m, x, y, w, d, z0, z1, bev=.03: b.box(m, (X + x - w / 2, Y + y - d / 2, z0), (X + x + w / 2, Y + y + d / 2, z1), bev)
    box("zemin_tas", 0, -.6, 11.4, 11.2, -.5, .62)
    arches(b, X - 5.5, X + 5.5, Y - 6.2, .08, .42, 26)
    box("tas", 0, -.6, 11.5, 11.3, .62, .70)
    # revaklı avlu (ön taraf)
    box("tas", 0, -4.6, 8.6, 1.2, .7, 1.42)
    arches(b, X - 4.2, X + 4.2, Y - 5.2, .76, .54, 13)
    box("tas", 0, -4.6, 8.75, 1.35, 1.42, 1.50)
    for i in range(11):
        dome(b, X - 3.9 + i * .78, Y - 4.6, 1.50, .33, n=16)
    # ana gövde
    box("tas", 0, 0, 7.0, 7.0, .7, 2.35)
    box("tas", 0, 0, 7.2, 7.2, 2.35, 2.45)
    arches(b, X - 3.2, X + 3.2, Y - 3.5, .95, .55, 11)
    arches(b, X - 3.2, X + 3.2, Y - 3.5, 1.68, .5, 11)
    for s in (-1, 1):
        arches(b, Y - 3.2, Y + 3.2, X + s * 3.5, 1.0, .5, 9, axis="y", sign=s)
        arches(b, Y - 3.2, Y + 3.2, X + s * 3.5, 1.68, .5, 9, axis="y", sign=s)
    # kademeler, yarım kubbeler, ana kubbe
    box("tas", 0, 0, 5.4, 5.4, 2.45, 2.9)
    box("tas", 0, 0, 4.0, 4.0, 2.9, 3.72)
    arches(b, X - 1.7, X + 1.7, Y - 2.0, 3.28, .34, 8)
    for q in range(4):
        a = q * math.pi / 2
        cx, cy = X + 1.85 * math.cos(a), Y + 1.85 * math.sin(a)
        lathe(b, "tas", cx, cy, [(1.56, 2.6), (1.56, 3.0), (1.62, 3.03), (1.5, 3.06)], 24, a - math.pi / 2, a + math.pi / 2)
        dome(b, cx, cy, 3.05, 1.5, .98, n=24, a0=a - math.pi / 2, a1=a + math.pi / 2, alem=False)
        for k in range(9):
            w = a - math.pi / 2 + math.pi * (k + .5) / 9
            p = [(cx + 1.572 * math.cos(w + d), cy + 1.572 * math.sin(w + d)) for d in (-.07, .07)]
            b.quad("sicak", [(*p[0], 2.68), (*p[1], 2.68), (*p[1], 2.92), (*p[0], 2.92)])
        a += math.pi / 4
        for r, z, dr in ((2.72, 2.45, .62), (4.05, 2.45, .60)):
            lathe(b, "tas", X + r * math.cos(a), Y + r * math.sin(a), [(dr * .95, z), (dr * .95, z + .32), (dr * 1.03, z + .35), (dr, z + .37)], 20)
            dome(b, X + r * math.cos(a), Y + r * math.sin(a), z + .37, dr, n=20)
        cx, cy = X + 2.62 * math.cos(a), Y + 2.62 * math.sin(a)      # ağırlık kuleleri
        lathe(b, "tas", cx, cy, [(.30, 2.9), (.30, 3.95), (.35, 3.98), (.3, 4.02)], 8)
        dome(b, cx, cy, 4.02, .29, .3, n=12)
    lathe(b, "tas", X, Y, [(1.78, 3.7), (1.78, 4.12), (1.86, 4.16), (1.72, 4.2)], 36)
    for k in range(28):
        w = 2 * math.pi * k / 28
        p = [(X + 1.795 * math.cos(w + d), Y + 1.795 * math.sin(w + d)) for d in (-.055, .055)]
        b.quad("sicak", [(*p[0], 3.78), (*p[1], 3.78), (*p[1], 4.06), (*p[0], 4.06)])
    dome(b, X, Y, 4.18, 1.72, 1.32, n=40)
    # minareler
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = X + sx * 4.9, Y + sy * 4.1
            b.box("tas", (cx - .42, cy - .42, .6), (cx + .42, cy + .42, 2.2), .05)
            prof = [(.42, 2.2), (.27, 2.65)]
            for z in (4.1, 5.45, 6.75):
                r = .27 - (z - 2.6) * .012
                prof += [(r, z - .28), (r + .06, z - .18), (r + .17, z - .03), (r + .19, z), (r + .19, z + .14), (r + .15, z + .14), (r - .02, z + .02)]
                lathe(b, "yesil", cx, cy, [(r + .012, z + .15), (r + .012, z + .34)], 16)
            prof += [(.20, 7.55), (.25, 7.6)]
            lathe(b, "tas", cx, cy, prof, 18)
            lathe(b, "kulah", cx, cy, [(.25, 7.6), (.14, 8.2), (.012, 9.0)], 18)
            lathe(b, "altin", cx, cy, [(.012, 8.98), (.035, 9.05), (.01, 9.12), (.004, 9.26)], 8)
    return b.finish(.34, smooth=40)


def flood_lights():
    """Camiyi aydınlatan projektörler"""
    X, Y = MOSQUE
    out = []

    def lamp(x, y, z, col, power, size=.25):
        d = bpy.data.lights.new("Projektor", "POINT")
        d.color, d.energy, d.shadow_soft_size = col, power, size
        o = bpy.data.objects.new("Projektor", d)
        o.location = (X + x, Y + y, z)
        bpy.context.scene.collection.objects.link(o)
        out.append(o)
    warm, white = (1, .72, .34), (1, .90, .68)
    for x in (-6, -3, 0, 3, 6):
        lamp(x, -8.4, .5, warm, 230)
        lamp(x, -6.6, 5.5, white, 90)
    for s in (-1, 1):
        for y in (-3, 1, 4):
            lamp(s * 7.2, y, .6, warm, 200)
        for t in (-1, 1):
            for z, c, p in ((2.3, warm, 26), (4.45, (.75, 1, .35), 15), (5.8, (.7, 1, .35), 15), (7.05, (.75, 1, .4), 13)):
                for dx in (-.75, .75):
                    lamp(s * 4.9 + dx, t * 4.1 - .7, z, c, p, .08)
    for q in range(8):
        a = q * math.pi / 4 + .2
        lamp(3.2 * math.cos(a), 3.2 * math.sin(a), 4.0, white, 32, .15)
    return out


# ------------------------------------------------------------ Atakule
def build_tower():
    b = Builder("atakule")
    x, y = TOWER
    z = terrain(x, y) - .3
    b.box("beton", (x - 2.4, y - 1.4, z), (x + 2.4, y + 1.4, z + 1.1), .05)
    lathe(b, "beton", x, y, [(.52, z), (.44, z + 8.4)], 24)
    for i in range(12):                     # ışıklı dikey nervürler
        a = 2 * math.pi * i / 12
        for h0, h1, m in ((.6, 5.6, "mavi" if i % 3 else "mor"), (5.6, 8.4, "mor")):
            r0, r1 = .55 - .01 * h0, .55 - .01 * h1
            p = lambda r, d, h: (x + r * math.cos(a + d), y + r * math.sin(a + d), z + h)
            b.quad(m, [p(r0, -.10, h0), p(r0, .10, h0), p(r1, .10, h1), p(r1, -.10, h1)])
    lathe(b, "mor", x, y, [(.46, z + 8.3), (.75, z + 8.75), (1.28, z + 9.05)], 36)
    lathe(b, "beyaz", x, y, [(1.28, z + 9.05), (1.34, z + 9.12), (1.34, z + 9.3)], 36)
    lathe(b, "beton", x, y, [(1.34, z + 9.3), (1.30, z + 9.55)], 36)
    lathe(b, "beyaz", x, y, [(1.30, z + 9.55), (1.30, z + 9.68)], 36)
    # kafes küre
    zc, r = z + 9.75, 1.24
    dome(b, x, y, zc, r * .93, r * .86, mat="beton", alem=False)
    for i in range(20):
        a = 2 * math.pi * i / 20
        b.tube("kafes", [(x + r * math.cos(q) * math.cos(a), y + r * math.cos(q) * math.sin(a), zc + r * .95 * math.sin(q)) for q in [math.pi / 2 * k / 8 for k in range(9)]], .035, 5)
    for k in range(1, 6):
        q = math.pi / 2 * k / 6.5
        b.tube("kafes", [(x + r * math.cos(q) * math.cos(a), y + r * math.cos(q) * math.sin(a), zc + r * .95 * math.sin(q)) for a in [2 * math.pi * i / 30 for i in range(31)]], .028, 5)
    b.tube("beyaz", [(x, y, zc + r * .9), (x, y, zc + r + .7)], .05, 6)
    b.box("kirmizi", (x - .07, y - .07, zc + r + .7), (x + .07, y + .07, zc + r + .84))
    LAMPS.append((x, y - .2, zc + r + .8, 1, .25, .2, 1.5))
    for q in range(10):
        a = math.pi + math.pi * q / 9
        LAMPS.append((x + 1.36 * math.cos(a), y + 1.36 * math.sin(a), z + 9.2, .75, .6, 1, 1.1))
    return b.finish(2)


# ------------------------------------------------------------ şehir
class City:
    """Son rengi köşede taşıyan tek ağ (pencere dokusu UV ile gelir)"""

    def __init__(self):
        self.v, self.c, self.f, self.uv = [], [], [], []

    def quad(self, pts, cols, uvs=None):
        i = len(self.v)
        self.v += pts
        self.c += cols
        self.f.append(tuple(range(i, i + len(pts))))
        self.uv += uvs or [(0, 0)] * len(pts)

    def finish(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        lay = me.uv_layers.new(name="UVMap")
        lay.data.foreach_set("uv", np.array(self.uv, dtype=float).ravel())
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        write_color(me, np.array(self.c, dtype=float))
        return o


def write_color(me, rgb):
    a = me.color_attributes.new("isik", "FLOAT_COLOR", "POINT")
    out = np.ones((len(me.vertices), 4))
    out[:, :3] = np.sqrt(np.clip(rgb / 4, 0, 1))
    a.data.foreach_set("color", out.ravel())
    me.color_attributes.active_color = a
    me.color_attributes.render_color_index = me.color_attributes.find("isik")


ALBEDO = [(.60, .50, .42), (.52, .40, .33), (.66, .60, .52), (.48, .42, .40), (.58, .42, .33), (.45, .47, .50)]
SKY = np.array((.030, .030, .060))
SODIUM = np.array((1.0, .43, .13))
CELL = .3                         # bir pencere gözünün kenarı
ATLAS = 16                        # dokudaki pencere sayısı


def glow_at(x, y):
    n = math.sin(x * .31 + 1.7 * math.sin(y * .23)) + math.sin(y * .47 + 1.3 * math.sin(x * .19))
    return max(.06, .30 + .26 * n) ** 1.5


def building(c, x, y, w, d, h, turn, tint=None):
    alb = np.array(R.choice(ALBEDO)) * R.uniform(.7, 1.15)
    z = terrain(x, y) - .35
    g = glow_at(x, y) * R.uniform(.5, 1.5)
    ca, sa = math.cos(turn), math.sin(turn)
    P = lambda px, py, pz: (x + px * ca - py * sa, y + px * sa + py * ca, pz)
    lamp = SODIUM if tint is None else np.array(tint)
    if tint is not None:
        g = 1.6
    low, high = alb * (SKY + lamp * g), alb * (SKY + lamp * g * (.10 if tint is None else .7))
    nx, ny, nz = max(2, round(w / CELL)), max(2, round(d / CELL)), max(2, round(h / CELL))
    w, d, h = nx * CELL, ny * CELL, nz * CELL + .35
    cs = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    for i, n in ((0, nx), (1, ny), (3, ny)):          # arka yüz hiç görünmez
        (ax, ay), (bx, by) = cs[i], cs[(i + 1) % 4]
        k = 1 if i == 0 else .55
        u, v = R.randrange(ATLAS), R.randrange(ATLAS)
        U = [(u / ATLAS, (v - .35 / CELL) / ATLAS), ((u + n) / ATLAS, (v - .35 / CELL) / ATLAS), ((u + n) / ATLAS, (v + nz) / ATLAS), (u / ATLAS, (v + nz) / ATLAS)]
        c[0].quad([P(ax, ay, z), P(bx, by, z), P(bx, by, z + h), P(ax, ay, z + h)], [low * k, low * k, high * k, high * k], U)
    top = z + h
    e = .10
    if R.random() < .62 and h < 2.4:                  # kiremit kırma çatı
        roof = np.array((.34, .15, .10)) * R.uniform(.6, 1.2)
        a, r = roof * (SKY * 1.6 + SODIUM * g * .10), roof * (SKY * 2.2 + SODIUM * g * .03)
        q = [P(sx * (w / 2 + e), sy * (d / 2 + e), top) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        rh = top + min(w, d) * .24
        m = max(0, w / 2 - d / 2)
        r0, r1 = P(-m, 0, rh), P(m + .01, 0, rh)
        c[1].quad([q[0], q[1], r1, r0], [a, a, r, r])
        c[1].quad([q[2], q[3], r0, r1], [a, a, r, r])
        c[1].quad([q[1], q[2], r1], [a * .7, a * .7, r])
        c[1].quad([q[3], q[0], r0], [a * .7, a * .7, r])
    else:
        t = np.array((.30, .29, .31)) * (SKY * 1.8 + SODIUM * g * .04)
        c[1].quad([P(px, py, top) for px, py in cs], [t] * 4)
        s = min(w, d) * .22
        if s > .12:                                   # asansör kulesi
            ox = R.uniform(-w / 4, w / 4)
            q = [(ox - s, -s), (ox + s, -s), (ox + s, s), (ox - s, s)]
            for i in (0, 1, 3):
                (ax, ay), (bx, by) = q[i], q[(i + 1) % 4]
                c[1].quad([P(ax, ay, top), P(bx, by, top), P(bx, by, top + .28), P(ax, ay, top + .28)], [high * (1 if i == 0 else .5)] * 4)
            c[1].quad([P(px, py, top + .28) for px, py in q], [t] * 4)


def build_city():
    walls, plain = City(), City()
    c = (walls, plain)
    # arazi: sokak ışığı değen zemin
    y = 14.0
    while y < 100:
        x = -58.0
        while x < 58:
            p = [(x, y), (x + 1.45, y), (x + 1.45, y + 1.45), (x, y + 1.45)]
            plain.quad([(a, b, terrain(a, b) - .3) for a, b in p], [np.array((.24, .21, .20)) * (SKY + SODIUM * glow_at(a, b) * .9) for a, b in p])
            x += 1.45
        y += 1.45
    row, y = 0, 17.0
    while y < 97:
        half = 25 + .32 * y
        x = -half + R.random()
        bend = .16 * math.sin(row * .9)
        while x < half:
            w = R.uniform(1.1, 2.3)
            hill = max(0, (y - 74) / 20)
            h = R.uniform(.9, 1.75)
            if y > 40 and R.random() < .05 + .22 * hill:
                h = R.uniform(2.2, 3.7)
                w = R.uniform(1.1, 1.7)
            cx, cy = x + w / 2, y + R.uniform(-.3, .3)
            mosque = abs(cx - MOSQUE[0]) < 7.2 + w / 2 and MOSQUE[1] - 7.6 < cy < MOSQUE[1] + 7
            front = abs(cx) < 9 and 27 < cy < 36
            tower = abs(cx - TOWER[0]) < 3.6 and TOWER[1] - 6.5 < cy < TOWER[1] + 2.5
            park = ((cx - 4.5) / 4.2) ** 2 + ((cy - 66) / 8) ** 2 < 1
            if not (mosque or tower or park):
                blue = 10 < cx < 17.5 and 38 < cy < 42
                building(c, cx, cy, w, R.uniform(1.0, 1.4), min(h, 1.2) if front else h, bend + R.uniform(-.12, .12), (.10, .22, 1.5) if blue else None)
            if R.random() < .42:                       # sokak lambası
                lx, ly = x + w + .2, cy - .9
                if not (abs(lx - MOSQUE[0]) < 6 and abs(ly - MOSQUE[1]) < 6):
                    col = R.choice([(1, .55, .18)] * 7 + [(1, .8, .5)] * 3 + [(.8, .9, 1)])
                    LAMPS.append((lx, ly, terrain(lx, ly) + .55, *col, R.choice((.7, .8, 1, 1, 1.9))))
            x += w + R.uniform(.25, .75)
        y += 1.95
        row += 1
    # ağaçlar: park yeşil ışıklı, diğerleri koyu
    b = Builder("agac")
    trees = [(R.gauss(4.5, 2.2), R.gauss(66, 4), True) for _ in range(120)] + [(TOWER[0] + R.uniform(-5, 5), TOWER[1] - R.uniform(3, 6), R.random() < .3) for _ in range(40)]
    trees += [(R.uniform(-8, 8), MOSQUE[1] - R.uniform(6.6, 8), False) for _ in range(36)]
    for x, y, green in trees:
        t = bmesh.new()
        bmesh.ops.create_icosphere(t, subdivisions=2, radius=R.uniform(.35, .7))
        z = terrain(x, y)
        g = R.random() ** 2 if green else 0
        base = z - .1
        for v in t.verts:
            v.co.x += R.uniform(-.08, .08)
            v.co.z *= 1.15
        for f in t.faces:
            cols = []
            for v in f.verts:
                k = max(0, .55 - v.co.z)                     # alttan aydınlatma
                cols.append(np.array((.035, .05, .035)) + (np.array((.10, 1.3, .16)) * g * k if green else np.array((.35, .2, .05)) * k * .5))
            plain.quad([(v.co.x + x, v.co.y + y, v.co.z + base + .4) for v in f.verts], cols)
        t.free()
    # raylar boyunca direkler ve duvar (en yakın katman)
    dark = np.array((.012, .015, .024))
    for i in range(-30, 31):
        x = i * 2.6 + 1.3
        for a, bb, z0, z1 in ((-.018, .018, 5.4, 9.75), (-.5, .035, 9.55, 9.6)):
            plain.quad([(x + a, 5.2, z0), (x + bb, 5.2, z0), (x + bb, 5.2, z1), (x + a, 5.2, z1)], [dark] * 4)
    for z in (9.42, 9.50):
        plain.quad([(-80, 5.2, z), (80, 5.2, z), (80, 5.2, z + .008), (-80, 5.2, z + .008)], [dark] * 4)
    return walls.finish("sehir_pencereli"), plain.finish("sehir")


def window_image():
    """16 x 16 pencerelik gece dokusu"""
    n, k = ATLAS, 32
    rng = np.random.default_rng(4)
    img = np.zeros((n * k, n * k, 3))
    warm = np.array([(1, .62, .25), (1, .74, .40), (1, .86, .62), (.80, .90, 1), (1, .5, .18)])
    for i in range(n):
        for j in range(n):
            on = rng.random() < .34
            col = warm[rng.choice(5, p=[.34, .3, .18, .06, .12])] * (rng.uniform(.35, 1) if on else rng.uniform(.012, .035))
            y0, x0 = i * k, j * k
            img[y0 + 9:y0 + 25, x0 + 8:x0 + 24] = col
            if on and rng.random() < .6:                 # perde
                img[y0 + 9:y0 + 25, x0 + 8:x0 + 8 + rng.integers(4, 11)] *= .45
            img[y0 + 9:y0 + 25, x0 + 15:x0 + 17] *= .3
    srgb = np.where(img <= .0031308, img * 12.92, 1.055 * np.power(np.maximum(img, 1e-9), 1 / 2.4) - .055)
    im = bpy.data.images.new("pencereler", n * k, n * k)
    px = np.ones((n * k, n * k, 4), dtype=np.float32)
    px[..., :3] = srgb
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = "/tmp/pencereler.png"
    im.file_format = "PNG"
    im.save()
    im.pack()
    return im


def final_material(name, image=None):
    """Blender'da siteyle aynı görünür: köşe rengi + pencere dokusu, ikisi de ışıma"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out, em, att, sq = (nt.nodes.new(t) for t in ("ShaderNodeOutputMaterial", "ShaderNodeEmission", "ShaderNodeVertexColor", "ShaderNodeVectorMath"))
    att.layer_name = "isik"
    sq.operation = "MULTIPLY"
    nt.links.new(att.outputs[0], sq.inputs[0])
    nt.links.new(att.outputs[0], sq.inputs[1])
    k = nt.nodes.new("ShaderNodeVectorMath")
    k.operation = "MULTIPLY_ADD"
    k.inputs[1].default_value = (4, 4, 4)
    nt.links.new(sq.outputs[0], k.inputs[0])
    if image:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.links.new(tex.outputs[0], k.inputs[2])
    nt.links.new(k.outputs[0], em.inputs[0])
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def main(argv):
    samples = int(argv[0]) if argv else 64
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="cycles")
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.max_bounces = 4
    for n in [*STONE, *GLOW]:
        m = bpy.data.materials.new(n)
        m.use_nodes = True
        m.diffuse_color = rgba(STONE.get(n, "#ffffff"))
    parts = build_mosque()
    lights = flood_lights()
    bpy.ops.object.select_all(action="DESELECT")
    bake = [o for o in parts if o.data.materials[0].name in STONE]
    for o in bake:
        o.data.color_attributes.active_color = o.data.color_attributes.new("pisen", "FLOAT_COLOR", "POINT")
        o.select_set(True)
    bpy.context.view_layer.objects.active = bake[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
    for o in lights:
        bpy.data.objects.remove(o)
    parts += build_tower()
    plain, glass = final_material("duz"), None
    for o in parts:
        me, mat = o.data, o.data.materials[0].name
        if mat in STONE:
            v = np.zeros(len(me.vertices) * 4)
            me.color_attributes["pisen"].data.foreach_get("color", v)
            rgb = v.reshape(-1, 4)[:, :3]
            print("ISIK", o.name, rgb.max(0).round(2), rgb.mean(0).round(2))
            rgb = rgb * np.array((.66, .56, .44)) * np.array(rgba(STONE[mat])[:3]) + SKY * .5
            me.color_attributes.remove(me.color_attributes["pisen"])
        else:
            rgb = np.tile(np.array(GLOW[mat]), (len(me.vertices), 1))
        write_color(me, rgb)
        me.materials.clear()
        me.materials.append(plain)
    glass = final_material("pencereli", window_image())
    walls, city = build_city()
    walls.data.materials.append(glass)
    city.data.materials.append(plain)
    city["isiklar"] = [round(v, 2) for l in LAMPS for v in l]
    print("BINA", len(walls.data.polygons) // 3, "LAMBA", len(LAMPS))

    cam = bpy.data.objects.new("Kamera", bpy.data.cameras.new("Kamera"))
    sc.collection.objects.link(cam)
    cam.location = (0, 0, 9)
    cam.rotation_euler = (Vector((0, 42, 5.7)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(29)
    sc.camera = cam
    w = bpy.data.worlds.new("Gece")
    sc.world = w
    w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (.012, .012, .035, 1)
    sc.render.resolution_x, sc.render.resolution_y = 1200, 620
    sc.view_settings.view_transform = "Standard"
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "ankara.blend"), compress=True)
    # glTF: standart malzeme olarak dışa aktar (site kendi gölgelendiricisini kullanır)
    for m, im in ((plain, None), (glass, bpy.data.images["pencereler"])):
        nt = m.node_tree
        nt.nodes.clear()
        out, bs = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bs.outputs[0], out.inputs[0])
        bs.inputs["Roughness"].default_value = .5 if im else .9
        if im:
            t = nt.nodes.new("ShaderNodeTexImage")
            t.image = im
            nt.links.new(t.outputs[0], bs.inputs["Base Color"])
    bpy.ops.object.select_all(action="DESELECT")
    for o in [*parts, walls, city]:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, "ankara.glb"), use_selection=True, export_vertex_color="ACTIVE", export_extras=True)
    if len(argv) > 1:
        bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "ankara.blend"))
        sc = bpy.context.scene
        sc.cycles.samples = 24
        sc.render.filepath = argv[1]
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
