"""Export the delivered dormitory .blend into a web-ready GLB for /room.

Run:
  blender -b D:/项目/建模/dormitory_3d/deliverables/dormitory.blend -P scripts/blender/export_dorm_glb.py

The source file stays untouched (this script never saves the .blend). It:
  * flattens procedural node materials into representative flat PBR colours (glTF cannot carry Blender's noise/ramp graphs);
  * groups the interactive props under the node names the web scene binds to:
    Interactive_Lamp / Interactive_Notebook / Interactive_Plant / Interactive_Drawer /
    Interactive_Window / Interactive_Bookshelf, plus Ceiling_Group;
  * exports only meshes + empties (no cameras / lights), Y-up, with Draco compression.
"""
import bpy, json, os, sys, time, math
from collections import deque

OUT = os.environ.get("ROOM_GLB_OUT", r"D:\项目\room\public\models\dorm.glb")
REPORT = os.environ.get("ROOM_GLB_REPORT", r"D:\项目\room\.tmp\export_report.json")
USE_DRACO = os.environ.get("ROOM_GLB_DRACO", "1") != "0"

t0 = time.time()

# ----------------------------------------------------------------------------- colours
def lin2srgb(c):
    c = max(0.0, min(1.0, c))
    return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055

def hexcol(rgb):
    return "#%02x%02x%02x" % tuple(int(round(lin2srgb(c) * 255)) for c in rgb[:3])

def avg_stops(ramp):
    stops = ramp.color_ramp.elements
    cols = [tuple(e.color)[:3] for e in stops]
    return tuple(sum(c[i] for c in cols) / len(cols) for i in range(3))

def representative_color(mat, bsdf):
    sock = bsdf.inputs.get("Base Color")
    if sock is None:
        return (0.8, 0.8, 0.8), "none"
    # The DECOR_* library stores an authored viewport colour on every material.
    if mat.name.startswith("DECOR_"):
        v = mat.diffuse_color
        return (v[0], v[1], v[2]), "viewport"
    if not sock.is_linked:
        v = sock.default_value
        return (v[0], v[1], v[2]), "direct"
    seen, q = set(), deque([l.from_node for l in sock.links])
    ramps, mixes = [], []
    while q:
        n = q.popleft()
        if n.name in seen:
            continue
        seen.add(n.name)
        if n.bl_idname == "ShaderNodeValToRGB":
            ramps.append(avg_stops(n))
        elif n.bl_idname in ("ShaderNodeMixRGB", "ShaderNodeMix"):
            for inp in n.inputs:
                if inp.type == 'RGBA' and not inp.is_linked:
                    v = inp.default_value
                    mixes.append((v[0], v[1], v[2]))
        for inp in n.inputs:
            for l in inp.links:
                q.append(l.from_node)
    pool = ramps * 3 + mixes
    if pool:
        return tuple(sum(c[i] for c in pool) / len(pool) for i in range(3)), "nodes"
    v = sock.default_value
    return (v[0], v[1], v[2]), "default"

