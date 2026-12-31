"""Derive one- and two-storey shells from the native H01 modules."""
import bmesh
import bpy


def short_shell(source_scene, source, storeys):
    if storeys not in (1, 2) or source["kit_id"] != "H01":
        raise ValueError("A short shell needs an H01 source and one or two storeys.")

    kit_id = f"H01-{storeys}F"
    finish = source.get("finish_id")
    parent = source_scene.collection
    for collection in parent.children:
        if collection.get("kit_id") == kit_id and collection.get("finish_id") == finish:
            return collection

    title = "One-storey shell" if storeys == 1 else "Two-storey shell"
    name = f"{kit_id} • {title}"
    collection = bpy.data.collections.new(f"{name} / {finish}" if finish else name)
    for key, value in source.items():
        collection[key] = value
    collection["kit_id"] = kit_id
    collection["floor_datums_m"] = tuple(float(3 * i) for i in range(storeys + 1))
    collection.instance_offset = source.instance_offset
    collection.asset_mark()
    collection.asset_data.description = f"{title} | Hong Kong village-house kit, metres"

    cutoff = 3 * storeys
    tolerance = 1e-5
    for original in source.objects:
        mesh = bmesh.new()
        try:
            mesh.from_mesh(original.data)
            remaining = set(mesh.verts)
            discard = []
            while remaining:
                component = [remaining.pop()]
                for vertex in component:
                    for edge in vertex.link_edges:
                        neighbor = edge.other_vert(vertex)
                        if neighbor in remaining:
                            remaining.remove(neighbor)
                            component.append(neighbor)

                heights = [(original.matrix_local @ vertex.co).z - source.instance_offset.z
                           for vertex in component]
                if max(heights) > cutoff + tolerance:
                    if min(heights) < cutoff - tolerance:
                        raise ValueError(f"{original.name} crosses the {cutoff} m roof datum.")
                    discard.extend(component)

            if len(discard) == len(mesh.verts):
                continue
            bmesh.ops.delete(mesh, geom=discard, context="VERTS")
            copy = original.copy()
            detail = original.name.split(" • ", 1)[-1].split(".")[0]
            copy.name = f"{kit_id} • {detail}"
            copy.data = original.data.copy()
            copy.data.name = copy.name
            mesh.to_mesh(copy.data)
            copy.data.update()
            for slot, original_slot in zip(copy.material_slots, original.material_slots):
                slot.link = original_slot.link
                slot.material = original_slot.material
            collection.objects.link(copy)
        finally:
            mesh.free()

    parent.children.link(collection)
    return collection
