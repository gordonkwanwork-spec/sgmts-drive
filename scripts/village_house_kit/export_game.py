"""Export the Blender village-house library as lightweight, centred game templates."""
from math import cos, pi
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
BLENDER_ASSETS = ROOT / "assets" / "blender"
OUTPUT = ROOT / "public" / "assets" / "village-houses.glb"
CENTRE = Vector((3.75, 4.25, 0))

TILES = {
    "M01": (.50, "E7D7B6", "E4D3B1", "AC9E86"),
    "M02": (.22, "E5E3D9", "E5E3D9", "A6A79F"),
    "M03": (.30, "BE887C", "EAD8BE", "C1AEA0"),
}


def rgb(hex_color):
    return tuple(int(hex_color[k:k + 2], 16) / 255 for k in (0, 2, 4))


def material(name, roughness, metallic=0):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (1, 1, 1, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    return result, shader


def texture(name, paint, *, cutout=False):
    size = 64
    image = bpy.data.images.new(name, width=size, height=size, alpha=cutout)
    image.pixels.foreach_set([v for y in range(size) for x in range(size)
                              for v in paint((x + .5) / size, (y + .5) / size)])
    image.pack()
    mat, shader = material(name, .86)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    if cutout:
        alpha = nodes.new("ShaderNodeMath")
        alpha.operation = "GREATER_THAN"
        alpha.inputs[1].default_value = .45
        links.new(tex.outputs["Alpha"], alpha.inputs[0])
        links.new(alpha.outputs[0], shader.inputs["Alpha"])
    else:
        mat.use_backface_culling = True
    return mat


def facade_texture(code, a, b, grout):
    a, b, grout = map(rgb, (a, b, grout))

    def paint(u, v):
        x, y = 2 * u, 2 * v
        edge = min(x % 1, y % 1)
        return (*(grout if edge < .04 else (a, b)[(int(x) + int(y)) % 2]), 1)

    return texture(f"village_tile_{code}", paint)


def roof_tile(u, v):
    r, g, b = rgb("B56C54")
    shade = (.82 + .17 * cos(pi * (u - .48)) ** 2) * (.77 if v < .10 else 1)
    return (r * shade, g * shade, b * shade, 1)


def patterned_block(u, v):
    x, y = abs(u - .5), abs(v - .5)
    hole = ((x < .29 and y < .29) or (x < .13 and y < .39)
            or (x < .39 and y < .13))
    color = "D9CFB7" if max(x, y) > .42 else "82966D"
    return (*rgb(color), 0 if hole else 1)


def block_panels(mesh):
    # The source uses 80 points per pierced block. At game scale a cutout keeps
    # the holes and borders of each block while the surrounds stay solid meshes.
    assert len(mesh.vertices) % 80 == 0, mesh.name
    for i in range(0, len(mesh.vertices), 80):
        points = [v.co for v in mesh.vertices[i:i + 80]]
        lo = [min(p[axis] for p in points) for axis in range(3)]
        hi = [max(p[axis] for p in points) for axis in range(3)]
        axis = 0 if hi[0] - lo[0] > hi[1] - lo[1] else 1
        depth = (lo[1 - axis] + hi[1 - axis]) / 2
        yield [(along, depth, z) if axis == 0 else (depth, along, z) for along, z in (
            (lo[axis], lo[2]), (hi[axis], lo[2]), (hi[axis], hi[2]), (lo[axis], hi[2]))]


def build_template(id, assembly, scene, materials):
    vertices, faces, finishes = [], [], []
    for mount in assembly.objects:
        if mount.instance_type != "COLLECTION":
            continue
        collection = mount.instance_collection
        for part in collection.all_objects:
            if part.type != "MESH":
                continue
            name = part.name
            if "Lapped terracotta" in name or "Terracotta barrel cap" in name:
                continue
            source = part.material_slots[0].material
            code = source.name[:3]
            transform = mount.matrix_basis @ part.matrix_world
            reflected = transform.to_3x3().determinant() < 0

            def add_face(indices, key, color, uvs=None):
                if reflected:
                    indices = indices[::-1]
                    uvs = uvs[::-1] if uvs else None
                faces.append(tuple(indices))
                finishes.append((key, color, uvs or [(0, 0)] * len(indices)))

            if "Pierced concrete blocks" in name:
                for points in block_panels(part.data):
                    offset = len(vertices)
                    vertices.extend(transform @ Vector(point) - CENTRE for point in points)
                    add_face(range(offset, offset + 4), "breeze", (1, 1, 1, 1),
                             [(0, 0), (1, 0), (1, 1), (0, 1)])
                continue

            key = "solid"
            color = tuple(source.diffuse_color)
            if code in TILES:
                key = code
            elif source.name in ("glass", "darkglass"):
                key = "window"
            elif source.name == "glassrail":
                key = "balcony_glass"
            elif "Hipped roof substrate" in name:
                key = "roof"

            offset = len(vertices)
            vertices.extend(transform @ v.co - CENTRE for v in part.data.vertices)
            for face in part.data.polygons:
                points = [part.data.vertices[i].co for i in face.vertices]
                uvs = None
                if key in TILES:
                    period = 2 * TILES[key][0]
                    uvs = [((p.x + p.y) / period, p.z / period) for p in points]
                elif key == "roof":
                    across = abs(face.normal.y) >= abs(face.normal.x)
                    uvs = [((p.x if across else p.y) / .32,
                            (p.y if across else p.x) / .36) for p in points]
                add_face([offset + i for i in face.vertices], key,
                         (1, 1, 1, 1) if uvs else (*color[:3], 1), uvs)

    mesh = bpy.data.meshes.new(id)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name="UVMap")
    colors = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    keys = sorted({key for key, _, _ in finishes})
    for key in keys:
        mesh.materials.append(materials[key])
    for polygon, (key, color, uvs) in zip(mesh.polygons, finishes):
        polygon.material_index = keys.index(key)
        for loop, coords in zip(polygon.loop_indices, uvs):
            uv.data[loop].uv = coords
            colors.data[loop].color = color
    obj = bpy.data.objects.new(id, mesh)
    obj["variant"] = id
    obj["title"] = assembly.name.split("  ", 1)[-1]
    obj["storeys"] = int(assembly.get("storeys", 3))
    scene.collection.objects.link(obj)
    triangles = sum(len(face.vertices) - 2 for face in mesh.polygons)
    assert 0 < triangles < 9000, (id, triangles)
    print(id, obj["title"], triangles, "triangles", len(keys), "materials")


