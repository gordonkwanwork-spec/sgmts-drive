"""Native facade modules. Coordinates are in metres; the exterior faces −Y."""
from math import cos, hypot, pi, sin


def _rect(api, name, x0, x1, y0, y1, z0, z1, material):
    api.box(name, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
            (x1 - x0, y1 - y0, z1 - z0), material)


def _rail(api, name, start, end, y, width, depth, material):
    x0, z0 = start
    x1, z1 = end
    length = hypot(x1 - x0, z1 - z0)
    dx = (z1 - z0) * width / (2 * length)
    dz = (x0 - x1) * width / (2 * length)
    corners = [(x0 + dx, z0 + dz), (x0 - dx, z0 - dz),
               (x1 - dx, z1 - dz), (x1 + dx, z1 + dz)]
    verts = [(x, offset, z) for offset in (y - depth / 2, y + depth / 2)
             for x, z in corners]
    api.mesh(name, verts, [(3, 2, 1, 0), (4, 5, 6, 7),
                           (0, 1, 5, 4), (1, 2, 6, 5),
                           (2, 3, 7, 6), (3, 0, 4, 7)], material)


def _wall(api, width, openings):
    cursor = 0
    # The openings are sorted horizontally and separated by full-height piers.
    for i, (left, right, bottom, top) in enumerate(openings, 1):
        _rect(api, f"Wall pier {i}", cursor, left, 0, .20, 0, 2.8, "finish")
        if bottom:
            _rect(api, f"Wall below opening {i}", left, right, 0, .20, 0, bottom, "finish")
        _rect(api, f"Lintel {i}", left, right, 0, .20, top, 2.8, "finish")
        cursor = right
    _rect(api, "End wall pier", cursor, width, 0, .20, 0, 2.8, "finish")


def _frame(api, label, bounds, y0, y1, size, material):
    x0, x1, z0, z1 = bounds
    _rect(api, label + " head", x0, x1, y0, y1, z1 - size, z1, material)
    _rect(api, label + " bottom", x0, x1, y0, y1, z0, z0 + size, material)
    _rect(api, label + " left jamb", x0, x0 + size, y0, y1, z0 + size, z1 - size, material)
    _rect(api, label + " right jamb", x1 - size, x1, y0, y1, z0 + size, z1 - size, material)


def _glazing(api, bounds, count, sill=True):
    x0, x1, z0, z1 = bounds
    _frame(api, "Recessed outer track", bounds, .033, .135, .047, "darkmetal")
    _frame(api, "Aluminium trim", (x0+.009, x1-.009, z0+.009, z1-.009),
           .025, .047, .027, "aluminium")
    daylight = (x1 - x0 - .094) / count
    for index in range(count):
        left = x0 + .047 + daylight * index
        right = left + daylight
        y = .05 + .021 * (index % 2)
        _frame(api, f"Sliding sash {index + 1}", (left, right, z0+.047, z1-.047),
               y, y+.044, .035, "aluminium")
        _rect(api, f"Glazing {index + 1}", left+.035, right-.035, y+.026, y+.038,
              z0+.082, z1-.082, "glass")
        if count == 2 or (count == 4 and not sill and index in (1, 2)):
            right_edge = index == 0 if count == 2 else index == 1
            handle = right - .027 if right_edge else left + .027
            midpoint = (z0 + z1) / 2
            _rect(api, f"Sash handle {index + 1}", handle-.009, handle+.009,
                  y-.016, y, midpoint-.067, midpoint+.067, "darkmetal")
    if sill:
        _rect(api, "Precast window sill", x0-.065, x1+.065, -.028, .16,
              z0-.053, z0+.003, "concrete")


def _door(api, bounds):
    x0, x1, z0, z1 = bounds
    _frame(api, "Timber door surround", bounds, .025, .14, .06, "darkmetal")
    transom = z1 - .43
    _rect(api, "Transom rail", x0+.06, x1-.06, .033, .13,
          transom-.025, transom+.025, "wood")
    _rect(api, "Solid timber door", x0+.062, x1-.062, .067, .112,
          z0+.06, transom-.025, "wood")
    for i, (low, high) in enumerate(((.14, .85), (.99, transom-.105)), 1):
        _frame(api, f"Raised timber panel {i}", (x0+.135, x1-.135, low, high),
               .052, .067, .019, "wood")
    _rect(api, "Transom glazing", x0+.06, x1-.06, .084, .098,
          transom+.025, z1-.06, "darkglass")
    for index in (1, 2, 3):
        x = x0+.06 + (x1-x0-.12) * index/4
        _rect(api, f"Transom divider {index}", x-.009, x+.009, .058, .085,
              transom+.025, z1-.06, "aluminium")
    _rect(api, "Transom horizontal divider", x0+.06, x1-.06, .057, .081,
          transom+.176, transom+.192, "aluminium")
    _rect(api, "Lock plate", x1-.145, x1-.105, .052, .068, .866, 1.008, "silver")
    _rect(api, "Lever handle", x1-.251, x1-.111, .026, .054, .95, .972, "silver")


