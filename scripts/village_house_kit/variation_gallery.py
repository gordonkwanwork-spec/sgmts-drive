"""Studio layout for the six-house variation scene."""
from mathutils import Matrix, Vector
import bpy


def _mesh_corners(obj, transform):
    if obj.type == "MESH":
        yield from (transform @ Vector(corner) for corner in obj.bound_box)
    if obj.instance_type == "COLLECTION" and obj.instance_collection:
        collection = obj.instance_collection
        offset = Matrix.Translation(-collection.instance_offset)
        for source in collection.all_objects:
            if source.type == "MESH":
                placement = transform @ offset @ source.matrix_world
                yield from (placement @ Vector(corner) for corner in source.bound_box)
    for child in obj.children:
        yield from _mesh_corners(child, transform @ child.matrix_basis)


def arrange_gallery(scene, original, house_origins):
    """Arrange six assembly roots in reading order and set up their studio camera."""
    house_origins = tuple(house_origins)
    assert len(house_origins) == 6
    scene.view_layers[0].update()

    studio = bpy.data.collections.new("Presentation • variation gallery")
    scene.collection.children.link(studio)

    ground = original.objects["Studio ground"].copy()
    ground.name = "Variation gallery ground"
    studio.objects.link(ground)

    camera = original.camera.copy()
    camera.data = original.camera.data.copy()
    camera.name = "Six-house portrait"
    studio.objects.link(camera)
    scene.camera = camera
    assert camera.data.type == "ORTHO"
    rotation = original.camera.rotation_euler.to_quaternion()
    right = rotation @ Vector((1, 0, 0))
    up = rotation @ Vector((0, 1, 0))
    backward = rotation @ Vector((0, 0, 1))
    right_on_ground = Vector((right.x, right.y, 0)).normalized()
    rear_on_ground = Vector((up.x, up.y, 0)).normalized()

    # Place the back row farther away on the same floor while measuring spacing in camera space.
    bounds = []
    for origin in house_origins:
        corners = list(_mesh_corners(origin, Matrix.Identity(4)))
        assert corners, origin.name
        x = [p.dot(right) for p in corners]
        y = [p.dot(up) for p in corners]
        bounds.append((min(x), max(x), min(y), max(y)))

    cell_width = max(r - l for l, r, b, t in bounds)
    cell_height = max(t - b for l, r, b, t in bounds)
    column_pitch = cell_width + 3.0
    row_pitch = cell_height + 3.0
    caption_z = .31
    caption_gap = .85
    center_on_ground = Vector((16.75, 10.3, 0))
    layout_center = Vector((center_on_ground.x, center_on_ground.y, 4.65))
    center_u = layout_center.dot(right)
    center_v = layout_center.dot(up)

    def from_screen(u, v, z):
        horizontal = right_on_ground * (u / right_on_ground.dot(right))
        depth = rear_on_ground * ((v - z * up.z) / rear_on_ground.dot(up))
        return horizontal + depth + Vector((0, 0, z))

    ink = bpy.data.materials.new("Variation caption • dark slate")
    ink.diffuse_color = (.034, .045, .043, 1)
    ink.use_nodes = True
    emission = ink.node_tree.nodes.new("ShaderNodeEmission")
    emission.inputs["Color"].default_value = ink.diffuse_color
    ink.node_tree.links.new(emission.outputs["Emission"],
                            ink.node_tree.nodes.get("Material Output").inputs["Surface"])

    row_centers = []
    for index, (origin, (left, right_bound, bottom, top)) in enumerate(zip(house_origins, bounds)):
        row, column = divmod(index, 3)
        u = center_u + (column - 1) * column_pitch
        v = center_v + (.5 - row) * row_pitch
        origin.location = from_screen(u - (left + right_bound) / 2, v - (bottom + top) / 2, 0)
        caption_v = v - cell_height / 2 - caption_gap

        title = origin.get("display_name", origin.name.split(" • ")[0])
        caption = f"{origin['variation_id']}  {title}"
        font = bpy.data.curves.new(caption, "FONT")
        font.body = caption
        font.align_x = "CENTER"
        font.align_y = "CENTER"
        font.size = .72
        font.materials.append(ink)
        label = bpy.data.objects.new(caption, font)
        studio.objects.link(label)
        label.location = from_screen(u, caption_v, caption_z)
        label.rotation_euler = rotation.to_euler()
        label.hide_select = True
        label.visible_shadow = False

        if column == 1:
            row_centers.append(origin.location + Vector((3.75, 4.25, 4.65)))

    for source in original.objects:
        if source.type != "LIGHT":
            continue
        if source.data.type == "SUN":
            studio.objects.link(source.copy())
            continue
        for row, center in enumerate(row_centers, start=1):
            light = source.copy()
            light.name = f"{source.name} • variation row {row}"
            light.location += center - layout_center
            studio.objects.link(light)

    scene.world = original.world
    scene.render.engine = original.render.engine
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = original.cycles.samples
        scene.cycles.use_denoising = original.cycles.use_denoising
    scene.view_settings.view_transform = original.view_settings.view_transform
    scene.view_settings.look = original.view_settings.look
    scene.view_settings.exposure = original.view_settings.exposure
    scene.view_settings.gamma = original.view_settings.gamma
    scene.render.film_transparent = original.render.film_transparent
    scene.render.image_settings.file_format = original.render.image_settings.file_format
    scene.render.resolution_x = 2304
    scene.render.resolution_y = 1840
    scene.render.resolution_percentage = 100
    scene.render.filepath = "//village-house-variations.png"

    aspect = scene.render.resolution_x / scene.render.resolution_y
    width = 2 * column_pitch + cell_width + 4.5
    height = row_pitch + cell_height + 2 * caption_gap + 2.75
    camera.data.ortho_scale = max(width, height * aspect)
    camera.data.clip_end = max(original.camera.data.clip_end, 200)
    camera.location = layout_center - up * (.5 * caption_gap) + backward * 100
    return camera
