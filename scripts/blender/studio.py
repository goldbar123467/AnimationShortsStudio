"""
Blender for the Studio: the helpers a model's script uses (scripts/model.ts runs it in Blender's Python module, bpy).

A model's script builds its scene with bpy and these helpers, then calls `export()`: every visible mesh in the scene,
its modifiers applied, is written as triangles grouped by material color, in the Studio's axes (y up, the front toward
+z), to a JSON file that src/shorts/models.ts turns into a three.js group without loading anything at run time.

    import studio as s
    s.reset()
    gold = s.mat("gold", "#e8b84a")
    bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=0.1)
    s.give(bpy.context.object, gold)
    s.export()            # beside the script, as <name>.json
    s.look()              # with --look, a picture of it to check: out/models/<name>.png

Colors are the Studio's (sRGB hex), kept on each material as it was given, so the model looks as its script says.
"""

import json
import math
import os
import sys

import bpy
from mathutils import Vector

SCRIPT = os.path.abspath(sys.argv[0]) if sys.argv and sys.argv[0].endswith(".py") else ""


def reset():
    """An empty scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _linear(hex_color):
    h = hex_color.lstrip("#")
    rgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]


def mat(name, color, emit=0.0, alpha=1.0, rough=0.7, metal=0.0):
    """A material: its color (hex), how much it glows (0 none, 1 its own color at full), how opaque."""
    m = bpy.data.materials.new(name)
    rgb = _linear(color)
    m.diffuse_color = (*rgb, alpha)
    try:
        m.use_nodes = True
    except AttributeError:
        pass
    nodes = m.node_tree.nodes if m.node_tree else None
    bsdf = nodes.get("Principled BSDF") if nodes else None
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if emit:
            bsdf.inputs["Emission Color"].default_value = (*rgb, 1)
            bsdf.inputs["Emission Strength"].default_value = emit * 4
        if alpha < 1:
            bsdf.inputs["Alpha"].default_value = alpha
    m["studio"] = {"color": color, "emit": emit, "alpha": alpha}
    return m


def give(ob, *materials):
    """Put materials on an object (the first on every face unless its faces already say which)."""
    # clearing the list sets every face back to the first: keep what they said
    polys = ob.data.polygons
    which = [0] * len(polys)
    polys.foreach_get("material_index", which)
    ob.data.materials.clear()
    for m in materials:
        ob.data.materials.append(m)
    polys.foreach_set("material_index", which)
    return ob


def bevel(ob, width=0.04, segments=1):
    """Soften an object's edges (applied at export): a flat-shaded edge then catches the light like a real one."""
    mod = ob.modifiers.new("bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    return ob


def box(x, y, z, w, d, h, m, soft=0.0, rot=None):
    """A box w (x) by d (y) by h (z), its bottom at z, in material m; `soft` bevels its edges that wide."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2))
    ob = bpy.context.object
    ob.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    if rot:
        ob.rotation_euler = rot
    if soft:
        bevel(ob, min(soft, w / 3, d / 3, h / 3))
    return give(ob, m)


def cyl(x, y, z, r, h, m, verts=12, r2=None):
    """An upright cylinder (or a cone to radius r2 at its top), its bottom at z."""
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=(x, y, z + h / 2))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=(x, y, z + h / 2))
    return give(bpy.context.object, m)


def solid(name, verts, faces, m):
    """A mesh from its corners and faces, its faces turned to face out."""
    import bmesh

    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return give(ob, m)


def gable(x0, x1, y0, y1, z, h, m):
    """A gable roof's solid: its ridge along x over the middle of y, h above z (the eaves)."""
    ym = (y0 + y1) / 2
    v = [(x0, y0, z), (x0, y1, z), (x0, ym, z + h), (x1, y0, z), (x1, y1, z), (x1, ym, z + h)]
    return solid("gable", v, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], m)


def hip(x0, x1, y0, y1, z, h, m, ridge=0.4):
    """A hip roof's solid: sloping on all four sides up to a short ridge along x (`ridge`, a share of the width)."""
    xm = (x0 + x1) / 2
    ym = (y0 + y1) / 2
    half = (x1 - x0) * ridge / 2
    v = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), (xm - half, ym, z + h), (xm + half, ym, z + h)]
    return solid("hip", v, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (0, 3, 2, 1)], m)


