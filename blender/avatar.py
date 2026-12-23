"""Algoritma Ekspresi · 3D yolcu avatarları (Blender 5.x)

Kullanım (Blender kuruluysa):
  blender -b -P blender/avatar.py -- blend            -> blender/avatarlar.blend ve .glb dosyaları
  blender -b -P blender/avatar.py -- render <klasör>  -> her avatar için 360° kareler ve portre
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
FRAMES = 24

# Her cinsiyet için dört görünüm: ceket, gömlek, alt, kravat/çanta, ten, saç
LOOKS = {
    "erkek": [
        dict(jacket="#23405f", shirt="#eef2f6", lower="#1f2a3a", accent="#8c3b3f", skin="#e2ad88", hair="#2a1c14"),
        dict(jacket="#474c55", shirt="#cfdcea", lower="#2b2f36", accent="#27496d", skin="#f0c3a0", hair="#5a3b25"),
        dict(jacket="#6b5a48", shirt="#f3efe6", lower="#2c3442", accent="#3f5b4b", skin="#b97a54", hair="#17110e"),
        dict(jacket="#2f5450", shirt="#eef2f0", lower="#30343b", accent="#b08d4c", skin="#e8b693", hair="#3a2618"),
    ],
    "kadin": [
        dict(jacket="#7a3540", shirt="#f4eeea", lower="#2a2f3a", accent="#b98a4e", skin="#efc09d", hair="#3b2316"),
        dict(jacket="#2b4a70", shirt="#eef2f6", lower="#26364b", accent="#8a5a3a", skin="#e2ad88", hair="#1d1411"),
        dict(jacket="#5b6270", shirt="#e9d9d3", lower="#33373f", accent="#6d3640", skin="#f3cbb0", hair="#8a5a33"),
        dict(jacket="#3c5c52", shirt="#f3efe6", lower="#2b3330", accent="#a9824a", skin="#b97a54", hair="#1a120e"),
    ],
}


# ---------------------------------------------------------------- yardımcılar
def rgba(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.0,)


def material(name, color, rough=.6, sheen=0.0, sss=0.0, emit=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = rgba(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Sheen Weight"].default_value = sheen
    b.inputs["Coat Weight"].default_value = coat
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (.02, .008, .005)
    if emit:
        b.inputs["Emission Color"].default_value = rgba(color)
        b.inputs["Emission Strength"].default_value = emit
    m.diffuse_color = rgba(color)
    return m


def smooth_interp(rows, n):
    """Kontrol satırlarını (Catmull-Rom) yumuşak ara değerlerle n satıra çıkarır."""
    r = np.asarray(rows, float)
    p = np.vstack([2 * r[0] - r[1], r, 2 * r[-1] - r[-2]])
    out = []
    for u in np.linspace(0, len(r) - 1 - 1e-9, n):
        i = int(u)
        t = u - i
        a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


class Figure:
    def __init__(self, gender, look, index):
        self.g, self.look = gender, look
        self.name = f"{gender}{index}"
        self.col = bpy.data.collections.new(self.name)
        bpy.context.scene.collection.children.link(self.col)
        self.root = bpy.data.objects.new(self.name, None)
        self.col.objects.link(self.root)
        n = self.name
        self.m = dict(
            skin=material(n + "_ten", look["skin"], .5, sss=.12),
            hair=material(n + "_sac", look["hair"], .42),
            jacket=material(n + "_ceket", look["jacket"], .78, sheen=.25),
            lapel=material(n + "_yaka", look["jacket"], .6, sheen=.3),
            shirt=material(n + "_gomlek", look["shirt"], .7),
            lower=material(n + "_alt", look["lower"], .8, sheen=.15),
            accent=material(n + "_aksesuar", look["accent"], .5),
            shoe=material(n + "_ayakkabi", "#1a1512", .28, coat=.4),
            white=material(n + "_goz", "#f4f5f6", .25),
            iris=material(n + "_iris", "#4a2f1c", .2),
            dark=material(n + "_siyah", "#0c0a0a", .2),
            glint=material(n + "_isik", "#ffffff", .2, emit=1.0),
            lip=material(n + "_dudak", "#a9544f" if gender == "kadin" else "#a5695a", .45),
            metal=material(n + "_metal", "#c9b27a", .3),
        )

    # -- ağ üretimi
    def mesh(self, name, verts, faces, mat, solid=0.0, bevel=0.0):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
        me.validate()
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.materials.append(self.m[mat])
        o = bpy.data.objects.new(f"{self.name}_{name}", me)
        self.col.objects.link(o)
        o.parent = self.root
        if solid:
            s = o.modifiers.new("Kalinlik", "SOLIDIFY")
            s.thickness, s.offset = solid, 1
        if bevel:
            b = o.modifiers.new("Pah", "BEVEL")
            b.width, b.segments = bevel, 3
        return o

    def grid(self, name, rows, mat, wrap=True, caps=True, **kw):
        """rows: (n satır, k nokta, 3)"""
        rows = np.asarray(rows)
        n, k = rows.shape[:2]
        v = rows.reshape(-1, 3).tolist()
        f = []
        for i in range(n - 1):
            for j in range(k if wrap else k - 1):
                a, b = i * k + j, i * k + (j + 1) % k
                f.append((a, b, b + k, a + k))
        if wrap and caps:
            f.append(tuple(range(k))[::-1])
            f.append(tuple(range((n - 1) * k, n * k)))
        return self.mesh(name, v, f, mat, **kw)

    def ellipsoid(self, name, c, r, mat, rot=None):
        th = np.linspace(.001, math.pi - .001, 20)
        ph = np.linspace(0, 2 * math.pi, 32, endpoint=False)
        rows = [[(r[0] * math.sin(t) * math.cos(p), r[1] * math.sin(t) * math.sin(p), -r[2] * math.cos(t)) for p in ph] for t in th]
        o = self.grid(name, rows, mat)
        o.location = c
        if rot:
            o.rotation_euler = rot
        return o

    def tube(self, name, pts, mat, n=36, k=24, ref=(0, 1, 0)):
        """pts: (x, y, z, yarıçap_a, yarıçap_b) satırları; uçlar yuvarlatılır."""
        p = smooth_interp(pts, n)
        rows = []
        for i in range(n):
            t = Vector(p[min(i + 1, n - 1)][:3] - p[max(i - 1, 0)][:3]).normalized()
            a = Vector(ref).cross(t).normalized()
            b = t.cross(a)
            c = Vector(p[i][:3])
            rows.append([c + a * (p[i][3] * math.cos(q)) + b * (p[i][4] * math.sin(q))
                         for q in np.linspace(0, 2 * math.pi, k, endpoint=False)])
        # yarım küre uçlar
        def cap(row, center, d, rad):
            return [[center + d * (rad * math.sin(s)) + (v - center) * math.cos(s) for v in row] for s in (.5, 1.0, 1.4)]
        c0, c1 = Vector(p[0][:3]), Vector(p[-1][:3])
        d0 = (c0 - Vector(p[1][:3])).normalized()
        d1 = (c1 - Vector(p[-2][:3])).normalized()
        rows = cap(rows[0], c0, d0, min(p[0][3:]))[::-1] + rows + cap(rows[-1], c1, d1, min(p[-1][3:]))
        return self.grid(name, rows, mat)

    # -- gövde: z'ye göre (rx, ry) tablosu; ön yüzey analitik bilinir
    def set_torso(self, rows, exp=2.35):
        self.torso = smooth_interp(rows, 60)
        self.exp = exp

    def torso_at(self, z):
        t = self.torso
        return np.interp(z, t[:, 0], t[:, 1]), np.interp(z, t[:, 0], t[:, 2])

    def front(self, x, z, off=0.0):
        rx, ry = self.torso_at(z)
        u = min(abs(x) / rx, .999)
        return Vector((x, -(ry * (1 - u ** self.exp) ** (1 / self.exp)) - off, z))

    def loft_z(self, name, table, mat, exp=2.35, k=64):
        rows = []
        for z, rx, ry in table:
            row = []
            for q in np.linspace(0, 2 * math.pi, k, endpoint=False):
                c, s = math.cos(q), math.sin(q)
                row.append((rx * math.copysign(abs(c) ** (2 / exp), c), ry * math.copysign(abs(s) ** (2 / exp), s), z))
            rows.append(row)
        return self.grid(name, rows, mat)

    def panel(self, name, left, right, z0, z1, mat, off, solid=.004, nz=28, nx=12):
        """Gövdenin ön yüzeyine oturan parça; left/right z'nin fonksiyonudur."""
        rows = [[self.front(left(z) + (right(z) - left(z)) * i / nx, z, off) for i in range(nx + 1)]
                for z in np.linspace(z0, z1, nz)]
        return self.grid(name, rows, mat, wrap=False, solid=solid)

    # -- baş
    HC = Vector((0, -.012, 1.455))

    def head_point(self, th, ph, scale=0.0):
        """th: tepeden açı, ph: 0 = ön, +/- pi = arka"""
        rx, ry, rz = (.143, .150, .176) if self.g == "erkek" else (.138, .148, .172)
        x, y, z = math.sin(th) * math.sin(ph), -math.sin(th) * math.cos(ph), math.cos(th)
        low = max(0.0, -z)
        jaw = (.13 if self.g == "erkek" else .22) * low ** 2.0
        front = max(0.0, -y)
        x *= 1 - jaw
        y *= 1 - .22 * low ** 1.5 * (1 if y > 0 else .35)
        # yanak dolgunluğu
        y -= .02 * front * math.exp(-((z + .35) / .3) ** 2)
        return self.HC + Vector(((rx + scale) * x, (ry + scale) * y, (rz + scale) * z))

    def face(self, x, z, off=0.0):
        """Yüzün ön yüzeyinde (x, z) noktası (z baş merkezine göre)."""
        th, ph = math.acos(max(-1, min(1, z / .175))), 0.0
        for _ in range(12):
            p = self.head_point(th, ph) - self.HC
            th += (p.z - z) / .17
            ph += (x - p.x) / .14
        return self.head_point(th, ph, off)

    def curve_on_face(self, name, pts, rad, mat, off=0.0):
        rows = []
        for x, z, s in smooth_interp(pts, 18):
            p = self.face(x, z, off)
            rows.append((*p, rad * s, rad * s))
        self.tube(name, rows, mat, n=20, k=12, ref=(0, 1, .01))

    def hair_cap(self, line, thick, lift):
        """Saç: tepeden line(ph) açısına kadar inen, kenarda incelen kabuk."""
        rows = []
        for t in np.linspace(.002, 1, 44):
            row = []
            for ph in np.linspace(-math.pi, math.pi, 192, endpoint=False):
                th = line(ph) * t
                e = thick * (1 - t ** 7) + lift(th, ph) * (1 - t ** 4)
                e += .0022 * math.sin(ph * 26 + 5 * t) * min(1, t * 3) * (1 - t ** 8)
                row.append(self.head_point(th, ph, e - .004 * t ** 7))
            rows.append(row)
        self.grid("sac", rows, "hair", caps=False)

    def head(self):
        rows = [[self.head_point(t, p) for p in np.linspace(-math.pi, math.pi, 72, endpoint=False)]
                for t in np.linspace(.002, math.pi - .002, 56)]
        self.grid("bas", rows, "skin")
        f = self.g == "kadin"
        for s in (-1, 1):
            self.ellipsoid("kulak", self.HC + Vector((s * (.139 if f else .144), .012, -.012)), (.016, .026, .036), "skin", (0, s * .18, s * .25))
            ex, ez = s * .053, -.004
            c = self.face(ex, ez)
            er = (.0255, .014, .026 if f else .023)
            self.ellipsoid("gozaki", c + Vector((0, .004, 0)), er, "white", (0, 0, s * .32))
            d = Vector((-s * .002, -.0085, 0))
            self.ellipsoid("iris", c + d, (.0158, .0052, .0172), "iris", (0, 0, s * .22))
            self.ellipsoid("bebek", c + d + Vector((0, -.0032, 0)), (.0090, .0032, .0100), "dark", (0, 0, s * .22))
            self.ellipsoid("parilti", c + d + Vector((-.005, -.0062, .0062)), (.0032, .0016, .0034), "glint")
            # üst göz kapağı / kirpik
            self.ellipsoid("kapak", c + Vector((0, .0045, .0170)), (.0290, .0205, .0160), "skin", (0, 0, s * .32))
            lid = .0036 if f else .0028
            self.curve_on_face("kirpik", [(ex - .026, ez + .004, .5), (ex - .013, ez + .0155, 1), (ex + .013, ez + .0155, 1), (ex + .026, ez + .004, .5)], lid, "dark", .0125)
            hi = .054 if f else .05
            self.curve_on_face("kas", [(s * .027, hi, .75), (s * .05, hi + .009, 1), (s * .083, hi - .004, .45)], .0042 if f else .0062, "hair", .0015)
        nose = self.face(0, -.042)
        self.ellipsoid("burun", nose + Vector((0, -.004, 0)), (.0135 if f else .017, .017, .0135 if f else .015), "skin")
        self.tube("burunkemeri", [(*self.face(0, .012), .007, .006), (*(nose + Vector((0, -.004, .004))), .010, .010)], "skin", n=12, k=16, ref=(1, 0, 0))
        w = .031 if f else .036
        self.curve_on_face("agiz", [(-w, -.081, .4), (-w * .5, -.089, 1), (0, -.0915, 1.1), (w * .5, -.089, 1), (w, -.081, .4)], .0052 if f else .0036, "lip", .001)

        if f:
            line = lambda ph: 1.0 + .95 * (.5 - .5 * math.cos(ph)) ** .55 - .10 * math.exp(-((ph - .35) / .3) ** 2)
            self.hair_cap(line, .021, lambda th, ph: .010 * math.exp(-((th - .75) / .5) ** 2))
            # omuza inen saç
            rows = []
            tab = smooth_interp([(1.575, .118, .085, .035), (1.52, .152, .108, .036), (1.44, .163, .106, .052), (1.34, .166, .092, .072),
                                 (1.24, .172, .080, .078), (1.165, .170, .070, .082), (1.135, .148, .054, .082), (1.128, .09, .032, .080)], 48)
            for i, (z, rx, ry, cy) in enumerate(tab):
                row = []
                for q in np.linspace(0, 2 * math.pi, 160, endpoint=False):
                    r = 1 + .018 * math.sin(q * 22 + i * .05)
                    row.append((rx * r * math.cos(q), cy + ry * r * math.sin(q), z))
                rows.append(row)
            self.grid("uzunsac", rows, "hair")
            for s in (-1, 1):  # yüzü çerçeveleyen tutamlar
                self.tube("tutam", [(s * .092, -.070, 1.560, .006, .008), (s * .132, -.060, 1.50, .017, .028), (s * .150, -.040, 1.40, .021, .036),
                                    (s * .150, -.045, 1.29, .023, .034), (s * .138, -.070, 1.19, .020, .026), (s * .128, -.086, 1.15, .008, .010)], "hair", ref=(1, 0, 0))
                self.ellipsoid("kupe", self.HC + Vector((s * .147, -.022, -.055)), (.006, .006, .006), "metal")
        else:
            def line(ph):
                a = abs(ph)
                front = .93 + .06 * math.cos(3 * ph)
                side = 1.52
                back = 2.12
                if a < .95:
                    return front + (side - front) * max(0, (a - .55) / .40) ** 2 * 1.0
                if a < 1.35:
                    return side + .10 * math.sin((a - .95) / .4 * math.pi)
                return side + (back - side) * min(1, (a - 1.35) / .8) ** .8
            quiff = lambda th, ph: .030 * math.exp(-((th - .62) / .38) ** 2) * math.exp(-((ph + .25) / 1.0) ** 2) + .008 * math.exp(-(th / .8) ** 2)
            self.hair_cap(line, .017, quiff)

    def hand(self, s, x, y, z, grip=False):
        self.ellipsoid("avuc", (x, y, z), (.022, .032, .040), "skin")
        for i, dy in enumerate((-.022, -.008, .007, .021)):
            L = (.040, .047, .044, .034)[i]
            if grip:
                pts = [(x, y + dy, z - .028, .0088, .0088), (x - s * .004, y + dy, z - .052, .0088, .0088), (x - s * .024, y + dy, z - .056, .008, .008)]
            else:
                pts = [(x, y + dy, z - .025, .0088, .0088), (x - s * .003, y + dy, z - .030 - L * .6, .0085, .0085), (x - s * .010, y + dy, z - .030 - L, .0075, .0075)]
            self.tube("parmak", pts, "skin", n=10, k=12)
        self.tube("basparmak", [(x, y - .024, z + .012, .011, .011), (x - s * .006, y - .042, z - .012, .010, .010), (x - s * .010, y - .046, z - .034, .008, .008)], "skin", n=10, k=12, ref=(1, 0, 0))

    def arms(self, shoulder, elbow, wrist, r0, r1):
        pos = {}
        for s in (-1, 1):
            sh, el, wr = [Vector((s * p[0], p[1], p[2])) for p in (shoulder, elbow, wrist)]
            self.tube("kol", [(*sh, r0 * .92, r0), (*(sh.lerp(el, .5)), r0 * .98, r0), (*el, (r0 + r1) / 2, (r0 + r1) / 2), (*wr, r1, r1)], "jacket")
            self.tube("manset", [(*wr, r1 * .86, r1 * .86), (*(wr + (wr - el).normalized() * .022), r1 * .84, r1 * .84)], "shirt", n=8)
            pos[s] = wr + (wr - el).normalized() * .055
        return pos

    # -- figürler
    def build_male(self):
        self.set_torso([(.725, .176, .118), (.80, .177, .120), (.93, .168, .114), (1.05, .187, .122), (1.14, .200, .120), (1.195, .176, .102), (1.228, .112, .078), (1.245, .070, .062)])
        self.loft_z("ceket", self.torso, "jacket", self.exp)
        # pantolon ve ayakkabılar
        for s in (-1, 1):
            self.tube("bacak", [(s * .078, .004, .80, .082, .098), (s * .084, 0, .60, .074, .082), (s * .087, .002, .40, .063, .070), (s * .089, .006, .20, .057, .064), (s * .090, .006, .085, .058, .066)], "lower")
            self.shoe(s * .092, .105, .044)
        v = lambda z: .072 * max(0, (z - .985) / .235) ** .9  # yaka açıklığı
        self.panel("gomlek", lambda z: -v(z) - .004, v, .985, 1.2449, "shirt", .002)
        self.panel("kravat", lambda z: -(.010 + .013 * max(0, (1.185 - z) / .2)), lambda z: .010 + .013 * max(0, (1.185 - z) / .2), .992, 1.185, "accent", .008)
        self.panel("dugum", lambda z: -(.012 + .3 * (z - 1.185)), lambda z: .012 + .3 * (z - 1.185), 1.183, 1.212, "accent", .014, .008)
        for s in (-1, 1):
            w = lambda z: .046 * min(1, max(0, (z - .985) / .13)) * (1 if z < 1.15 else max(.55, 1 - (z - 1.15) / .13))
            a, b = (lambda z: s * v(z)), (lambda z: s * (v(z) + w(z)))
            self.panel("yaka", a if s > 0 else b, b if s > 0 else a, .985, 1.2445, "lapel", .007, .006)
            self.collar(s)
            self.panel("cep", lambda z: s * .118 - .034, lambda z: s * .118 + .034, .822, .840, "lapel", .003, .005, nz=5)
        self.panel("mendil", lambda z: .098, lambda z: .134, 1.085, 1.100, "shirt", .004, .004, nz=5)
        self.panel("onhat", lambda z: .0, lambda z: .003, .728, .985, "dark", .0005, .001, nx=2)
        for z in (.955, .885):
            self.ellipsoid("dugme", self.front(.014, z, .003), (.0085, .004, .0085), "dark")
        self.ellipsoid("gomlekust", (0, 0, 1.240), (.066, .058, .012), "shirt")
        self.tube("boyun", [(0, .008, 1.20, .056, .056), (0, .006, 1.33, .055, .056)], "skin", ref=(0, 1, 0))
        h = self.arms((.166, .004, 1.142), (.232, .012, .955), (.236, -.018, .795), .054, .037)
        self.hand(-1, *h[-1])
        self.hand(1, *h[1], grip=True)
        self.bag(h[1], (.040, .155, .115), .062)

    def build_female(self):
        self.set_torso([(.775, .158, .112), (.83, .160, .113), (.955, .126, .092), (1.06, .150, .118), (1.12, .158, .116), (1.175, .150, .096), (1.215, .092, .070), (1.235, .056, .054)])
        self.loft_z("ceket", self.torso, "jacket", self.exp)
        self.loft_z("etek", smooth_interp([(.455, .118, .092), (.47, .122, .096), (.62, .140, .106), (.75, .150, .107), (.80, .148, .104)], 30), "lower", 2.3)
        for s in (-1, 1):
            self.tube("bacak", [(s * .058, .004, .55, .055, .060), (s * .060, .004, .42, .045, .049), (s * .061, .012, .30, .043, .050), (s * .062, .010, .17, .030, .034), (s * .062, .010, .075, .027, .032)], "skin")
            self.shoe(s * .064, .088, .034, heel=True)
        v = lambda z: .064 * max(0, (z - .985) / .225) ** .85
        self.panel("bluz", lambda z: -v(z) - .004, v, .985, 1.2349, "shirt", .002)
        for s in (-1, 1):
            w = lambda z: .038 * min(1, max(0, (z - .985) / .12)) * (1 if z < 1.13 else max(.5, 1 - (z - 1.13) / .13))
            a, b = (lambda z: s * v(z)), (lambda z: s * (v(z) + w(z)))
            self.panel("yaka", a if s > 0 else b, b if s > 0 else a, .985, 1.2345, "lapel", .006, .006)
            self.panel("cep", lambda z: s * .100 - .028, lambda z: s * .100 + .028, .856, .870, "lapel", .003, .005, nz=5)
        self.panel("onhat", lambda z: .0, lambda z: .003, .778, .985, "dark", .0005, .001, nx=2)
        self.ellipsoid("dugme", self.front(.013, .955, .003), (.0085, .004, .0085), "metal")
        self.ellipsoid("bluzust", (0, 0, 1.230), (.053, .051, .008), "shirt")
        self.tube("boyun", [(0, .008, 1.17, .046, .046), (0, .006, 1.33, .044, .046)], "skin")
        neck = [(-.040, -.044, 1.215), (-.022, -.066, 1.185), (0, -.082, 1.165), (.022, -.066, 1.185), (.040, -.044, 1.215)]
        self.tube("kolye", [(*p, .0022, .0022) for p in neck], "metal", n=24, k=8)
        h = self.arms((.130, .004, 1.126), (.192, .014, .955), (.206, -.016, .805), .043, .030)
        self.hand(-1, *h[-1])
        self.hand(1, *h[1], grip=True)
        self.bag(h[1], (.036, .118, .100), .085)

    def collar(self, s):
        """Gömlek yakası"""
        rows = []
        for i in range(9):
            t = i / 8
            a = Vector((s * .008, -.076, 1.212)).lerp(Vector((s * .064, .0, 1.262)), t)
            a.y = -.076 * math.cos(t * math.pi / 2)
            b = Vector((s * (.036 + .040 * t), a.y * 1.12 - .006, a.z - .030 + .006 * t))
            rows.append([a.lerp(b, j / 4) for j in range(5)])
        self.grid("gomlekyaka", rows, "shirt", wrap=False, solid=.005)

    def shoe(self, x, length, w, heel=False):
        rows, k = [], 28
        prof = [(.050, .30, .030), (.040, .80, .048 if heel else .056), (.010, .95, .056 if heel else .060), (-.030, .95, .046), (-.070, 1.0, .036), (-.110, .85, .028), (-.135, .45, .018)]
        sc = length / .105
        for y, ww, h in smooth_interp(prof, 24):
            row = []
            lift = .020 * max(0, min(1, (y + .06) / .09)) if heel else 0
            for q in np.linspace(0, 2 * math.pi, k, endpoint=False):
                row.append((x + w * ww * math.cos(q), y * sc * .92 + .012, .008 + lift + h * (.5 + .5 * math.sin(q)) if math.sin(q) > -.6 else .008 + lift + h * .2))
            rows.append(row)
        self.grid("ayakkabi", rows, "shoe")
        if heel:
            self.tube("topuk", [(x, .040, .040, .014, .014), (x, .044, .008, .009, .009)], "shoe", n=8, k=14)
        else:
            self.tube("taban", [(x, .055 * sc, .010, w * .80, .009), (x, 0, .010, w * .98, .009), (x, -.06 * sc, .010, w * 1.0, .009), (x, -.105 * sc, .010, w * .75, .009)], "dark", ref=(0, 0, 1))

    def bag(self, hand, size, drop):
        cx, cy, cz = hand[0] - .010, hand[1], hand[2] - .052 - drop - size[2]
        sx, sy, sz = size
        v = [(cx + a * sx * (1 if c < 0 else .7), cy + b * sy * (1 if c < 0 else .95), cz + c * sz) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
        self.mesh("canta", v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], "accent", bevel=.012)
        top = cz + sz
        self.tube("sap", [(cx, cy - sy * .45, top - .006, .006, .006), (cx, cy - sy * .38, top + drop * .75, .006, .006), (cx, cy, top + drop, .007, .007), (cx, cy + sy * .38, top + drop * .75, .006, .006), (cx, cy + sy * .45, top - .006, .006, .006)], "accent", ref=(1, 0, 0), k=14)
        for sgn in (-1, 1):
            self.mesh("bant", [(cx + sgn * (sx + .001) + d * .003, cy + b * sy * .99, cz + sz * (.25 + .10 * c)) for d in (-1, 1) for b in (-1, 1) for c in (-1, 1)],
                      [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], "shoe")
            self.ellipsoid("toka", (cx + sgn * (sx + .004), cy, cz + sz * .25), (.005, .014, .012), "metal")

    def build(self):
        self.build_male() if self.g == "erkek" else self.build_female()
        self.head()
        return self


