"""Village houses V10–V15 in build order.

Fronts are listed from ground to roof. Each balcony entry corresponds to the
upper storey at the next 3 m datum. Accessory centres are wall-local metres.
"""

RECIPES = [
    {
        "title": "Right-hand glass balconies",
        "finish": "M01",
        "fronts": [("F02", "M03", True), ("F01", "M01", True), ("F01", "M01", True)],
        "balconies": [("B01", "L01", True), ("B01", "L01", True)],
        "roof": "R03",
        "addons": [("A02", "right", 2.5, 4.0)],
    },
    {
        "title": "Upper breeze-block terrace",
        "finish": "M03",
        "fronts": [("F01", "M03", False), ("F03", "M03", False), ("F04", "M03", False)],
        "balconies": [None, ("B02", "L03", False)],
        "roof": "R02",
        "addons": [("A02", "right", 5.0, 3.5)],
    },
    {
        "title": "Full-width metal balconies",
        "finish": "M02",
        "fronts": [("F02", "M02", False), ("F04", "M02", False), ("F04", "M01", False)],
        "balconies": [("B02", "L02", False), ("B02", "L02", False)],
        "roof": "R01",
        "addons": [],
    },
    {
        "title": "Two-storey tiled balcony house",
        "finish": "M03",
        "fronts": [("F02", "M03", False), ("F01", "M03", False)],
        "balconies": [("B01", "L03", False)],
        "roof": "R03",
        "addons": [("A02", "right", 3.0, 3.5)],
    },
    {
        "title": "Two-storey rendered house",
        "finish": "M04",
        "fronts": [("F01", "M04", True), ("F03", "M04", False)],
        "balconies": [None],
        "roof": "R01",
        "addons": [("A02", "right", 5.0, 1.5)],
    },
    {
        "title": "Single-storey tiled house",
        "finish": "M02",
        "fronts": [("F01", "M02", False)],
        "balconies": [],
        "roof": "R03",
        "addons": [("A02", "right", 4.0, 1.5)],
    },
]