def _gate(api, bounds):
    x0, x1, z0, z1 = bounds
    _frame(api, "Recessed security gate frame", bounds, .036, .11, .052, "darkmetal")
    _frame(api, "Bright gate track", (x0+.01, x1-.01, z0+.01, z1-.01),
           .026, .047, .024, "silver")
    _rect(api, "Glazed entry behind gate", x0+.052, x1-.052, .168, .185,
          z0+.052, z1-.052, "darkglass")
    _frame(api, "Inner entry surround", (x0+.052, x1-.052, z0+.052, z1-.052),
           .14, .19, .048, "aluminium")
    step = (x1-x0-.16)/11
    for i in range(12):
        x = x0 + .08 + i * step
        _rect(api, f"Folding gate upright {i + 1}", x-.014, x+.014, .046, .073,
              z0+.042, z1-.042, "silver")
        if i == 11:
            continue
        for z in (.65, 1.70):
            _rail(api, "Folding gate diagonal", (x, z-.22), (x+step, z+.22),
                  .057, .023, .018, "silver")
            _rail(api, "Folding gate diagonal", (x, z+.22), (x+step, z-.22),
                  .079, .023, .018, "silver")
    mid = (x0+x1)/2
    _rect(api, "Gate latch", mid-.064, mid+.064, .025, .055, 1.045, 1.18, "darkmetal")
    _rect(api, "Gate pull", mid+.093, mid+.127, .018, .046, .992, 1.216, "silver")


def _grille(api):
    _frame(api, "Perimeter mounting frame", (-1, 1, 0, 1.2),
           -.08, 0, .049, "darkmetal")
    for x in (-.83, -.55, -.27, 0, .27, .55, .83):
        _rect(api, "Vertical grille picket", x-.012, x+.012, -.058, -.033,
              .048, 1.152, "silver")
    for x in (-.75, -.25, .25, .75):
        _frame(api, "Tall geometric grille motif", (x-.086, x+.086, .302, .898),
               -.077, -.053, .023, "silver")
    for x in (-.5, 0, .50):
        _frame(api, "Short geometric grille motif", (x-.079, x+.079, .39, .81),
               -.077, -.053, .023, "silver")
    for z in (.245, .951):
        _rect(api, "Horizontal grille support", -.952, .952, -.047, -.02,
              z-.013, z+.013, "darkmetal")


def _round_tube(api, name, profile, material, sides=20):
    """Sweep an open tube in the YZ plane with an explicit hollow wall."""
    outer = []
    inner = []
    for i, (x, y, z, radius) in enumerate(profile):
        previous = profile[max(i-1, 0)]
        following = profile[min(i+1, len(profile)-1)]
        dy, dz = following[1]-previous[1], following[2]-previous[2]
        length = hypot(dy, dz)
        for ring, r in ((outer, radius), (inner, radius-.014)):
            ring.extend((x+r*cos(2*pi*k/sides), y+r*dz/length*sin(2*pi*k/sides),
                         z-r*dy/length*sin(2*pi*k/sides)) for k in range(sides))
    faces = []
    ring_count = len(profile)
    offset = ring_count * sides
    for row in range(ring_count-1):
        for k in range(sides):
            a = row*sides+k
            b = row*sides+(k+1) % sides
            faces.append((a, b, b+sides, a+sides))
            faces.append((a+offset, a+offset+sides, b+offset+sides, b+offset))
    for k in range(sides):
        next_k = (k+1) % sides
        faces.append((next_k, k, k+offset, next_k+offset))
        a, b = offset-sides+k, offset-sides+next_k
        faces.append((a, b, b+offset, a+offset))
    api.mesh(name, outer+inner, faces, material)


