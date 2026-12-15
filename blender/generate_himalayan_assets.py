"""
Blender 4.x Procedural Hero Asset Generator -> Draco-Compressed .glb Exporter
for the Himalayan Valley Babylon.js WebGPU 3D World.

Run headlessly on macOS:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python blender/generate_himalayan_assets.py

Outputs Draco-compressed PBR .glb files into public/models/ ready for manifest.json!
"""

import os
import math
import bpy

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT_DIR, "public", "models")
os.makedirs(OUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, base_color, roughness=0.75, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[Blender Export] Wrote {filepath}")


def build_golden_temple_hero():
    """Sculpts a beveled 2-tiered Golden Pagoda Temple with carved cornice & Gajur spire."""
    reset_scene()

    mat_brick = make_pbr_mat("NewariBrick", (0.58, 0.22, 0.14), roughness=0.86)
    mat_stone = make_pbr_mat("Sandstone", (0.72, 0.67, 0.58), roughness=0.9)
    mat_wood = make_pbr_mat("CarvedWood", (0.19, 0.11, 0.07), roughness=0.78)
    mat_gold = make_pbr_mat("GildedCopper", (0.92, 0.72, 0.22), roughness=0.22, metallic=0.92)

    # 4-stepped beveled red-brick plinth
    z = 0.0
    for s in range(4):
        w = 8.4 - s * 0.9
        h = 0.55
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z + h * 0.5))
        obj = bpy.context.active_object
        obj.scale = (w, w, h)
        obj.data.materials.append(mat_brick)
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = 0.04
        bev.segments = 2

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z + h))
        ledge = bpy.context.active_object
        ledge.scale = (w + 0.16, w + 0.16, 0.1)
        ledge.data.materials.append(mat_stone)
        z += h

    # Two pagoda stories with flared beveled golden roofs & carved corner struts
    for tier, (core_w, story_h, roof_w, roof_h) in enumerate([(4.2, 2.5, 7.6, 1.45), (3.0, 1.7, 5.4, 1.25)]):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z + story_h * 0.5))
        core = bpy.context.active_object
        core.scale = (core_w, core_w, story_h)
        core.data.materials.append(mat_brick)

        # Ground colonnade pillars
        if tier == 0:
            col_d = core_w * 0.5 + 0.55
            for side in range(4):
                ang = side * math.pi * 0.5
                for k in range(4):
                    off = -col_d + (k / 3.0) * col_d * 2.0
                    px = off * math.cos(ang) - col_d * math.sin(ang)
                    py = off * math.sin(ang) + col_d * math.cos(ang)
                    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.12, depth=story_h, location=(px, py, z + story_h * 0.5))
                    p = bpy.context.active_object
                    p.data.materials.append(mat_wood)

        # Flared gilded roof pyramid with subdivided curve
        bpy.ops.mesh.primitive_cone_add(
            vertices=4,
            radius1=roof_w * 0.71,
            radius2=core_w * 0.42,
            depth=roof_h,
            location=(0, 0, z + story_h + roof_h * 0.35),
            rotation=(0, 0, math.pi * 0.25),
        )
        roof = bpy.context.active_object
        roof.data.materials.append(mat_gold)
        bev = roof.modifiers.new("Bevel", "BEVEL")
        bev.width = 0.08
        bev.segments = 3

        z += story_h + roof_h * 0.68

    # Sculpted Golden Gajur Pinnacle
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.45, location=(0, 0, z + 0.35))
    bpy.context.active_object.data.materials.append(mat_gold)
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.38, radius2=0.03, depth=1.55, location=(0, 0, z + 1.25))
    bpy.context.active_object.data.materials.append(mat_gold)

    export_glb(os.path.join(OUT_DIR, "golden_temple.glb"))


if __name__ == "__main__":
    build_golden_temple_hero()
    print("[Done] Enable golden_temple in public/models/manifest.json to view it in Babylon.js!")