bpy.ops.wm.open_mainfile(filepath=str(BLENDER_ASSETS / "village-house-kit-populated.blend"))
scene = bpy.data.scenes.new("Game templates")
materials = {code: facade_texture(code, a, b, grout) for code, (_, a, b, grout) in TILES.items()}
materials["roof"] = texture("village_red_roof", roof_tile)
materials["breeze"] = texture("village_breeze_block", patterned_block, cutout=True)
materials["solid"], _ = material("village_body", .77)
materials["window"], _ = material("village_window", .23, .12)
materials["balcony_glass"], shader = material("village_balcony_glass", .22)
shader.inputs["Alpha"].default_value = .40
for scene_name in ("01 • Village houses", "04 • Six variations", "05 • Additional houses"):
    for assembly in bpy.data.scenes[scene_name].collection.children:
        prefix = assembly.name.split(" ", 1)[0]
        if prefix.isdecimal() or prefix.startswith("V") and prefix[1:].isdecimal():
            build_template("V" + prefix.removeprefix("V"), assembly, scene, materials)
assert len(scene.objects) == 15
bpy.context.window.scene = scene
bpy.ops.export_scene.gltf(filepath=str(OUTPUT), export_format="GLB",
                           use_active_scene=True, export_extras=True,
                           export_meshopt_compression_enable=True,
                           export_vertex_color="NAME", export_vertex_color_name="Col")
