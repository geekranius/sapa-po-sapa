"""Rekviziti i okoliš za 3D prizore vježbi. python3 tools/blender/props.py <izlaz.glb>
   Svaki rekvizit je zaseban objekt s ishodištem na tlu (ili u sredini, za predmete u ruci)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sdf import *
import math, bmesh
bpy.ops.wm.read_factory_settings(use_empty=True)
CORAL = mat("Coral", "#ff6b4a", .7); LIME = mat("Lime", "#d4ee3c", .8); NAVY = mat("Navy", "#2b3a63", .8); CREAM = mat("Cream", "#fbf3e0", .8); WOOD = mat("Wood", "#d8a86c", .75); WOODD = mat("WoodDark", "#a87443", .75)
STEEL = mat("Steel", "#aab4c2", .35, .5); TREAT = mat("Treat", "#b8732f", .8); KIB = mat("Kibble", "#9a5a28", .9); CARD = mat("Cardboard", "#d2a56d", .9); CARDD = mat("CardboardDark", "#a67b47", .9); GREEN = mat("Leaf", "#6fb65c", .9); GREEND = mat("LeafDark", "#4e9a4e", .9)
TERRA = mat("Terracotta", "#d9805a", .85); BLUE = mat("Blue", "#7fb6d9", .7); GLASS = mat("Glass", "#cfe8f5", .2); WHITE = mat("White", "#ffffff", .6); BLACK = mat("Black", "#20232e", .6); GOLD = mat("Gold", "#f0bf45", .35, .4); PINK = mat("Pink", "#f2a7b5", .8)
B = bpy.context
def join(name, objs):
    for o in bpy.data.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    B.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = B.view_layer.objects.active; o.name = o.data.name = name; o.select_set(False); return o
def rbox(c, h, m, r=.04, rot=(0, 0, 0), seg=2):
    bpy.ops.mesh.primitive_cube_add(size=2, location=c, rotation=rot); o = B.object; o.scale = h; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if r: b = o.modifiers.new("b", "BEVEL"); b.width = r; b.segments = seg; bpy.ops.object.modifier_apply(modifier="b")
    return fin(o, m)
def fin(o, m, ang=40):
    o.data.materials.clear(); o.data.materials.append(m); o.select_set(True); B.view_layer.objects.active = o; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang)); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.select_set(False); return o
def cyl(c, r, h, m, r2=None, seg=28, rot=(0, 0, 0), bev=.015):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=c, rotation=rot); o = B.object
    if bev: b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 2; b.limit_method = "ANGLE"; bpy.ops.object.modifier_apply(modifier="b")
    return fin(o, m)
def tor(c, R, r, m, rot=(0, 0, 0), a=32, b=8): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=a, minor_segments=b, location=c, rotation=rot); return fin(B.object, m, 80)
def sph(c, r, m, s=(1, 1, 1), sub=2): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=c); B.object.scale = s; return fin(B.object, m, 80)
def tube(pts, r, m, res=4):
    cu = bpy.data.curves.new("t", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 2; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts): q = sp.bezier_points[i]; q.co = p; q.handle_left_type = q.handle_right_type = "AUTO"
    o = bpy.data.objects.new("t", cu); B.collection.objects.link(o); B.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target="MESH"); return fin(B.object, m, 80)
Q = math.pi / 2
# --- u ruci / u ustima (ishodište u sredini) ---
join("Treat", [mesh("t", U(.03, cone((-.05, 0, 0), (.05, 0, 0), .026, .026), *[ell((x, 0, z), (.036, .03, .036)) for x in (-.065, .065) for z in (-.028, .028)]), (-.13, -.06, -.09), (.13, .06, .09), .011, TREAT, 420)])
seam = [tor((0, 0, 0), .125, .008, WHITE, (Q, 0, 0), 28, 5)]; join("Ball", [sph((0, 0, 0), .15, LIME, sub=3), tube([(.15 * math.cos(t) * .8, .15 * math.sin(t) * .8, .09 * math.cos(2 * t)) for t in np.linspace(0, 2 * math.pi, 13)], .008, WHITE)]); bpy.data.objects.remove(seam[0])
join("RopeToy", [tube([(-.34, 0, 0), (-.1, 0, .015), (.1, 0, -.015), (.34, 0, 0)], .05, CORAL)] + [tor((x, 0, 0), .05, .018, WHITE, (0, Q, 0), 14, 6) for x in (-.18, -.06, .06, .18)] + [sph((x, 0, 0), .085, CREAM) for x in (-.33, .33)] + [tube([(s * .38, 0, 0), (s * .48, .0, d)], .014, CREAM) for s in (-1, 1) for d in (-.06, 0, .06)])
join("Clicker", [rbox((0, 0, 0), (.075, .11, .03), CORAL, .025), rbox((0, -.03, .03), (.04, .05, .012), STEEL, .01)])
join("Brush", [rbox((0, .05, 0), (.045, .2, .025), WOOD, .02), rbox((0, .26, 0), (.09, .13, .03), WOOD, .025), rbox((0, .26, -.05), (.07, .11, .03), BLACK, .005)])
join("Toothbrush", [rbox((0, .1, 0), (.018, .28, .014), BLUE, .012), rbox((0, .36, -.03), (.022, .055, .03), WHITE, .008)])
join("Clipper", [tube([(-.03, -.1, 0), (-.05, .05, 0), (-.012, .2, 0)], .02, CORAL), tube([(.03, -.1, 0), (.05, .05, 0), (.012, .2, 0)], .02, CORAL), rbox((0, .25, 0), (.03, .06, .012), STEEL, .01)])
join("Bottle", [cyl((0, 0, 0), .055, .2, BLUE), cyl((0, 0, .14), .03, .09, WHITE, .012)])
join("Whistle", [cyl((0, 0, 0), .05, .06, GOLD, rot=(0, Q, 0)), rbox((0, .08, .025), (.028, .08, .022), GOLD, .01)])
join("Sock", [tube([(0, 0, .2), (0, 0, 0), (0, -.06, -.08), (0, -.2, -.1)], .065, PINK), tor((0, 0, .19), .062, .016, WHITE)])
join("Muzzle", [tor((0, y, 0), r, .013, BLACK, (Q, 0, 0), 24, 6) for y, r in ((0, .235), (-.16, .22), (-.32, .19))] + [tube([(.235 * math.cos(a), 0, .235 * math.sin(a)), (.22 * math.cos(a), -.18, .22 * math.sin(a)), (.1 * math.cos(a), -.42, .1 * math.sin(a)), (0, -.45, 0)], .012, BLACK) for a in np.linspace(0, 2 * math.pi, 9)[:-1]])
# --- na tlu (ishodište na tlu, z=0) ---
join("Mat", [rbox((0, 0, .035), (.95, 1.55, .035), CORAL, .035, seg=3), rbox((0, 0, .075), (.8, 1.38, .012), mat("CoralLight", "#ff9478", .9), .012)])
def bowl(p): r = np.hypot(p[..., 0], p[..., 1]); return smax(smax(r - (.42 - p[..., 2] * .35), -p[..., 2], .03), smax(p[..., 2] - .26, -(np.linalg.norm(p - V(0, 0, .36), axis=-1) - .3), .02), .02)
rng = np.random.default_rng(3)
join("Bowl", [mesh("b", bowl, (-.5, -.5, -.03), (.5, .5, .32), .03, BLUE, 1500)] + [sph((r * math.cos(a), r * math.sin(a), .15 + .05 * (1 - r / .24)), .045, KIB, sub=1) for r, a in zip(rng.uniform(0, .22, 26), rng.uniform(0, 6.28, 26))])
join("Cone", [rbox((0, 0, .03), (.27, .27, .03), CORAL, .025), cyl((0, 0, .4), .2, .72, CORAL, .045), cyl((0, 0, .42), .158, .17, WHITE, .118, bev=0)])
W, H, L = .85, 1.02, 1.5
bars = [tube([(x, y, 0), (x, y, 2 * H)], .014, STEEL, 1) for x in (-W, W) for y in np.linspace(-L, L, 13)] + [tube([(x, L, 0), (x, L, 2 * H)], .014, STEEL, 1) for x in np.linspace(-W, W, 8)]
rails = [tube([a, b], .024, STEEL, 1) for z in (.03, H, 2 * H) for a, b in (((-W, -L, z), (-W, L, z)), ((W, -L, z), (W, L, z)), ((-W, L, z), (W, L, z)), ((-W, -L, z), (W, -L, z)) if z != H else ((-W, L, z), (W, L, z)))]
top = [tube([(x, -L, 2 * H), (x, L, 2 * H)], .014, STEEL, 1) for x in np.linspace(-W, W, 6)]
door = [tube([(W + t, -L - .0 - t * 0, z0), (W + t, -L, z1)], .014, STEEL, 1) for t, z0, z1 in [(x, .06, 2 * H - .06) for x in np.linspace(.05, 1.4, 7)]] + [tube([(W, -L, z), (W + 1.42, -L, z)], .02, STEEL, 1) for z in (.06, 2 * H - .06)]
join("Crate", bars + rails + top + door + [rbox((0, 0, .06), (W - .04, L - .04, .055), CREAM, .05)])
join("Box", [rbox((x, y, .3), (hx, hy, .3), CARD, .01, seg=1) for x, y, hx, hy in ((-.5, 0, .02, .42), (.5, 0, .02, .42), (0, -.42, .52, .02), (0, .42, .52, .02))] + [rbox((0, 0, .02), (.5, .42, .02), CARDD, .01, seg=1), rbox((-.66, 0, .54), (.17, .42, .012), CARD, .008, (0, -.5, 0), 1), rbox((.66, 0, .54), (.17, .42, .012), CARD, .008, (0, .5, 0), 1)])
join("Platform", [rbox((0, 0, .14), (.75, .75, .14), WOOD, .05, seg=3), rbox((0, 0, .29), (.66, .66, .02), mat("Grip", "#46b3a6", .95), .02)])
join("Hoop", [tor((0, 0, .98), .82, .05, CORAL, (Q, 0, 0), 48, 10)] + [rbox((s * .55, 0, .07), (.09, .3, .07), NAVY, .03) for s in (-1, 1)] + [tube([(s * .55, 0, .1), (s * .55, 0, .42)], .035, NAVY, 1) for s in (-1, 1)])
def door(op):   # op: krilo otvoreno prema van
    leaf = [rbox((-.05, .0, 2.03), (.76, .05, 2.03), mat("DoorPaint", "#5b86b0", .7), .02), rbox((-.05, -.05, 2.95), (.52, .02, .8), mat("DoorPanel", "#6f9ac4", .7), .02), rbox((-.05, -.05, 1.05), (.52, .02, .72), MATS["DoorPanel"], .02), sph((.55, -.12, 1.95), .075, GOLD)]
    if op:
        for o in leaf: o.data.transform(__import__("mathutils").Matrix.Translation((.8, 0, 0)) @ __import__("mathutils").Matrix.Rotation(-1.45, 4, "Z") @ __import__("mathutils").Matrix.Translation((-.8 + 1.5, 0, 0)))
        for o in leaf: pass
    return [rbox((s * .86, 0, 2.05), (.09, .12, 2.05), WHITE, .02) for s in (-1, 1)] + [rbox((0, 0, 4.15), (.95, .12, .09), WHITE, .02), rbox((0, 0, .02), (.95, .2, .02), WOODD, .01)] + leaf
join("Door", door(0)); join("DoorOpen", door(1))
def bell(p): r = np.hypot(p[..., 0], p[..., 1]); z = p[..., 2]; return smax(r - (.06 + .11 * np.clip((.24 - z) / .24, 0, 1) ** 1.6), np.maximum(z - .24, -z), .05)
join("Bell", [mesh("b", bell, (-.25, -.25, -.05), (.25, .25, .3), .018, GOLD, 900), sph((0, 0, 0), .04, WOODD), tube([(0, 0, .22), (.02, 0, .9), (0, 0, 1.7)], .018, CORAL)])
join("Table", [cyl((0, 0, 2.05), 1.05, .09, WOOD, seg=40), cyl((0, 0, 1.02), .07, 2, NAVY), cyl((0, 0, .05), .5, .08, NAVY), cyl((.35, -.2, 2.2), .12, .2, WHITE, .14), tor((.5, -.2, 2.2), .06, .018, WHITE, (Q, 0, 0), 16, 6), cyl((.35, -.2, 2.295), .115, .01, WOODD, bev=0)])
join("Chair", [rbox((0, 0, 1.28), (.48, .48, .06), WOOD, .05), rbox((0, .46, 2.15), (.46, .05, .3), WOOD, .05)] + [tube([(x, y, 0), (x * .92, y * .92, 1.25)], .045, NAVY, 1) for x in (-.4, .4) for y in (-.4, .4)] + [tube([(x, .42, 1.25), (x, .47, 2.2)], .04, NAVY, 1) for x in (-.36, .36)])
join("Tub", [mesh("t", cut(box((0, 0, .5), (.95, 1.6, .5), .3), box((0, 0, .75), (.82, 1.46, .6), .24), .05), (-1.05, -1.7, -.05), (1.05, 1.7, 1.1), .06, WHITE, 1700), rbox((0, 0, .5), (.8, 1.42, .02), BLUE, .02)] + [sph((x, y, .55), r, WHITE, (1, 1, .7), 1) for x, y, r in ((-.6, 1.1, .17), (-.4, 1.25, .13), (.5, -1.1, .18), (.62, -.9, .12), (-.62, -.4, .11), (.6, .7, .14))])
join("Basket", [cyl((0, 0, .3), .42, .6, WOOD, .52, 24), tor((0, 0, .6), .51, .05, WOODD), cyl((0, 0, .595), .46, .02, WOODD, bev=0)] + [tor((0, 0, z), .43 + z * .16, .018, WOODD) for z in (.12, .28, .44)])
join("Planks", [rbox((0, y, .05), (.7, .14, .05), WOOD if i % 2 else WOODD, .02) for i, y in enumerate(np.arange(-.72, .8, .36))])
join("Bubblewrap", [rbox((0, 0, .02), (.7, .75, .02), GLASS, .02)] + [sph((x, y, .04), .07, GLASS, (1, 1, .6), 1) for x in np.arange(-.55, .6, .22) for y in np.arange(-.6, .65, .24)])
join("Car", [mesh("c", cut(cut(U(.15, box((0, 0, 1.35), (1.25, 2.5, .62), .3), box((0, .15, 2.45), (1.1, 1.7, .75), .4)), box((0, -1.2, 2.0), (.95, 2.2, .85), .2), .08), box((0, .2, 2.6), (2, 1.2, .42), .15), .06), (-1.4, -2.7, .6), (1.4, 2.7, 3.4), .085, BLUE, 3000)] + [cyl((s * 1.15, y, .55), .52, .3, BLACK, rot=(0, Q, 0)) for s in (-1, 1) for y in (-1.5, 1.5)] + [cyl((s * 1.28, y, .55), .27, .1, STEEL, rot=(0, Q, 0)) for s in (-1, 1) for y in (-1.5, 1.5)])
join("ToyBear", [mesh("b", U(.05, ell((0, 0, .2), (.16, .14, .19)), ell((0, -.02, .45), (.14, .13, .13)), *[ell((s * .11, 0, .56), (.05, .035, .05)) for s in (-1, 1)], *[ell((s * .17, -.05, .25), (.06, .06, .1)) for s in (-1, 1)], *[ell((s * .1, -.14, .07), (.07, .1, .065)) for s in (-1, 1)]), (-.3, -.3, -.05), (.3, .25, .68), .025, WOOD, 1000), sph((0, -.15, .42), .045, CREAM), sph((0, -.19, .44), .018, BLACK, sub=1)] + [sph((s * .05, -.135, .49), .014, BLACK, sub=1) for s in (-1, 1)])
# --- okoliš ---
def tree(name, blobs, h): join(name, [mesh("t", U(.05, cone((0, 0, 0), (0, 0, h), .15, .1)), (-.3, -.3, -.02), (.3, .3, h + .2), .05, WOODD, 260), mesh("l", U(.25, *[ell(c, (r, r, r * .92)) for c, r in blobs]), (-1.9, -1.9, h - .9), (1.9, 1.9, h + 3), .1, GREEN, 1300)])
tree("TreeA", [((0, 0, 2.7), .95), ((.55, .1, 2.3), .65), ((-.55, -.1, 2.35), .7), ((.1, 0, 3.3), .65)], 1.7); tree("TreeB", [((0, 0, 2.2), .75), ((0, 0, 2.9), .7), ((0, 0, 3.5), .48)], 1.4)
join("Bush", [mesh("b", cut(U(.15, ell((0, 0, .3), (.6, .45, .5)), ell((.55, 0, .22), (.42, .36, .36)), ell((-.5, .05, .22), (.4, .36, .38))), plane(2, 0, 1), .02), (-1.1, -.6, -.05), (1.1, .6, .95), .07, GREEND, 700)])
join("Tuft", [tube([(x, y, 0), (x * 1.5, y * 1.5, .16), (x * 2.6, y * 2.6, h)], .022, GREEN, 2) for x, y, h in ((-.06, 0, .28), (0, .03, .36), (.06, -.01, .3), (.02, -.05, .24))])
join("Plant", [cyl((0, 0, .32), .27, .64, TERRA, .36), cyl((0, 0, .63), .33, .02, WOODD, bev=0)] + [mesh("l", (lambda R, l: lambda p: ell((0, 0, l), (.13, .035, l))((p - V(0, 0, .6)) @ R))(rotm(2, a) @ rotm(0, t), l), (-1.2, -1.2, .5), (1.2, 1.2, 2.4), .055, GREEND if i % 2 else GREEN, 200) for i, (a, t, l) in enumerate([(0, 14, .75), (60, 34, .62), (120, 26, .7), (185, 38, .6), (240, 20, .72), (305, 40, .58)])])
join("Sofa", [mesh("s", U(.06, box((0, 0, .62), (1.7, .72, .32), .16), box((0, .62, 1.15), (1.7, .24, .72), .2), *[box((s * 1.62, 0, .8), (.24, .76, .5), .2) for s in (-1, 1)]), (-2, -.95, .2), (2, 1, 2), .08, mat("Sofa", "#8fb9b2", .9), 1800), rbox((-.7, .28, 1.2), (.34, .12, .32), CORAL, .12, (-.25, 0, .15), 3), rbox((.75, .28, 1.2), (.34, .12, .32), LIME, .12, (-.25, 0, -.15), 3)] + [cyl((x, y, .14), .07, .28, WOODD) for x in (-1.45, 1.45) for y in (-.5, .5)])
join("Window", [rbox((0, 0, 0), (1.05, .05, .95), WHITE, .03), rbox((0, -.03, 0), (.95, .04, .85), GLASS, .01), rbox((0, -.06, 0), (.035, .03, .88), WHITE, .01), rbox((0, -.06, 0), (.98, .03, .035), WHITE, .01), rbox((0, -.14, -1), (1.2, .16, .05), WHITE, .02)])
join("Frame", [rbox((0, 0, 0), (.42, .035, .52), WOOD, .02), rbox((0, -.02, 0), (.34, .03, .44), CREAM, .01)] + [sph((x, -.045, z), r, CORAL, (1, .25, 1.15)) for x, z, r in ((0, -.09, .12), (-.14, .06, .055), (-.05, .14, .055), (.05, .14, .055), (.14, .06, .055))])
join("Lamp", [cyl((0, 0, .04), .3, .08, NAVY), cyl((0, 0, 1.6), .03, 3.1, NAVY, bev=0), cyl((0, 0, 3.25), .5, .6, CREAM, .32)])
join("Fence", [rbox((x, 0, .55), (.11, .04, .55), WHITE, .035) for x in np.arange(-1.6, 1.7, .4)] + [rbox((0, .05, z), (1.8, .03, .06), WHITE, .02) for z in (.35, .8)])
join("Street", [cyl((0, 0, 2.1), .06, 4.2, NAVY), rbox((0, -.25, 4.2), (.09, .4, .06), NAVY, .04), rbox((0, -.5, 4.12), (.12, .2, .05), GOLD, .03)])
out = sys.argv[1] if len(sys.argv) > 1 else "props.glb"
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_animations=False, export_texcoords=False)
print("rekvizita", len(bpy.data.objects), "trokuta", sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects), "KB", os.path.getsize(out) // 1024)
