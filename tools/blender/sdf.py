"""Mala biblioteka oblika (SDF) za likove i rekvizite: glatko spojeni zaobljeni oblici → mreža u Blenderu."""
import numpy as np, bpy
from skimage.measure import marching_cubes

def V(*a): return np.array(a, float)
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6
def smax(a, b, k): return -smin(-a, -b, k)
def ell(c, r):
    c, r = V(*c), V(*r)
    def f(p):
        q = p - c; k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
        return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min())
    return f
def cone(a, b, ra, rb):
    """valjkasti ud s dva polumjera"""
    a, b = V(*a), V(*b); ba = b - a; L2 = ba @ ba
    def f(p):
        t = np.clip(((p - a) @ ba) / L2, 0, 1); q = p - a - t[..., None] * ba
        return np.linalg.norm(q, axis=-1) - (ra + (rb - ra) * t)
    return f
def box(c, h, r=.05, rot=None):
    c, h = V(*c), V(*h)
    def f(p):
        q = p - c
        if rot is not None: q = q @ np.asarray(rot)
        d = np.abs(q) - (h - r)
        return np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(d.max(-1), 0) - r
    return f
def torus(c, R, r, axis=2, scale=(1, 1)):
    c = V(*c); o = [i for i in range(3) if i != axis]
    def f(p):
        q = p - c; d = np.hypot(q[..., o[0]] / scale[0], q[..., o[1]] / scale[1]) - R
        return np.hypot(d, q[..., axis]) - r
    return f
def plane(axis, v, sign=1):
    return lambda p: sign * (p[..., axis] - v)
def U(k, *fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin(d, g(p), k)
        return d
    return f
def cut(a, b, k=.03): return lambda p: smax(a(p), -b(p), k)
def both(a, b, k=.03): return lambda p: smax(a(p), b(p), k)
def rotm(axis, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    return {0: np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 1: np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 2: np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]

MATS = {}
def mat(name, color, rough=.7, metal=0, alpha=1):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    c = color.lstrip("#"); lin = [((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(c[i:i + 2], 16) > 10 else int(c[i:i + 2], 16) / 255 / 12.92 for i in (0, 2, 4)]
    b.inputs["Base Color"].default_value = (*lin, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    m.diffuse_color = (*lin, 1); MATS[name] = m
    return m
def mesh(name, f, lo, hi, step, material, faces=None):
    """SDF → mreža (marching cubes), uglađena i prorijeđena na najviše `faces` trokuta"""
    lo, hi = V(*lo), V(*hi); ax = [np.arange(lo[i], hi[i] + step, step) for i in range(3)]
    g = np.stack(np.meshgrid(*ax, indexing="ij"), -1); d = f(g)
    v, t, _, _ = marching_cubes(d, 0, spacing=(step,) * 3); v = v + lo
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], t[:, ::-1].tolist()); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(material)
    if faces and len(me.polygons) > faces:
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = faces / len(me.polygons)
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.modifier_apply(modifier="d"); o.select_set(False)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    return o
