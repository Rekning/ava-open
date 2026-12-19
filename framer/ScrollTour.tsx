// Chancel Mews scroll tour: a pinned stage that scrubs a film with the page scroll, pops up a
// card of facts at each stop, and marks where the viewer is on a plan in the corner.
// Without a film, on touch screens and with reduced motion it cross-fades the still views instead.
// A stop with no still holds the previous view, dimmed, with its "to follow" tag.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { addPropertyControls, ControlType, RenderTarget } from 'framer'

type PlanKey = 'site' | 'ground' | 'first'
interface Scene { image?: any; title?: string; text?: string; place?: string; alt?: string; plan?: PlanKey; x?: number; y?: number; facts?: string; link?: string; linkLabel?: string; hold?: string; at?: number }
interface Props { video?: string; scenes?: Scene[]; label?: string; note?: string; trackLength?: number; tint?: string; accent?: string; showPlan?: boolean; planSite?: any; planGround?: any; planFirst?: any; siteLabel?: string; groundLabel?: string; firstLabel?: string; style?: CSSProperties }
interface Geo { n: number; starts: number[]; spans: number[]; pts: { x: number; y: number; plan: PlanKey }[]; head: number[]; runStart: number[]; holds: [number, number][]; hasImg: boolean[] }

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const ease = (t: number) => t * t * (3 - 2 * t)
const num = (v: any, d: number) => (typeof v === 'number' && isFinite(v) ? v : d)
const SERIF = "'Instrument Serif', 'Times New Roman', serif"
const MONO = "'IBM Plex Mono', ui-monospace, monospace"
const CHALK = '#F5F0E5'
const PAPER = '#F2EFE8'
const INK = '#1D1B18'
const SOFT = '#5D5850'
const W = 'var(--w, 100vw)'
const PAD = 'clamp(24px, calc(' + W + ' * 0.076), 92px)'
const PW = 400
const PH = 300
const two = (n: number) => (n < 10 ? '0' + n : '' + n)
const isLive = () => { const t = RenderTarget.current(); return t !== RenderTarget.canvas && t !== RenderTarget.thumbnail && t !== RenderTarget.export }
const hasImage = (s: Scene) => !!(s && s.image && s.image.src)
const planOf = (s: Scene): PlanKey => (s && (s.plan === 'ground' || s.plan === 'first') ? s.plan : 'site')
const parseFacts = (raw?: string) => (raw || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf(':'); return i < 0 ? { k: l, v: '' } : { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() } })

