# Simplified site plan from the plotted site plan PDF (1:200), using its CAD layers.
#   python3 -I build_site.py <site.pdf> <out-prefix> <config.json>
import sys, json, os, math
import numpy as np, cv2, pymupdf
pdf, out, cfg = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
mm_pt = 25.4 / 72 * cfg.get('scale', 200)
s = cfg.get('px_per_pt', 5.0); mm_px = mm_pt / s
mm = lambda v: max(1, int(round(v / mm_px)))
box = pymupdf.Rect(cfg.get('clip', [330, 40, 2030, 1640]))
def render(keep, thr=250):
    doc = pymupdf.open(pdf); oc = doc.get_ocgs()
    doc.set_layer(-1, on=[x for x, v in oc.items() if v['name'] in keep], off=[x for x, v in oc.items() if v['name'] not in keep])
    tmp = out + '-l.pdf'; doc.save(tmp); pw = pymupdf.open(tmp)[0]; pw.remove_rotation()
    pm = pw.get_pixmap(matrix=pymupdf.Matrix(s, s), clip=box, colorspace=pymupdf.csGRAY, alpha=False); os.remove(tmp)
    m = (np.frombuffer(pm.samples, np.uint8).reshape(pm.height, pm.width) < thr).astype(np.uint8)
    for r in cfg.get('mask_out', [[0, 925, 800, 1700]]):   # the location-plan inset
        m[max(0, int((r[1] - box.y0) * s)):max(0, int((r[3] - box.y0) * s)), max(0, int((r[0] - box.x0) * s)):max(0, int((r[2] - box.x0) * s))] = 0
    return m
k = lambda v: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (mm(v), mm(v)))
def filled(m):
    w = (m * 255).astype(np.uint8); w = cv2.copyMakeBorder(w, 2, 2, 2, 2, cv2.BORDER_CONSTANT, value=0)
    ff = np.zeros((w.shape[0] + 2, w.shape[1] + 2), np.uint8); cv2.floodFill(w, ff, (0, 0), 128)
    return (w[2:-2, 2:-2] != 128).astype(np.uint8)