def _ac(api):
    _rect(api, "Enamel condenser case", -.55, .548, -.478, -.07, .103, .8, "ivory")
    _rect(api, "Dark fan recess", -.506, .058, -.485, -.478, .159, .734, "darkmetal")
    _round_tube(api, "Fan opening rim", [(-.224, -.5, .446, .265),
                                      (-.224, -.485, .446, .265)], "silver", 32)
    for k in range(6):
        angle = k * pi / 3
        _rail(api, "Fan impeller blade",
              (-.224+.038*cos(angle), .446+.038*sin(angle)),
              (-.224+.215*cos(angle+.38), .446+.215*sin(angle+.38)),
              -.487, .068, .008, "black")
    _round_tube(api, "Fan hub rim", [(-.224, -.495, .446, .059),
                                   (-.224, -.484, .446, .059)], "silver", 16)
    for i in range(-7, 8):
        z = i*.033
        half = (.254**2-z**2)**.5
        _rect(api, "Horizontal fan guard", -.224-half, -.224+half,
              -.5, -.495, .446+z-.004, .446+z+.004, "silver")
    for x in (-.328, -.224, -.12):
        _rect(api, "Vertical fan guard", x-.004, x+.004,
              -.498, -.492, .219, .673, "silver")
    for i in range(6):
        z = .258 + i*.066
        _rect(api, "Front casing seam", .14, .501, -.483, -.477, z, z+.011, "concrete")
        _rect(api, "Side cooling vent", .549, .55, -.386, -.145, z, z+.017, "darkmetal")
    for x in (-.411, .411):
        _rect(api, "Wall mounting plate", x-.034, x+.034, -.038, 0, 0, .184, "darkmetal")
        _rect(api, "Condenser mounting shelf", x-.031, x+.031, -.453, -.038,
              .076, .108, "darkmetal")
        # Wedge-shaped mounting brace below the horizontal shelf.
        coords = [(y, z) for y, z in ((-.038, .021), (-.038, .076), (-.371, .076))]
        verts = [(side, y, z) for side in (x-.021, x+.021) for y, z in coords]
        api.mesh("Angled condenser bracket", verts,
                 [(2, 1, 0), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)],
                 "darkmetal")


def _drainpipe(api):
    shaft_y = -.104
    radius = .069
    path = [(0, -.252, .069, radius), (0, -.217, .069, radius), (0, -.184, .10, radius),
            (0, -.128, .20, radius), (0, shaft_y, .34, radius),
            (0, shaft_y, 2.53, radius)]
    bend = .201
    for k in range(1, 9):
        angle = k * pi / 16
        path.append((0, shaft_y+bend*(cos(angle)-1), 2.53+bend*sin(angle), radius))
    path.append((0, -.36, 2.731, radius))
    _round_tube(api, "Hollow drain with swept ends", path, "ivory")
    for z in (.48, 1.38, 2.32):
        _round_tube(api, "Pipe collar", [(0, shaft_y, z-.026, .081),
                                        (0, shaft_y, z+.026, .081)], "concrete")
        _rect(api, "Pipe collar mounting tab", -.088, .088, -.075, 0,
              z-.026, z+.026, "concrete")


def build_facades(api):
    door = (.88, 2.16, 0, 2.43)
    wide_window = (2.86, 5.71, .92, 2.36)
    gate = (.66, 3.46, 0, 2.45)
    gate_window = (3.83, 5.93, .92, 2.36)
    ribbon = (.52, 5.98, 1.10, 2.44)
    sliders = (.56, 5.94, 0, 2.45)
    rear_window = (6.85, 7.85, .82, 2.02)

    api.part("F01", "Door + Window")
    _wall(api, 6.5, (door, wide_window))
    _door(api, door)
    _glazing(api, wide_window, 2)
    api.finish()

    api.part("F02", "Grilled Entry")
    _wall(api, 6.5, (gate, gate_window))
    _gate(api, gate)
    _glazing(api, gate_window, 2)
    api.finish()

    api.part("F03", "Upper Window")
    _wall(api, 6.5, (ribbon,))
    _glazing(api, ribbon, 6)
    api.finish()

    api.part("F04", "Sliding Doors")
    _wall(api, 6.5, (sliders,))
    _glazing(api, sliders, 4, sill=False)
    api.finish()

    api.part("S01", "Blank Side Wall")
    _wall(api, 8.5, ())
    api.finish()

    api.part("S02", "Small Side Window")
    _wall(api, 8.5, (rear_window,))
    _glazing(api, rear_window, 2)
    api.finish()

    api.part("A01", "Window Grille")
    _grille(api)
    api.finish()

    api.part("A02", "AC Condenser")
    _ac(api)
    api.finish()

    api.part("A03", "Drainpipe")
    _drainpipe(api)
    api.finish()
