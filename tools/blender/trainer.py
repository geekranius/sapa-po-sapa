"""Trener (osoba) za 3D prizore vježbi: zaobljen lik s kosturom i gotovim gestama ruku.
   python3 tools/blender/trainer.py <izlaz.glb> [pregled.png]     (pip install bpy scikit-image; ne treba instaliran Blender)
   Prostor: z gore, lice prema -Y (u glTF-u +Z), lijeva strana lika = +X. Visina oko 4.4 jedinice, kao i pas u public/models."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sdf import *
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)

SKIN = mat("Skin", "#eebd97", .62); SHIRT = mat("Shirt", "#3f8f9c", .85); SHIRTD = mat("ShirtTrim", "#2e6d79", .85); PANTS = mat("Pants", "#34436b", .85)
HAIR = mat("Hair", "#5a3826", .7); SHOE = mat("Shoe", "#f4f1ea", .6); SOLE = mat("Sole", "#ff6b4a", .6); EYE = mat("Eye", "#1b1b22", .25); LIP = mat("Mouth", "#a9524a", .6); BLUSH = mat("Blush", "#f0a184", .8)
POUCH = mat("Pouch", "#ff6b4a", .7); STRAP = mat("Strap", "#16213a", .8); WHITE = mat("Spark", "#ffffff", .3)

J = dict(hips=(0, 0, 2.02), spine=(0, 0, 2.3), chest=(0, .01, 2.68), neck=(0, .02, 3.16), head=(0, 0, 3.32), top=(0, 0, 4.3))
S = V(.4, .01, 3.0); D = V(.6, 0, -.8); UA, FA = .72, .68
E = S + D * UA; W = E + D * FA; HT = W + D * .4
HIP, KNEE, ANK, TOE = V(.21, 0, 1.96), V(.23, -.03, 1.1), V(.24, .04, .24), V(.25, -.42, .08)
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
# ---- majica s kapuljačom ----
torso = U(.22, ell((0, .02, 2.72), (.45, .3, .5)), ell((0, 0, 2.3), (.41, .3, .42)), both_s(.1, lambda s: ell(tuple(mx(V(.34, .02, 2.98), s)), (.2, .19, .17))))
sleeve = both_s(0, lambda s: U(.08, cone(mx(S, s), mx(E, s), .165, .15), cone(mx(E, s), mx(W - D * .03, s), .15, .12)))
shirt = U(.12, cut(torso, plane(2, 1.99, 1), .06), sleeve); shirt = cut(shirt, ell((0, -.05, 3.3), (.2, .2, .22)), .04)
arms = ["UpperArmL", "ForeArmL", "UpperArmR", "ForeArmR"]
skin(mesh("Shirt", shirt, (-1.45, -.5, 1.8), (1.45, .5, 3.4), .032, SHIRT, 4200), ["Hips", "Spine", "Chest"] + arms, 6)
hood = U(.05, torus((0, .09, 3.12), .21, .075, 2, (1.12, .95)), cut(ell((0, .27, 3.02), (.25, .13, .22)), ell((0, .2, 3.17), (.16, .1, .13)), .03))
skin(mesh("Hood", hood, (-.5, -.3, 2.7), (.5, .5, 3.4), .026, SHIRTD, 1300), ["Chest"])
def cuff(s):
    c = W - D * .05; R = np.stack([V(0, 1, 0), np.cross(mx(D, s), V(0, 1, 0)), mx(D, s)], 1); g = torus((0, 0, 0), .098, .034, 2)
    return lambda p: g((p - mx(c, s)) @ R)
for n, s in (("L", 1), ("R", -1)): skin(mesh("Cuff" + n, cuff(s), mx(W, s) - .25, mx(W, s) + .25, .02, SHIRTD, 420), ["ForeArm" + n])
hem = both(U(0, cut(torso, plane(2, 1.95, 1), 0)), plane(2, 2.1, 1), .03)
skin(mesh("Hem", lambda p: hem(p) - .022, (-.6, -.5, 1.8), (.6, .5, 2.3), .028, SHIRTD, 700), ["Hips", "Spine"])
# ---- hlače i tenisice ----
legs = both_s(.05, lambda s: U(.05, cone(mx(HIP, s), mx(KNEE, s), .235, .165), cone(mx(KNEE, s), mx(ANK + V(0, 0, .02), s), .165, .145)))
pants = cut(U(.12, ell((0, .01, 2.02), (.38, .27, .26)), legs), plane(2, .26, 1), .02)
skin(mesh("Pants", pants, (-.6, -.45, .1), (.6, .45, 2.35), .032, PANTS, 3000), ["Hips", "ThighL", "ShinL", "ThighR", "ShinR"], 7, True)
for n, s in (("L", 1), ("R", -1)):
    x = .245 * s
    shoe = cut(U(.12, ell((x, -.2, .13), (.15, .27, .12)), ell((x, .05, .2), (.135, .16, .17))), plane(2, .075, 1), .015)
    skin(mesh("Shoe" + n, shoe, (x - .25, -.6, 0), (x + .25, .35, .5), .024, SHOE, 800), ["Foot" + n])
    skin(mesh("Sole" + n, U(.1, ell((x, -.25, .055), (.158, .235, .06)), ell((x, .04, .055), (.135, .175, .06))), (x - .25, -.6, -.05), (x + .25, .35, .15), .022, SOLE, 500), ["Foot" + n])
# ---- glava ----
H = V(0, -.02, 3.78)
skull = U(.12, ell(H, (.4, .4, .43)), ell(H + V(0, -.05, -.18), (.32, .32, .3)))
face = U(.035, skull, ell(H + V(0, -.41, -.07), (.055, .07, .05)), both_s(0, lambda s: ell(H + V(.4 * s, .04, -.05), (.06, .085, .11))))
face = U(.06, face, cone((0, .03, 3.05), (0, .02, 3.45), .135, .14))
skin(mesh("Head", face, (-.6, -.6, 2.95), (.6, .55, 4.35), .028, SKIN, 3400), ["Neck", "Head"], 8)
def on_face(x, z, off=0):  # točka na licu
    ys = np.linspace(-.6, 0, 1200); q = np.stack([np.full_like(ys, x), ys, np.full_like(ys, z)], 1); return ys[np.argmax(skull(q) < 0)] - off
def rigid(o): return skin(o, ["Head"])
for s in (1, -1):
    ez = H[2] - .0; ex = .145 * s; ey = on_face(ex, ez)
    rigid(mesh("Eye%d" % s, ell((ex, ey + .012, ez), (.042, .03, .062)), (ex - .1, ey - .1, ez - .1), (ex + .1, ey + .1, ez + .1), .009, EYE, 320))
    rigid(mesh("Spark%d" % s, ell((ex + .014, ey - .017, ez + .022), (.014, .008, .017)), (ex - .05, ey - .05, ez - .05), (ex + .06, ey + .05, ez + .06), .005, WHITE, 60))
    a, b, c = (.085 * s, H[2] + .15), (.15 * s, H[2] + .165), (.215 * s, H[2] + .135); P3 = [(x, on_face(x, z), z) for x, z in (a, b, c)]
    rigid(mesh("Brow%d" % s, U(.01, cone(P3[0], P3[1], .02, .022), cone(P3[1], P3[2], .022, .014)), (min(a[0], c[0]) - .06, -.6, a[1] - .06), (max(a[0], c[0]) + .06, 0, b[1] + .06), .011, HAIR, 220))
    bx = .235 * s; by = on_face(bx, H[2] - .115)
    rigid(mesh("Blush%d" % s, ell((bx, by + .034, H[2] - .115), (.07, .04, .045)), (bx - .1, by - .1, H[2] - .2), (bx + .1, by + .1, H[2]), .011, BLUSH, 160))
pts = [(x, H[2] - .2 + 1.6 * x * x) for x in np.linspace(-.115, .115, 7)]; pts = [(x, on_face(x, z), z) for x, z in pts]
rigid(mesh("Mouth", U(.004, *[cone(pts[i], pts[i + 1], .0125, .0125) for i in range(6)]), (-.2, -.6, H[2] - .3), (.2, -.1, H[2] - .1), .008, LIP, 260))
# ---- kosa: kratka i duga s repom (u aplikaciji se prikazuje jedna) ----
shell = ell(H + V(0, .035, .05), (.445, .44, .45))
fz = H[2] + .2
facecut = U(.05, ell(H + V(0, -.42, -.12), (.33, .3, .37)), box((0, -.32, 3.3), (.6, .36, .36), .1))
short = cut(cut(shell, facecut, .04), plane(2, H[2] - .24, 1), .06)
tuft = lambda a, b, r1, r2: cone(H + V(*a), H + V(*b), r1, r2)
short = U(.07, short, tuft((.2, -.2, .36), (-.12, -.34, .37), .13, .1), tuft((-.1, -.3, .38), (-.27, -.27, .24), .1, .05), tuft((.22, -.24, .33), (.33, -.2, .18), .1, .05), tuft((0, -.05, .45), (-.16, -.2, .47), .12, .07))
rigid(mesh("HairShort", short, (-.7, -.7, 3.3), (.7, .7, 4.6), .032, HAIR, 2400))
bun = U(.06, cone(H + V(0, .4, .22), H + V(0, .62, .05), .12, .15), cone(H + V(0, .62, .05), H + V(.02, .6, -.42), .15, .05))
long_ = U(.06, cut(cut(shell, facecut, .04), plane(2, H[2] - .3, 1), .08), tuft((.02, -.22, .37), (-.28, -.27, .16), .12, .06), tuft((.04, -.22, .37), (.29, -.26, .14), .12, .06), bun)
rigid(mesh("HairLong", long_, (-.7, -.7, 3.0), (.7, 1, 4.6), .032, HAIR, 2800))
# ---- torbica za poslastice na boku i remen ----
belt = lambda p: np.maximum(np.abs(torso(p) - .012) - .02, np.abs(p[..., 2] - 2.14) - .035)
skin(mesh("Strap", belt, (-.7, -.6, 2.0), (.7, .6, 2.3), .022, STRAP, 1400), ["Hips"])
px = V(.46, -.12, 2.02)
skin(mesh("Pouch", cut(box(px, (.09, .16, .17), .07), box(px + V(0, 0, .17), (.05, .12, .06), .04), .02), px - .3, px + .3, .02, POUCH, 700), ["Hips"])
# ---- šake: svaka gesta je zasebna mreža (prsti = os Y kosti, nadlanica = os Z, palac = strana lica) ----
X4 = [-.078, -.027, .025, .075]
def palm(): return box((0, .13, 0), (.105, .12, .052), .05)
def curl(x, y=.22): return U(.012, cone((x, y, .005), (x, y + .075, -.035), .036, .034), cone((x, y + .075, -.035), (x, y + .02, -.105), .034, .032), cone((x, y + .02, -.105), (x, y - .06, -.095), .032, .03))
def chain(r, *P): return U(.01, *[cone(P[i], P[i + 1], r, r * .92) for i in range(len(P) - 1)])
G = {
    "open": U(.02, palm(), *[chain(.034, (x, .22, 0), (x * 1.3, .4 - abs(x - .02) * .5, -.012)) for x in X4], chain(.038, (.07, .07, -.01), (.15, .15, -.02), (.185, .25, -.025))),
    "point": U(.02, palm(), chain(.035, (.075, .22, 0), (.075, .45, .004)), *[curl(x) for x in X4[:3]], chain(.038, (.08, .07, -.03), (.1, .17, -.075), (.03, .24, -.12))),
    "fist": U(.02, palm(), *[curl(x) for x in X4], chain(.038, (.08, .07, -.03), (.11, .17, -.08), (.03, .23, -.135))),
    "pinch": U(.02, palm(), chain(.034, (.075, .22, 0), (.085, .33, -.02), (.055, .385, -.085)), chain(.034, (.025, .22, 0), (.03, .33, -.03), (.03, .37, -.09)), *[curl(x) for x in X4[:2]], chain(.038, (.08, .07, -.03), (.12, .2, -.08), (.065, .33, -.125))),
    "cup": U(.02, palm(), *[chain(.034, (x, .22, 0), (x * 1.1, .32, -.03), (x * 1.05, .39, -.09)) for x in X4], chain(.038, (.07, .07, -.01), (.14, .15, -.05), (.15, .24, -.1))),
}
for n, s in (("L", 1), ("R", -1)):
    y = mx(D, s); z = mx(V(.8, 0, .6), s); fr = V(0, -1, 0); R = np.stack([fr, y, z], 1); w = mx(W, s)
    for g, f in G.items():
        skin(mesh("Hand%s_%s" % (n, g), (lambda f: lambda p: f((p - w) @ R))(f), w - .52, w + .52, .0165, SKIN, 1150), ["Hand" + n])

out = sys.argv[1] if len(sys.argv) > 1 else "trainer.glb"
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_skins=True, export_animations=False, export_texcoords=False)
print("trokuta", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"), "KB", os.path.getsize(out) // 1024)
if len(sys.argv) > 2:
    for o in bpy.data.objects:
        if o.type == "MESH" and (("_" in o.name and not o.name.endswith("_cup" if "R" in o.name[:5] else "_open")) or o.name == "HairLong"): o.hide_render = True
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x = 900; sc.render.resolution_y = 900
    w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.8, .85, .9, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .7; sc.world = w; sc.view_settings.view_transform = "Standard"
    l = bpy.data.lights.new("s", "SUN"); l.energy = 2.5; l.angle = .2; lo = bpy.data.objects.new("s", l); lo.rotation_euler = (.8, -.3, -.4); sc.collection.objects.link(lo)
    c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); c.lens = 60; co.location = (-3.6, -8.2, 3.2); co.rotation_euler = (Vector((0, 0, 2.2)) - co.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(co); sc.camera = co
    sc.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