def paths(m, eps=1.5, min_m2=0.5):
    cs, _ = cv2.findContours((m * 255).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    d = []
    for c in cs:
        if cv2.contourArea(c) * mm_px * mm_px / 1e6 < min_m2: continue
        c = cv2.approxPolyDP(c, eps, True)
        if len(c) >= 3: d.append('M' + 'L'.join('%.1f %.1f' % (q[0][0] * u, q[0][1] * u) for q in c) + 'Z')
    return ''.join(d)
u = mm_px / 100.0   # SVG units: decimetres... 1 unit = 10 cm
u = mm_px / 10.0    # centimetres
HOUSE = ['AA Bricks and Blocks', 'AA Brick and Block Hatch', 'AA Insulation Hatch', 'AA Plaster', 'AA Cladding', 'AA Render', 'AA Insulation']
hatch = cv2.morphologyEx(render(['Construction Detail']), cv2.MORPH_CLOSE, k(cfg.get('hatch_close_mm', 2600)))
hw_line = cv2.dilate(render(['Highways Ownership']), k(250))
n, lab, st, cen = cv2.connectedComponentsWithStats((hatch & (1 - hw_line)).astype(np.uint8), 8)
H, W = hatch.shape
highway = np.zeros((H, W), np.uint8); drive = np.zeros((H, W), np.uint8)
for i in range(1, n):
    a = st[i, cv2.CC_STAT_AREA] * mm_px * mm_px / 1e6
    if a < 20: continue
    x, y, w_, h_ = st[i, :4]
    if x <= 2 or y <= 2 or x + w_ >= W - 2 or y + h_ >= H - 2: highway[lab == i] = 1
    else: drive[lab == i] = 1
highway = cv2.morphologyEx(cv2.dilate(highway, k(250)), cv2.MORPH_CLOSE, k(600))
hedge = cv2.morphologyEx(render(['08 Vegetation Hedge Canopy']), cv2.MORPH_CLOSE, k(900))
trees = filled(cv2.morphologyEx(render(['08 Vegetation Tree Deciduous', '08 Vegetation Tree Coniferous']), cv2.MORPH_CLOSE, k(700)))
p = pymupdf.open(pdf)[0]; p.remove_rotation(); dr = p.get_drawings()
fx = lambda x: (x - box.x0) * s * u; fy = lambda y: (y - box.y0) * s * u
def lines(layers):
    seg = []
    for d in dr:
        if d.get('layer') not in layers: continue
        r = d['rect']
        if r.x1 < box.x0 or r.x0 > box.x1 or r.y1 < box.y0 or r.y0 > box.y1: continue
        if any(r.x1 > m[0] and r.x0 < m[2] and r.y1 > m[1] and r.y0 < m[3] for m in cfg.get('mask_out', [[0, 925, 800, 1700]])): continue
        for it in d['items']:
            if it[0] == 'l': seg.append('M%.1f %.1fL%.1f %.1f' % (fx(it[1].x), fy(it[1].y), fx(it[2].x), fy(it[2].y)))
            elif it[0] == 'c': seg.append('M%.1f %.1fC%.1f %.1f %.1f %.1f %.1f %.1f' % (fx(it[1].x), fy(it[1].y), fx(it[2].x), fy(it[2].y), fx(it[3].x), fy(it[3].y), fx(it[4].x), fy(it[4].y)))
            elif it[0] == 're': q = it[1]; seg.append('M%.1f %.1fH%.1fV%.1fH%.1fZ' % (fx(q.x0), fy(q.y0), fx(q.x1), fy(q.y1), fx(q.x0)))
            elif it[0] == 'qu': q = it[1]; seg.append('M%.1f %.1fL%.1f %.1fL%.1f %.1fL%.1f %.1fZ' % (fx(q.ul.x), fy(q.ul.y), fx(q.ur.x), fy(q.ur.y), fx(q.lr.x), fy(q.lr.y), fx(q.ll.x), fy(q.ll.y)))
    return ''.join(seg)
# houses: each traced ground-floor plan is laid onto the site plan's own wall lines (rotation and position found by matching)
swall = cv2.morphologyEx(render(['AA Bricks and Blocks']), cv2.MORPH_CLOSE, k(450))
houses = []; house = np.zeros((H, W), np.uint8)
q = cfg.get('match_shrink', 4)
for name, pl in cfg.get('plots', {}).items():
    fm = pl['foot_mm_per_px']; sc = fm / mm_px
    fw = cv2.imread(pl['wall'], 0); ff_ = cv2.imread(pl['foot'], 0)
    px, py = (pl['label_pt'][0] - box.x0) * s, (pl['label_pt'][1] - box.y0) * s
    R = mm(pl.get('reach_mm', 24000))
    x0, y0 = int(max(0, px - R)), int(max(0, py - R)); crop = swall[y0:int(py + R), x0:int(px + R)]
    cs = cv2.resize(crop * 255, None, fx=1.0 / q, fy=1.0 / q, interpolation=cv2.INTER_AREA).astype(np.float32)
    fs_ = cv2.resize(fw, None, fx=sc / q, fy=sc / q, interpolation=cv2.INTER_AREA)
    D = int(math.hypot(*fs_.shape)) + 4
    pad = np.zeros((D, D), np.uint8); oy, ox = (D - fs_.shape[0]) // 2, (D - fs_.shape[1]) // 2; pad[oy:oy + fs_.shape[0], ox:ox + fs_.shape[1]] = fs_
    def score(a):
        M = cv2.getRotationMatrix2D((D / 2, D / 2), a, 1.0); r = cv2.warpAffine(pad, M, (D, D)).astype(np.float32)
        if r.shape[0] > cs.shape[0] or r.shape[1] > cs.shape[1]: return (-1, (0, 0))
        res = cv2.matchTemplate(cs, r, cv2.TM_CCOEFF_NORMED); _, mx, _, loc = cv2.minMaxLoc(res); return (mx, loc)
    best = max(np.arange(0, 360, 2.0), key=lambda a: score(a)[0])
    best = max(np.arange(best - 2, best + 2.01, 0.2), key=lambda a: score(a)[0])
    mx, loc = score(best)
    # full-resolution placement of the footprint
    Df = D * q; scf = sc
    A = cv2.getRotationMatrix2D((0, 0), best, scf)
    # centre of the floor image -> centre of the padded template at the found location
    cxs, cys = x0 + (loc[0] + D / 2.0) * q, y0 + (loc[1] + D / 2.0) * q
    c0 = A @ np.array([fw.shape[1] / 2.0, fw.shape[0] / 2.0, 1.0])
    A[0, 2] += cxs - c0[0]; A[1, 2] += cys - c0[1]
    placed = cv2.warpAffine(ff_, A, (W, H), flags=cv2.INTER_LINEAR) > 127
    if 'ov' not in globals(): ov = np.full((H, W, 3), 255, np.uint8)
    ov[cv2.warpAffine(fw, A, (W, H)) > 127] = (150, 150, 255)
    house[placed] = 1
    ys_, xs_ = np.nonzero(placed)
    dtm = cv2.distanceTransform(placed.astype(np.uint8), cv2.DIST_L2, 5); dtm = cv2.blur(dtm, (mm(9000), 3)); ly, lx = np.unravel_index(np.argmax(dtm), dtm.shape)
    houses.append({'name': name, 'plot': pl.get('plot'), 'cx': float(lx), 'cy': float(ly), 'rot_ccw_deg': round(float(best) % 360, 1), 'match': round(float(mx), 3),
                   'plan_up_bearing': round((-float(best)) % 360, 1), 'footprint_m2': round(float(placed.sum()) * mm_px * mm_px / 1e6, 1), 'affine': [[float(v_) for v_ in row] for row in A], 'foot_mm_per_px': fm})
ov[swall > 0] = (0, 0, 0)
ys_, xs_ = np.nonzero(house); cv2.imwrite(out + '-match.png', cv2.resize(ov[ys_.min() - 100:ys_.max() + 100, xs_.min() - 100:xs_.max() + 100], None, fx=0.45, fy=0.45, interpolation=cv2.INTER_AREA))
INK, SOFT, PAPER, ACC = '#2B2622', '#8C8479', '#FFFFFF', '#995B45'
ys, xs = np.nonzero(house | drive | hedge)
mg = cfg.get('margin_cm', 900)
v = cfg.get('view_cm') or [xs.min() * u - mg, ys.min() * u - mg, (xs.max() - xs.min()) * u + 2 * mg, (ys.max() - ys.min()) * u + 2 * mg + 500]
svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="%.0f %.0f %.0f %.0f" font-family="Nunito, \'Helvetica Neue\', Arial, sans-serif">' % tuple(v)]
svg.append('<rect x="%.0f" y="%.0f" width="%.0f" height="%.0f" fill="%s"/>' % (v[0], v[1], v[2], v[3], cfg.get('ground', '#EEF0E6')))
svg.append('<path d="%s" fill="%s" fill-rule="evenodd"/>' % (paths(highway, 3), '#DAD6CC'))
svg.append('<path d="%s" fill="%s" fill-rule="evenodd"/>' % (paths(drive, 3), '#E4DCCB'))
svg.append('<path d="%s" fill="none" stroke="%s" stroke-width="5"/>' % (lines(['Landscaping - Roads', 'Landscaping - Parking Bay']), '#B9B1A5'))
svg.append('<path d="%s" fill="%s" fill-rule="evenodd"/>' % (paths(hedge, 3), '#B9C4A0'))
svg.append('<path d="%s" fill="%s" fill-opacity="0.85" fill-rule="evenodd"/>' % (paths(trees, 3), '#9DAE84'))
svg.append('<path d="%s" fill="none" stroke="%s" stroke-width="6"/>' % (lines(['AA boundary']), ACC))
svg.append('<path d="%s" fill="none" stroke="%s" stroke-width="5"/>' % (lines(['Plans - Proposed - Walls']), SOFT))
svg.append('<path d="%s" fill="%s" fill-rule="evenodd"/>' % (paths(house, 2.5), INK))
for t in cfg.get('texts', []):
    svg.append('<text x="%.0f" y="%.0f" font-size="%d" font-weight="%d" text-anchor="%s" fill="%s" stroke="%s" stroke-width="%d" paint-order="stroke" stroke-linejoin="round" transform="rotate(%.1f %.0f %.0f)">%s</text>' % (t['x'], t['y'], t.get('size', 150), t.get('weight', 700), t.get('anchor', 'middle'), t.get('fill', INK), t.get('halo', cfg.get('ground', '#EEF0E6')), t.get('halo_w', 30), t.get('rot', 0), t['x'], t['y'], t['t']))
for h in houses:
    if h.get('name'):
        off = cfg.get('label_off', {}).get(h['name'], [0, 0])
        svg.append('<text x="%.0f" y="%.0f" font-size="%d" font-weight="700" text-anchor="middle" fill="%s">%s</text>' % (h['cx'] * u + off[0], h['cy'] * u + off[1] + cfg.get('name_cm', 130) * 0.35, cfg.get('name_cm', 130), '#FFFFFF' if off == [0, 0] else INK, h['name']))
bx, by = v[0] + 300, v[1] + v[3] - 330
svg.append('<rect x="%.0f" y="%.0f" width="2600" height="330" fill="%s" fill-opacity="0.85"/>' % (bx - 150, by - 80, cfg.get('ground', '#EEF0E6')))
for i in range(4):
    svg.append('<rect x="%.0f" y="%.0f" width="500" height="40" fill="%s" stroke="%s" stroke-width="5"/>' % (bx + i * 500, by, INK if i % 2 == 0 else PAPER, INK))
for i in range(5):
    svg.append('<text x="%.0f" y="%.0f" font-size="100" text-anchor="middle" fill="%s">%d%s</text>' % (bx + i * 500, by + 160, SOFT, i * 5, ' m' if i == 4 else ''))
nx, ny = v[0] + v[2] - 420, v[1] + v[3] - 400
svg.append('<g transform="translate(%.0f %.0f) rotate(%.1f)"><circle r="150" fill="none" stroke="%s" stroke-width="7"/><path d="M0 -210L55 60L0 20L-55 60Z" fill="%s"/><text y="-240" font-size="100" font-weight="700" text-anchor="middle" fill="%s">N</text></g>' % (nx, ny, cfg.get('north_rot', 0), INK, INK, INK))
if cfg.get('note'): svg.append('<text x="%.0f" y="%.0f" font-size="100" text-anchor="end" fill="%s">%s</text>' % (nx - 320, by + 160, SOFT, cfg['note']))
svg.append('</svg>'); open(out + '.svg', 'w').write('\n'.join(svg))
json.dump({'mm_per_px': mm_px, 'cm_per_unit': 1, 'houses': houses, 'view': v, 'drive_m2': round(float(drive.sum()) * mm_px * mm_px / 1e6, 1)}, open(out + '.json', 'w'), indent=1)
print(json.dumps(houses)); print('view', [round(q) for q in v], 'drive m2', round(float(drive.sum()) * mm_px * mm_px / 1e6, 1))
