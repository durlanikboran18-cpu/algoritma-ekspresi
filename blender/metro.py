"""Algoritma Ekspresi · 3D metro ve peron (Blender 5.x)

Ankara metrosundan esinlenen gri gövdeli, kırmızı kapılı tren ve peron.
  blender -b -P blender/metro.py -- [örnek sayısı]
Çıktı: blender/metro.blend ve blender/metro.glb (ışık, köşe renklerine pişirilir)

Eksenler: +X trenin gidiş yönü, -Y peron tarafı, Z=0 peron zemini. Tren yan yüzü Y=0'dadır.
"""
import math
import os
import sys

import bpy
import bmesh  # bpy'den sonra gelmeli
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
CAR = 15.6          # vagon boyu
GAP = .45           # vagon arası
DOORS = (-3.4, -8.1, -12.8)
DOOR_W, DOOR_H = 1.5, 1.98
W, ROOF, SKIRT = 2.8, 2.5, -.55

MATS = {  # ad: (renk, pürüz, metal, ışıma)
    "govde": ("#b0b5b8", .38, .55, 0), "govde_koyu": ("#6d7276", .5, .5, 0), "kapi": ("#c93a22", .32, .05, 0),
    "siyah": ("#0c0e10", .18, .1, 0), "lastik": ("#17191b", .8, 0, 0), "cam": ("#10171a", .06, .2, 0), "pencere": ("#1b2a2e", .06, 0, 0),
    "ic_duvar": ("#eee7dc", .6, 0, 0), "ic_zemin": ("#c9b7a3", .55, 0, 0), "koltuk": ("#3d5570", .6, 0, 0),
    "direk": ("#d9b13b", .35, .3, 0), "celik": ("#c6cacc", .25, .9, 0), "ic_isik": ("#fff1da", .5, 0, 9),
    "far": ("#fff6e0", .3, 0, 9), "stop": ("#b3261a", .3, 0, 1.5), "gosterge": ("#1a1410", .4, 0, 0),
    "zemin": ("#a7adac", .25, 0, 0), "sari": ("#d8c283", .6, 0, 0), "kenar": ("#d9dcda", .6, 0, 0),
    "tavan": ("#dfe3e2", .8, 0, 0), "duvar": ("#c4cccb", .7, 0, 0), "tunel": ("#20282a", .95, 0, 0),
    "karo": ("#e6e9e6", .3, 0, 0), "bant_mavi": ("#304c53", .3, 0, 0), "bant_kiremit": ("#bc6c50", .3, 0, 0), "bant_acik": ("#afe0e7", .3, 0, 0),
    "lamba": ("#f4fbff", .5, 0, 12), "ray": ("#8b8f90", .35, .9, 0), "tas": ("#5a6163", .95, 0, 0),
    "tabela": ("#ffffff", .5, 0, 0), "durak_listesi": ("#fefefe", .5, 0, 0),
}


