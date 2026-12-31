"""Six additional assemblies using the shared village-house kit.

Fronts run from ground to top. Balcony entries are at 3 m and 6 m.
Mirroring a short balcony and its F01 cassette puts the door on the right.
Accessory offsets run from the shell's front-left corner along the named wall.
"""

RECIPES = [
    {
        "title": "Single wide balcony",
        "finish": "M02",
        "fronts": [("F02", "M02", False), ("F04", "M02", False), ("F03", "M02", False)],
        "balconies": [("B02", "L02", False), None],
        "roof": "R03",
        "addons": [("A02", "right", 2.0, 4.0), ("A03", "front", 1.0, 0.0)],
    },
    {
        "title": "Upper corner balcony",
        "finish": "M01",
        "fronts": [("F01", "M01", False), ("F03", "M01", False), ("F01", "M01", True)],
        "balconies": [None, ("B01", "L01", True)],
        "roof": "R01",
        "addons": [("A02", "right", 2.5, 6.5)],
    },
    {
        "title": "Rendered window house",
        "finish": "M04",
        "fronts": [("F02", "M04", False), ("F03", "M04", False), ("F03", "M04", False)],
        "balconies": [None, None],
        "roof": "R03",
        "addons": [("A02", "right", 2.0, 3.5)],
    },
    {
        "title": "Staggered tiled balconies",
        "finish": "M03",
        "fronts": [("F02", "M03", False), ("F01", "M03", False), ("F01", "M03", True)],
        "balconies": [("B01", "L03", False), ("B01", "L03", True)],
        "roof": "R02",
        "addons": [],
    },
    {
        "title": "Stepped breeze-block terraces",
        "finish": "M04",
        "fronts": [("F01", "M04", False), ("F04", "M04", False), ("F01", "M02", False)],
        "balconies": [("B02", "L03", False), ("B01", "L02", False)],
        "roof": "R02",
        "addons": [("A02", "right", 3.0, 0.5)],
    },
    {
        "title": "Glass upper terrace",
        "finish": "M02",
        "fronts": [("F02", "M02", False), ("F01", "M02", True), ("F04", "M01", False)],
        "balconies": [("B01", "L02", True), ("B02", "L01", False)],
        "roof": "R01",
        "addons": [("A01", "front", 5.38, .86)],
    },
]
