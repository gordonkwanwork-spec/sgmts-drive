"""Build the expanded library from the original village-house-kit.blend using Blender 5.3."""
import math
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "assets" / "blender"
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from variation_gallery import arrange_gallery
from variation_recipes import RECIPES


def join_screen_corners(rail):
    """Make the toe and coping one U-shaped extrusion each, with one pier at each corner."""
    import bmesh

    for name in ('Concrete toe', 'Concrete coping'):
        mesh = next(ob.data for ob in rail.objects if ob.name.endswith(' • ' + name))
        boxes = [[v.co.copy() for v in mesh.vertices[start:start + 8]] for start in (0, 8, 16)]
        front, left, right = boxes
        lo_x, hi_x = min(v.x for v in left), max(v.x for v in right)
        inner_l, inner_r = max(v.x for v in left), min(v.x for v in right)
        lo_y, inner_y = min(v.y for v in front), max(v.y for v in front)
        hi_y = max(v.y for v in left)
        outline = [(lo_x, lo_y), (hi_x, lo_y), (hi_x, hi_y), (inner_r, hi_y),
                   (inner_r, inner_y), (inner_l, inner_y), (inner_l, hi_y), (lo_x, hi_y)]
        zs = (min(v.z for v in front), max(v.z for v in front))
        verts = [(x, y, z) for z in zs for x, y in outline]
        faces = [tuple(reversed(range(8))), tuple(range(8, 16))]
        faces.extend((i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8))
        mesh.clear_geometry()
        mesh.from_pydata(verts, [], faces)
        mesh.update()
    piers = next(ob.data for ob in rail.objects if ob.name.endswith(' • Concrete pier'))
    bm = bmesh.new()
    bm.from_mesh(piers)
    bm.verts.ensure_lookup_table()
    # The return starts duplicate the two piers already present on the front.
    redundant = [bm.verts[i] for start in (16, 32) for i in range(start, start + 8)]
    bmesh.ops.delete(bm, geom=redundant, context='VERTS')
    bm.to_mesh(piers)
    bm.free()
    piers.update()


