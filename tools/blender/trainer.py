"""Trener (osoba) za 3D prizore vježbi: odrasla osoba prirodnih proporcija (oko 6,5 glava), s kosturom i gotovim gestama ruku.
   python3 tools/blender/trainer.py <izlaz.glb> [pregled.png]     (pip install bpy scikit-image; ne treba instaliran Blender)
   Prostor: z gore, lice prema -Y (u glTF-u +Z), lijeva strana lika = +X. Visina oko 4.4 jedinice, kao i pas u public/models."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sdf import *
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)

SKIN = mat("Skin", "#eebd97", .62); SHIRT = mat("Shirt", "#3f8f9c", .85); SHIRTD = mat("ShirtTrim", "#2e6d79", .85); PANTS = mat("Pants", "#34436b", .85)
HAIR = mat("Hair", "#5a3826", .7); SHOE = mat("Shoe", "#f4f1ea", .6); SOLE = mat("Sole", "#ff6b4a", .6); EYE = mat("Eye", "#1b1b22", .25); LIP = mat("Mouth", "#c0705f", .6); EYEW = mat("EyeWhite", "#efe4d8", .6); IRIS = mat("Iris", "#5b3a22", .3); LASH = mat("Lash", "#2a1d18", .7)
POUCH = mat("Pouch", "#ff6b4a", .7); WHITE = mat("Spark", "#ffffff", .3)

J = dict(hips=(0, 0, 2.1), spine=(0, 0, 2.36), chest=(0, .01, 2.76), neck=(0, .035, 3.3), head=(0, .01, 3.5), top=(0, 0, 4.2))
S = V(.4, .02, 3.16); D = V(.6, 0, -.8); UA, FA = .72, .68
E = S + D * UA; W = E + D * FA; HT = W + D * .4
HIP, KNEE, ANK, TOE = V(.19, 0, 2.06), V(.2, .0, 1.12), V(.205, .04, .22), V(.21, -.46, .07)
mx = lambda v, s: V(v[0] * s, v[1], v[2])

# ---- kostur ----
arm = bpy.data.armatures.new("Trainer"); ao = bpy.data.objects.new("Trainer", arm); bpy.context.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode="EDIT"); SEG = {}
def bone(n, a, b, parent=None, z=None):
    e = arm.edit_bones.new(n); e.head, e.tail = Vector(a), Vector(b); SEG[n] = (V(*a), V(*b))
    if z is not None: e.align_roll(Vector(z))
    if parent: e.parent = arm.edit_bones[parent]
bone("Root", (0, 0, 0), (0, 0, .4), None, (0, 1, 0))
bone("Hips", J["hips"], J["spine"], "Root", (0, 1, 0)); bone("Spine", J["spine"], J["chest"], "Hips", (0, 1, 0)); bone("Chest", J["chest"], J["neck"], "Spine", (0, 1, 0))
bone("Neck", J["neck"], J["head"], "Chest", (0, 1, 0)); bone("Head", J["head"], J["top"], "Neck", (0, 1, 0))
for n, s in (("L", 1), ("R", -1)):
    back = mx(V(.8, 0, .6), s)     # nadlanica gleda van i gore, dlan prema tijelu
    bone("UpperArm" + n, mx(S, s), mx(E, s), "Chest", back); bone("ForeArm" + n, mx(E, s), mx(W, s), "UpperArm" + n, back); bone("Hand" + n, mx(W, s), mx(HT, s), "ForeArm" + n, back)
    bone("Thigh" + n, mx(HIP, s), mx(KNEE, s), "Hips", (0, 1, 0)); bone("Shin" + n, mx(KNEE, s), mx(ANK, s), "Thigh" + n, (0, 1, 0)); bone("Foot" + n, mx(ANK, s), mx(TOE, s), "Shin" + n, (0, 0, 1))
bpy.ops.object.mode_set(mode="OBJECT")

def skin(o, bones, p=5, side=False):
    """težine po udaljenosti od kostiju (glatko oko zglobova); jedna kost = kruto"""
    P = np.array([v.co for v in o.data.vertices]); w = []
    for b in bones:
        a, c = SEG[b]; ba = c - a; t = np.clip(((P - a) @ ba) / (ba @ ba), 0, 1); d = np.linalg.norm(P - a - t[:, None] * ba, axis=1) + .02
        q = d ** -float(p)
        if side and b[-1] in "LR" and b[:-1] in ("Thigh", "Shin"): q = q * np.clip((P[:, 0] * (1 if b[-1] == "L" else -1)) / .12 + .5, 0, 1)
        w.append(q)
    w = np.array(w).T; w /= w.sum(1, keepdims=True); w[w < .02] = 0; w /= w.sum(1, keepdims=True)
    for i, b in enumerate(bones):
        g = o.vertex_groups.new(name=b)
        for vi in np.nonzero(w[:, i])[0]: g.add([int(vi)], float(w[vi, i]), "REPLACE")
    m = o.modifiers.new("Armature", "ARMATURE"); m.object = ao; o.parent = ao
    return o

both_s = lambda k, fn: U(k, fn(1), fn(-1))
# ---- majica s kapuljačom: ramena, prsni koš, struk ----
torso = U(.16, ell((0, .02, 2.86), (.37, .225, .42)), ell((0, .005, 2.42), (.325, .225, .4)), ell((0, .012, 2.1), (.405, .28, .32)), both_s(.1, lambda s: ell(tuple(mx(V(.3, .025, 3.13), s)), (.2, .165, .13))),
          both_s(.05, lambda s: cone(mx(V(.07, .05, 3.34), s), mx(V(.33, .03, 3.2), s), .1, .1)), ell((0, -.06, 2.95), (.26, .17, .2)))
sleeve = both_s(0, lambda s: U(.05, cone(mx(S, s), mx(E, s), .15, .118), cone(mx(E, s), mx(W - D * .05, s), .118, .086)))
shirt = U(.1, cut(torso, plane(2, 2.0, 1), .04), sleeve); shirt = cut(shirt, ell((0, -.05, 3.44), (.145, .16, .17)), .03)
arms = ["UpperArmL", "ForeArmL", "UpperArmR", "ForeArmR"]
skin(mesh("Shirt", shirt, (-1.45, -.5, 1.9), (1.45, .5, 3.55), .026, SHIRT, 5200), ["Hips", "Spine", "Chest"] + arms, 6)
hood = U(.05, torus((0, .055, 3.35), .15, .05, 2, (1.12, 1.05)), cut(ell((0, .235, 3.2), (.21, .1, .2)), ell((0, .17, 3.38), (.12, .09, .13)), .03))
skin(mesh("Hood", hood, (-.45, -.3, 2.85), (.45, .45, 3.55), .02, SHIRTD, 1500), ["Chest"])
for s in (1, -1): skin(mesh("Cord%d" % s, cone((.05 * s, -.155, 3.24), (.06 * s, -.226, 3.02), .008, .01), (.05 * s - .08, -.36, 2.95), (.05 * s + .08, -.1, 3.32), .009, EYEW, 120), ["Chest"])
def cuff(s):
    c = W - D * .06; R = np.stack([V(0, 1, 0), np.cross(mx(D, s), V(0, 1, 0)), mx(D, s)], 1); g = torus((0, 0, 0), .069, .023, 2)
    return lambda p: g((p - mx(c, s)) @ R)
for n, s in (("L", 1), ("R", -1)): skin(mesh("Cuff" + n, cuff(s), mx(W, s) - .25, mx(W, s) + .25, .016, SHIRTD, 420), ["ForeArm" + n])
hem = both(torso, plane(2, 2.12, 1), .02); hem = cut(hem, plane(2, 1.97, 1), .02)
skin(mesh("Hem", lambda p: hem(p) - .016, (-.6, -.5, 1.85), (.6, .5, 2.3), .022, SHIRTD, 800), ["Hips", "Spine"])
# ---- hlače i tenisice ----
legs = both_s(.02, lambda s: U(.06, cone(mx(HIP, s), mx(KNEE, s), .185, .13), cone(mx(KNEE + V(0, .015, -.02), s), mx(V(.203, .045, .8), s), .125, .132), cone(mx(V(.203, .045, .8), s), mx(ANK + V(0, 0, .0), s), .132, .1)))
pants = cut(U(.08, ell((0, .015, 2.08), (.3, .205, .22)), both_s(.03, lambda s: ell((.11 * s, .1, 2.02), (.17, .15, .19))), legs), plane(2, .2, 1), .015); pants = both(pants, plane(2, 2.1, 1), .03)   # gornji rub ostaje ispod majice i kad se osoba nagne
skin(mesh("Pants", pants, (-.55, -.45, .1), (.55, .45, 2.4), .026, PANTS, 4200), ["Hips", "ThighL", "ShinL", "ThighR", "ShinR"], 7, True)
for n, s in (("L", 1), ("R", -1)):
    x = .208 * s
    shoe = cut(U(.09, ell((x, -.27, .105), (.112, .235, .085)), ell((x, .035, .14), (.1, .15, .12)), cone((x, .04, .16), (x, .045, .24), .1, .095)), plane(2, .06, 1), .012)
    skin(mesh("Shoe" + n, shoe, (x - .2, -.6, 0), (x + .2, .3, .4), .018, SHOE, 1100), ["Foot" + n])
    skin(mesh("Sole" + n, cut(U(.08, ell((x, -.27, .05), (.122, .25, .06)), ell((x, .035, .05), (.106, .17, .06))), plane(2, .004, 1), .01), (x - .2, -.6, -.05), (x + .2, .3, .15), .018, SOLE, 600), ["Foot" + n])
# ---- glava: lubanja, čeljust, nos, usne i uši ----
H = V(0, -.03, 3.775)
hd = lambda c, r: ell(H + V(*c), r)
skull = U(.09, hd((0, .055, .075), (.232, .275, .245)), hd((0, -.055, -.07), (.192, .2, .22)), hd((0, -.085, -.19), (.145, .15, .11)))
skull = U(.09, skull, hd((0, -.2, -.262), (.062, .05, .045)), both_s(0, lambda s: hd((.09 * s, -.14, -.085), (.08, .07, .08))), hd((0, -.2, .075), (.15, .05, .035)))
skull = cut(skull, both_s(0, lambda s: hd((.088 * s, -.287, .006), (.058, .04, .036))), .035)
face = U(.03, skull, cone(H + V(0, -.238, .03), H + V(0, -.283, -.075), .02, .031), hd((0, -.29, -.086), (.031, .032, .026)), both_s(0, lambda s: hd((.027 * s, -.262, -.092), (.02, .025, .018))))
face = U(.02, face, hd((0, -.243, -.163), (.055, .022, .014)), hd((0, -.238, -.19), (.045, .022, .015)))
ear = both_s(0, lambda s: cut(hd((.232 * s, .035, -.015), (.028, .055, .078)), hd((.262 * s, .02, -.01), (.02, .03, .05)), .015))
face = U(.05, U(.02, face, ear), cone((0, .05, 3.28), (0, .03, 3.62), .118, .112))
skin(mesh("Head", face, (-.35, -.42, 3.2), (.35, .4, 4.25), .0145, SKIN, 6500), ["Neck", "Head"], 8)
def on_face(x, z, off=0, f=None):  # točka na licu
    ys = np.linspace(-.45, 0, 1800); q = np.stack([np.full_like(ys, x), ys, np.full_like(ys, z)], 1); return ys[np.argmax((f or face)(q) < 0)] - off
def rigid(o): return skin(o, ["Head"])
def arc(name, P, r, m, n=240, step=.006): P = [V(*q) for q in P]; lo, hi = np.min(P, 0) - .05, np.max(P, 0) + .05; return rigid(mesh(name, U(.004, *[cone(P[i], P[i + 1], r[i], r[i + 1]) for i in range(len(P) - 1)]), lo, hi, step, m, n))
for s in (1, -1):
    ex, ez = .088 * s, H[2] + .006; ey = on_face(ex, ez)
    ball = ell((ex, ey + .0225, ez), (.045, .031, .034)); rigid(mesh("EyeWhite%d" % s, ball, (ex - .06, ey - .06, ez - .05), (ex + .06, ey + .07, ez + .05), .006, EYEW, 300))
    fr = on_face(ex, ez, 0, ball); ix = ex + .001 * s; ez2 = ez - .004
    for n, rad, dep, m, st in (("Iris", .0325, .008, IRIS, .004), ("Pupil", .0185, .011, EYE, .003)): rigid(mesh(n + "%d" % s, ell((ix, fr + .003, ez2), (rad, dep, rad)), (ix - .04, fr - .02, ez - .04), (ix + .04, fr + .02, ez + .04), st, m, 200))
    rigid(mesh("Spark%d" % s, ell((ix + .009, fr - .007, ez + .011), (.0065, .004, .0065)), (ix - .01, fr - .02, ez - .01), (ix + .025, fr + .01, ez + .03), .002, WHITE, 40))
    lid = [(ex + dx * s, ez + dz) for dx, dz in ((-.045, .004), (-.027, .025), (0, .034), (.028, .027), (.051, .006))]
    both2 = lambda p: np.minimum(face(p), ball(p)); arc("Lash%d" % s, [(x, on_face(x, z, .002, both2), z) for x, z in lid], [.004, .006, .0075, .0075, .005], LASH, 260, .004)
    br = [(ex + dx * s, ez + dz) for dx, dz in ((-.04, .092), (-.006, .101), (.034, .096), (.068, .072))]
    arc("Brow%d" % s, [(x, on_face(x, z, .001), z) for x, z in br], [.0085, .0105, .0095, .005], HAIR, 260)
mth = [(x, H[2] - .181 + 3.6 * x * x) for x in np.linspace(-.072, .072, 7)]
arc("Mouth", [(x, on_face(x, z, -.0065), z) for x, z in mth], [.004, .0075, .0105, .0115, .0105, .0075, .004], LIP, 300, .004)
# ---- kosa: kratka i duga s repom (u aplikaciji se prikazuje jedna); žljebovi daju pramenove ----
def strands(f, amp=.0045, n=34):
    def g(p):
        q = p - H; a = np.arctan2(q[..., 0], q[..., 2] + .25 + .35 * np.abs(q[..., 1])); return f(p) + amp * np.sin(a * n + 5 * q[..., 1] + 1.5 * np.sin(q[..., 1] * 9))
    return g
shell = lambda d: hd((0, .06, .08), (.236 + d, .282 + d, .252 + d))
tuft = lambda a, b, r1, r2: cone(H + V(*a), H + V(*b), r1, r2)
facecut = U(.04, hd((0, -.3, -.075), (.2, .24, .25)), box(tuple(H + V(0, -.23, -.3)), (.4, .2, .26), .06))
earcut = both_s(0, lambda s: hd((.25 * s, .02, -.06), (.08, .075, .11)))
short = cut(cut(cut(shell(.028), facecut, .025), earcut, .02), lambda p: (p[..., 2] - (H[2] - .2)) , .04)
short = U(.09, short, tuft((.14, -.11, .26), (-.09, -.145, .26), .05, .058), tuft((.09, .0, .305), (-.1, -.03, .3), .065, .065), tuft((-.09, -.19, .275), (-.185, -.15, .19), .055, .025), tuft((.14, -.15, .25), (.195, -.12, .16), .045, .02))
rigid(mesh("HairShort", strands(short), (-.4, -.45, 3.45), (.4, .5, 4.35), .0155, HAIR, 4600))
tail = U(.05, hd((0, .36, .13), (.06, .06, .06)), cone(H + V(0, .39, .12), H + V(0, .46, -.1), .075, .085), cone(H + V(0, .46, -.1), H + V(0, .41, -.42), .085, .025))
long_ = cut(cut(cut(shell(.024), facecut, .025), earcut, .02), lambda p: (p[..., 2] - (H[2] - .2 + .25 * np.clip(p[..., 1] - H[1], 0, .4))), .05)
long_ = U(.045, long_, tuft((.03, -.17, .285), (-.16, -.17, .12), .045, .03), tuft((.05, -.17, .285), (.17, -.17, .12), .045, .03), tuft((-.18, -.155, .12), (-.205, -.12, -.1), .028, .012), tuft((.18, -.155, .12), (.205, -.12, -.1), .028, .012), tail)
rigid(mesh("HairLong", strands(long_), (-.4, -.45, 3.25), (.4, .75, 4.35), .0155, HAIR, 5200))
# ---- torbica za poslastice na boku ----
px = V(.455, -.06, 1.95)
skin(mesh("Pouch", cut(box(px, (.075, .135, .15), .05), box(px + V(0, 0, .15), (.045, .1, .05), .035), .02), px - .3, px + .3, .02, POUCH, 700), ["Hips"])
# ---- šake: svaka gesta je zasebna mreža (prsti = os Y kosti, nadlanica = os Z, palac = strana lica) ----
X4 = [-.066, -.023, .021, .064]; FL = [.13, .165, .175, .155]     # mezimac … kažiprst (palac je na strani +X)
def chain(r, *P): return U(.008, *[cone(P[i], P[i + 1], r * (1 - .1 * i), r * (.9 - .1 * i)) for i in range(len(P) - 1)])
def palm(): return U(.03, box((0, .145, 0), (.088, .085, .036), .034), cone((0, -.07, 0), (0, .09, 0), .064, .056), ell((.05, .09, -.022), (.04, .075, .03)))
def finger(i, a1, a2, a3, spread=0, r=.0265):
    """prst iz tri članka; kutovi savijanja prema dlanu u stupnjevima"""
    x = X4[i]; q = V(x, .215 - abs(x - .02) * .25, .002); P = [q]; a = 0
    for l, d in zip((FL[i] * .45, FL[i] * .32, FL[i] * .28), (a1, a2, a3)): a += np.radians(d); q = q + V(spread * x * l * 6, np.cos(a) * l, -np.sin(a) * l); P.append(q)
    return chain(r if i else r * .88, *P)
def hand(thumb, *f): return U(.012, palm(), *[finger(i, *a) for i, a in enumerate(f)], chain(.031, *thumb))
G = {
    "open": hand([(.05, .06, -.015), (.115, .14, -.025), (.145, .215, -.03), (.155, .27, -.032)], *[(4, 6, 6, 1.1)] * 4),
    "relax": hand([(.05, .06, -.02), (.09, .15, -.045), (.092, .23, -.07), (.08, .285, -.095)], (30, 40, 24), (26, 36, 22), (22, 32, 20), (16, 26, 16)),
    "point": hand([(.05, .06, -.02), (.088, .15, -.06), (.05, .21, -.09), (.005, .225, -.095)], (70, 90, 55), (72, 92, 55), (70, 92, 55), (2, 4, 4)),
    "fist": hand([(.05, .06, -.02), (.09, .15, -.065), (.06, .22, -.1), (.01, .235, -.105)], (70, 90, 55), (72, 92, 55), (72, 92, 55), (70, 90, 55)),
    "pinch": hand([(.05, .06, -.02), (.1, .17, -.065), (.085, .27, -.095), (.064, .33, -.1)], (52, 60, 35), (44, 52, 30), (26, 38, 22), (20, 36, 22)),
    "cup": hand([(.05, .06, -.02), (.108, .135, -.045), (.125, .205, -.07), (.12, .255, -.09)], (22, 26, 16), (18, 24, 15), (15, 22, 14), (12, 18, 12)),
}
for n, s in (("L", 1), ("R", -1)):
    y = mx(D, s); z = mx(V(.8, 0, .6), s); fr = V(0, -1, 0); R = np.stack([fr, y, z], 1); w = mx(W, s)
    for g, f in G.items():
        skin(mesh("Hand%s_%s" % (n, g), (lambda f: lambda p: f((p - w) @ R))(f), w - .5, w + .5, .0125, SKIN, 1500), ["Hand" + n])

out = sys.argv[1] if len(sys.argv) > 1 else "trainer.glb"
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_skins=True, export_animations=False, export_texcoords=False)
print("trokuta", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"), "KB", os.path.getsize(out) // 1024)
if len(sys.argv) > 2:
    for o in bpy.data.objects:
        if o.type == "MESH" and (("_" in o.name and not o.name.endswith("_cup" if "R" in o.name[:5] else "_open")) or o.name == "HairLong"): o.hide_render = True
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x = 900; sc.render.resolution_y = 900
    w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.8, .85, .9, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .7; sc.world = w; sc.view_settings.view_transform = "Standard"
    l = bpy.data.lights.new("s", "SUN"); l.energy = 2.5; l.angle = .2; lo = bpy.data.objects.new("s", l); lo.rotation_euler = (.8, -.3, -.4); sc.collection.objects.link(lo)
    c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); c.lens = 60; sc.collection.objects.link(co); sc.camera = co; sc.render.resolution_x = 560
    for i, (at, to) in enumerate((((-3.6, -8.6, 3.2), (0, 0, 2.15)), ((-9.2, 0, 2.6), (0, 0, 2.15)), ((-.9, -2.2, 3.95), (0, 0, 3.8)), ((-2.4, -.15, 3.85), (0, 0, 3.8)))):
        co.location = at; co.rotation_euler = (Vector(to) - co.location).to_track_quat("-Z", "Y").to_euler(); sc.render.filepath = sys.argv[2].replace(".png", "_%d.png" % i); bpy.ops.render.render(write_still=True)