// Where each stop starts (0 to 1 of the scroll), where its marker sits and which stops hold a place for film still to come.
function measure(scenes: Scene[]): Geo {
    const n = Math.max(1, scenes.length)
    let custom = scenes.length > 1
    for (let i = 1; i < scenes.length && custom; i++) {
        const a = scenes[i].at
        const prev = i === 1 ? 0 : (scenes[i - 1].at as number)
        if (typeof a !== 'number' || !(a > prev) || a >= 100) custom = false
    }
    const starts = scenes.length ? scenes.map((s, i) => (i === 0 ? 0 : custom ? (s.at as number) / 100 : i / n)) : [0]
    const spans = starts.map((s, i) => Math.max(1e-6, (i < starts.length - 1 ? starts[i + 1] : 1) - s))
    const pts = scenes.length ? scenes.map((s) => ({ x: (clamp(num(s.x, 50) / 100) * PW), y: (clamp(num(s.y, 50) / 100) * PH), plan: planOf(s) })) : [{ x: PW / 2, y: PH / 2, plan: 'site' as PlanKey }]
    const head: number[] = []
    const runStart: number[] = []
    for (let i = 0; i < pts.length; i++) {
        runStart[i] = i > 0 && pts[i - 1].plan === pts[i].plan ? runStart[i - 1] : i
        const to = i < pts.length - 1 && pts[i + 1].plan === pts[i].plan ? pts[i + 1] : null
        const from = i > 0 && pts[i - 1].plan === pts[i].plan ? pts[i - 1] : null
        const a = to ? pts[i] : from
        const b = to ? to : pts[i]
        head[i] = a && (a.x !== b.x || a.y !== b.y) ? (Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI : 180
    }
    const hasImg = scenes.length ? scenes.map(hasImage) : [false]
    const holds: [number, number][] = []
    for (let i = 0; i < hasImg.length; i++) {
        if (hasImg[i]) continue
        if (holds.length && holds[holds.length - 1][1] === i - 1) holds[holds.length - 1][1] = i
        else holds.push([i, i])
    }
    return { n, starts, spans, pts, head, runStart, holds, hasImg }
}

// Stand-in drawings, used until the real plans are set on the component. Drawn in a 400 x 300 box.
function Schematic({ k, labels }: { k: PlanKey; labels: boolean }) {
    const room = { fill: '#FBF9F4', stroke: INK, strokeWidth: 2 }
    const text = { fontFamily: MONO, fontSize: 11, fill: INK, textAnchor: 'middle' as const, letterSpacing: '0.04em' }
    const stairs = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <line key={i} x1={250} x2={360} y1={194 + i * 12} y2={194 + i * 12} stroke={INK} strokeWidth={1} />)
    if (k === 'ground') return (
        <g>
            <rect width={PW} height={PH} fill={PAPER} />
            <g {...room}><rect x={30} y={20} width={170} height={160} /><rect x={200} y={20} width={170} height={160} /><rect x={30} y={180} width={130} height={110} /><rect x={160} y={180} width={80} height={110} /><rect x={240} y={180} width={130} height={110} /></g>
            {stairs}
            <rect x={186} y={286} width={28} height={8} fill={PAPER} />
            {labels ? <g {...text}><text x={115} y={64}>Kitchen and lounge</text><text x={285} y={64}>Living room</text><text x={200} y={200}>Hall</text><text x={305} y={176}>Stairs</text></g> : null}
        </g>
    )
    if (k === 'first') return (
        <g>
            <rect width={PW} height={PH} fill={PAPER} />
            <g {...room}><rect x={30} y={20} width={170} height={160} /><rect x={200} y={20} width={85} height={160} /><rect x={285} y={20} width={85} height={160} /><rect x={30} y={180} width={90} height={110} /><rect x={120} y={180} width={120} height={110} /><rect x={240} y={180} width={130} height={110} /></g>
            {stairs}
            {labels ? <g {...text}><text x={115} y={64}>Master suite</text><text x={75} y={240}>En suite</text><text x={180} y={240}>Landing</text><text x={305} y={176}>Stairs</text></g> : null}
        </g>
    )
    return (
        <g>
            <rect width={PW} height={PH} fill={PAPER} />
            <rect width={PW} height={30} fill='#DDD7CA' />
            <g fill='#E6E7D6' stroke={SOFT} strokeDasharray='4 3'><rect x={18} y={40} width={158} height={112} /><rect x={224} y={100} width={162} height={112} /><rect x={96} y={252} width={208} height={44} /></g>
            <path d='M182 30 V210 H160 V250 H240 V210 H218 V30 Z' fill='#E4DFD3' stroke={SOFT} />
            <g {...room}><path d='M40 58 H150 V96 H118 V132 H40 Z' /><path d='M246 120 H364 V192 H286 V166 H246 Z' /><path d='M128 258 H272 V290 H128 Z' /></g>
            {labels ? <g {...text}><text x={30} y={20} textAnchor='start' fill={SOFT}>Road</text><text x={82} y={102}>Chancel</text><text x={318} y={150}>Saxon</text><text x={200} y={279}>Glebe</text></g> : null}
            <g transform='translate(378 56)' fill={INK}><path d='M0 -14 L5 0 L0 -3 L-5 0 Z' />{labels ? <text y={13} fontFamily={MONO} fontSize={10} textAnchor='middle'>N</text> : null}</g>
        </g>
    )
}

/**
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight auto
 */
