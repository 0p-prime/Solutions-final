"""Import every optimised GLB back and print node/material names and triangle counts."""
import sys, os, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import MODELS_DIR, tri_count, clear_scene
for f in sorted(os.listdir(MODELS_DIR)):
    if not f.endswith(".glb"):
        continue
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS_DIR, f))
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    print("FILE", f, os.path.getsize(os.path.join(MODELS_DIR, f)) // 1024, "KB tris", sum(tri_count(o) for o in meshes))
    for o in meshes:
        print("   node", o.name, "mats", sorted({m.name for m in o.data.materials if m}))
