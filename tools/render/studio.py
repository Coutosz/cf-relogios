"""
CF Relógios — illustrative product studio (Blender 5.x, headless).

Builds an ORIGINAL, unbranded watch procedurally from tools/render/products.py and
renders it in one fixed studio: same lens family, light rig, backdrop, shadows and
reflection treatment for every product.

Usage (from the repository root):
  D:\\Blender\\blender.exe -b --factory-startup -P tools/render/studio.py -- \
      --slug ebano --out .render/ebano [--shots front,three_quarter,detail] \
      [--scale 1.0] [--samples 160]
  ... -- --hero --out .render/brand          (home hero: desktop + mobile)
  ... -- --slug ebano --out .render/ebano-360 --turntable 36   (360° sequence: tt_000.png …)

Outputs PNG files (<shot>.png) that tools/render/render.mjs converts to WebP.
Modeling units: millimetres inside a root empty scaled to metres.
"""

import argparse
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from products import PRODUCTS  # noqa: E402

# --------------------------------------------------------------------------- args


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--slug")
    p.add_argument("--hero", action="store_true")
    p.add_argument("--out", required=True)
    p.add_argument("--shots", default="front,three_quarter,detail")
    p.add_argument("--scale", type=float, default=1.0)
    p.add_argument("--samples", type=int, default=160)
    p.add_argument("--cpu", action="store_true")
    p.add_argument("--light", type=float, default=1.0, help="global light multiplier (look development)")
    p.add_argument("--turntable", type=int, default=0, help="render an N-frame 360° turntable instead of the stills")
    p.add_argument("--frames", default="", help="turntable: comma-separated frame indices to render (default: all)")
    p.add_argument("--resume", action="store_true", help="turntable: skip frames that already exist in --out")
    return p.parse_args(argv)


# --------------------------------------------------------------------------- scene


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    return scene


def setup_render(scene, samples, use_cpu):
    scene.render.engine = "CYCLES"
    cyc = scene.cycles
    if not use_cpu:
        try:
            prefs = bpy.context.preferences.addons["cycles"].preferences
            prefs.compute_device_type = "ONEAPI"
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type != "CPU"
            cyc.device = "GPU"
        except Exception as exc:  # pragma: no cover - hardware dependent
            print("GPU unavailable, using CPU:", exc)
            cyc.device = "CPU"
    cyc.samples = samples
    cyc.use_adaptive_sampling = True
    cyc.adaptive_threshold = 0.015
    cyc.use_denoising = True
    try:
        cyc.denoiser = "OPENIMAGEDENOISE"
        cyc.denoising_use_gpu = not use_cpu
    except Exception:
        pass
    cyc.max_bounces = 10
    cyc.glossy_bounces = 6
    cyc.diffuse_bounces = 3
    cyc.transmission_bounces = 6
    cyc.transparent_max_bounces = 16
    cyc.caustics_reflective = False
    cyc.caustics_refractive = False
    cyc.sample_clamp_indirect = 4.0
    cyc.blur_glossy = 0.6
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.color_mode = "RGB"
    vs = scene.view_settings
    try:
        vs.view_transform = "AgX"
        looks = [i.identifier for i in vs.bl_rna.properties["look"].enum_items]
        pick = next((l for l in looks if "Medium High" in l), None)
        if pick:
            vs.look = pick
    except Exception:
        vs.view_transform = "Filmic"
    vs.exposure = 0.0
    vs.gamma = 1.0


# --------------------------------------------------------------------------- materials

_MATS = {}


def _principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def _set(node, name, value):
    if name in node.inputs:
        node.inputs[name].default_value = value


