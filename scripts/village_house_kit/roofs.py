from math import ceil, hypot, pi, sin, cos


def build_roofs(api):
    def box_bounds(name, x, y, z, material):
        api.box(name, tuple((low + high) / 2 for low, high in (x, y, z)),
                tuple(high - low for low, high in (x, y, z)), material)

    def bar(run, name, low, high, base, top, thickness, material):
        axis, position = run
        transverse = (position - thickness / 2, position + thickness / 2)
        local = (low, high)
        x, y = (local, transverse) if axis == 0 else (transverse, local)
        box_bounds(name, x, y, (base, top), material)

    def breeze_pattern(run, start, end, base, height, rows, color):
        # Square surrounds with a four-lobed pierced center. Every opening passes through.
        axis, position = run
        size = height / rows
        columns = max(1, round((end - start) / size))
        width = (end - start) / columns
        shape = (
            (-.28, -.28), (-.14, -.28), (-.10, -.39), (.10, -.39),
            (.14, -.28), (.28, -.28), (.28, -.14), (.39, -.10),
            (.39, .10), (.28, .14), (.28, .28), (.14, .28),
            (.10, .39), (-.10, .39), (-.14, .28), (-.28, .28),
            (-.28, .14), (-.39, .10), (-.39, -.10), (-.28, -.14),
        )
        vertices, faces = [], []
        n = len(shape)
        for column in range(columns):
            s = start + (column + .5) * width
            for row in range(rows):
                z = base + (row + .5) * size
                offset = len(vertices)
                for thickness in (-.063, .063):
                    for contour in (False, True):
                        for u, v in shape:
                            scale = .466 / max(abs(u), abs(v)) if contour else 1
                            along = s + u * scale * width
                            across = position + thickness
                            local_z = z + v * scale * size
                            vertices.append((along, across, local_z) if axis == 0
                                            else (across, along, local_z))
                for i in range(n):
                    j = (i + 1) % n
                    for face in ((i, n + i, n + j, j), (2*n + i, 2*n + j, 3*n + j, 3*n + i),
                                 (i, j, 2*n + j, 2*n + i), (n + i, 3*n + i, 3*n + j, n + j)):
                        ordered = face if axis == 0 else tuple(reversed(face))
                        faces.append(tuple(offset + k for k in ordered))
        api.mesh("Pierced concrete blocks", vertices, faces, color)
        for joint in range(columns + 1):
            s = start + joint * width
            bar(run, "Vertical block joint", s - .018, s + .018,
                base, base + height, .145, "ivory")
        for joint in range(rows + 1):
            z = base + joint * size
            bar(run, "Horizontal block joint", start, end, z - .018, z + .018, .145, "ivory")

    for slab, width, depth in (("B01", 3.5, 1.0), ("B02", 6.5, 1.5)):
        api.part(slab, "Short concrete slab" if slab == "B01" else "Wide concrete slab")
        box_bounds("Concrete slab", (0, width), (-depth, 0), (-.23, -.045), "concrete")
        box_bounds("Balcony surface and nosing", (0, width), (-depth, 0), (-.045, 0), "coping")
        api.finish()

        inset = .105
        runs = [((0, -depth + inset), inset, width - inset),
                ((1, inset), -depth + inset, -.075),
                ((1, width - inset), -depth + inset, -.075)]
        for variant, title, material in (("L01", "Glass", "darkmetal"),
                                         ("L02", "Metal", "brownmetal"),
                                         ("L03", "Breeze-block", "ivory")):
            api.part(f"{variant}-{slab}", f"{title} railing for {slab}")
            for (axis, position), start, end in runs:
                run = axis, position
                if variant == "L03":
                    bar(run, "Concrete toe", start - .09, end + .06, 0, .13, .18, "concrete")
                    breeze_pattern(run, start, end, .14, .78, 2, "green")
                    bar(run, "Concrete coping", start - .09, end + .06, .92, 1.01, .19, "coping")
                    for s in (start, end):
                        bar(run, "Concrete pier", s - .068, s + .068, 0, 1.02, .166, "ivory")
                    continue

                posts = ceil((end - start) / 1.35)
                handrail_width = .08 if variant == "L01" else .095
                for index in range(posts + 1):
                    if axis == 1 and index == 0:
                        continue
                    s = start + index * (end - start) / posts
                    bar(run, "Railing post base", s - .047, s + .047, 0, .027, .09, material)
                    bar(run, "Railing post", s - .029, s + .029, .025, 1.02, .058, material)
                bar(run, "Handrail", start - .041, end + .04, .982, 1.035, handrail_width,
                    "silver" if variant == "L01" else material)
                if variant == "L01":
                    for index in range(posts):
                        low = start + index * (end - start) / posts
                        high = start + (index + 1) * (end - start) / posts
                        bar(run, "Tinted glass", low + .033, high - .033, .082, .984, .025, "glassrail")
                else:
                    for z in (.125, .906):
                        bar(run, "Horizontal rail", start, end, z - .02, z + .02, .052, material)
                    pickets = ceil((end - start) / .142)
                    for index in range(1, pickets):
                        s = start + index * (end - start) / pickets
                        bar(run, "Vertical baluster", s - .014, s + .014, .143, .887, .031, material)
            api.finish()

    roof_x, roof_y = 7.5, 8.5
    for variant, title in (("R01", "Solid parapet"), ("R02", "Breeze-block parapet")):
        api.part(variant, title)
        box_bounds("Concrete roof slab", (0, roof_x), (0, roof_y), (0, .20), "concrete")
        box_bounds("Flat roof deck", (.12, roof_x - .12), (.12, roof_y - .12), (.20, .24), "roofdeck")
        if variant == "R01":
            for offset, base, top, material in ((.025, .20, .90, "concrete"), (0, .90, .962, "coping")):
                inner = .255
                box_bounds("Front parapet", (offset, roof_x - offset), (offset, inner), (base, top), material)
                box_bounds("Rear parapet", (offset, roof_x - offset), (roof_y - inner, roof_y - offset),
                           (base, top), material)
                for low, high in ((offset, inner), (roof_x - inner, roof_x - offset)):
                    box_bounds("Side parapet", (low, high), (inner, roof_y - inner), (base, top), material)
        else:
            for axis, position, length in ((0, .16, roof_x), (0, roof_y - .16, roof_x),
                                           (1, .16, roof_y), (1, roof_x - .16, roof_y)):
                run = axis, position
                bar(run, "Parapet plinth", .26, length - .26, .20, .44, .225, "concrete")
                breeze_pattern(run, .26, length - .26, .44, .43, 1, "green")
                bar(run, "Parapet coping", .24, length - .24, .87, .948, .24, "coping")
            for x in (.16, roof_x - .16):
                for y in (.16, roof_y - .16):
                    api.box("Corner pier", (x, y, .60), (.28, .28, .80), "ivory")
                    api.box("Pier cap", (x, y, 1.012), (.32, .32, .07), "coping")
        api.finish()

    api.part("R03", "Red terracotta hipped roof")
    box_bounds("Concrete eave slab", (0, roof_x), (0, roof_y), (0, .195), "concrete")
    box_bounds("Fascia coping", (0, roof_x), (0, roof_y), (.195, .246), "coping")
    corners = [(.080, .080, .25), (roof_x - .080, .080, .25),
               (roof_x - .080, roof_y - .080, .25), (.080, roof_y - .080, .25)]
    ridge_nodes = [(roof_x / 2, 3.62, 1.78), (roof_x / 2, roof_y - 3.62, 1.78)]
    # Closed watertight liner under the lapped tile courses.
    api.mesh("Hipped roof substrate", corners + ridge_nodes,
             [(3, 2, 1, 0), (0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)],
             "terracotta")

    def mix(a, b, t):
        return tuple(lo + (hi - lo) * t for lo, hi in zip(a, b))

    for side, (a, b) in enumerate(zip(corners, corners[1:] + corners[:1])):
        c, d = ((ridge_nodes[0], ridge_nodes[0]), (ridge_nodes[0], ridge_nodes[1]),
                (ridge_nodes[1], ridge_nodes[1]), (ridge_nodes[1], ridge_nodes[0]))[side]

        for palette, material in enumerate(("terracotta", "terracotta2")):
            vertices, faces = [], []
            courses = 10
            for row in range(courses):
                low, high = row / courses, min(.997, (row + 1.05) / courses)
                front_start, front_end = mix(a, c, low), mix(b, d, low)
                length = hypot(front_end[0] - front_start[0], front_end[1] - front_start[1])
                count = max(1, round(length / .32))
                for tile in range(count):
                    if int((tile * 3 + row * 7 + side * 2) % 11 < 3) != palette:
                        continue
                    offset = len(vertices)
                    for slope, lap in ((low, .037), (low + .011, .034), (high, .008)):
                        start, end = mix(a, c, slope), mix(b, d, slope)
                        for i in range(7):
                            u = i / 6
                            x, y, z = mix(start, end, (tile + u) / count)
                            roll = .047 * sin(pi * u) ** 2
                            vertices.append((x, y, z + lap + roll))
                    for slope in range(2):
                        for i in range(6):
                            j = offset + 7 * slope + i
                            faces.append((j, j + 1, j + 8, j + 7))
                    for i in range(7):
                        x, y, z = vertices[offset + i]
                        vertices.append((x, y, z - .031))
                    for i in range(6):
                        j = offset + i
                        faces.append((j + 1, j, j + 21, j + 22))
            if faces:
                api.mesh("Lapped terracotta roof tiles", vertices, faces, material)

    hip_edges = [(corners[i], ridge_nodes[i // 2]) for i in range(4)]
    for a, b in hip_edges + [tuple(ridge_nodes)]:
        dx, dy = b[0] - a[0], b[1] - a[1]
        horizontal_length = hypot(dx, dy)
        radius = .108
        count = ceil(horizontal_length / .39)
        vertices, faces = [], []
        for i in range(count):
            offset = len(vertices)
            for t, bevel in ((i / count, .93), ((i + .095) / count, 1),
                              ((i + .9) / count, 1), ((i + 1) / count, .93)):
                x, y, z = mix(a, b, t)
                for j in range(9):
                    angle = pi * j / 8
                    across = radius * bevel * cos(angle)
                    vertices.append((x - dy / horizontal_length * across,
                                     y + dx / horizontal_length * across,
                                     z + .036 + radius * bevel * sin(angle)))
            for ring in range(3):
                for j in range(8):
                    k = offset + ring * 9 + j
                    faces.append((k, k + 1, k + 10, k + 9))
            faces.append(tuple(offset + i for i in reversed(range(9))))
            faces.append(tuple(offset + 27 + i for i in range(9)))
        api.mesh("Terracotta barrel cap", vertices, faces, "terracotta")
    api.finish()
