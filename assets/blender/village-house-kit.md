# Hong Kong village-house kit

Open **village-house-kit.blend** in Blender. Scene **01 • Village houses** contains the three assembled examples from Sheet 04, left to right: Older tiled, Short balconies, Modern glass. F12 renders the overview. The materials are procedural and the file is self-contained.

## Use a house or change a module

- Open the Outliner and expand a house collection. The house datum is its front-left ground corner. Move or rotate this parent to position the entire house. To bring one house into another file, use File → Append → Collection and select its numbered house collection.
- Select a module empty in the Outliner. Under Object Properties → Instancing, pick another source collection in the Collection field. The empty retains its position and orientation. Choose the same attachment family. For a width change, swap both the slab and its railing. Each railing name ends in the compatible slab ID.
- Front and side cassettes and the H01 shell have source collections with a finish suffix, such as **F01 • Door + Window / M03**. Pick by ID and suffix in the collection search. Choose matching finishes for the shell and each front cassette. Side walls in the three examples use painted render, following the illustrated side elevations.
- Scene **02 • Component catalog** lays out the individual modules and four facade finish samples. Press Home in the 3D View to frame the catalog and orbit to inspect it.
- In **03 • Editable sources**, enable the desired collection in the View Layer Outliner and disable the shell to isolate a component. Tab into a mesh to edit. Finish variants share mesh data, so a geometry change propagates to assemblies using that part. For a one-off model, duplicate and make the mesh single-user first.

## Mounts and dimensions

Dimensions are in metres. The horizontal placement grid is 0.5 m. The shell measures 7.5 × 8.5 m, with +X across the front and +Y towards the rear. Three floor datums are at Z 0, 3 and 6. Roofs attach at Z 9.

| Family | Mount |
| --- | --- |
| H01 shell | Front-left ground corner. Includes rear infill, floor plates and front corner returns. |
| F01–F04 front | Local (0.5, 0, floor Z). The 6.5 × 2.8 × 0.2 m wall body extends right and inwards. |
| S01–S02 side | Local X runs from front to rear over 8.5 m. Rotate 90° about Z at the right-hand front corner. For the left wall use the front-left corner with the same rotation and local Y scale −1. S02 has a 1.0 × 1.2 m rear-side opening. |
| B01 / B02 balcony | Local (0.5, 0, 3 or 6). Top at mount Z, slab projects towards −Y. B01 is 3.5 × 1.0 m, B02 is 6.5 × 1.5 m. |
| L01 / L02 / L03 railing | Same anchor as the slab. Glass, dark metal and perforated breeze block, each supplied in both widths with two returns. |
| R01 / R02 / R03 roof | Local (0, 0, 9). Solid parapet, breeze-block parapet or terracotta hipped roof. |
| A01 / A02 / A03 extras | Centered horizontally, base at local Z 0, wall mount at Y 0, outward towards −Y. Grille, air conditioner and drainpipe. |

The illustrated assemblies use S01 on the ground floor and S02 above. F03 and the accessories are available in the catalog for other combinations. The four reference sheets and their design dimensions are in the adjacent village-house-references folder.