# ---------------------------------------------------------------- sahne
def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    try:
        bpy.ops.preferences.addon_enable(module="cycles")
    except Exception:
        pass
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.render.use_persistent_data = True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"

    w = bpy.data.worlds.new("Dunya")
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (.62, .70, .82, 1)
    bg.inputs[1].default_value = .42

    def area(name, loc, size, power, color):
        l = bpy.data.lights.new(name, "AREA")
        l.size, l.energy, l.color = size, power, color
        o = bpy.data.objects.new(name, l)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 1.0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
    area("Ana isik", (-1.8, -2.6, 2.9), 1.6, 88, (1, .96, .90))
    area("Dolgu", (2.4, -2.0, 1.4), 2.0, 26, (.82, .90, 1))
    area("Kenar", (1.2, 2.4, 2.6), 1.2, 95, (.80, .90, 1))

    cam = bpy.data.cameras.new("Kamera")
    cam.type = "ORTHO"
    co = bpy.data.objects.new("Kamera", cam)
    sc.collection.objects.link(co)
    sc.camera = co
    return sc, co


def frame_body(sc, cam):
    sc.render.resolution_x, sc.render.resolution_y = 220, 440
    cam.data.ortho_scale = 1.76
    cam.location, cam.rotation_euler = (0, -5, .845 + .35), (math.radians(90 - 4), 0, 0)