def rgba(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


def make_materials():
    for name, (col, rough, metal, emit) in MATS.items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = rgba(col)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if emit:
            b.inputs["Emission Color"].default_value = rgba(col)
            b.inputs["Emission Strength"].default_value = emit
        m.diffuse_color = rgba(col)


class Builder:
    """Aynı malzemeli parçaları tek ağda toplar."""

    def __init__(self, name):
        self.name, self.parts = name, {}

    def bm(self, mat):
        if mat not in self.parts:
            bm = bmesh.new()
            bm.loops.layers.uv.new("UVMap")
            self.parts[mat] = bm
        return self.parts[mat]

    def quad(self, mat, pts, uvs=None):
        bm = self.bm(mat)
        f = bm.faces.new([bm.verts.new(p) for p in pts])
        uv = bm.loops.layers.uv.active
        for i, l in enumerate(f.loops):
            l[uv].uv = uvs[i] if uvs else (0, 0)
        return f

    def box(self, mat, a, b, bevel=0.0, seg=2):
        (x0, y0, z0), (x1, y1, z1) = a, b
        t = bmesh.new()
        t.loops.layers.uv.new("UVMap")
        v = [t.verts.new((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            t.faces.new([v[i] for i in f])
        if bevel:
            bmesh.ops.bevel(t, geom=t.edges[:], offset=bevel, segments=seg, profile=.6, affect="EDGES")
        self.merge(mat, t)

    def merge(self, mat, t):
        me = bpy.data.meshes.new("tmp")
        t.to_mesh(me)
        t.free()
        self.bm(mat).from_mesh(me)
        bpy.data.meshes.remove(me)

    def tube(self, mat, pts, r, n=10):
        rings = []
        t = bmesh.new()
        t.loops.layers.uv.new("UVMap")
        pts = [Vector(p) for p in pts]
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            a = d.orthogonal().normalized()
            b = d.cross(a)
            rings.append([t.verts.new(p + a * r * math.cos(q * 2 * math.pi / n) + b * r * math.sin(q * 2 * math.pi / n)) for q in range(n)])
        for r0, r1 in zip(rings, rings[1:]):
            for q in range(n):
                t.faces.new((r0[q], r0[(q + 1) % n], r1[(q + 1) % n], r1[q]))
        self.merge(mat, t)

    @staticmethod
    def rounded(x0, x1, z0, z1, r, n=6):
        pts = []
        for cx, cz, s in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
            pts += [(cx + r * math.cos(math.radians(s + 90 * i / n)), cz + r * math.sin(math.radians(s + 90 * i / n))) for i in range(n + 1)]
        return pts

    def plate(self, mat, x0, x1, z0, z1, r, y, depth, hole=None):
        """Köşeleri yuvarlak levha (ön yüz y'de, arkaya depth kadar). hole: çerçeve kalınlığı"""
        out = self.rounded(x0, x1, z0, z1, r)
        k = len(out)
        for i in range(k):
            (ax, az), (bx, bz) = out[i], out[(i + 1) % k]
            self.quad(mat, [(ax, y, az), (ax, y + depth, az), (bx, y + depth, bz), (bx, y, bz)])
        if hole:
            inn = self.rounded(x0 + hole, x1 - hole, z0 + hole, z1 - hole, max(r - hole, .02))
            for i in range(k):
                j = (i + 1) % k
                self.quad(mat, [(out[i][0], y, out[i][1]), (out[j][0], y, out[j][1]), (inn[j][0], y, inn[j][1]), (inn[i][0], y, inn[i][1])])
                self.quad(mat, [(inn[i][0], y, inn[i][1]), (inn[j][0], y, inn[j][1]), (inn[j][0], y + depth, inn[j][1]), (inn[i][0], y + depth, inn[i][1])])
        else:
            self.quad(mat, [(x, y, z) for x, z in out])

    def finish(self, edge=.5, parent=None, smooth=35):
        objs = []
        for mat, bm in self.parts.items():
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if mat not in ("tavan", "zemin", "duvar", "tunel") else None
            for _ in range(7):  # köşe renklerine ışık pişirmek için uzun kenarları böl
                long = [e for e in bm.edges if e.calc_length() > edge]
                if not long:
                    break
                bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
            me = bpy.data.meshes.new(f"{self.name}_{mat}")
            bm.to_mesh(me)
            bm.free()
            me.materials.append(bpy.data.materials[mat])
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
            me.set_sharp_from_angle(angle=math.radians(smooth))
            o = bpy.data.objects.new(me.name, me)
            bpy.context.scene.collection.objects.link(o)
            o.parent = parent
            objs.append(o)
        return objs


# ---------------------------------------------------------------- tren
def wall(b, mat, y, x0, x1, z0, z1, holes, flip=False):
    """Dikdörtgen delikli düz duvar"""
    xs = sorted({x0, x1, *[h[0] for h in holes], *[h[1] for h in holes]})
    zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]})
    for xa, xb in zip(xs, xs[1:]):
        for za, zb in zip(zs, zs[1:]):
            cx, cz = (xa + xb) / 2, (za + zb) / 2
            if any(h[0] < cx < h[1] and h[2] < cz < h[3] for h in holes):
                continue
            p = [(xa, y, za), (xb, y, za), (xb, y, zb), (xa, y, zb)]
            b.quad(mat, p[::-1] if flip else p)


def windows(lead):
    out = []
    for d0, d1 in zip(DOORS, DOORS[1:]):
        m = (d0 + d1) / 2
        out += [(m - .98, m - .06), (m + .06, m + .98)]
    out.append((-CAR + .55, DOORS[-1] - 1.62))
    if not lead:
        out.append((DOORS[0] + 1.62, -.55))
    return out


def build_car(name, lead):
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    b = Builder(name)
    wins = windows(lead)
    front = -.05 if not lead else -.35
    holes = [(d - DOOR_W / 2, d + DOOR_W / 2, 0, DOOR_H) for d in DOORS] + [(a + .05, c - .05, .87, 1.71) for a, c in wins]
    wall(b, "govde", 0, -CAR, front, SKIRT, 2.12, holes)
    wall(b, "ic_duvar", .09, -CAR, front, 0, 2.12, holes, True)
    wall(b, "ic_duvar", W - .09, -CAR, front, 0, 2.12, [])
    wall(b, "govde", W, -CAR, front, SKIRT, 2.12, [], True)
    # tavan kavisi
    arc = [(0, 2.12), (.03, 2.25), (.12, 2.36), (.30, 2.44), (.6, ROOF), (W - .6, ROOF), (W - .3, 2.44), (W, 2.12)]
    for (ya, za), (yb, zb) in zip(arc, arc[1:]):
        b.quad("govde", [(-CAR, ya, za), (front, ya, za), (front, yb, zb), (-CAR, yb, zb)])
    # yan yüz detayları: oluklar, kapı üstü rayı, etek
    b.box("govde_koyu", (-CAR, -.012, .02), (front, .01, .05))
    b.box("govde_koyu", (-CAR, -.030, 2.03), (front, .01, 2.10), .008)
    b.box("govde_koyu", (-CAR, -.006, SKIRT - .05), (front, .05, -.10))
    for z in (.62, .70):
        b.box("govde_koyu", (-CAR + .1, -.005, z), (front - .1, .004, z + .012))
    # kapı eşiği, kasası ve iç kenarları
    for d in DOORS:
        x0, x1 = d - DOOR_W / 2, d + DOOR_W / 2
        for x, dx in ((x0, -.05), (x1, .05)):
            b.box("lastik", (min(x, x + dx), -.014, 0), (max(x, x + dx), .10, DOOR_H + .05))
        b.box("lastik", (x0 - .05, -.014, DOOR_H), (x1 + .05, .10, DOOR_H + .05))
        b.box("celik", (x0, -.05, -.05), (x1, .12, .004))
        b.box("stop", (d - .10, -.040, 2.045), (d + .10, -.028, 2.085))
    for a, c in wins:
        b.plate("siyah", a, c, .82, 1.76, .13, -.014, .11, hole=.055)
        for q in range(2):
            c0 = a + .12 + q * .36
            b.box("lastik", (c0, -.012, 1.84), (c0 + .28, .004, 1.99), .01)
        b.quad("pencere", [(a + .05, .03, .87), (c - .05, .03, .87), (c - .05, .03, 1.71), (a + .05, .03, 1.71)])
    # iç mekân
    b.quad("ic_zemin", [(-CAR, .05, 0), (front, .05, 0), (front, W - .05, 0), (-CAR, W - .05, 0)])
    b.quad("ic_duvar", [(-CAR, .05, 2.12), (-CAR, W - .05, 2.12), (front, W - .05, 2.12), (front, .05, 2.12)])
    b.quad("ic_duvar", [(-CAR + .02, .05, 0), (-CAR + .02, W - .05, 0), (-CAR + .02, W - .05, 2.12), (-CAR + .02, .05, 2.12)])
    b.quad("ic_duvar", [(front - .02, W - .05, 0), (front - .02, .05, 0), (front - .02, .05, 2.12), (front - .02, W - .05, 2.12)])
    for y in (.75, W - .75):
        b.box("ic_isik", (-CAR + .4, y - .11, 2.085), (front - .4, y + .11, 2.115))
    for a, c in wins + [(d - .62, d + .62) for d in DOORS]:   # karşı duvarın camları
        b.plate("cam", a, c, .9, 1.72, .12, W - .105, .01)
    seats = [((d0 + d1) / 2 - 1.12, (d0 + d1) / 2 + 1.12) for d0, d1 in zip(DOORS, DOORS[1:])]
    for x0, x1 in seats + [(d - .9, d + .9) for d in DOORS]:
        n = round((x1 - x0) / .46)
        for y0, y1, back in ([(.12, .55, .12)] if (x0, x1) in seats else []) + [(W - .55, W - .12, W - .12)]:
            for i in range(n):
                a = x0 + (x1 - x0) * i / n
                e = a + (x1 - x0) / n - .03
                b.box("koltuk", (a, y0, .40), (e, y1, .47), .02)
                yb = (back, back + .06) if back < 1 else (back - .06, back)
                b.box("koltuk", (a, yb[0], .50), (e, yb[1], .92), .02)
            b.box("celik", (x0, (y0 + y1) / 2 - .04, .02), (x1, (y0 + y1) / 2 + .04, .40))
    for d in DOORS:
        for dx in (-.95, .95):
            b.tube("direk", [(d + dx, .40, 0), (d + dx, .40, 2.12)], .018)
            b.tube("direk", [(d + dx, .40, .95), (d + dx, .11, .95)], .015)
            b.box("ic_duvar", (d + dx - .015, .10, .10), (d + dx + .015, .40, .90))
        b.tube("direk", [(d, W / 2, 0), (d, W / 2, 2.12)], .018)
    for y in (.95, W - .95):
        b.tube("celik", [(-CAR + .5, y, 1.93), (front - .5, y, 1.93)], .014)
        for i in range(30):
            x = -CAR + .8 + i * (CAR - 1.8) / 29
            b.box("lastik", (x - .012, y - .012, 1.76), (x + .012, y + .012, 1.93))
            b.tube("lastik", [(x, y + .055 * math.cos(q), 1.70 + .06 * math.sin(q)) for q in [i2 * math.pi / 5 for i2 in range(11)]], .008, 6)
    # boji ve tekerlekler
    for cx in (-2.6, -CAR + 2.6):
        b.box("lastik", (cx - 1.3, .3, -.85), (cx + 1.3, W - .3, -.5), .04)
        for dx in (-.85, .85):
            b.tube("celik", [(cx + dx, .55, -.72), (cx + dx, .67, -.72)], .36, 24)
    b.box("lastik", (-CAR + .2, .15, -.5), (front - .1, W - .15, -.05))
    if lead:
        nose(b)
    else:
        b.quad("govde_koyu", [(front, 0, SKIRT), (front, W, SKIRT), (front, W, 2.12), (front, 0, 2.12)])
        b.quad("govde_koyu", [(front, 0, 2.12), (front, W, 2.12), (front, W - .3, 2.44), (front, .3, 2.44)])
    b.box("lastik", (-CAR - GAP, .35, -.3), (-CAR, W - .35, 2.2))     # körük
    b.quad("govde_koyu", [(-CAR, W, SKIRT), (-CAR, 0, SKIRT), (-CAR, 0, 2.12), (-CAR, W, 2.12)])
    b.finish(.55, root)
    # kapı kanatları (ayrı nesne: sitede açılıp kapanıyor)
    for i, d in enumerate(DOORS):
        for side, s in (("L", -1), ("R", 1)):
            e = bpy.data.objects.new(f"{name}_kapi{i}_{side}", None)
            bpy.context.scene.collection.objects.link(e)
            e.parent = root
            k = Builder(e.name)
            x0, x1 = sorted((d + s * .003, d + s * (DOOR_W / 2 + .03)))
            k.box("kapi", (x0, -.075, .015), (x1, -.022, DOOR_H + .03), .012, 3)
            m = (x0 + x1) / 2
            k.plate("siyah", m - .19, m + .19, .82, 1.74, .15, -.083, .012, hole=.03)
            k.plate("cam", m - .165, m + .165, .845, 1.715, .13, -.079, .004)
            edge = d + s * .003
            k.box("lastik", (min(edge, edge + s * .022), -.079, .02), (max(edge, edge + s * .022), -.018, DOOR_H + .02))
            k.finish(.35, e)
            e["ac"] = s
    return root


def nose(b):
    """Sürücü kabini: yuvarlatılmış burun, ön cam, farlar, kabin kapısı"""
    def section(x):
        # t: 0 gövde, 1 burun ucu
        t = max(0, min(1, (x + .35) / 1.55))
        inset = .42 * t ** 2.6
        top = ROOF - .62 * t ** 2.4
        low = SKIRT + .12 * t ** 3
        r = .22 + .20 * t
        y0, y1 = inset, W - inset
        pts = [(y0, low)]
        pts += [(y0, low + (top - r - low) * i / 8) for i in range(1, 9)]
        pts += [(y0 + r - r * math.cos(a), top - r + r * math.sin(a)) for a in [math.pi / 2 * i / 8 for i in range(1, 9)]]
        pts += [(W - y, z) for y, z in reversed(pts)]
        return [(x, y, z) for y, z in pts]
    xs = [-.35, -.1, .15, .4, .62, .80, .94, 1.05, 1.13, 1.18, 1.20]
    rows = [section(x) for x in xs]
    t = bmesh.new()
    t.loops.layers.uv.new("UVMap")
    vs = [[t.verts.new(p) for p in r] for r in rows]
    for r0, r1 in zip(vs, vs[1:]):
        for i in range(len(r0) - 1):
            t.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
    # alın yüzeyi: ışık düzgün dağılsın diye merkeze doğru halkalar
    ring, c = vs[-1], Vector((1.2, W / 2, .7))
    for k in (.8, .6, .4, .2):
        new = [t.verts.new(c + (Vector(p) - c) * k) for p in rows[-1]]
        for i in range(len(ring)):
            j = (i + 1) % len(ring)
            t.faces.new((ring[i], new[i], new[j], ring[j]))
        ring = new
    t.faces.new(ring)
    b.merge("govde", t)
    fx = 1.205
    y0, y1 = .56, W - .56

    def front_plate(mat, ya, yb, za, zb, r, x, th=.02):
        o = Builder.rounded(ya, yb, za, zb, r)
        b.quad(mat, [(x, y, z) for y, z in o])
        for i in range(len(o)):
            (a, c), (d, e) = o[i], o[(i + 1) % len(o)]
            b.quad(mat, [(x, a, c), (x - th, a, c), (x - th, d, e), (x, d, e)])
    front_plate("siyah", y0, y1, .78, 1.62, .16, fx + .012, .05)       # ön cam
    front_plate("kapi", y0 - .02, y1 + .02, .02, .70, .14, fx + .010, .05)   # kırmızı alın
    b.quad("gosterge", [(fx + .016, .85, 1.40), (fx + .016, W - .85, 1.40), (fx + .016, W - .85, 1.58), (fx + .016, .85, 1.58)],
           [(0, 0), (1, 0), (1, 1), (0, 1)])
    for s in (0, 1):
        c = .80 if s == 0 else W - .80
        front_plate("siyah", c - .20, c + .20, .22, .46, .10, fx + .018)
        front_plate("far", c - .15, c + .02, .26, .42, .07, fx + .024)
        front_plate("stop", c + .05, c + .16, .28, .40, .05, fx + .024)
    b.box("lastik", (.9, .7, -.62), (1.38, W - .7, -.38), .04)            # tampon
    # kabin kapısı (gri) ve camı
    b.plate("govde_koyu", -1.98, -1.16, .02, 2.0, .10, -.006, .01)
    b.plate("govde", -1.955, -1.185, .045, 1.975, .09, -.012, .01)
    b.plate("siyah", -1.80, -1.34, .84, 1.76, .17, -.020, .012)
    b.box("celik", (-1.28, -.035, .78), (-1.245, -.012, 1.0), .006)
    for x in (-2.10, -1.06):
        b.tube("celik", [(x, -.01, .5), (x, -.05, .52), (x, -.05, 1.5), (x, -.01, 1.52)], .012)
    b.plate("siyah", -.92, -.25, .88, 1.70, .14, -.010, .012)          # kabin yan camı


# ---------------------------------------------------------------- peron
def build_station():
    root = bpy.data.objects.new("peron", None)
    bpy.context.scene.collection.objects.link(root)
    b = Builder("peron")
    X0, X1, YB, H = -66, 9, -8.2, 3.25
    m = lambda x0, x1, y0, y1, z: ([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    b.quad("zemin", *m(X0, X1, YB, -1.02, 0))
    b.quad("sari", *m(X0, X1, -1.02, -.56, .003))
    b.quad("zemin", *m(X0, X1, -.56, -.24, 0))
    b.quad("kenar", *m(X0, X1, -.24, -.09, .001))
    b.quad("duvar", [(X0, -.09, -1.2), (X0, -.09, 0), (X1, -.09, 0), (X1, -.09, -1.2)])
    # ray yatağı ve karşı tünel duvarı
    b.quad("tas", *m(X0, X1, -.09, 4.2, -1.2))
    for y in (.62, 2.16):
        b.box("ray", (X0, y - .035, -1.16), (X1, y + .035, -1.0))
    i = X0 + .3
    while i < X1:
        b.box("tunel", (i, .2, -1.2), (i + .24, 2.6, -1.12))
        i += .7
    b.quad("tunel", [(X0, 4.2, -1.2), (X1, 4.2, -1.2), (X1, 4.2, H), (X0, 4.2, H)])
    b.quad("tunel", [(X0, -.2, H), (X0, 4.2, H), (X1, 4.2, H), (X1, -.2, H)])
    b.quad("duvar", [(X0, -.2, 2.84), (X1, -.2, 2.84), (X1, -.2, H), (X0, -.2, H)])
    b.quad("tunel", [(X0, 4.2, -1.2), (X0, 4.2, H), (X0, -.2, H), (X0, -.2, -1.2)])
    # tavan, lambalar, arka duvar
    b.quad("tavan", [(X0, YB, H), (X0, -.2, H), (X1, -.2, H), (X1, YB, H)], [(X0, YB), (X0, -.2), (X1, -.2), (X1, YB)])
    b.box("lamba", (X0, -.62, H - .06), (X1, -.40, H - .01))
    b.quad("duvar", [(X0, YB, 0), (X0, YB, H), (X1, YB, H), (X1, YB, 0)])
    b.quad("duvar", [(X0, YB, 0), (X0, -.2, 0), (X0, -.2, H), (X0, YB, H)])
    b.box("bant_mavi", (X0, YB + .001, .95), (X1, YB + .03, 1.12))
    b.box("bant_kiremit", (X0, YB + .001, 1.16), (X1, YB + .03, 1.24))
    x = X1 - 2.2
    while x > X0:
        for y in (-2.6, -5.0):
            b.box("lamba", (x - .6, y - .16, H - .03), (x + .6, y + .16, H - .004))
        x -= 3.6
    # sütunlar
    n, R = 40, .52
    for k in range(13):
        cx, cy = 1.2 - k * 4.9, -5.2
        for z0, z1, mat, dr in ((0, .80, "karo", 0), (.80, .98, "bant_mavi", .004), (.98, 1.05, "karo", 0), (1.05, 1.19, "bant_kiremit", .004), (1.19, 1.25, "karo", 0), (1.25, 1.32, "bant_acik", .004), (1.32, H, "karo", 0)):
            for q in range(n):
                a0, a1 = 2 * math.pi * q / n, 2 * math.pi * (q + 1) / n
                r = R + dr
                p = [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in (a0, a1)]
                b.quad(mat, [(*p[0], z0), (*p[1], z0), (*p[1], z1), (*p[0], z1)], [(a0 * R, z0), (a1 * R, z0), (a1 * R, z1), (a0 * R, z1)])
    # asılı kırmızı-siyah tabela (kameraya, +X'e bakar)
    sx, sy0, sy1 = -4.6, -3.75, -1.25
    b.box("siyah", (sx - .06, sy0, 2.36), (sx - .005, sy1, 2.92))
    b.quad("tabela", [(sx, sy0, 2.36), (sx, sy1, 2.36), (sx, sy1, 2.92), (sx, sy0, 2.92)], [(0, 0), (1, 0), (1, 1), (0, 1)])
    for y in (sy0 - .02, sy1 + .02):
        b.box("celik", (sx - .06, y - .02, 2.32), (sx, y + .02, H))
    # sütundaki durak listesi
    px, py = -2.98, -5.02
    b.box("celik", (px - .04, py - .02, 1.42), (px - .004, py + .78, 2.42))
    b.quad("durak_listesi", [(px, py, 1.44), (px, py + .76, 1.44), (px, py + .76, 2.40), (px, py, 2.40)], [(0, 0), (1, 0), (1, 1), (0, 1)])
    b.finish(.42, root)
    return root


def smooth_light(me, v, rounds):
    """Köşe ışığındaki kumlanmayı komşu ortalamasıyla giderir"""
    n = len(me.vertices)
    for ch in range(3):
        a = [min(x, 2.2) for x in v[ch::4]]
        for _ in range(rounds):
            s, k = a[:], [1] * n
            for e in me.edges:
                i, j = e.vertices
                s[i] += a[j]
                s[j] += a[i]
                k[i] += 1
                k[j] += 1
            a = [x / y for x, y in zip(s, k)]
        v[ch::4] = a


def main(argv):
    samples = int(argv[0]) if argv else 160
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="cycles")
    make_materials()
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.max_bounces = 6
    w = bpy.data.worlds.new("Dunya")
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (.75, .87, .92, 1)
    bg.inputs[1].default_value = .22

    build_station()
    lead = build_car("on_vagon", True)
    mid = build_car("vagon", False)
    mid.location.x = -(CAR + GAP)
    doors = [o for o in bpy.data.objects if "ac" in o]
    for o in doors:
        o.location.x = o["ac"] * .78        # ışık kapılar açıkken pişirilir

    emit = {"ic_isik", "far", "stop", "lamba"}
    glass = {"cam", "pencere"}
    objs = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in objs:
        if o.data.materials[0].name in glass:
            o.visible_shadow = False
            o.visible_diffuse = False
        if any(o.parent == d for d in doors):       # açık kanatlar arkalarındaki gövdeyi karartmasın
            o.visible_shadow = False
            o.visible_diffuse = False
    bake = [o for o in objs if o.data.materials[0].name not in emit]
    bpy.ops.object.select_all(action="DESELECT")
    for o in bake:
        a = o.data.color_attributes.new("isik", "FLOAT_COLOR", "POINT")
        o.data.color_attributes.active_color = a
        o.select_set(True)
    bpy.context.view_layer.objects.active = bake[0]
    metal = {}
    for m in bpy.data.materials:            # metal yüzeylerin dağınık ışığı 0 olur; pişirirken kapat
        n = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Metallic"]
        metal[m.name], n.default_value = n.default_value, 0
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
    for m in bpy.data.materials:
        next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Metallic"].default_value = metal[m.name]
    for o in bake:                          # glTF renkleri 0-1 arasında; karekök, koyu tonları 8 bitte korur (kaynak/metro3d.js geri çevirir)
        d = o.data.color_attributes["isik"].data
        v = [0.0] * (len(d) * 4)
        d.foreach_get("color", v)
        if o.name in ("peron_tavan", "peron_zemin", "peron_duvar", "peron_karo", "on_vagon_govde", "vagon_govde"):
            smooth_light(o.data, v, 10 if "peron" in o.name else 3)
        top = max(v[0::4] + v[1::4] + v[2::4])
        print("ISIK", o.name, round(top, 2), round(sum(v[1::4]) / len(d), 2))
        d.foreach_set("color", [1.0 if i % 4 == 3 else math.sqrt(min(1, max(0, c) / 4)) for i, c in enumerate(v)])
    for o in doors:
        o.location.x = 0
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, "metro.glb"), use_selection=True, export_apply=True, export_vertex_color="ACTIVE", export_extras=True)
    cam = bpy.data.objects.new("Kamera", bpy.data.cameras.new("Kamera"))
    sc.collection.objects.link(cam)
    cam.location = (4.6, -4.0, 1.7)
    cam.rotation_euler = (Vector((-9, -1.0, 1.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 24
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    sc.cycles.use_denoising = True
    for o in doors:
        o.location.x = o["ac"] * .78
    sc.view_settings.view_transform = "AgX"
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "metro.blend"), compress=True)
    if len(argv) > 1:
        sc.cycles.samples = 32
        sc.render.filepath = argv[1]
        bpy.ops.render.render(write_still=True)
    print("KOSE", sum(len(o.data.vertices) for o in objs))


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