export default function ScrollTour(props: Props) {
    const { video, label = '', note = '', trackLength = 820, tint = '#3B3E2B', accent = '#995B45', showPlan = true, siteLabel = 'Site plan', groundLabel = 'Ground floor', firstLabel = 'First floor', style } = props
    const scenes = Array.isArray(props.scenes) ? props.scenes.filter(Boolean) : []
    const n = Math.max(1, scenes.length)
    const live = isLive()
    const root = useRef<HTMLDivElement>(null)
    const vid = useRef<HTMLVideoElement>(null)
    const layers = useRef<(HTMLDivElement | null)[]>([])
    const cards = useRef<(HTMLDivElement | null)[]>([])
    const bar = useRef<HTMLDivElement>(null)
    const dim = useRef<HTMLDivElement>(null)
    const tag = useRef<HTMLParagraphElement>(null)
    const pct = useRef<HTMLSpanElement>(null)
    const marker = useRef<SVGGElement>(null)
    const cone = useRef<SVGGElement>(null)
    const trail = useRef<SVGPolylineElement>(null)
    const film = useRef(false)
    const geo = useRef<Geo>(measure(scenes))
    geo.current = measure(scenes)
    const [active, setActive] = useState(0)
    const [holdAt, setHoldAt] = useState(0)
    const [useVideo, setUseVideo] = useState(false)
    const [ready, setReady] = useState(false)
    const [open, setOpen] = useState<boolean | null>(null)
    const [compact, setCompact] = useState(false)
    const [short, setShort] = useState(false)
    const [tight, setTight] = useState(false)
    const [said, setSaid] = useState('')
    const end = useRef<HTMLSpanElement>(null)
    const quiet = useRef(0)
    const spoken = useRef(0)
    const handover = useRef({ to: -1, until: 0 })
    film.current = useVideo && ready

    useEffect(() => {
        if (!live || !video || typeof matchMedia !== 'function') { setUseVideo(false); return }
        const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
        setUseVideo(fine && !reduced)
    }, [live, video])

    useEffect(() => {
        const el = root.current
        if (!el) return
        const fit = () => {
            const w = el.offsetWidth
            const st = el.firstElementChild as HTMLElement | null
            const h = st ? st.offsetHeight : 0
            if (!live) el.style.setProperty('--w', w + 'px')
            setCompact(w < 810)
            setShort(live && h > 0 && h < 600)
            setTight(live && w < 810 && h >= 600 && h < 740)
        }
        fit()
        if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit) }
        const ro = new ResizeObserver(fit)
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    useEffect(() => {
        if (spoken.current === active) return
        const t = setTimeout(() => {
            spoken.current = active
            const s = scenes[active] || {}
            setSaid(quiet.current ? '' : s.place || s.title || '')
        }, 600)
        return () => clearTimeout(t)
    }, [active])

    useEffect(() => {
        if (!live) return
        const el = root.current
        if (!el) return
        const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
        let raf = 0
        let cur = 0
        let last = -1
        let lastLab = -1
        let hd: number | null = null
        let on = true
        let keepP = -1
        let keepH = 0
        let lastGap = -1
        const put = (e: Element | null, k: string, v: string) => { if (e && e.getAttribute(k) !== v) e.setAttribute(k, v) }
        const tick = () => {
            if (!on) return
            const r = el.getBoundingClientRect()
            const vh = window.innerHeight
            const run = Math.max(1, r.height - vh)
            const p = clamp(-r.top / run)
            // a resize changes the track's length in pixels: put the visitor back at the same point of the tour
            if (keepP > 0 && keepP < 1 && Math.abs(r.height - keepH) > 1) {
                keepH = r.height
                window.scrollTo(0, window.scrollY + r.top + keepP * run)
                raf = requestAnimationFrame(tick)
                return
            }
            keepP = p
            keepH = r.height
            // after Skip nothing is announced until the visitor comes back into the tour
            if (quiet.current) {
                if (p >= 1) quiet.current = Infinity
                else if (quiet.current === Infinity || performance.now() > quiet.current) quiet.current = 0
            }
            if (r.bottom > 0 && r.top < vh) {
                const g = geo.current
                // phones: 100vh is the height with the toolbar tucked away, so lift what sits at the bottom by the hidden strip
                const st = el.firstElementChild as HTMLElement | null
                const gap = st ? Math.min(160, Math.max(0, Math.round(st.clientHeight - vh))) : 0
                if (gap !== lastGap) { lastGap = gap; el.style.setProperty('--tb', gap + 'px') }
                let idx = 0
                for (let i = 0; i < g.starts.length; i++) if (p >= g.starts[i]) idx = i
                const t = clamp((p - g.starts[idx]) / g.spans[idx])
                if (idx !== last) { last = idx; setActive(idx) }
                if (bar.current) bar.current.style.transform = 'scaleX(' + p.toFixed(4) + ')'
                if (pct.current) pct.current.textContent = two(Math.round(p * 100)) + '%'

                // the film
                const v = vid.current
                if (v && v.duration && isFinite(v.duration)) {
                    const target = p * Math.max(0, v.duration - 0.05)
                    cur += (target - cur) * 0.18
                    if (Math.abs(v.currentTime - cur) > 0.02 && !v.seeking) v.currentTime = cur
                }

                // the stills that stand in for it
                let covered = false
                for (let i = layers.current.length - 1; i >= 0; i--) {
                    const L = layers.current[i]
                    if (!L) continue
                    const local = (p - g.starts[i]) / g.spans[i]
                    const o = i === 0 ? 1 : clamp((local + 0.12) / 0.24)
                    L.style.opacity = o.toFixed(3)
                    if (!reduced) L.style.transform = 'scale(' + (1 + 0.06 * clamp(local)).toFixed(4) + ')'
                    L.style.visibility = covered ? 'hidden' : 'visible'
                    const im = L.firstElementChild as HTMLImageElement | null
                    if (o >= 1 && im && im.complete && im.naturalWidth > 0) covered = true
                }
                let hold = 0
                let lab = -1
                if (!film.current) {
                    for (const [a, b] of g.holds) {
                        const rise = a === 0 ? 1 : clamp(((p - g.starts[a]) / g.spans[a] + 0.12) / 0.24)
                        const fall = b >= g.n - 1 ? 0 : clamp(((p - g.starts[b + 1]) / g.spans[b + 1] + 0.12) / 0.24)
                        const h = rise * (1 - fall)
                        if (h > hold) { hold = h; lab = idx < a ? a : idx > b ? b : idx }
                    }
                }
                if (lab >= 0 && lab !== lastLab) { lastLab = lab; setHoldAt(lab) }
                if (dim.current) dim.current.style.opacity = (hold * 0.58).toFixed(3)
                if (tag.current) { tag.current.style.opacity = hold.toFixed(3); tag.current.style.visibility = hold < 0.01 ? 'hidden' : 'visible' }

                // the cards: each slides in as its stop starts, holds, then leaves the view to itself
                for (let i = 0; i < cards.current.length; i++) {
                    const C = cards.current[i]
                    if (!C) continue
                    const local = (p - g.starts[i]) / g.spans[i]
                    const a = i === 0 ? 1 : ease(clamp((local - 0.02) / 0.12))
                    const b = i === g.n - 1 ? 0 : ease(clamp((local - 0.68) / 0.14))
                    const o = local < 0 ? 0 : a * (1 - b)
                    C.style.opacity = o.toFixed(3)
                    C.style.visibility = o < 0.01 ? 'hidden' : 'visible'
                    C.toggleAttribute('inert', o <= 0.4)
                    const row = C.lastElementChild as HTMLElement | null
                    if (row) row.style.pointerEvents = o > 0.4 ? 'auto' : 'none'
                    if (handover.current.to === i && o > 0.4) {
                        const h3 = performance.now() < handover.current.until ? (C.querySelector('h3') as HTMLElement | null) : null
                        handover.current.to = -1
                        if (h3) h3.focus({ preventScroll: true })
                    }
                    if (!reduced) C.style.transform = 'translateY(' + ((1 - a) * 28 - b * 18).toFixed(1) + 'px)'
                }

                // the marker on the plan: it glides to the next stop over the second half of each stop
                const A = g.pts[idx]
                const B = idx < g.n - 1 && g.pts[idx + 1].plan === A.plan ? g.pts[idx + 1] : null
                const k = B ? ease(clamp((t - 0.45) / 0.55)) : 0
                const mx = B ? A.x + (B.x - A.x) * k : A.x
                const my = B ? A.y + (B.y - A.y) * k : A.y
                put(marker.current, 'transform', 'translate(' + mx.toFixed(1) + ' ' + my.toFixed(1) + ')')
                const want = g.head[idx]
                if (hd === null || reduced) hd = want
                else hd += ((((want - hd) % 360) + 540) % 360 - 180) * 0.14
                put(cone.current, 'transform', 'rotate(' + hd.toFixed(1) + ')')
                if (trail.current) {
                    let pts = ''
                    for (let i = g.runStart[idx]; i <= idx; i++) pts += g.pts[i].x.toFixed(1) + ',' + g.pts[i].y.toFixed(1) + ' '
                    put(trail.current, 'points', pts + mx.toFixed(1) + ',' + my.toFixed(1))
                }
            }
            raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => { on = false; cancelAnimationFrame(raf) }
    }, [live])

    const jump = (to: number) => {
        const el = root.current
        if (!el || typeof window === 'undefined') return
        const g = geo.current
        const r = el.getBoundingClientRect()
        const run = Math.max(0, r.height - window.innerHeight)
        const top = to >= g.n ? r.top + window.scrollY + r.height : r.top + window.scrollY + (g.starts[to] + g.spans[to] * 0.16) * run
        const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
        const ae = document.activeElement
        if (to >= g.n) {
            quiet.current = performance.now() + 6000
            if (end.current) end.current.focus({ preventScroll: true })
            handover.current = { to: -1, until: 0 }
        } else {
            handover.current = { to: ae && cards.current.some((c) => !!c && c.contains(ae)) ? to : -1, until: performance.now() + 4000 }
        }
    }

    const cur = scenes[Math.min(active, n - 1)] || {}
    const g = geo.current
    const key = planOf(cur)
    const planLabel = key === 'ground' ? groundLabel : key === 'first' ? firstLabel : siteLabel
    const planImage = key === 'ground' ? props.planGround : key === 'first' ? props.planFirst : props.planSite
    const drawn = !(planImage && planImage.src)
    const holdText = (scenes[holdAt] && scenes[holdAt].hold) || 'Film to follow'
    const here = g.pts[Math.min(active, g.pts.length - 1)]
    const small = compact || short
    const planOpen = open === null ? !short : open
    const low = 'calc(' + (short ? '28px' : 'clamp(48px, 8vh, 88px)') + ' + var(--tb, 0px))'
    const top = short ? 84 : tight ? 84 : 96
    const near = (i: number) => {
        let d = PW
        for (let j = 0; j < g.pts.length; j++) if (j !== i && g.pts[j].plan === g.pts[i].plan) d = Math.min(d, Math.hypot(g.pts[j].x - g.pts[i].x, g.pts[j].y - g.pts[i].y))
        return d
    }
    const name = (s: Scene, i: number) => s.place || s.title || 'stop ' + (i + 1)

    // overlapping stop buttons: a pointer click goes to the stop whose dot is nearest the click
    const nearest = (e: { clientX: number; clientY: number; detail: number; currentTarget: HTMLElement }, i: number) => {
        const box = e.currentTarget.parentElement
        if (!e.detail || !box) return i
        const r = box.getBoundingClientRect()
        let best = i
        let bd = 26 * 26
        for (let j = 0; j < scenes.length; j++) {
            if (g.pts[j].plan !== key) continue
            const dx = r.left + (g.pts[j].x / PW) * r.width - e.clientX
            const dy = r.top + (g.pts[j].y / PH) * r.height - e.clientY
            if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = j }
        }
        return best
    }

    const fill: CSSProperties = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }
    const mono: CSSProperties = { fontFamily: MONO, fontSize: 11, letterSpacing: '0.18em', lineHeight: '1.4em', textTransform: 'uppercase', color: CHALK, margin: 0 }
    const pill: CSSProperties = { ...mono, display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 18px', borderRadius: 999, border: '1px solid rgba(245,240,229,0.6)', background: 'transparent', cursor: 'pointer', textDecoration: 'none', whiteSpace: 'nowrap' }
    const plain: CSSProperties = { ...mono, background: 'none', border: 'none', padding: 0, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 4 }

    return (
        <div ref={root} role='region' aria-label={label || 'Scroll tour'} style={{ ...style, position: 'relative', width: '100%', height: live ? trackLength + 'vh' : 800, background: tint }}>
            <div style={{ position: live ? 'sticky' : 'relative', top: 0, width: '100%', height: live ? '100vh' : '100%', overflow: 'hidden', background: tint }}>
                {scenes.map((s, i) => (hasImage(s) ? (
                    <div key={i} ref={(el) => { layers.current[i] = el }} aria-hidden={i !== active} style={{ ...fill, opacity: i === 0 ? 1 : 0, willChange: 'opacity, transform' }}>
                        <img src={s.image.src} srcSet={s.image.srcSet} sizes='(max-aspect-ratio: 16/9) 178vh, 100vw' alt={s.image.alt || s.alt || ''} loading='lazy' decoding='async' style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    </div>
                ) : null))}
                {useVideo && video ? <video ref={vid} src={video} muted playsInline preload='auto' aria-hidden='true' tabIndex={-1} onLoadedData={(e) => { const v = e.currentTarget; if (isFinite(v.duration) && v.duration > 0 && v.seekable.length && v.seekable.end(v.seekable.length - 1) > 0) setReady(true); else setUseVideo(false) }} onError={() => { setUseVideo(false); setReady(false) }} style={{ ...fill, objectFit: 'cover', opacity: ready ? 1 : 0, transition: 'opacity 0.4s linear' }} /> : null}
                <div ref={dim} aria-hidden='true' style={{ ...fill, pointerEvents: 'none', background: 'rgb(20,22,14)', opacity: 0 }} />
                <div aria-hidden='true' style={{ ...fill, pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(20,22,14,0.5) 0%, rgba(20,22,14,0.08) 30%, rgba(20,22,14,0.1) 46%, rgba(20,22,14,0.78) 100%)' }} />
                <p ref={tag} style={{ ...mono, position: 'absolute', top: short ? 138 : '46%', left: PAD, right: PAD, textAlign: short ? 'right' : 'center', opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}>
                    <span style={{ display: 'inline-block', padding: '10px 16px', border: '1px solid rgba(245,240,229,0.5)', borderRadius: 999, background: 'rgba(20,22,14,0.55)' }}>{holdText}</span>
                </p>

                <div style={{ position: 'absolute', zIndex: 2, top, left: PAD, boxSizing: 'content-box', width: 'fit-content', maxWidth: compact ? 'calc(100% - 2 * ' + PAD + ' - 186px)' : 420, padding: '12px 14px', margin: '-12px -14px', borderRadius: 6, background: 'rgba(20,22,14,0.66)' }}>
                    {short ? null : <p style={mono}>{label}</p>}
                    <p style={{ fontFamily: SERIF, fontSize: small ? 22 : 28, lineHeight: 1.1, color: CHALK, margin: short ? '0 0 6px' : '14px 0 6px' }}>{cur.place || cur.title || ''}</p>
                    <p style={mono}>{planLabel} · <span ref={pct}>00%</span></p>
                    <button type='button' onClick={() => jump(n)} style={{ ...plain, marginTop: short ? 10 : 16 }}>Skip the tour</button>
                    <span aria-live='polite' style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' }}>{said}</span>
                </div>

                {showPlan ? (
                    <div style={{ position: 'absolute', top, right: PAD, zIndex: 2, width: small ? 150 : 'clamp(230px, calc(' + W + ' * 0.23), 320px)', background: 'rgba(242,239,232,0.95)', borderRadius: 6, overflow: 'hidden', boxShadow: '0 1px 2px rgba(0,0,0,0.2), 0 6px 18px rgba(0,0,0,0.16)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: small ? '7px 8px' : '9px 12px' }}>
                            <p style={{ ...mono, fontSize: 10, color: INK }}>Plan</p>
                            <button type='button' onClick={() => setOpen(!planOpen)} aria-expanded={planOpen} style={{ ...plain, fontSize: 10, color: INK, padding: '4px 0' }}>{planOpen ? 'Hide' : 'Show'}</button>
                        </div>
                        {planOpen ? (
                            <div>
                                <div style={{ position: 'relative' }}>
                                    <svg viewBox={'0 0 ' + PW + ' ' + PH} role='img' aria-label={planLabel + '. You are at ' + (cur.place || cur.title || 'the start') + '.'} style={{ display: 'block', width: '100%', height: 'auto' }}>
                                        {drawn ? <Schematic k={key} labels={!small} /> : <g><rect width={PW} height={PH} fill={PAPER} /><image href={planImage.src} width={PW} height={PH} preserveAspectRatio='xMidYMid meet' /></g>}
                                        <polyline ref={trail} points={live ? undefined : here.x + ',' + here.y} fill='none' stroke={accent} strokeWidth={3} strokeLinecap='round' strokeLinejoin='round' strokeDasharray='1 8' />
                                        {scenes.map((s, i) => (planOf(s) === key ? <circle key={i} cx={g.pts[i].x} cy={g.pts[i].y} r={small ? 7 : 5} fill={i <= active ? accent : PAPER} stroke={i <= active ? PAPER : INK} strokeWidth={1.5} /> : null))}
                                        <g ref={marker} transform={live ? undefined : 'translate(' + here.x + ' ' + here.y + ')'}>
                                            <g ref={cone} transform={live ? undefined : 'rotate(' + g.head[Math.min(active, g.head.length - 1)] + ')'}><path d='M0 0 L-17 -36 A 40 40 0 0 1 17 -36 Z' fill={accent} opacity={0.3} /></g>
                                            <circle r={small ? 12 : 9} fill={accent} stroke={PAPER} strokeWidth={3} />
                                        </g>
                                    </svg>
                                    {small ? null : scenes.map((s, i) => (planOf(s) === key ? (
                                        <button key={i} type='button' onClick={(e) => jump(nearest(e, i))} aria-label={'Go to ' + name(s, i)} aria-current={i === active ? 'step' : undefined} title={s.place || s.title || ''} style={{ position: 'absolute', left: (g.pts[i].x / PW) * 100 + '%', top: (g.pts[i].y / PH) * 100 + '%', width: 'clamp(12px, ' + ((near(i) / PW) * 100).toFixed(2) + '%, 26px)', aspectRatio: '1', transform: 'translate(-50%, -50%)', padding: 0, border: 'none', borderRadius: '50%', background: 'transparent', cursor: 'pointer' }} />
                                    ) : null))}
                                </div>
                                {small ? (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, padding: '4px 8px 0' }}>
                                        {scenes.map((s, i) => (planOf(s) === key ? (
                                            <button key={i} type='button' onClick={() => jump(i)} aria-label={two(i + 1) + ' ' + name(s, i)} aria-current={i === active ? 'step' : undefined} style={{ ...mono, fontSize: 10, letterSpacing: '0.04em', minWidth: 24, height: 24, padding: 0, border: 'none', borderRadius: 4, cursor: 'pointer', color: i === active ? PAPER : INK, background: i === active ? accent : 'rgba(29,27,24,0.08)' }}>{two(i + 1)}</button>
                                        ) : null))}
                                    </div>
                                ) : null}
                                {tight ? <div style={{ height: 8 }} /> : <p style={{ ...mono, fontSize: 9, letterSpacing: '0.12em', color: SOFT, padding: small ? '6px 8px 7px' : '8px 12px 9px' }}>{planLabel}{drawn ? ' · indicative' : ''}</p>}
                            </div>
                        ) : null}
                    </div>
                ) : null}

                <div style={{ position: 'absolute', left: PAD, right: PAD, bottom: low, pointerEvents: 'none' }}>
                    {scenes.map((s, i) => {
                        const facts = parseFacts(s.facts)
                        const starred = facts.some((f) => f.v.indexOf('*') >= 0)
                        const next = scenes[i + 1]
                        return (
                            <div key={i} ref={(el) => { cards.current[i] = el }} style={{ position: 'absolute', left: 0, bottom: 0, width: '100%', maxWidth: 600, opacity: i === 0 ? 1 : 0, visibility: i === 0 ? 'visible' : 'hidden', willChange: 'opacity, transform' }}>
                                <div aria-hidden='true' style={{ position: 'absolute', left: 'calc(-1 * ' + PAD + ')', right: compact ? 'calc(-1 * ' + PAD + ')' : -160, top: -64, bottom: -200, zIndex: -1, pointerEvents: 'none', background: compact ? 'rgba(20,22,14,0.64)' : 'linear-gradient(90deg, rgba(20,22,14,0.66) 0%, rgba(20,22,14,0.64) 66%, rgba(20,22,14,0) 100%)', WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0, #000 64px)', maskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0, #000 64px)' }} />
                                <p style={{ ...mono, marginBottom: short ? 8 : 14 }}>{two(i + 1)} / {two(n)}{s.place ? ' · ' + s.place : ''}</p>
                                <h3 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: short ? 'clamp(30px, calc(' + W + ' * 0.056), 44px)' : 'clamp(40px, calc(' + W + ' * 0.056), 92px)', lineHeight: 0.96, letterSpacing: '-0.02em', color: CHALK, margin: 0, outline: 'none' }} tabIndex={-1}>{s.title}</h3>
                                {s.text && !short ? <p style={{ fontFamily: SERIF, fontSize: 'clamp(17px, calc(' + W + ' * 0.015), 21px)', lineHeight: 1.35, color: CHALK, margin: '16px 0 0', maxWidth: 460 }}>{s.text}</p> : null}
                                {facts.length && !short ? (
                                    <dl style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '10px 22px' : '12px 32px', margin: '20px 0 0', padding: '14px 0 0', borderTop: '1px solid rgba(245,240,229,0.4)' }}>
                                        {facts.map((f, j) => (
                                            <div key={j}>
                                                <dt style={{ ...mono, fontSize: 10 }}>{f.k}</dt>
                                                <dd style={{ fontFamily: SERIF, fontSize: compact ? 17 : 20, lineHeight: 1.2, color: CHALK, margin: '4px 0 0', opacity: f.v ? 1 : 0.7 }}>{f.v || 'To follow'}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                ) : null}
                                {starred && !short ? <p style={{ ...mono, fontSize: 9, letterSpacing: '0.12em', marginTop: 10 }}>* Indicative, to be confirmed</p> : null}
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: short ? 14 : 22, pointerEvents: i === 0 ? 'auto' : 'none' }}>
                                    {s.link ? <a href={s.link} style={{ ...pill, background: CHALK, color: INK, borderColor: CHALK }}>{s.linkLabel || 'See this home'}</a> : null}
                                    <button type='button' onClick={() => jump(i + 1)} aria-label={next ? 'Next: ' + name(next, i + 1) : undefined} style={pill}>{next ? (compact ? 'Next' : 'Next: ' + name(next, i + 1)) : 'Continue'}</button>
                                </div>
                            </div>
                        )
                    })}
                </div>

                {note && !small ? <p style={{ ...mono, position: 'absolute', right: PAD, bottom: low, textAlign: 'right', maxWidth: 320, textShadow: '0 0 12px rgba(20,22,14,0.9), 0 0 3px rgba(20,22,14,0.9)' }}>{note}</p> : null}
                <div aria-hidden='true' style={{ position: 'absolute', left: 0, right: 0, bottom: 'var(--tb, 0px)', height: 2, background: 'rgba(245,240,229,0.22)' }}>
                    <div ref={bar} style={{ width: '100%', height: '100%', background: CHALK, transformOrigin: '0 50%', transform: 'scaleX(0)' }} />
                </div>
            </div>
            <span ref={end} tabIndex={-1} style={{ position: 'absolute', left: 0, bottom: 0, width: 1, height: 1, outline: 'none' }} />
        </div>
    )
}

addPropertyControls(ScrollTour, {
    video: { type: ControlType.File, title: 'Film', allowedFileTypes: ['mp4', 'webm'], description: 'Scrubbed by the scroll on desktop. Encode with every frame as a keyframe.' },
    scenes: {
        type: ControlType.Array, title: 'Stops', maxCount: 12,
        control: {
            type: ControlType.Object,
            controls: {
                place: { type: ControlType.String, title: 'Place' },
                title: { type: ControlType.String, title: 'Title' },
                text: { type: ControlType.String, title: 'Text', displayTextArea: true },
                facts: { type: ControlType.String, title: 'Facts', displayTextArea: true, description: 'One per line, as Label: value. Leave the value empty to show To follow.' },
                image: { type: ControlType.ResponsiveImage, title: 'Still' },
                alt: { type: ControlType.String, title: 'Still alt', description: 'Describes the still for people who cannot see it.' },
                hold: { type: ControlType.String, title: 'No-still tag', placeholder: 'Film to follow' },
                link: { type: ControlType.String, title: 'Link', placeholder: '/work/chancel-house' },
                linkLabel: { type: ControlType.String, title: 'Link label' },
                plan: { type: ControlType.Enum, title: 'Plan', options: ['site', 'ground', 'first'], optionTitles: ['Site', 'Ground floor', 'First floor'], defaultValue: 'site' },
                x: { type: ControlType.Number, title: 'Plan X', min: 0, max: 100, step: 0.5, unit: '%', defaultValue: 50 },
                y: { type: ControlType.Number, title: 'Plan Y', min: 0, max: 100, step: 0.5, unit: '%', defaultValue: 50 },
                at: { type: ControlType.Number, title: 'Starts at', min: 0, max: 99, step: 0.5, unit: '%', defaultValue: 0, description: 'Where this stop starts in the film. Set it on every stop after the first, each higher than the one before, or leave them all at 0. Anything else is ignored and the stops are spaced evenly.' },
            },
        },
    },
    label: { type: ControlType.String, title: 'Label' },
    note: { type: ControlType.String, title: 'Note' },
    trackLength: { type: ControlType.Number, title: 'Scroll length', min: 200, max: 1600, step: 10, unit: 'vh', defaultValue: 820 },
    tint: { type: ControlType.Color, title: 'Backdrop', defaultValue: '#3B3E2B' },
    accent: { type: ControlType.Color, title: 'Marker', defaultValue: '#995B45' },
    showPlan: { type: ControlType.Boolean, title: 'Plan', defaultValue: true },
    planSite: { type: ControlType.ResponsiveImage, title: 'Site plan', hidden: (p: any) => p.showPlan === false },
    planGround: { type: ControlType.ResponsiveImage, title: 'Ground plan', hidden: (p: any) => p.showPlan === false },
    planFirst: { type: ControlType.ResponsiveImage, title: 'First plan', hidden: (p: any) => p.showPlan === false },
    siteLabel: { type: ControlType.String, title: 'Site label', defaultValue: 'Site plan', hidden: (p: any) => p.showPlan === false },
    groundLabel: { type: ControlType.String, title: 'Ground label', defaultValue: 'Ground floor', hidden: (p: any) => p.showPlan === false },
    firstLabel: { type: ControlType.String, title: 'First label', defaultValue: 'First floor', hidden: (p: any) => p.showPlan === false },
})