def add_house(scene, sources, identifier, recipe):
    title = recipe['title']
    storeys = len(recipe['fronts'])
    if storeys not in (1, 2, 3) or len(recipe['balconies']) != storeys - 1:
        raise ValueError(f'Invalid floor count for {title}')
    group = bpy.data.collections.new(f"{identifier}  {title}")
    scene.collection.children.link(group)
    group['variation_id'] = identifier
    group['storeys'] = storeys
    origin = bpy.data.objects.new(f"{identifier} • {title} • front-left datum", None)
    group.objects.link(origin)
    origin['display_name'] = title
    origin['variation_id'] = identifier
    origin['finish_id'] = recipe['finish']
    origin.empty_display_size = .4

    def mount(part, position, *, role, floor=None, finish=None, mirror=False, side=None):
        source = sources[part, finish]
        ob = bpy.data.objects.new(f"{identifier} • {role} • {part}", None)
        group.objects.link(ob)
        ob.parent = origin
        ob.empty_display_size = .24
        ob.instance_type = 'COLLECTION'
        ob.instance_collection = source
        ob.location = position
        ob['kit_id'] = part
        ob['mount_role'] = role
        if floor is not None:
            ob['storey'] = floor
        if finish:
            ob['finish_id'] = finish
        if mirror:
            ob.scale.x = -1
        if side in ('left', 'right'):
            ob.rotation_euler.z = math.pi / 2
            if side == 'left':
                ob.scale.y = -1
        return ob

    shell = 'H01' if storeys == 3 else f'H01-{storeys}F'
    mount(shell, (0, 0, 0), role='Shell', finish=recipe['finish'])
    for level, (front, finish, mirror) in enumerate(recipe['fronts']):
        z = 3 * level
        mount(front, (7 if mirror else .5, 0, z),
              role=f'Front {level}', floor=level, finish=finish, mirror=mirror)
        for side, x in (('left', 0), ('right', 7.5)):
            mount('S02' if level else 'S01', (x, 0, z),
                  role=f'{side.title()} wall {level}', floor=level, side=side)
        if level == 0:
            continue
        balcony = recipe['balconies'][level - 1]
        if balcony is None:
            if front != 'F03':
                raise ValueError(f'{title} level {level}: upper door requires a balcony')
            continue
        slab, rail, reflect = balcony
        if front == 'F03' or (slab == 'B01' and (front != 'F01' or mirror != reflect)):
            raise ValueError(f'{title} level {level}: check balcony access')
        for part, role in ((slab, 'Balcony'), (f'{rail}-{slab}', 'Railing')):
            mount(part, (7 if reflect else .5, 0, z),
                  role=f'{role} {level}', floor=level, mirror=reflect)
    mount(recipe['roof'], (0, 0, 3 * storeys), role='Roof')
    for i, (item, wall, along, base_z) in enumerate(recipe['addons'], 1):
        if wall not in ('front', 'right'):
            raise ValueError(f'Unknown accessory wall: {wall}')
        pos = (along, 0, base_z) if wall == 'front' else (7.5, along, base_z)
        addon = mount(item, pos, role=f'{wall.title()} accessory {i}', floor=int(base_z // 3), side=wall)
        if item == 'A01':
            # F02 opening is 2.10 × 1.44 m. Lap the grille 60 mm onto each reveal.
            addon.scale = (2.22 / 2.0, 1.0, 1.56 / 1.2)
    return origin


def write_guide(ids):
    lines = [
        '# Six village-house variations', '',
        'Open **village-house-kit-expanded.blend**. The opening scene, **04 • Six variations**, '
        'contains six houses in the same order as the preview, read across each row. '
        'The three original examples, component catalog and editable sources are also available in the scene picker.',
        '',
        '| House | Fronts, ground upwards | Balconies, lower / upper | Roof | Accessories |',
        '| --- | --- | --- | --- | --- |',
    ]
    for identifier, recipe in zip(ids, RECIPES):
        fronts = ' / '.join(f'{part} {finish}' + (' mirrored' if mirror else '')
                            for part, finish, mirror in recipe['fronts'])
        balconies = ' / '.join(
            '—' if b is None else f'{b[0]} {b[1]}' + (
                (' right' if b[2] else ' left') if b[0] == 'B01' else '')
            for b in recipe['balconies'])
        addons = ', '.join(dict.fromkeys(a[0] for a in recipe['addons'])) or '—'
        lines.append(f"| {identifier} {recipe['title']} | {fronts} | {balconies} | {recipe['roof']} | {addons} |")
    lines += [
        '', 'Each numbered house collection can be appended independently with **File → Append → Collection**. '
        'Move the front-left datum parent to place the house. Select a child empty and change '
        '**Object Properties → Instancing → Collection** to swap a module. A right-hand short '
        'balcony uses a reflected front cassette, slab and railing anchored at X = 7.0 m.',
        '', 'Front finishes are M01 cream tile, M02 white tile, M03 pink-and-cream checkerboard '
        'and M04 painted render. A01 is the grille, A02 the outdoor AC unit and A03 the drainpipe. '
        'The adjacent village-house-kit.md documents all component IDs and dimensions.', ''
    ]
    guide = OUT / 'village-house-variations.md'
    guide.write_text('\n'.join(lines))
    bpy.data.texts.load(str(guide), internal=True)


def main():
    bpy.ops.wm.open_mainfile(filepath=str(OUT / 'village-house-kit.blend'))
    original = bpy.data.scenes['01 • Village houses']
    scene = bpy.data.scenes.new('04 • Six variations')
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'METERS'
    scene['grid_m'] = .5
    source_scene = bpy.data.scenes['03 • Editable sources']
    sources = {(c['kit_id'], c.get('finish_id')): c for c in source_scene.collection.children}
    for railing in ('L03-B01', 'L03-B02'):
        join_screen_corners(sources[railing, None])
    ids = [f'V{i:02d}' for i in range(4, 10)]
    if len(RECIPES) != len(ids):
        raise ValueError('Expected six house recipes')
    origins = [add_house(scene, sources, identifier, recipe)
               for identifier, recipe in zip(ids, RECIPES)]
    arrange_gallery(scene, original, origins)
    write_guide(ids)
    bpy.context.window.scene = scene
    bpy.context.view_layer.update()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.region_3d.view_perspective = 'CAMERA'
                space.region_3d.view_camera_zoom = 0
                space.region_3d.view_camera_offset = (0, 0)
                space.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
    bpy.context.preferences.filepaths.save_version = 0
    original.render.filepath = '//village-house-original-gallery.png'
    scene.render.filepath = '//village-house-variations.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'village-house-kit-expanded.blend'), compress=True)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
