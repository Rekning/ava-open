# Simplify a plotted AutoCAD floor plan (vector PDF with its layers) into a presentation plan.
# Nothing is redrawn by hand: walls are traced from the wall layers of the PDF, doors, stairs and
# fittings are the PDF's own linework, room names are the PDF's own text. Engineering layers are dropped.
#   python3 -I build_plan.py <pdf> <out-prefix> <config.json>
import sys, json, math, os
import numpy as np, cv2, pymupdf

WALL = ['AA Bricks and Blocks', 'AA Brick and Block Hatch', 'AA Insulation Hatch', 'AA Insulation', 'AA Plaster',
        'AA CAVITY CLOSER', 'AA Timber Section', 'AA Insulation Quilt', 'AA Render', 'AA Cladding']
DOORS = ['Windows Doors']
FRAMES = ['AA Windows Doors', 'PD Windows Doors']
STAIRS = ['AA STAIRS']
FIT = ['AA Kitchen Fittings', 'AA Sanitaryware']
NAMES = 'AA Text Room Names'

def path_d(d, fx, fy):
    out, cur = [], None
    def P(pt): return '%.1f %.1f' % (fx(pt.x), fy(pt.y))
    for it in d['items']:
        k = it[0]
        if k == 'l':
            a, b = it[1], it[2]
            if cur is None or abs(cur[0] - a.x) > 0.02 or abs(cur[1] - a.y) > 0.02: out.append('M' + P(a))
            out.append('L' + P(b)); cur = (b.x, b.y)
        elif k == 'c':
            a, b, c, e = it[1:5]
            if cur is None or abs(cur[0] - a.x) > 0.02 or abs(cur[1] - a.y) > 0.02: out.append('M' + P(a))
            out.append('C' + P(b) + ' ' + P(c) + ' ' + P(e)); cur = (e.x, e.y)
        elif k == 're':
            r = it[1]; out.append('M%.1f %.1fH%.1fV%.1fH%.1fZ' % (fx(r.x0), fy(r.y0), fx(r.x1), fy(r.y1), fx(r.x0))); cur = None
        elif k == 'qu':
            q = it[1]; out.append('M' + P(q.ul) + 'L' + P(q.ur) + 'L' + P(q.lr) + 'L' + P(q.ll) + 'Z'); cur = None
    return ''.join(out)

def stacks(mask, lmin, lmax, tmin, tmax, tol):
    """Gaps between wall runs along x that repeat, row after row, for about one wall thickness."""
    H, W = mask.shape
    found, active = [], []   # active: [x0, x1, y0, ylast, x0min, x1max]
    for y in range(H):
        row = mask[y]
        idx = np.flatnonzero(np.diff(row.astype(np.int8)))
        runs = []
        if row.any():
            # zero-runs strictly between wall pixels
            edges = idx + 1
            starts = [e for e in edges if row[e] == 0]
            ends = [e for e in edges if row[e] == 1]
            j = 0
            for s in starts:
                while j < len(ends) and ends[j] <= s: j += 1
                if j < len(ends):
                    e = ends[j]
                    if lmin <= e - s <= lmax: runs.append((s, e))
        nxt = []
        for (s, e) in runs:
            hit = None
            for a in active:
                if a[3] == y - 1 and abs(a[0] - s) <= tol and abs(a[1] - e) <= tol: hit = a; break
            if hit:
                hit[0], hit[1], hit[3] = s, e, y
                hit[4] = max(hit[4], s); hit[5] = min(hit[5], e); nxt.append(hit); active.remove(hit)
            else: nxt.append([s, e, y, y, s, e])
        for a in active:
            h = a[3] - a[2] + 1
            if tmin <= h <= tmax and a[5] - a[4] >= lmin: found.append((a[4], a[2], a[5], a[3] + 1))
        active = nxt
    for a in active:
        h = a[3] - a[2] + 1
        if tmin <= h <= tmax and a[5] - a[4] >= lmin: found.append((a[4], a[2], a[5], a[3] + 1))
    return found