palette = {}
for m in bpy.data.materials:
    if not m.use_nodes or m.node_tree is None:
        continue
    bsdf = next((n for n in m.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
    if bsdf is None:
        continue
    col, src = representative_color(m, bsdf)

    def scalar(name, default):
        s = bsdf.inputs.get(name)
        if s is None:
            return default
        v = s.default_value
        if hasattr(v, "__len__"):
            return list(v)
        return float(v)

    # make the material glTF friendly: drop procedural links, pin representative values
    for sname in ("Base Color", "Roughness", "Metallic", "Emission Color", "Emission Strength", "Alpha", "Transmission Weight"):
        s = bsdf.inputs.get(sname)
        if s is not None and s.is_linked:
            for l in list(s.links):
                m.node_tree.links.remove(l)
    bsdf.inputs["Base Color"].default_value = (col[0], col[1], col[2], 1.0)
    rough = scalar("Roughness", 0.5)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = scalar("Metallic", 0.0)
    if bsdf.inputs.get("Alpha"):
        bsdf.inputs["Alpha"].default_value = 1.0
    emcol = scalar("Emission Color", [0, 0, 0, 1])
    emstr = scalar("Emission Strength", 0.0)
    if emstr > 0 and max(emcol[:3]) <= 1e-4:
        emcol = [col[0], col[1], col[2], 1.0]
        bsdf.inputs["Emission Color"].default_value = emcol
    palette[m.name] = {
        "hex": hexcol(col), "color": [round(c, 4) for c in col], "src": src,
        "roughness": round(rough, 3), "metallic": round(scalar("Metallic", 0.0), 3),
        "emission": [round(c, 4) for c in emcol[:3]], "emissionStrength": round(emstr, 3),
    }

# ----------------------------------------------------------------------------- binding groups
def new_empty(name, loc, coll=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.15
    e.location = loc
    (coll or bpy.context.scene.collection).objects.link(e)
    return e

def adopt(parent, child):
    """Re-parent while keeping the child's world transform intact.

    The new empties are created through the data API, so their matrix_world is stale until
    the view layer is updated. Without this update the child's world matrix was copied into
    its parent-relative basis and ended up double-translated in the exported GLB.
    """
    world = child.matrix_world.copy()
    bpy.context.view_layer.update()
    child.parent = parent
    bpy.context.view_layer.update()
    child.matrix_world = world
    bpy.context.view_layer.update()
    drift = max(abs(child.matrix_world[i][j] - world[i][j]) for i in range(4) for j in range(4))
    if drift > 1e-4:
        raise RuntimeError("re-parenting drifted %.6f for %s" % (drift, child.name))

def coll_of(name):
    o = bpy.data.objects.get(name)
    return o.users_collection[0] if o and o.users_collection else bpy.context.scene.collection

created = []

# 1) existing Decor empties become the bindable roots (top-level, no reparent needed)
bpy.context.view_layer.update()
renames = {"Decor_Lamp_E": "Interactive_Lamp", "Decor_Notebook_E": "Interactive_Notebook", "Decor_Plant_E": "Interactive_Plant"}
for old, new in renames.items():
    o = bpy.data.objects.get(old)
    if o is None:
        raise RuntimeError("missing expected source object: " + old)
    o["room_source_name"] = old
    o.name = new
    created.append(new)

# 2) east-south desk drawer: pivot empty, four original parts parented with world transform kept
drawer = new_empty("Interactive_Drawer", (0.80, 1.975, 0.652), coll_of("Desk_ES_DrawerBox"))
drawer["room_source_names"] = "Desk_ES_DrawerBox,Desk_ES_DrawerFront,Desk_ES_Knob,Desk_ES_KnobStem"
for n in ("Desk_ES_DrawerBox", "Desk_ES_DrawerFront", "Desk_ES_Knob", "Desk_ES_KnobStem"):
    o = bpy.data.objects.get(n)
    if o is None:
        raise RuntimeError("missing drawer part: " + n)
    adopt(drawer, o)
created.append("Interactive_Drawer")

# 3) window: all Win_* meshes under one root centred on the glass
window = new_empty("Interactive_Window", (-0.6, 6.405, 1.8), coll_of("Win_Glass"))
wins = [o for o in bpy.data.objects if o.name.startswith("Win_")]
for o in wins:
    adopt(window, o)
created.append("Interactive_Window (%d parts)" % len(wins))

# 4) east-south bookshelf: shelf carcass + rows of books + the one tray/soap set living in it
shelf = new_empty("Interactive_Bookshelf", (1.60, 1.975, 0.76), coll_of("Shelf_ES_Back"))
parts = [o for o in bpy.data.objects if o.name.startswith("Shelf_ES_")]
parts += [o for o in bpy.data.objects if o.type == "EMPTY" and (o.name.startswith("Decor_Book_ES_") or o.name.startswith("Decor_Tray_ES_") or o.name.startswith("Decor_Soap_ES_"))]
for o in parts:
    adopt(shelf, o)
shelf["room_parts"] = len(parts)
created.append("Interactive_Bookshelf (%d roots)" % len(parts))

# 5) ceiling + ceiling lights: one group toggled by the camera logic
ceiling = new_empty("Ceiling_Group", (0.0, 3.15, 2.82), coll_of("Roof_A"))
for o in list(bpy.data.objects):
    if o.name.startswith("Roof_") or o.name.startswith("CeilLight_"):
        adopt(ceiling, o)
created.append("Ceiling_Group")

# ----------------------------------------------------------------------------- export selection
bpy.context.view_layer.update()
exportables = []
for o in bpy.context.scene.objects:
    if o.type in ("MESH", "EMPTY"):
        if o.type == "MESH" and not o.data.polygons:
            continue
        o.hide_set(False)
        o.select_set(True)
        exportables.append(o)
    else:
        try:
            o.select_set(False)
        except Exception:
            pass
bpy.context.view_layer.objects.active = exportables[0]
bpy.ops.object.select_all(action='DESELECT')
for o in exportables:
    o.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects["Interactive_Lamp"]

os.makedirs(os.path.dirname(OUT), exist_ok=True)
os.makedirs(os.path.dirname(REPORT), exist_ok=True)

opts = dict(
    filepath=OUT, export_format='GLB', use_selection=True, export_apply=True,
    export_cameras=False, export_lights=False, export_extras=True, export_yup=True,
    export_materials='EXPORT', export_texcoords=False, export_normals=True,
    export_draco_mesh_compression_enable=USE_DRACO, export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14, export_draco_normal_quantization=10,
    export_draco_generic_quantization=12,
)
print("[export] selection:", len(exportables), "objects; draco:", USE_DRACO)
bpy.ops.export_scene.gltf(**opts)

report = {
    "source": "D:/项目/建模/dormitory_3d/deliverables/dormitory.blend",
    "output": OUT, "seconds": round(time.time() - t0, 1),
    "exportedObjects": len(exportables), "draco": USE_DRACO,
    "sizeBytes": os.path.getsize(OUT),
    "createdGroups": created, "palette": palette,
}
with open(REPORT, "w", encoding="utf-8") as f:
    json.dump(report, f, ensure_ascii=False, indent=1)
print("[export] done in %.1fs -> %s (%d bytes)" % (time.time() - t0, OUT, os.path.getsize(OUT)))