def smooth(ob, on=True):
    """Export this object with smooth normals (round things) instead of the Studio's faceted look."""
    ob["studio_smooth"] = on
    for p in ob.data.polygons:
        p.use_smooth = on
    return ob


def _key(ob, i):
    slots = ob.material_slots
    m = slots[i].material if slots and i < len(slots) else None
    s = m.get("studio") if m else None
    if s:
        return (s["color"], round(float(s["emit"]), 3), round(float(s["alpha"]), 3))
    return ("#9aa0a8", 0.0, 1.0)


def export(path=None):
    """Write the scene's visible meshes as the Studio's model JSON (default: beside the script, its name .json)."""
    if path is None:
        path = os.path.splitext(SCRIPT)[0] + ".json"
    deps = bpy.context.evaluated_depsgraph_get()
    parts = {}
    tris = 0
    for ob in bpy.context.scene.objects:
        if ob.type != "MESH" or ob.hide_render or ob.hide_get():
            continue
        ev = ob.evaluated_get(deps)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        mw = ob.matrix_world
        nm = mw.to_3x3().inverted().transposed()
        round_ = bool(ob.get("studio_smooth"))
        corner = me.corner_normals if round_ else None
        for tri in me.loop_triangles:
            part = parts.setdefault(_key(ob, tri.material_index), {"p": [], "n": []})
            face_n = (nm @ tri.normal).normalized()
            for v, loop in zip(tri.vertices, tri.loops):
                co = mw @ me.vertices[v].co
                n = (nm @ corner[loop].vector).normalized() if round_ else face_n
                # Blender is z up with its front toward -y; the Studio is y up with its front toward +z
                part["p"] += [round(co.x, 4), round(co.z, 4), round(-co.y, 4)]
                part["n"] += [round(n.x, 3), round(n.z, 3), round(-n.y, 3)]
            tris += 1
        ev.to_mesh_clear()
    out = {"parts": [{"color": c, "emissive": e, "opacity": a, "p": d["p"], "n": d["n"]} for (c, e, a), d in parts.items()]}
    with open(path, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"{os.path.relpath(path)} · {tris} triangles, {len(parts)} colors")
    return path


def bounds():
    """The visible meshes' box in Blender's axes: (min, max)."""
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for ob in bpy.context.scene.objects:
        if ob.type != "MESH" or ob.hide_render:
            continue
        for c in ob.bound_box:
            w = ob.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    return lo, hi


def look(path=None, size=640, turn=-0.6, tilt=0.35, always=False):
    """
    A picture of the model from its front-right, a little above (Cycles, on the processor), to check it by eye: only
    when `npm run model` was given --look, unless `always`.
    """
    if os.environ.get("STUDIO_LOOK") != "1" and not always:
        return None
    if path is None:
        name = os.path.splitext(os.path.basename(SCRIPT))[0] or "model"
        os.makedirs("out/models", exist_ok=True)
        path = f"out/models/{name}.png"
    lo, hi = bounds()
    mid = (lo + hi) / 2
    r = max((hi - lo).length / 2, 0.1)
    scene = bpy.context.scene
    cam = bpy.data.objects.new("look", bpy.data.cameras.new("look"))
    scene.collection.objects.link(cam)
    d = r * 3.2
    # the Studio's front is Blender's -y: look from there, turned and tilted
    cam.location = mid + Vector((math.sin(turn) * math.cos(tilt) * d, -math.cos(turn) * math.cos(tilt) * d, math.sin(tilt) * d))
    cam.rotation_euler = (mid - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 50
    scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (0.7, 0.2, -0.6)
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new("sky")
    world.color = (0.55, 0.62, 0.72)
    scene.world = world
    if world.node_tree and world.node_tree.nodes.get("Background"):
        world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.55, 0.62, 0.72, 1)
        world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.8
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
    # leave the scene as the export found it
    bpy.data.objects.remove(cam)
    bpy.data.objects.remove(sun)
    print(f"{path} · a look at it")
    return path