def frame_portrait(sc, cam):
    sc.render.resolution_x = sc.render.resolution_y = 160
    cam.data.ortho_scale = .56
    cam.location, cam.rotation_euler = (0, -5, 1.405), (math.radians(90), 0, 0)


def main(argv):
    mode = argv[0] if argv else "blend"
    sc, cam = setup_scene()
    figs = [Figure(g, look, i).build() for g, looks in LOOKS.items() for i, look in enumerate(looks)]

    if mode == "render":
        out = argv[1]
        only = argv[2].split(",") if len(argv) > 2 else None
        step = int(argv[3]) if len(argv) > 3 else 1
        for f in figs:
            for c in figs:
                c.col.hide_render = c is not f
            if only and f.name not in only:
                continue
            frame_portrait(sc, cam)
            f.root.rotation_euler.z = math.radians(-14)
            sc.render.filepath = os.path.join(out, f"{f.name}_portre.png")
            bpy.ops.render.render(write_still=True)
            frame_body(sc, cam)
            for i in range(0, FRAMES, step):
                f.root.rotation_euler.z = 2 * math.pi * i / FRAMES
                sc.render.filepath = os.path.join(out, f"{f.name}_{i:02d}.png")
                bpy.ops.render.render(write_still=True)
    else:
        for f in figs[0], figs[4]:
            bpy.ops.object.select_all(action="DESELECT")
            for o in f.col.objects:
                o.select_set(True)
            bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, f"{f.g}.glb"), use_selection=True, export_apply=True)
        # yan yana dizilmiş, 360° dönen sahne
        for i, f in enumerate(figs):
            f.root.location.x = (i - 3.5) * .75
            f.root.keyframe_insert("rotation_euler", index=2, frame=1)
            f.root.rotation_euler.z = 2 * math.pi
            f.root.keyframe_insert("rotation_euler", index=2, frame=97)
            f.root.rotation_euler.z = 0
        sc.frame_end = 96
        sc.render.resolution_x, sc.render.resolution_y = 1920, 640
        cam.data.ortho_scale = 6.4
        cam.location, cam.rotation_euler = (0, -6, .85), (math.radians(90), 0, 0)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "avatarlar.blend"), compress=True)


main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
