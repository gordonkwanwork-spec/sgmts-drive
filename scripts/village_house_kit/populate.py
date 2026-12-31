"""Build V10–V15 on the existing expanded native Blender library."""
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'assets' / 'blender'
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from expand import add_house
from population_recipes import RECIPES
from short_shell import short_shell
from variation_gallery import arrange_gallery


def main():
    bpy.ops.wm.open_mainfile(filepath=str(OUT / 'village-house-kit-expanded.blend'))
    source_scene = bpy.data.scenes['03 • Editable sources']
    sources = {(col['kit_id'], col.get('finish_id')): col for col in source_scene.collection.children}
    scene = bpy.data.scenes.new('05 • Additional houses')
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'METERS'
    scene['grid_m'] = .5
    if [len(recipe['fronts']) for recipe in RECIPES] != [3, 3, 3, 2, 2, 1]:
        raise ValueError('House recipes must match the six approved block heights')
    origins = []
    new_shells = []
    for i, recipe in enumerate(RECIPES, start=10):
        storeys = len(recipe['fronts'])
        finish = recipe['finish']
        if storeys < 3:
            key = f'H01-{storeys}F', finish
            if key not in sources:
                sources[key] = short_shell(source_scene, sources['H01', finish], storeys)
                new_shells.append(sources[key])
        origins.append(add_house(scene, sources, f'V{i:02d}', recipe))

    bpy.context.window.scene = source_scene
    bpy.context.view_layer.update()
    for shell in new_shells:
        bpy.context.view_layer.layer_collection.children[shell.name].exclude = True

    bpy.context.window.scene = scene
    arrange_gallery(scene, bpy.data.scenes['01 • Village houses'], origins)
    scene.render.filepath = '//village-house-additional.png'
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_perspective = 'CAMERA'
            area.spaces.active.region_3d.view_camera_zoom = 0
            area.spaces.active.region_3d.view_camera_offset = (0, 0)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'village-house-kit-populated.blend'), compress=True)


if __name__ == '__main__':
    main()