def new_mat(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    return mat


def mat_metal(key, color, rough=0.1, aniso=0.0, radial=False):
    k = ("metal", key, tuple(color), rough, aniso, radial)
    if k in _MATS:
        return _MATS[k]
    mat = new_mat(f"metal_{key}")
    bsdf = _principled(mat)
    _set(bsdf, "Base Color", (*color, 1))
    _set(bsdf, "Metallic", 1.0)
    _set(bsdf, "Roughness", rough)
    if aniso:
        _set(bsdf, "Anisotropic", aniso)
        if radial:
            nt = mat.node_tree
            tan = nt.nodes.new("ShaderNodeTangent")
            tan.direction_type = "RADIAL"
            tan.axis = "Z"
            nt.links.new(tan.outputs["Tangent"], bsdf.inputs["Tangent"])
    _MATS[k] = mat
    return mat


def mat_paint(key, color, rough=0.45, coat=0.0, coat_rough=0.05, metallic=0.0, aniso=0.0, specular=0.5):
    k = ("paint", key, tuple(color), rough, coat, metallic, aniso)
    if k in _MATS:
        return _MATS[k]
    mat = new_mat(f"paint_{key}")
    bsdf = _principled(mat)
    _set(bsdf, "Base Color", (*color, 1))
    _set(bsdf, "Roughness", rough)
    _set(bsdf, "Metallic", metallic)
    _set(bsdf, "Specular IOR Level", specular)
    if coat:
        _set(bsdf, "Coat Weight", coat)
        _set(bsdf, "Coat Roughness", coat_rough)
    if aniso:
        _set(bsdf, "Anisotropic", aniso)
        nt = mat.node_tree
        tan = nt.nodes.new("ShaderNodeTangent")
        tan.direction_type = "RADIAL"
        tan.axis = "Z"
        nt.links.new(tan.outputs["Tangent"], bsdf.inputs["Tangent"])
    _MATS[k] = mat
    return mat


def mat_dial(spec):
    kind, color = spec["kind"], spec["color"]
    if kind == "lacquer":
        return mat_paint("dial_lacquer", color, rough=0.25, coat=1.0, coat_rough=0.015)
    if kind == "eggshell":
        return mat_paint("dial_eggshell", color, rough=0.6, coat=0.25, coat_rough=0.3)
    if kind == "sunburst":
        return mat_paint("dial_sunburst", color, rough=0.32, coat=0.6, coat_rough=0.04, metallic=0.85, aniso=0.9)
    if kind == "satin":
        return mat_paint("dial_satin", color, rough=0.42, coat=0.2, coat_rough=0.2, metallic=0.55, aniso=0.6)
    return mat_paint("dial_matte", color, rough=0.78, specular=0.35)


def mat_crystal():
    if "crystal" in _MATS:
        return _MATS["crystal"]
    mat = new_mat("crystal")
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    gl = nt.nodes.new("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = 0.015
    fr = nt.nodes.new("ShaderNodeFresnel")
    fr.inputs["IOR"].default_value = 1.52
    # Anti-reflective coating: keep reflections present but restrained.
    mr = nt.nodes.new("ShaderNodeMath")
    mr.operation = "MULTIPLY"
    mr.inputs[1].default_value = 0.5
    nt.links.new(fr.outputs["Fac"], mr.inputs[0])
    nt.links.new(mr.outputs[0], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    _MATS["crystal"] = mat
    return mat


def _uv_split(nt):
    tc = nt.nodes.new("ShaderNodeUVMap")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs[0])
    return sep


def mix_rgb(nt, fac, a, b):
    """Color mix using socket identifiers (the Mix node has several sockets named A/B)."""
    node = nt.nodes.new("ShaderNodeMix")
    node.data_type = "RGBA"
    ins = {s.identifier: s for s in node.inputs}
    nt.links.new(fac, ins["Factor_Float"])
    for key, val in (("A_Color", a), ("B_Color", b)):
        if isinstance(val, tuple):
            ins[key].default_value = val
        else:
            nt.links.new(val, ins[key])
    return next(s for s in node.outputs if s.identifier == "Result_Color")


def _math(nt, op, a, b=None, clamp=False):
    m = nt.nodes.new("ShaderNodeMath")
    m.operation = op
    m.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        else:
            nt.links.new(v, m.inputs[i])
    return m.outputs[0]


def mat_leather(key, color, stitch):
    """Leather with fine grain and edge stitching (UV: u across 0..1, v along in mm)."""
    k = ("leather", key, tuple(color), tuple(stitch))
    if k in _MATS:
        return _MATS[k]
    mat = new_mat(f"leather_{key}")
    nt = mat.node_tree
    bsdf = _principled(mat)
    _set(bsdf, "Roughness", 0.55)
    _set(bsdf, "Sheen Weight", 0.0)
    _set(bsdf, "Specular IOR Level", 0.11)
    sep = _uv_split(nt)
    u, v = sep.outputs[0], sep.outputs[1]
    # distance from the edge, in u
    edge = _math(nt, "MINIMUM", u, _math(nt, "SUBTRACT", 1.0, u))
    # thin, elongated, slightly slanted stitches (≈0.35 mm thread, 2.4 mm pitch)
    band = _math(nt, "LESS_THAN", _math(nt, "ABSOLUTE", _math(nt, "SUBTRACT", edge, 0.075)), 0.0095)
    slant = _math(nt, "ADD", v, _math(nt, "MULTIPLY", u, 6.0))
    dash = _math(nt, "LESS_THAN", _math(nt, "FRACT", _math(nt, "MULTIPLY", slant, 1 / 2.4)), 0.72)
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "top"
    stitch_mask = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", band, dash), attr.outputs["Fac"])
    nt.links.new(mix_rgb(nt, stitch_mask, (*color, 1), (*stitch, 1)), bsdf.inputs["Base Color"])
    # grain
    tex = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.2
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.6
    nt.links.new(tex.outputs["Object"], noise.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.00004
    grain = _math(nt, "ADD", noise.outputs["Fac"], _math(nt, "MULTIPLY", stitch_mask, 0.9))
    nt.links.new(grain, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    rough = _math(nt, "ADD", 0.5, _math(nt, "MULTIPLY", noise.outputs["Fac"], 0.2))
    nt.links.new(rough, bsdf.inputs["Roughness"])
    _MATS[k] = mat
    return mat


def mat_rubber(color):
    if "rubber" in _MATS:
        return _MATS["rubber"]
    mat = new_mat("rubber")
    nt = mat.node_tree
    bsdf = _principled(mat)
    _set(bsdf, "Base Color", (*color, 1))
    _set(bsdf, "Roughness", 0.62)
    _set(bsdf, "Specular IOR Level", 0.16)
    _set(bsdf, "Sheen Weight", 0.0)
    sep = _uv_split(nt)
    v = sep.outputs[1]
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "top"
    groove = _math(nt, "LESS_THAN", _math(nt, "FRACT", _math(nt, "MULTIPLY", v, 1 / 2.4)), 0.22)
    u = sep.outputs[0]
    inner = _math(nt, "LESS_THAN", _math(nt, "ABSOLUTE", _math(nt, "SUBTRACT", u, 0.5)), 0.33)
    h = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", groove, inner), attr.outputs["Fac"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.invert = True
    bump.inputs["Strength"].default_value = 0.5
    bump.inputs["Distance"].default_value = 0.00025
    nt.links.new(h, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _MATS["rubber"] = mat
    return mat


def mat_mesh_metal(color):
    """Milanese mesh: woven wires as a bump pattern over brushed steel."""
    if "mesh" in _MATS:
        return _MATS["mesh"]
    mat = new_mat("mesh_metal")
    nt = mat.node_tree
    bsdf = _principled(mat)
    _set(bsdf, "Base Color", (*color, 1))
    _set(bsdf, "Metallic", 1.0)
    _set(bsdf, "Roughness", 0.24)
    sep = _uv_split(nt)
    u, v = sep.outputs[0], sep.outputs[1]
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "width"
    x = _math(nt, "MULTIPLY", u, attr.outputs["Fac"])  # mm across
    period = 0.85

    def wires(sign):
        coord = _math(nt, "ADD", x, _math(nt, "MULTIPLY", v, sign))
        f = _math(nt, "FRACT", _math(nt, "MULTIPLY", coord, 1 / period))
        return _math(nt, "SINE", _math(nt, "MULTIPLY", f, math.pi))

    w = _math(nt, "MAXIMUM", wires(1.0), wires(-1.0))
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 0.0002
    nt.links.new(w, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    # cavities slightly darker
    dark = (color[0] * 0.35, color[1] * 0.35, color[2] * 0.35, 1)
    nt.links.new(mix_rgb(nt, w, dark, (*color, 1)), bsdf.inputs["Base Color"])
    _MATS["mesh"] = mat
    return mat


def mat_emission(key, strength, color=(1, 1, 1), gradient=False):
    mat = new_mat(f"emit_{key}")
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    if gradient:
        # Soft-edged card: bright centre falling off towards the edges (gradient reflections).
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Generated"], sep.inputs[0])
        yy = _math(nt, "SUBTRACT", sep.outputs[1], 0.5)
        fall = _math(nt, "SUBTRACT", 1.0, _math(nt, "MULTIPLY", _math(nt, "ABSOLUTE", yy), 2.0), clamp=True)
        soft = _math(nt, "POWER", fall, 1.6)
        nt.links.new(_math(nt, "MULTIPLY", soft, strength), em.inputs["Strength"])
    else:
        em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return mat


def mat_backdrop():
    mat = new_mat("backdrop")
    bsdf = _principled(mat)
    _set(bsdf, "Base Color", (0.0045, 0.0045, 0.0047, 1))
    _set(bsdf, "Roughness", 0.3)
    _set(bsdf, "Specular IOR Level", 0.42)
    return mat


# --------------------------------------------------------------------------- mesh helpers


def link(obj, parent=None, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def mesh_obj(name, verts, faces, mat=None, parent=None, smooth=True, sharp_angle=35.0, uvs=None, attrs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate(clean_customdata=False)
    if uvs is not None:
        uv_layer = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                uv_layer.data[li].uv = uvs[vi]
    if attrs:
        for aname, values in attrs.items():
            a = me.attributes.new(aname, "FLOAT", "POINT")
            a.data.foreach_set("value", [float(x) for x in values])
    if smooth:
        if hasattr(me, "shade_smooth"):
            me.shade_smooth()
        else:
            for p in me.polygons:
                p.use_smooth = True
        if sharp_angle and hasattr(me, "set_sharp_from_angle"):
            me.set_sharp_from_angle(angle=math.radians(sharp_angle))
    obj = bpy.data.objects.new(name, me)
    if mat is not None:
        me.materials.append(mat)
    link(obj, parent)
    return obj


def revolve(name, profile, mat, parent, segments=192, radial_mod=None, sharp_angle=35.0, close_axis=True):
    """Revolve a (r, z) profile around Z. radial_mod(angle, index) -> delta r."""
    n = len(profile)
    verts, faces = [], []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        ca, sa = math.cos(a), math.sin(a)
        for j, (r, z) in enumerate(profile):
            rr = r + (radial_mod(a, j) if radial_mod else 0.0)
            verts.append((rr * ca, rr * sa, z))
    for i in range(segments):
        i2 = (i + 1) % segments
        for j in range(n - 1):
            faces.append((i * n + j, i2 * n + j, i2 * n + j + 1, i * n + j + 1))
    obj = mesh_obj(name, verts, faces, mat, parent, sharp_angle=sharp_angle)
    if close_axis:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        # Profiles are authored in either direction: make normals point outwards.
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(obj.data)
        bm.free()
        if hasattr(obj.data, "shade_smooth"):
            obj.data.shade_smooth()
            obj.data.set_sharp_from_angle(angle=math.radians(sharp_angle))
    return obj


def box(name, size, mat, parent, location=(0, 0, 0), rot_z=0.0, bevel=0.0, segments=2):
    sx, sy, sz = size
    hx, hy = sx / 2, sy / 2
    v = [(-hx, -hy, 0), (hx, -hy, 0), (hx, hy, 0), (-hx, hy, 0), (-hx, -hy, sz), (hx, -hy, sz), (hx, hy, sz), (-hx, hy, sz)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = mesh_obj(name, v, f, mat, parent, smooth=bevel > 0, sharp_angle=30)
    if bevel > 0:
        bevel_mesh(obj, bevel, segments)
    obj.location = location
    obj.rotation_euler = (0, 0, rot_z)
    return obj


def bevel_mesh(obj, width, segments=2):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=width, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(obj.data)
    bm.free()
    if hasattr(obj.data, "shade_smooth"):
        obj.data.shade_smooth()
        obj.data.set_sharp_from_angle(angle=math.radians(40))


def prism(name, outline, height, mat, parent, bevel=0.0, z0=0.0):
    """Extrude a convex-ish 2D outline (CCW list of (x, y)) to a solid of given height."""
    n = len(outline)
    verts = [(x, y, z0) for x, y in outline] + [(x, y, z0 + height) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    obj = mesh_obj(name, verts, faces, mat, parent, smooth=True, sharp_angle=30)
    if bevel > 0:
        bevel_mesh(obj, bevel, 2)
    return obj


def faceted(name, left, ridge, height, mat, parent, z0=0.0):
    """Faceted hand/index: `left` goes from tail centre (x=0) along the left edge to the tip centre (x=0).
    Points on x=0 are raised by `ridge` to form a central ridge."""
    right = [(-x, y) for x, y in reversed(left[1:-1])]
    outline = left + right  # closed loop, CCW when left has negative x
    n = len(outline)
    top = []
    for x, y in outline:
        top.append((x, y, z0 + height + (ridge if abs(x) < 1e-9 else 0.0)))
    bottom = [(x, y, z0) for x, y in outline]
    verts = top + bottom
    faces = []
    k = len(left)
    tail, tip = 0, k - 1
    # left facets (fan from tail ridge), right facets mirrored
    for i in range(1, k - 1):
        faces.append((tail, i + 1, i))
    # right side indices: outline[k .. n-1] go from tip-adjacent back to tail-adjacent
    ring = list(range(k - 1, n)) + [0]
    for a, b in zip(ring[:-1], ring[1:]):
        if a != tail and b != tail:
            faces.append((tail, b, a))
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, n + i, n + j, j))
    faces.append(tuple(range(2 * n - 1, n - 1, -1)))
    obj = mesh_obj(name, verts, faces, mat, parent, smooth=False)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def place_radial(obj, angle_deg, radius, z):
    a = math.radians(angle_deg)
    obj.location = (radius * math.sin(a), radius * math.cos(a), z)
    obj.rotation_euler = (0, 0, -a)


# --------------------------------------------------------------------------- watch


def build_watch(spec, root):
    R = spec["diameter"] / 2
    H = spec["height"]
    bezel = spec["bezel"]
    bw = bezel["width"]
    case_mat = mat_metal("case", spec["case"], spec.get("case_rough", 0.085))
    case_brushed = mat_metal("case_brushed", spec["case"], max(0.2, spec.get("case_rough", 0.2)), aniso=0.7)

    z_mt = H - 2.4
    z_bt = H - 0.45
    z_d = H - (3.9 if H >= 9 else 3.35)
    r_c = R - bw - 0.03
    r_dial = R - bw - 0.75

    back = [
        (0, 0.4), (R * 0.5, 0.3), (R * 0.74, 0.05), (R * 0.80, 0.0), (R * 0.83, 0.5), (R * 0.90, 0.62),
        (R - 1.0, 0.7), (R - 0.35, 1.05), (R - 0.05, 1.6), (R, 2.0),
        (R, z_mt - 0.6), (R - 0.08, z_mt - 0.2), (R - 0.3, z_mt),
    ]
    inner = [(R - bw - 0.25, z_bt - 1.35), (R - bw - 0.55, z_d + 0.25), (R - bw - 0.72, z_d)]
    separate_bezel = bezel["kind"] in ("diver", "notched")
    if not separate_bezel:
        rw = R - 0.45
        s = bw - 0.45
        prof = back + [
            (R - 0.42, z_mt + 0.1), (rw, z_mt + 0.35), (rw - 0.02, z_bt - 0.45),
            (rw - 0.12 * s, z_bt - 0.12), (rw - 0.3 * s, z_bt), (rw - 0.75 * s, z_bt - 0.15),
            (rw - 0.92 * s, z_bt - 0.32), (R - bw, z_bt - 0.5), (R - bw, z_bt - 1.25),
        ] + inner
        revolve("case", prof, case_mat, root)
        crystal_top_edge = z_bt - 0.45
    else:
        prof = back + [(R - bw - 0.05, z_mt), (R - bw - 0.05, z_bt - 1.25)] + inner
        revolve("case", prof, case_brushed, root)
        flutes = 120

        def knurl(a, j):
            return -0.12 * (0.5 - 0.5 * math.cos(flutes * a)) if j in (2, 3) else 0.0

        ring = [
            (R - bw, z_mt + 0.05), (R + 0.15, z_mt + 0.05), (R + 0.28, z_mt + 0.3), (R + 0.28, z_bt - 0.45),
            (R + 0.12, z_bt - 0.08), (R - 0.12, z_bt), (R - 0.3, z_bt), (R - 0.38, z_bt - 0.14),
            (R - bw + 0.38, z_bt - 0.32), (R - bw + 0.2, z_bt - 0.32), (R - bw, z_bt - 0.5), (R - bw, z_mt + 0.05),
        ]
        revolve("bezel", ring, case_mat, root, segments=480, radial_mod=knurl)
        insert_col = bezel.get("insert", spec["case"])
        if bezel["kind"] == "diver":
            insert_mat = mat_paint("insert", insert_col, rough=0.18, coat=1.0, coat_rough=0.03)
        else:
            insert_mat = mat_metal("insert_brushed", spec["case"], 0.32, aniso=0.6, radial=True)
        ins = [(R - 0.42, z_bt - 0.12), (R - bw + 0.4, z_bt - 0.3), (R - bw + 0.4, z_bt - 0.36), (R - 0.42, z_bt - 0.2)]
        revolve("bezel_insert", ins, insert_mat, root, segments=256)
        mark_col = bezel.get("marks", (0.02, 0.02, 0.02))
        mark_mat = mat_paint("bezel_marks", mark_col, rough=0.4)
        r_mid = (R - 0.42 + R - bw + 0.4) / 2
        span = (R - 0.42) - (R - bw + 0.4)
        slope_z = lambda r: z_bt - 0.12 - (R - 0.42 - r) / span * 0.18  # noqa: E731
        for m in range(60):
            if m == 0:
                continue
            major = m % 5 == 0
            if bezel["kind"] == "diver" and m % 10 == 0:
                continue  # numerals instead
            length = span * (0.55 if major else 0.28)
            w = 0.42 if major else 0.16
            r0 = R - 0.42 - length / 2 - 0.15
            t = box(f"bz_tick_{m}", (w, length, 0.03), mark_mat, root)
            place_radial(t, m * 6, r0, slope_z(r0) + 0.005)
            t.rotation_euler = (math.radians(-5), 0, -math.radians(m * 6))
        # 12 o'clock triangle
        tri_mat = mat_paint("tri", spec["indices"].get("lume", (0.8, 0.8, 0.78)), rough=0.4)
        tri = prism("bz_tri", [(-1.05, span * 0.62), (1.05, span * 0.62), (0, 0)], 0.04, tri_mat, root)
        tri.location = (0, R - 0.42 - span * 0.7 - 0.1, slope_z(R - 0.42 - span * 0.45) + 0.01)
        if bezel["kind"] == "diver":
            for m in range(10, 60, 10):
                cu = bpy.data.curves.new(f"num_{m}", "FONT")
                cu.body = str(m)
                cu.size = 1.9
                cu.align_x = "CENTER"
                cu.align_y = "CENTER"
                cu.extrude = 0.015
                ob = bpy.data.objects.new(f"num_{m}", cu)
                cu.materials.append(mark_mat)
                link(ob, root)
                a = math.radians(m * 6)
                ob.location = (r_mid * math.sin(a), r_mid * math.cos(a), slope_z(r_mid) + 0.02)
                ob.rotation_euler = (0, 0, -a)
        crystal_top_edge = z_bt - 0.55

    # crystal
    z_cb = crystal_top_edge - 0.85
    dome = 0.35
    cr = [(0, crystal_top_edge + dome), (r_c * 0.55, crystal_top_edge + dome * 0.72), (r_c * 0.86, crystal_top_edge + dome * 0.28),
          (r_c - 0.25, crystal_top_edge + 0.02), (r_c, crystal_top_edge - 0.2), (r_c, z_cb), (0, z_cb)]
    crystal = revolve("crystal", cr, mat_crystal(), root, segments=192, sharp_angle=50)
    crystal.visible_shadow = False

    # dial
    dial_mat = mat_dial(spec["dial"])
    dp = [(0, z_d), (r_dial - 0.25, z_d), (r_dial, z_d - 0.06), (r_dial, z_d - 0.5), (0, z_d - 0.5)]
    revolve("dial", dp, dial_mat, root, segments=256)

    # minute track
    trk = spec.get("track")
    if trk:
        tmat = mat_paint("track", trk["color"], rough=0.45)
        r_t = r_dial - 0.95
        for m in range(60):
            hour = m % 5 == 0
            if trk["kind"] == "railway":
                length = 0.9
            else:
                length = 1.25 if hour else 0.75
            t = box(f"trk_{m}", (trk["width"] * (1.6 if hour else 1.0), length, 0.02), tmat, root)
            place_radial(t, m * 6, r_t - (length - 0.9) / 2, z_d)
        if trk["kind"] == "railway":
            for rr in (r_t - 0.45, r_t + 0.45):
                revolve(f"rail_{rr:.2f}", [(rr - 0.05, z_d + 0.02), (rr + 0.05, z_d + 0.02), (rr + 0.05, z_d), (rr - 0.05, z_d)], tmat, root, segments=256)

    # indices
    ind = spec["indices"]
    r_i = r_dial - 2.3 - ind["length"] / 2
    if trk is None:
        r_i = r_dial - 1.4 - ind["length"] / 2
    kind = ind["kind"]
    for h in range(12):
        ang = h * 30
        if kind == "printed":
            pm = mat_paint("printed", ind["color"], rough=0.5)
            ln = ind["length"] * (1.35 if h % 3 == 0 else 1.0)
            b = box(f"idx_{h}", (ind["width"] * (1.3 if h % 3 == 0 else 1.0), ln, 0.025), pm, root)
            place_radial(b, ang, r_dial - 1.3 - ln / 2, z_d)
            continue
        metal = mat_metal("index", ind["metal"], 0.08)
        if kind == "baton":
            offsets = [-0.55, 0.55] if (h == 0 and ind.get("double12")) else [0.0]
            for k, off in enumerate(offsets):
                b = box(f"idx_{h}_{k}", (ind["width"], ind["length"], 0.42), metal, root, bevel=0.07)
                a = math.radians(ang)
                b.location = (r_i * math.sin(a) + off, r_i * math.cos(a), z_d)
                b.rotation_euler = (0, 0, -a)
        elif kind == "faceted":
            offsets = [-0.75, 0.75] if (h == 0 and ind.get("double12")) else [0.0]
            w = ind["width"] * (0.8 if len(offsets) > 1 else 1.0)
            L = ind["length"]
            left = [(0, -L / 2), (-w / 2, -L / 2 + 0.12), (-w / 2, L / 2 - 0.12), (0, L / 2)]
            for k, off in enumerate(offsets):
                b = faceted(f"idx_{h}_{k}", left, 0.32, 0.22, metal, root)
                a = math.radians(ang)
                b.location = (r_i * math.sin(a) + off, r_i * math.cos(a), z_d)
                b.rotation_euler = (0, 0, -a)
        elif kind == "lume":
            lume = mat_paint("lume", ind["lume"], rough=0.55)
            w = ind["width"] * (1.5 if h == 0 else 1.0)
            L = ind["length"] * (0.75 if h in (3, 6, 9) else 1.0)
            b = box(f"idx_{h}", (w, L, 0.5), metal, root, bevel=0.08)
            place_radial(b, ang, r_i, z_d)
            li = box(f"idx_l_{h}", (w - 0.45, L - 0.45, 0.52), lume, root)
            place_radial(li, ang, r_i, z_d)

    # hands
    hands = spec["hands"]
    hs = hands.get("scale", 1.0)
    if hands.get("painted"):
        hmat = mat_paint("hand_paint", hands["metal"], rough=0.35, coat=0.3)
    else:
        hmat = mat_metal("hand", hands["metal"], 0.07)
    lume_mat = mat_paint("hand_lume", hands.get("lume", (0.8, 0.8, 0.8)), rough=0.5)
    L_h, L_m = r_dial * 0.58 * hs, r_dial * 0.86 * hs
    z_h, z_m = z_d + 0.75, z_d + 1.05
    hour_ang = (10 + 9 / 60) * 30
    min_ang = 9.6 * 6 + 0.0  # ≈ 10:10
    min_ang = 58.0

    def make_hand(name, L, w, z):
        k = hands["kind"]
        if k == "dauphine":
            left = [(0, -L * 0.14), (-w * 0.3, -L * 0.14), (-w / 2, L * 0.08), (0, L)]
            return faceted(name, left, 0.18, 0.12, hmat, root, z0=z)
        if k == "leaf":
            pts = []
            steps = 14
            for i in range(steps + 1):
                t = i / steps
                y = -L * 0.12 + t * (L * 1.12)
                hw = (w / 2) * math.sin(math.pi * t) ** 0.9 + 0.12 * (1 - t)
                pts.append((-hw, y))
            right = [(-x, y) for x, y in reversed(pts)]
            outline = list(reversed(pts + right))
            return prism(name, outline, 0.16, hmat, root, bevel=0.04, z0=z)
        if k == "sword":
            outline = [(-w / 2, -L * 0.1), (w / 2, -L * 0.1), (w / 2, L * 0.78), (0, L), (-w / 2, L * 0.78)]
            ob = prism(name, outline, 0.2, hmat, root, bevel=0.03, z0=z)
            iw = w / 2 - 0.32
            inner_o = [(-iw, L * 0.16), (iw, L * 0.16), (iw, L * 0.76), (0, L * 0.93), (-iw, L * 0.76)]
            prism(name + "_lume", inner_o, 0.22, lume_mat, ob, z0=z)
            return ob
        # stick
        outline = [(-w / 2, -L * 0.12), (w / 2, -L * 0.12), (w * 0.32, L), (-w * 0.32, L)]
        return prism(name, outline, 0.16, hmat, root, bevel=0.03, z0=z)

    widths = {"dauphine": (2.2, 1.9), "leaf": (2.1, 1.8), "sword": (2.6, 2.2), "stick": (1.1, 0.9)}
    wh, wm = widths[hands["kind"]]
    hour = make_hand("hand_hour", L_h, wh, z_h)
    hour.rotation_euler = (0, 0, -math.radians(hour_ang))
    minute = make_hand("hand_minute", L_m, wm, z_m)
    minute.rotation_euler = (0, 0, -math.radians(min_ang))

    sec = spec.get("seconds")
    if sec:
        smat = mat_paint("sec_paint", sec["metal"], rough=0.35) if sec.get("painted") else mat_metal("sec", sec["metal"], 0.08)
        L_s = r_dial * 0.93
        z_s = z_d + 1.32
        outline = [(-0.09, -L_s * 0.24), (0.09, -L_s * 0.24), (0.06, L_s), (-0.06, L_s)]
        s = prism("hand_sec", outline, 0.08, smat, root, z0=z_s)
        cw = revolve("sec_cw", [(0, 0.2), (0.45, 0.17), (0.75, 0.07), (0.75, 0.0), (0, 0.0)], smat, s, segments=48, sharp_angle=60)
        cw.location = (0, -L_s * 0.2, z_s)
        if sec.get("lume"):
            lm = revolve("sec_lume", [(0, 0.1), (0.42, 0.1), (0.42, 0.0), (0, 0.0)], lume_mat, s, segments=48)
            lm.location = (0, L_s * 0.72, z_s + 0.04)
        s.rotation_euler = (0, 0, -math.radians(222))
        cap_z = z_s + 0.08
    else:
        cap_z = z_m + 0.16
    cap = revolve("cap", [(0, cap_z + 0.28), (0.55, cap_z + 0.26), (0.85, cap_z + 0.12), (0.85, z_h - 0.2), (0, z_h - 0.2)],
                  mat_metal("cap", hands["metal"] if not hands.get("painted") else spec["case"], 0.08), root, segments=64)

    # crown at 3 o'clock (+X)
    zc = z_mt * 0.52
    flute_idx = {4, 5, 6}

    def flute(a, j):
        return -0.13 * (0.5 - 0.5 * math.cos(30 * a)) if j in flute_idx else 0.0

    big = bezel["kind"] in ("diver", "notched")
    cr_r = 3.1 if big else 2.5
    cr_len = 3.3 if big else 2.7
    crown_prof = [(0, 0), (1.25, 0), (1.25, 0.9), (cr_r - 0.15, 1.0), (cr_r, 1.25), (cr_r, 1.4), (cr_r, 1.0 + cr_len - 0.35),
                  (cr_r - 0.25, 1.0 + cr_len), (0, 1.0 + cr_len)]
    crown = revolve("crown", crown_prof, case_mat, root, segments=240, radial_mod=flute, sharp_angle=60)
    crown.rotation_euler = (0, math.radians(90), 0)
    crown.location = (R - 0.6, 0, zc)

    # lugs
    strap = spec["strap"]
    W = strap["width"]
    lw = 3.3 if big else 2.9
    lug_len = 5.8 if big else 5.0
    for side in (1, -1):
        for sx in (1, -1):
            x = sx * (W / 2 + lw / 2 + 0.05)
            lug = build_lug(f"lug_{side}_{sx}", R, lug_len, lw, z_mt, case_mat, root, side)
            lug.location = (x, 0, 0)

    # strap / bracelet
    attach_y = R + lug_len - 1.6
    attach_z = z_mt - 3.4 if big else z_mt - 3.0
    build_strap(strap, root, attach_y, attach_z, spec)
    return {"dial_z": z_d, "R": R, "H": H}


def build_lug(name, R, lug_len, lw, z_mt, mat, root, side):
    """Curved, rounded lug: vertical rounded-rect sections swept from inside the case outwards,
    dropping towards the tip so reflections roll off like on a polished lug."""
    y0, y1 = R - 3.5, R + lug_len
    n = 22
    verts, faces = [], []
    ring = None
    for i in range(n + 1):
        t = i / n
        y = y0 + (y1 - y0) * t
        top = z_mt - 0.2 - 1.9 * t ** 1.7
        bottom = 1.3 + (max(1.1, z_mt - 4.5) - 1.3) * t
        # rounded tip: shrink the last sections
        end = max(0.0, (t - 0.9) / 0.1)
        shrink = 1 - 0.35 * end ** 2
        hw = lw / 2 * (1 - 0.1 * t) * shrink
        th = (top - bottom) * (1 - 0.25 * end ** 2)
        mid = (top + bottom) / 2 + (top - bottom) * 0.1 * end ** 2
        sec = strap_section(hw, th, min(0.75, th * 0.45, hw * 0.9), n_top=6)
        ring = len(sec)
        for (sx_, nn, _top) in sec:
            verts.append((sx_, side * y, mid - th / 2 + nn))
    for i in range(n):
        for j in range(ring):
            j2 = (j + 1) % ring
            a, b, c, d = i * ring + j, i * ring + j2, (i + 1) * ring + j2, (i + 1) * ring + j
            faces.append((a, b, c, d))
    faces.append(tuple(range(ring)))
    faces.append(tuple(range(n * ring + ring - 1, n * ring - 1, -1)))
    obj = mesh_obj(name, verts, faces, mat, root, smooth=True, sharp_angle=80)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


# --------------------------------------------------------------------------- strap


def loop_path(attach_y, attach_z, Ay=37.0, Az=25.0, n_exp=2.6, samples=360):
    """Superellipse loop in the YZ plane (model space). Returns list of (y, z, ny, nz, s) from top
    attachment around the back to bottom attachment, plus the loop centre."""

    def P(t):
        s, c = math.sin(t), math.cos(t)
        y = Ay * math.copysign(abs(s) ** (2 / n_exp), s)
        z = Az * math.copysign(abs(c) ** (2 / n_exp), c)
        return y, z

    # find t0 where y = attach_y on the front-top quadrant
    lo, hi = 0.0, math.pi / 2
    for _ in range(60):
        mid = (lo + hi) / 2
        if P(mid)[0] < attach_y:
            lo = mid
        else:
            hi = mid
    t0 = (lo + hi) / 2
    cz = P(t0)[1] - attach_z  # loop centre at z = -cz
    t_start = max(0.02, t0 - 0.16)
    pts = []
    for i in range(samples + 1):
        t = t_start + (2 * math.pi - 2 * t_start) * i / samples
        y, z = P(t)
        pts.append((y, z - cz))
    out = []
    s_acc = 0.0
    for i, (y, z) in enumerate(pts):
        if i > 0:
            s_acc += math.dist(pts[i - 1], (y, z))
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        ty, tz = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(ty, tz) or 1.0
        ty, tz = ty / ln, tz / ln
        ny, nz = tz, -ty
        if ny * y + nz * (z + cz) < 0:
            ny, nz = -ny, -nz
        out.append((y, z, ny, nz, s_acc, ty, tz))
    return out, -cz


def strap_section(hw, T, rc, n_top=10, dome=0.0):
    """Rounded-rectangle cross section: list of (x, n, is_top). n = 0 inner surface, T outer.
    `dome` raises the centre of the outer face (padded leather)."""
    pts = []
    rc = min(rc, T / 2 - 1e-3, hw - 1e-3)
    for i in range(n_top + 1):
        x = -hw + rc + (2 * hw - 2 * rc) * i / n_top
        u = (x / (hw - rc)) if hw > rc else 0.0
        pts.append((x, T + dome * (1 - u * u), 1.0))
    for k in range(1, 5):
        a = math.pi / 2 - (math.pi / 2) * k / 4
        pts.append((hw - rc + rc * math.cos(a), T - rc + rc * math.sin(a), 1.0 if k < 2 else 0.0))
    for k in range(1, 5):
        a = -(math.pi / 2) * k / 4
        pts.append((hw - rc + rc * math.cos(a), rc + rc * math.sin(a), 0.0))
    for i in range(1, n_top):
        x = hw - rc - (2 * hw - 2 * rc) * i / n_top
        pts.append((x, 0.0, 0.0))
    for k in range(0, 5):
        a = -math.pi / 2 - (math.pi / 2) * k / 4
        pts.append((-hw + rc + rc * math.cos(a), rc + rc * math.sin(a), 0.0))
    for k in range(1, 4):
        a = math.pi - (math.pi / 2) * k / 4
        pts.append((-hw + rc + rc * math.cos(a), T - rc + rc * math.sin(a), 1.0 if k > 2 else 0.0))
    return pts


def build_ribbon(name, path, width_fn, T, mat, root, rc=1.0, uv_width=False, dome=0.0):
    verts, faces, uvs, top, widths = [], [], [], [], []
    sec0 = strap_section(width_fn(0.0) / 2, T, rc, dome=dome)
    m = len(sec0)
    total = path[-1][4]
    for i, (y, z, ny, nz, s, ty, tz) in enumerate(path):
        w = width_fn(s / total)
        sec = strap_section(w / 2, T, rc, dome=dome)
        for (x, n, is_top) in sec:
            verts.append((x, y + ny * n, z + nz * n))
            uvs.append(((x + w / 2) / w, s))
            top.append(is_top)
            widths.append(w)
    rows = len(path)
    for i in range(rows - 1):
        for j in range(m):
            j2 = (j + 1) % m
            a, b, c, d = i * m + j, i * m + j2, (i + 1) * m + j2, (i + 1) * m + j
            faces.append((a, d, c, b))
    faces.append(tuple(range(m)))
    faces.append(tuple(range((rows - 1) * m + m - 1, (rows - 1) * m - 1, -1)))
    attrs = {"top": top}
    if uv_width:
        attrs["width"] = widths
    obj = mesh_obj(name, verts, faces, mat, root, smooth=True, sharp_angle=70, uvs=uvs, attrs=attrs)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def build_strap(strap, root, attach_y, attach_z, spec):
    kind = strap["kind"]
    W = strap["width"]
    path, _cz = loop_path(attach_y, attach_z)

    def taper(f):
        # f: 0 → 1 along the strap; narrowest at the back (f = 0.5)
        d = 1 - abs(f - 0.5) * 2
        return W * (1 - 0.14 * d)

    if kind == "leather":
        build_ribbon("strap", path, taper, 2.9, mat_leather("strap", strap["color"], strap["stitch"]), root, rc=1.1, dome=0.55)
    elif kind == "rubber":
        build_ribbon("strap", path, taper, 3.6, mat_rubber(strap["color"]), root, rc=1.5, dome=0.5)
    elif kind == "mesh":
        build_ribbon("strap", path, lambda f: W, 2.3, mat_mesh_metal(strap["metal"]), root, rc=0.9, uv_width=True)
    elif kind == "bracelet":
        build_bracelet(strap, path, root)


def build_bracelet(strap, path, root):
    W = strap["width"]
    pitch = strap["pitch"]
    pieces = strap["pieces"]
    T = 3.2
    gap = 0.12
    polished = mat_metal("brace_pol", strap["metal"], 0.12)
    brushed = mat_metal("brace_br", strap["metal"], 0.36, aniso=0.35)
    if pieces == 3:
        fr = strap.get("fractions", [0.3, 0.4, 0.3])
        mats = [brushed, polished, brushed]
        lift = [0.0, 0.18, 0.0]
    else:
        fr = [0.2, 0.15, 0.3, 0.15, 0.2]
        mats = [brushed, polished, brushed, polished, brushed]
        lift = [0.0, 0.12, 0.05, 0.12, 0.0]
    templates = []
    for k, f in enumerate(fr):
        wpc = W * f - 0.1
        L = pitch - gap
        th = T + lift[k]
        dome = 0.75 if mats[k] is polished else 0.5
        sec = strap_section(wpc / 2, th - dome, min(0.9, wpc * 0.32), n_top=10, dome=dome)
        m = len(sec)
        verts, faces = [], []
        rows = 8
        for r_i in range(rows + 1):
            t = r_i / rows
            yy = -L / 2 + L * t
            # round the link ends slightly (shorter on the top surface)
            e = abs(t - 0.5) * 2
            sink = 0.35 * max(0.0, (e - 0.75) / 0.25) ** 2
            for (x, nn, _tp) in sec:
                verts.append((x, yy, max(0.0, nn - sink * (nn / th))))
        for r_i in range(rows):
            for j in range(m):
                j2 = (j + 1) % m
                faces.append((r_i * m + j, r_i * m + j2, (r_i + 1) * m + j2, (r_i + 1) * m + j))
        faces.append(tuple(range(m)))
        faces.append(tuple(range(rows * m + m - 1, rows * m - 1, -1)))
        me = bpy.data.meshes.new(f"link_t{k}")
        me.from_pydata(verts, [], faces)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        if hasattr(me, "shade_smooth"):
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(70))
        me.materials.append(mats[k])
        templates.append(me)
    # dark inner band so the gaps between links never show the far side of the loop
    build_ribbon("bracelet_core", [(y, z, ny, nz, s_, ty, tz) for (y, z, ny, nz, s_, ty, tz) in path],
                 lambda f_: W - 1.2, 1.1, mat_metal("core", (0.05, 0.05, 0.05), 0.5), root, rc=0.4)
    total = path[-1][4]
    s_vals = [s for *_, s, _, _ in path]
    count = int(total // pitch)
    offset = (total - count * pitch) / 2
    xs = []
    acc = -W / 2
    for f in fr:
        xs.append(acc + W * f / 2)
        acc += W * f
    for i in range(count):
        s_target = offset + (i + 0.5) * pitch
        # locate on path
        j = next((k for k, s in enumerate(s_vals) if s >= s_target), len(s_vals) - 1)
        y, z, ny, nz, s, ty, tz = path[j]
        # alternate offset on 5-piece to look like a brick pattern
        sx = 1.0 if (ty * nz - tz * ny) > 0 else -1.0  # keep the basis right-handed
        mat_basis = Matrix(((sx, 0, 0), (0, ty, ny), (0, tz, nz)))
        for k, me in enumerate(templates):
            ob = bpy.data.objects.new(f"link_{i}_{k}", me)
            link(ob, root)
            m4 = mat_basis.to_4x4()
            m4.translation = Vector((xs[k], y, z))
            ob.matrix_basis = m4


# --------------------------------------------------------------------------- studio


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def area_light(name, loc, target, size, size_y, energy, color=(1, 1, 1), spread=180):
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE"
    ld.size = size
    ld.size_y = size_y
    ld.energy = energy
    ld.color = color
    try:
        ld.spread = math.radians(spread)
    except Exception:
        pass
    ob = bpy.data.objects.new(name, ld)
    link(ob)
    ob.location = loc
    look_at(ob, target)
    ob.visible_camera = False
    return ob


def card(name, loc, target, sx, sy, strength, gradient=True, color=(1, 1, 1)):
    v = [(-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (sx / 2, sy / 2, 0), (-sx / 2, sy / 2, 0)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new(name, me)
    me.materials.append(mat_emission(name, strength, color, gradient))
    link(ob)
    ob.location = loc
    direction = Vector(target) - Vector(loc)
    ob.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    ob.visible_camera = False
    ob.visible_shadow = False
    ob.visible_diffuse = False
    return ob


LIGHT_SCALE = 1.0


def build_studio(scene, glow_center=(0.0, 0.32, 0.0)):
    world = bpy.data.worlds.new("studio")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.004, 0.004, 0.0045, 1)
    bg.inputs["Strength"].default_value = 1.0

    # Seamless sweep: floor + curved cove + back wall.
    verts, faces = [], []
    width = 3.0
    prof = []
    floor_z = -0.0395
    for i in range(12):
        prof.append((-1.2 + i * 0.12, floor_z))
    cove_r = 0.35
    cy = 0.2
    for k in range(1, 17):
        a = -math.pi / 2 + (math.pi / 2) * k / 16
        prof.append((cy + cove_r * math.cos(a), floor_z + cove_r + cove_r * math.sin(a)))
    for k in range(1, 6):
        prof.append((cy + cove_r, floor_z + cove_r + k * 0.4))
    for i, (y, z) in enumerate(prof):
        verts.append((-width / 2, y, z))
        verts.append((width / 2, y, z))
    for i in range(len(prof) - 1):
        a = i * 2
        faces.append((a, a + 1, a + 3, a + 2))
    sweep = mesh_obj("sweep", verts, faces, mat_backdrop(), None, smooth=True, sharp_angle=0)

    warm = (1.0, 0.93, 0.84)
    cool = (0.86, 0.92, 1.0)
    tgt = (0, 0, 0)
    k = LIGHT_SCALE
    # Key: large soft box, high front-left.
    area_light("key", (-0.32, -0.42, 0.42), tgt, 0.55, 0.35, 7.5 * k, color=(1.0, 0.97, 0.93))
    # Fill: very soft, low right.
    area_light("fill", (0.55, -0.35, 0.05), tgt, 0.6, 0.6, 0.7 * k, color=cool)
    # Rim strips: edge definition on the case and strap.
    area_light("rim_l", (-0.30, 0.18, 0.12), (0, 0, 0.0), 0.06, 0.55, 3.2 * k, color=warm)
    area_light("rim_r", (0.30, 0.20, 0.10), (0, 0, 0.0), 0.06, 0.55, 3.6 * k, color=cool)
    # Top: gentle overhead.
    area_light("top", (0.0, 0.0, 0.55), tgt, 0.5, 0.3, 1.1 * k)
    # Backdrop glow: soft halo behind the product.
    area_light("glow", (0.0, -0.05, 0.15), glow_center, 0.25, 0.25, 0.55 * k, color=(1.0, 0.94, 0.86), spread=50)
    # Reflection cards (only seen in reflections): gradient strips for polished metal.
    card("card_front", (0.0, -0.30, 0.22), tgt, 0.55, 0.12, 0.9 * k)
    card("card_left", (-0.26, -0.12, 0.05), tgt, 0.08, 0.45, 1.1 * k)
    card("card_right", (0.27, -0.10, 0.02), tgt, 0.08, 0.45, 0.8 * k)
    return sweep


# --------------------------------------------------------------------------- shots


def make_camera(scene):
    cd = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cd)
    link(cam)
    scene.camera = cam
    cd.sensor_fit = "VERTICAL"
    cd.sensor_height = 24.0
    cd.clip_start = 0.01
    cd.clip_end = 20
    return cam


def set_shot(scene, cam, root, focus, shot, info):
    cd = cam.data
    cd.dof.use_dof = False
    cd.shift_x = 0.0
    cd.shift_y = 0.0
    root.rotation_euler = (math.radians(90), 0, 0)
    if shot == "front":
        cd.lens = 100
        root.rotation_euler = (math.radians(90), 0, 0)
        cam.location = (0.0, -0.395, 0.026)
        look_at(cam, (0.0, 0.0, -0.0045))
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = 11
    elif shot == "three_quarter":
        cd.lens = 100
        root.rotation_euler = (math.radians(90), 0, math.radians(-34))
        cam.location = (0.03, -0.40, 0.125)
        look_at(cam, (0.002, 0.0, -0.006))
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = 8
    elif shot == "detail":
        cd.lens = 100
        root.rotation_euler = (math.radians(90), 0, math.radians(-16))
        cam.location = (-0.062, -0.175, 0.068)
        look_at(cam, (0.003, 0.0, 0.002))
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = 4.0
    elif shot == "turntable":
        # 360° sequence: same studio and lens family, camera pulled back so the widest
        # silhouette (strap loop seen from the side) fits the 4:5 frame at every angle.
        # A slightly higher eye line than "front" reads the rotation in depth.
        cd.lens = 100
        cam.location = (0.0, -0.50, 0.085)
        look_at(cam, (0.0, 0.0, -0.006))
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = 16
    elif shot == "hero_desktop":
        # Frontal perspective with lens shift: the watch sits in the right third,
        # leaving the left side dark for the headline.
        cd.lens = 70
        root.rotation_euler = (math.radians(90), 0, math.radians(-24))
        cam.location = (0.0, -0.36, 0.024)
        look_at(cam, (0.0, 0.0, -0.002))
        cd.shift_x = -0.24
        cd.shift_y = 0.0
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = 5.6
    elif shot == "hero_mobile":
        cd.lens = 70
        root.rotation_euler = (math.radians(90), 0, math.radians(-20))
        cam.location = (0.0, -0.47, 0.024)
        look_at(cam, (0.0, 0.0, -0.002))
        cd.shift_x = 0.0
        cd.shift_y = 0.17
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = 6.3
    bpy.context.view_layer.update()
    cd.dof.focus_object = focus


SHOT_SIZE = {
    "front": (1600, 2000),
    "three_quarter": (1600, 2000),
    "detail": (1600, 2000),
    "hero_desktop": (2400, 1200),
    "hero_mobile": (1080, 1440),
    "turntable": (960, 1200),
}


def render_turntable(scene, cam, root, focus, info, args):
    """The watch turns on a virtual turntable (world Z axis) under the fixed light rig, so
    shadows and reflections stay physically consistent from frame to frame. Frame i is
    rotated by i * 360/N degrees counter-clockwise seen from above: increasing the index
    moves the dial towards the right of the frame."""
    n = args.turntable
    w, h = SHOT_SIZE["turntable"]
    scene.render.resolution_x = int(w * args.scale)
    scene.render.resolution_y = int(h * args.scale)
    scene.render.resolution_percentage = 100
    set_shot(scene, cam, root, focus, "turntable", info)
    wanted = [int(x) for x in args.frames.split(",") if x.strip()] if args.frames else range(n)
    for i in wanted:
        path = os.path.join(os.path.abspath(args.out), f"tt_{i:03d}.png")
        if args.resume and os.path.exists(path) and os.path.getsize(path) > 0:
            continue  # already rendered by an interrupted run
        root.rotation_euler = (math.radians(90), 0, math.radians(i * 360.0 / n))
        bpy.context.view_layer.update()
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print("RENDERED", scene.render.filepath)


def main():
    args = parse_args()
    scene = reset_scene()
    setup_render(scene, args.samples, args.cpu)
    global LIGHT_SCALE
    LIGHT_SCALE = args.light
    os.makedirs(args.out, exist_ok=True)

    slug = "ebano" if args.hero else args.slug
    spec = PRODUCTS[slug]
    root = bpy.data.objects.new("watch", None)
    link(root)
    root.scale = (0.001, 0.001, 0.001)
    info = build_watch(spec, root)
    root.rotation_euler = (math.radians(90), 0, 0)

    focus = bpy.data.objects.new("focus", None)
    link(focus, root)
    focus.location = (0, 0, info["dial_z"] + 1.0)

    build_studio(scene)
    cam = make_camera(scene)

    if args.turntable:
        render_turntable(scene, cam, root, focus, info, args)
        return

    shots = ["hero_desktop", "hero_mobile"] if args.hero else [s.strip() for s in args.shots.split(",") if s.strip()]
    for shot in shots:
        w, h = SHOT_SIZE[shot]
        scene.render.resolution_x = int(w * args.scale)
        scene.render.resolution_y = int(h * args.scale)
        scene.render.resolution_percentage = 100
        if shot.startswith("hero"):
            cam.data.sensor_fit = "VERTICAL"
        set_shot(scene, cam, root, focus, shot, info)
        scene.render.filepath = os.path.join(os.path.abspath(args.out), f"{shot}.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED", scene.render.filepath)


if __name__ == "__main__":
    main()