def main():
    pdf, out, cfg = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
    mm_pt = cfg.get('mm_per_pt', 25.4 / 72 * 50)          # 1:50 plot
    s = cfg.get('px_per_pt', 6.0)
    mm_px = mm_pt / s
    mm = lambda v: int(round(v / mm_px))
    def render(keep, box, thr=215):
        doc = pymupdf.open(pdf)
        oc = doc.get_ocgs()
        doc.set_layer(-1, on=[x for x, v in oc.items() if v['name'] in keep], off=[x for x, v in oc.items() if v['name'] not in keep])
        tmp = out + '-layers.pdf'
        doc.save(tmp)
        pw = pymupdf.open(tmp)[0]; pw.remove_rotation()
        pm = pw.get_pixmap(matrix=pymupdf.Matrix(s, s), clip=box, colorspace=pymupdf.csGRAY, alpha=False)
        os.remove(tmp)
        return (np.frombuffer(pm.samples, np.uint8).reshape(pm.height, pm.width) < thr).astype(np.uint8)
    keep = set(WALL) - set(cfg.get('wall_layers_off', [])) | set(cfg.get('wall_layers_on', []))
    p = pymupdf.open(pdf)[0]; p.remove_rotation()
    dr = p.get_drawings()
    box = None
    for d in dr:
        if d.get('layer') == 'AA Bricks and Blocks': box = d['rect'] if box is None else box | d['rect']
    if cfg.get('clip'): box = pymupdf.Rect(cfg['clip'])
    pad = cfg.get('pad_pt', 40)
    box = box + (-pad, -pad, pad, pad)
    raw = render(keep, box)
    frames = render(set(FRAMES + ['AA GLAZING'] + cfg.get('barrier_layers', [])), box, 250)
    hatch = render(set(cfg.get('hatch_layers', ['AA Brick and Block Hatch', 'AA Insulation Hatch', 'AA Insulation Quilt', 'AA Timber Section'])), box, 250)
    k = lambda v: cv2.getStructuringElement(cv2.MORPH_RECT, (max(1, mm(v)), max(1, mm(v))))
    wall = cv2.morphologyEx(raw, cv2.MORPH_CLOSE, k(cfg.get('close_mm', 170)))
    wall = cv2.morphologyEx(wall, cv2.MORPH_OPEN, k(cfg.get('open_mm', 45)))
    # a wall is hatched in the drawing; lines with no hatch beside them (beams over, dashed outlines) are not walls
    hz = cv2.dilate(cv2.morphologyEx(hatch, cv2.MORPH_CLOSE, k(170)), k(cfg.get('hatch_reach_mm', 130)))
    unhatched = wall & (1 - hz)
    wall = wall & hz
    wall = cv2.morphologyEx(wall, cv2.MORPH_OPEN, k(cfg.get('open_mm', 45)))
    for r in cfg.get('erase_mm', []):   # [x0,y0,x1,y1] in drawing mm: things on the wall layers that are not walls
        wall[mm(r[1]):mm(r[3]), mm(r[0]):mm(r[2])] = 0
    for r in cfg.get('add_wall_mm', []):
        wall[mm(r[1]):mm(r[3]), mm(r[0]):mm(r[2])] = 1
    # drop loose specks
    n, lab, st, _ = cv2.connectedComponentsWithStats(wall, 8)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] * mm_px * mm_px < cfg.get('min_wall_mm2', 60000): wall[lab == i] = 0
    H, W = wall.shape

    lmin, lmax = mm(cfg.get('gap_min_mm', 350)), mm(cfg.get('gap_max_mm', 6000))
    tmin, tmax, tol = mm(cfg.get('thick_min_mm', 70)), mm(cfg.get('thick_max_mm', 520)), mm(cfg.get('jamb_tol_mm', 45))
    cand = [(x0, y0, x1, y1, 'h') for (x0, y0, x1, y1) in stacks(wall, lmin, lmax, tmin, tmax, tol)]
    cand += [(y0, x0, y1, x1, 'v') for (x0, y0, x1, y1) in stacks(np.ascontiguousarray(wall.T), lmin, lmax, tmin, tmax, tol)]
    for r in cfg.get('add_opening_mm', []): cand.append((mm(r[0]), mm(r[1]), mm(r[2]), mm(r[3]), 'h' if r[2] - r[0] > r[3] - r[1] else 'v'))
    # keep a gap only where at least one side of it is the end of a wall, not the face of one
    def end_len(x, y, vertical):
        if not (0 <= x < W and 0 <= y < H) or not wall[y, x]: return 10 ** 6
        a = b = 0
        if vertical:
            while y - a - 1 >= 0 and wall[y - a - 1, x]: a += 1
            while y + b + 1 < H and wall[y + b + 1, x]: b += 1
        else:
            while x - a - 1 >= 0 and wall[y, x - a - 1]: a += 1
            while x + b + 1 < W and wall[y, x + b + 1]: b += 1
        return a + b + 1
    good = []
    for (x0, y0, x1, y1, o) in cand:
        pr = [3, 8, 14, 20]   # the cut edge of a traced wall can be ragged: look a little way into it
        if o == 'h':
            ea = min(end_len(x0 - q, (y0 + y1) // 2, True) for q in pr); eb = min(end_len(x1 + q - 1, (y0 + y1) // 2, True) for q in pr); t = y1 - y0; L = x1 - x0
        else:
            ea = min(end_len((x0 + x1) // 2, y0 - q, False) for q in pr); eb = min(end_len((x0 + x1) // 2, y1 + q - 1, False) for q in pr); t = x1 - x0; L = y1 - y0
        lim = t + mm(cfg.get('end_tol_mm', 140))
        ends = (ea <= lim) + (eb <= lim)
        # two wall ends facing each other: an opening. One wall end facing the side of another wall: a doorway at most
        framed = frames[y0:y1, x0:x1].sum() >= 0.6 * L   # a door or screen is drawn across it
        if ends == 2 or (ends == 1 and (L <= mm(cfg.get('one_end_max_mm', 1300)) or (framed and L <= mm(cfg.get('framed_max_mm', 2600))))): good.append((x0, y0, x1, y1, o))
    if cfg.get('trace'):
        for c in cand: print('cand', [round(v / 4) for v in c[:4]], c[4], 'kept' if c in good else 'dropped')
    cand = good
    closed = wall | cv2.dilate(frames, k(cfg.get('frame_grow_mm', 90)))
    for r in cfg.get('seal_mm', []): closed[mm(r[1]):mm(r[3]), mm(r[0]):mm(r[2])] = 1
    for (x0, y0, x1, y1, o) in cand: closed[y0:y1, x0:x1] = 1
    ff = np.zeros((H + 2, W + 2), np.uint8)
    work = (closed * 255).astype(np.uint8)
    cv2.floodFill(work, ff, (0, 0), 128)
    outside = (work == 128)
    # the barrier was thickened to close hairline gaps in the glazing; bring the outside back up to the glass line
    thin = wall | cv2.dilate(frames, k(cfg.get('frame_thin_mm', 24)))
    for r in cfg.get('seal_mm', []): thin[mm(r[1]):mm(r[3]), mm(r[0]):mm(r[2])] = 1
    for (x0, y0, x1, y1, o) in cand: thin[y0:y1, x0:x1] = 1
    og = outside.astype(np.uint8); k3 = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    for _ in range(mm(cfg.get('frame_grow_mm', 90)) // 2 + 6): og = cv2.dilate(og, k3) & (1 - thin)
    outside = og.astype(bool)
    inside = ((closed == 0) & ~outside).astype(np.uint8)
    floor = ((wall == 0) & ~outside).astype(np.uint8)
    roomm = floor.copy()
    for (x0, y0, x1, y1, o) in cand: roomm[y0:y1, x0:x1] = 0
    nR, labR, stR, cenR = cv2.connectedComponentsWithStats(roomm, 4)
    # small sealed pockets with no room name (ducts, boxed piers) are not floor
    named = set()
    for t in p.get_texttrace():
        if t.get('layer') != NAMES: continue
        bb = t['bbox']; cx, cy = int(((bb[0] + bb[2]) / 2 - box.x0) * s), int(((bb[1] + bb[3]) / 2 - box.y0) * s)
        if 0 <= cx < W and 0 <= cy < H: named.add(int(labR[cy, cx]))
    voids = 0.0
    for i in range(1, nR):
        a = stR[i, cv2.CC_STAT_AREA] * mm_px * mm_px / 1e6
        if i not in named and a < cfg.get('void_max_m2', 30):
            x, y, w_, h_ = stR[i, 0], stR[i, 1], stR[i, 2], stR[i, 3]
            touch = cv2.dilate((labR[y:y + h_, x:x + w_] == i).astype(np.uint8), k3)
            others = set(np.unique(labR[y:y + h_, x:x + w_][touch.astype(bool)])) - {0, i}
            cnd = np.zeros((h_, w_), bool)
            for (x0, y0, x1, y1, o) in cand: cnd[max(0, y0 - y):max(0, y1 - y), max(0, x0 - x):max(0, x1 - x)] = True
            if not others and not (touch.astype(bool) & cnd).any():
                floor[labR == i] = 0; voids += a
    ext = []
    d3 = cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7))
    for (x0, y0, x1, y1, o) in cand:
        m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 1
        ring = cv2.dilate(m, d3).astype(bool) & ~m.astype(bool)
        if (ring & outside).any() and (ring & floor.astype(bool)).sum() > 20: ext.append((x0, y0, x1, y1, o))

    # room names: the PDF's own text, joined where a name is set on two lines
    spans = []
    for t in p.get_texttrace():
        if t.get('layer') != NAMES: continue
        bb = pymupdf.Rect(t['bbox'])
        if not bb.intersects(box): continue
        spans.append([''.join(chr(c[0]) for c in t['chars']).strip(), bb, t['size']])
    spans.sort(key=lambda a: (a[1].y0, a[1].x0))
    names = []
    for txt, bb, size in spans:
        if not txt: continue
        for nme in names:
            if abs((nme[1].x0 + nme[1].x1) / 2 - (bb.x0 + bb.x1) / 2) < size * 2.2 and 0 <= bb.y0 - nme[1].y1 < size * 0.9:
                nme[0] += ' ' + txt; nme[1] |= bb; break
        else: names.append([txt, pymupdf.Rect(bb), size])
    ren = cfg.get('rename', {})
    rooms, leaks = [], []
    for txt, bb, size in names:
        cx, cy = ((bb.x0 + bb.x1) / 2 - box.x0) * s, ((bb.y0 + bb.y1) / 2 - box.y0) * s
        lid = int(labR[int(min(H - 1, max(0, cy))), int(min(W - 1, max(0, cx)))])
        if lid == 0:   # a label can sit on a fitting line or wall: look around it
            ys, xs = np.nonzero(labR[max(0, int(cy) - 40):int(cy) + 40, max(0, int(cx) - 40):int(cx) + 40])
            if len(ys): lid = int(labR[max(0, int(cy) - 40) + ys[0], max(0, int(cx) - 40) + xs[0]])
        is_out = bool(outside[int(min(H - 1, max(0, cy))), int(min(W - 1, max(0, cx)))])
        area = stR[lid, cv2.CC_STAT_AREA] * mm_px * mm_px / 1e6 if lid else 0.0
        label = ren.get(txt, txt)
        rooms.append({'name': txt, 'label': label, 'x': cx * mm_px, 'y': cy * mm_px, 'room': lid, 'area_m2': round(area, 2), 'outside': is_out})
        if is_out and txt not in cfg.get('outdoor', ['Porch']): leaks.append(txt)

    # ---- SVG, in centimetres of the building ----
    u = mm_px / 10.0
    fx = lambda x: (x - box.x0) * s * u
    fy = lambda y: (y - box.y0) * s * u
    ys, xs = np.nonzero(wall)
    marg = cfg.get('margin_cm', 60)
    vx0, vy0, vx1, vy1 = xs.min() * u - marg, ys.min() * u - marg, xs.max() * u + marg, ys.max() * u + marg + cfg.get('foot_cm', 170)
    # "turn": true lays the plan on its side (a quarter turn anticlockwise) with the names kept upright
    turn = bool(cfg.get('turn'))
    ex0, ey0, ex1, ey1 = (ys.min() * u, -xs.max() * u, ys.max() * u, -xs.min() * u) if turn else (xs.min() * u, ys.min() * u, xs.max() * u, ys.max() * u)
    if turn: vx0, vy0, vx1, vy1 = ex0 - marg, ey0 - marg, ex1 + marg, ey1 + marg + cfg.get('foot_cm', 170)
    if cfg.get('aspect'):   # pad the sheet to a set width / height, drawing kept in the middle
        w_, h_ = vx1 - vx0, vy1 - vy0
        if w_ / h_ < cfg['aspect']: d = (h_ * cfg['aspect'] - w_) / 2; vx0 -= d; vx1 += d
        else: d = (w_ / cfg['aspect'] - h_) / 2; vy0 -= d; vy1 += d
    cnts, hier = cv2.findContours((wall * 255).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    wd = []
    for c in cnts:
        c = cv2.approxPolyDP(c, cfg.get('simplify_px', 2.2), True)
        if len(c) < 3: continue
        wd.append('M' + 'L'.join('%.1f %.1f' % (pt[0][0] * u, pt[0][1] * u) for pt in c) + 'Z')
    col = cfg.get('colours', {})
    INK, SOFT, PAPER, ACC, FLOOR = col.get('ink', '#2B2622'), col.get('soft', '#8C8479'), col.get('paper', '#FFFFFF'), col.get('accent', '#995B45'), col.get('floor', '#F6F2EA')
    full = not cfg.get('mini')
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="%.0f %.0f %.0f %.0f" font-family="Nunito, \'Helvetica Neue\', Arial, sans-serif">' % (vx0, vy0, vx1 - vx0, vy1 - vy0)]
    if cfg.get('font_css'): svg.append('<style>' + cfg['font_css'] + '</style>')
    svg.append('<rect x="%.0f" y="%.0f" width="%.0f" height="%.0f" fill="%s"/>' % (vx0, vy0, vx1 - vx0, vy1 - vy0, PAPER))
    if turn: svg.append('<g transform="rotate(-90)">')
    # floor tint: every enclosed room
    fl = floor
    fc, _ = cv2.findContours((fl * 255).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    fd = []
    for c in fc:
        c = cv2.approxPolyDP(c, 2.2, True)
        if len(c) >= 3: fd.append('M' + 'L'.join('%.1f %.1f' % (pt[0][0] * u, pt[0][1] * u) for pt in c) + 'Z')
    svg.append('<path d="%s" fill="%s" fill-rule="evenodd"/>' % (''.join(fd), FLOOR))
    cm_ = cfg.get('line_margin_mm', 250) / mm_pt
    bx0, by0, bx1, by1 = box.x0 + xs.min() / s - cm_, box.y0 + ys.min() / s - cm_, box.x0 + xs.max() / s + cm_, box.y0 + ys.max() / s + cm_
    def layer_paths(layers, clipbox=None):
        ds = []
        for d in dr:
            r = d['rect']   # a straight line has an empty rectangle, so test the corners ourselves
            if d.get('layer') in layers and r.x0 >= bx0 and r.x1 <= bx1 and r.y0 >= by0 and r.y1 <= by1 and r.width < box.width and r.height < box.height:
                ds.append(path_d(d, fx, fy))
        return ''.join(ds)
    if full:
        svg.append('<path d="%s" fill="none" stroke="%s" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>' % (layer_paths(set(FIT) - set(cfg.get('layers_off', []))), col.get('fit', '#B9B1A5')))
    svg.append('<path d="%s" fill="none" stroke="%s" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' % (layer_paths(set(STAIRS)), SOFT))
    svg.append('<path d="%s" fill="none" stroke="%s" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' % (layer_paths(set(DOORS)), INK))
    # glazing and external doors: a light frame across each opening in the outside walls
    for (x0, y0, x1, y1, o) in ext:
        X0, Y0, X1, Y1 = x0 * u, y0 * u, x1 * u, y1 * u
        svg.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s" stroke-width="1.6"/>' % (X0, Y0, X1 - X0, Y1 - Y0, PAPER, INK))
        if frames[y0:y1, x0:x1].sum() > 0.5 * max(x1 - x0, y1 - y0) and not cfg.get('no_frames'): continue
        if o == 'h': svg.append('<path d="M%.1f %.1fH%.1f" stroke="%s" stroke-width="1.6"/>' % (X0, (Y0 + Y1) / 2, X1, INK))
        else: svg.append('<path d="M%.1f %.1fV%.1f" stroke="%s" stroke-width="1.6"/>' % ((X0 + X1) / 2, Y0, Y1, INK))
    if not cfg.get('no_frames'):
        svg.append('<path d="%s" fill="none" stroke="%s" stroke-width="%.1f" stroke-linecap="round"/>' % (layer_paths(set(FRAMES + ['AA GLAZING']) - set(cfg.get('layers_off', []))), INK, cfg.get('frame_w', 1.2)))
    svg.append('<path d="%s" fill="%s" fill-rule="evenodd"/>' % (''.join(wd), INK))
    if turn: svg.append('</g>')
    coll = (wall | cv2.dilate(frames, k3) | render(set(DOORS + STAIRS + FIT), box, 250)).astype(np.uint8)
    seen = set(); count = {}
    for r in rooms: count[r['room']] = count.get(r['room'], 0) + 1
    for r in rooms:
        key = (r['name'], r['room'])
        if key in seen: r['label'] = ''
        seen.add(key)
        if not r['label'] or r['outside'] or not r['room']: continue
        fs = cfg.get('small_cm', 20) if (r['name'] in cfg.get('small', []) or r['area_m2'] < cfg.get('small_room_m2', 2.2)) else cfg.get('label_cm', 26)
        r['fs'] = fs
        wpx, hpx = 0.58 * fs * len(r['label']) / u, 1.25 * fs / u
        cx, cy = r['x'] / mm_px, r['y'] / mm_px
        if count[r['room']] == 1 and r['area_m2'] < cfg.get('centre_room_m2', 6):   # a room of its own: sit the name in the middle of it
            x_, y_, w_, h_ = stR[r['room'], :4]
            dt = cv2.distanceTransform((labR[y_:y_ + h_, x_:x_ + w_] == r['room']).astype(np.uint8), cv2.DIST_L2, 5)
            # widest clear spot along the room's long axis
            iy, ix = np.unravel_index(np.argmax(dt), dt.shape)
            gx, gy = int(cenR[r['room']][0]) - x_, int(cenR[r['room']][1]) - y_
            if 0 <= gy < h_ and 0 <= gx < w_ and dt[gy, gx] >= 0.6 * dt.max(): ix, iy = gx, gy
            cx, cy = x_ + ix, y_ + iy
            if turn:
                if h_ < wpx * 1.05 and w_ > h_ * 1.3: r['rot'] = -90
            elif w_ < wpx * 1.05 and h_ > w_ * 1.3: r['rot'] = -90
        def clash(ax, ay):
            hw, hh = (hpx / 2, wpx / 2) if bool(r.get('rot')) != turn else (wpx / 2, hpx / 2)
            a0, a1, b0, b1 = int(ay - hh), int(ay + hh), int(ax - hw), int(ax + hw)
            if a0 < 0 or b0 < 0 or a1 >= H or b1 >= W: return 10 ** 9
            if labR[int(ay), int(ax)] != r['room']: return 10 ** 9
            return int(coll[a0:a1, b0:b1].sum())
        best = (clash(cx, cy), 0, cx, cy)
        if best[0] > 0:
            step = 6 / u
            for ring in range(1, int(cfg.get('nudge_max_cm', 110) / 6) + 1):
                for i in range(-ring, ring + 1):
                    for (dx, dy) in ((i, -ring), (i, ring), (-ring, i), (ring, i)):
                        c = clash(cx + dx * step, cy + dy * step)
                        if c < best[0]: best = (c, ring, cx + dx * step, cy + dy * step)
                if best[0] == 0: break
        r['x'], r['y'] = best[2] * mm_px, best[3] * mm_px
    fs = cfg.get('label_cm', 26)
    for r in rooms:
        if r['label'] is None or r['label'] == '' or r['name'] in cfg.get('hide', []): continue
        x, y = r['x'] / 10 + cfg.get('nudge', {}).get(r['name'], [0, 0])[0], r['y'] / 10 + cfg.get('nudge', {}).get(r['name'], [0, 0])[1]
        words = r['label'].split('\n')
        fs = r.get('fs', cfg.get('label_cm', 26))
        if turn: x, y = y, -x
        for i, wline in enumerate(words):
            svg.append('<text x="%.0f" y="%.0f" font-size="%d" font-weight="600" text-anchor="middle" fill="%s" stroke="%s" stroke-width="5" paint-order="stroke" stroke-linejoin="round"%s>%s</text>' % (x, y + (i - (len(words) - 1) / 2) * fs * 1.15 + fs * 0.35, fs, INK, FLOOR if not r['outside'] else PAPER, (' transform="rotate(-90 %.0f %.0f)"' % (x, y)) if r.get('rot') else '', wline.replace('&', '&amp;')))
    # scale bar, in metres, and the standing note
    bx, by = ex0, ey1 + marg * 0.55 + 30
    for i in range(5):
        svg.append('<rect x="%.1f" y="%.1f" width="100" height="8" fill="%s" stroke="%s" stroke-width="1"/>' % (bx + i * 100, by, INK if i % 2 == 0 else PAPER, INK))
    for i in range(6):
        svg.append('<text x="%.1f" y="%.1f" font-size="18" text-anchor="middle" fill="%s">%d%s</text>' % (bx + i * 100, by + 30, SOFT, i, ' m' if i == 5 else ''))
    if cfg.get('title'):
        svg.append('<text x="%.1f" y="%.1f" font-size="34" font-weight="700" fill="%s">%s</text>' % (bx, by + 92, INK, cfg['title']))
        if cfg.get('subtitle'): svg.append('<text x="%.1f" y="%.1f" font-size="20" fill="%s">%s</text>' % (bx, by + 122, SOFT, cfg['subtitle']))
    if cfg.get('north_deg') is not None:   # bearing of plan-up; the arrow is turned to point north
        nx, ny = ex1 - 70, by + 100
        ndeg = cfg['north_deg'] + (90 if turn else 0)
        ang = math.radians(-ndeg)
        svg.append('<g transform="translate(%.1f %.1f)"><circle r="30" fill="none" stroke="%s" stroke-width="1.4"/><path d="M0 -42L11 12L0 4L-11 12Z" fill="%s" transform="rotate(%.1f)"/><text x="%.1f" y="%.1f" font-size="18" font-weight="700" text-anchor="middle" fill="%s">N</text></g>' % (nx, ny, INK, INK, -ndeg, 58 * math.sin(ang), -58 * math.cos(ang) + 6, INK))
    if cfg.get('note'): svg.append('<text x="%.1f" y="%.1f" font-size="18" text-anchor="end" fill="%s">%s</text>' % (ex1, by + 30, SOFT, cfg['note']))
    svg.append('</svg>')
    open(out + '.svg', 'w').write('\n'.join(svg))

    # debug picture and report
    dbg = np.full((H, W, 3), 255, np.uint8)
    dbg[floor.astype(bool)] = (200, 225, 200)
    dbg[inside.astype(bool)] = (225, 240, 225)
    dbg[(cv2.dilate(frames, k(90)).astype(bool)) & ~wall.astype(bool)] = (255, 200, 120)
    dbg[wall.astype(bool)] = (40, 40, 40)
    dbg[unhatched.astype(bool)] = (255, 0, 255)
    for (x0, y0, x1, y1, o) in cand: cv2.rectangle(dbg, (x0, y0), (x1, y1), (255, 150, 0), 6)
    for (x0, y0, x1, y1, o) in ext: cv2.rectangle(dbg, (x0, y0), (x1, y1), (0, 0, 255), 10)
    cv2.imwrite(out + '-debug.png', cv2.resize(dbg, (W // 4, H // 4), interpolation=cv2.INTER_AREA))
    cv2.imwrite(out + '-wall.png', cv2.resize(wall * 255, (W // 8, H // 8), interpolation=cv2.INTER_AREA))
    cv2.imwrite(out + '-foot.png', cv2.resize((~outside).astype(np.uint8) * 255, (W // 8, H // 8), interpolation=cv2.INTER_AREA))
    gia = float(floor.sum()) * mm_px * mm_px / 1e6
    dist = cv2.distanceTransform((~outside).astype(np.uint8), cv2.DIST_L2, 5) * mm_px
    gross_int = float((floor.astype(bool) | (wall.astype(bool) & (dist > cfg.get('ext_wall_mm', 460)))).sum()) * mm_px * mm_px / 1e6
    foot = float((~outside).sum()) * mm_px * mm_px / 1e6
    import re
    pts = []
    for d in dr:
        if d.get('layer') in STAIRS:
            r = d['rect']
            if r.x0 >= bx0 and r.x1 <= bx1 and r.y0 >= by0 and r.y1 <= by1: pts += [(r.x0, r.y0), (r.x1, r.y0), (r.x1, r.y1), (r.x0, r.y1)]
    stair = float(cv2.contourArea(cv2.convexHull(np.array(pts, np.float32)))) * mm_pt * mm_pt / 1e6 if pts else 0.0
    alltxt = ' '.join(''.join(chr(c[0]) for c in t['chars']) for t in p.get_texttrace())
    m = re.search(r'G(?:nd|rnd|rd)\.?\s*Flr\.?\s*([\d.]+)\s*m.{0,12}?First\s*Flr\.?\s*([\d.]+)\s*m', alltxt)
    sheet = {'ground': float(m.group(1)), 'first': float(m.group(2))} if m else None
    excl = sum(r['area_m2'] for r in {r['room']: r for r in rooms if r['name'] in cfg.get('exclude_rooms', ['Double Garage', 'Garage'])}.values())
    house = round(gia - excl - (stair if cfg.get('minus_stair') else 0), 2)
    chk = None
    if sheet and cfg.get('floor') in sheet:
        chk = {'sheet_m2': sheet[cfg['floor']], 'traced_m2': house, 'diff_pct': round((house - sheet[cfg['floor']]) / sheet[cfg['floor']] * 100, 2)}
    rep = {'mm_per_px': round(mm_px, 3), 'size_px': [W, H], 'foot_mm_per_px': round(mm_px * 8, 3), 'candidates': len(cand), 'external_openings': len(ext),
           'net_internal_m2': round(gia, 2), 'gross_internal_m2': round(gross_int, 2), 'house_net_m2': house, 'sheet_areas': sheet, 'area_check': chk, 'voids_m2': round(voids, 2), 'stair_m2': round(stair, 2), 'unhatched_m2': round(float(unhatched.sum()) * mm_px * mm_px / 1e6, 2), 'footprint_m2': round(foot, 2), 'leaks': leaks, 'rooms': rooms,
           'external_mm': [[round(v * mm_px) for v in e[:4]] for e in ext]}
    json.dump(rep, open(out + '.json', 'w'), indent=1)
    print(json.dumps({k2: v for k2, v in rep.items() if k2 not in ('rooms', 'external_mm')}))
    for r in rooms: print('  %-22s room %-3d %7.2f m2 %s' % (r['name'], r['room'], r['area_m2'], 'OUTSIDE' if r['outside'] else ''))

main()
