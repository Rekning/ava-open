/*
  Chancel Mews scroll tour.
  The picture stays pinned while each chapter's text slides in, holds, then fades, with
  stretches of plain picture in between. One progress value (0 to 1), taken from the scroll
  position through #tour, drives the picture, the readout and the "you are here" marker on
  the plan, so they cannot drift apart.

  THE PICTURE. Until the film is ready, TOUR.video is empty and still images hold its place:
  a chapter with a `still` shows that image (with a slow zoom as you scroll); a chapter
  without one shows TOUR.holding, dimmed, with a "to follow" tag.

  To put the film in (45 to 60 s at 30 fps):
  1. Export with short keyframe spacing, or scrubbing stutters. Keep the file under 25 MB,
     which is the largest single file Cloudflare's free hosting accepts (raise -crf to shrink it):
       ffmpeg -i tour.mov -an -vf scale=1600:-2 -c:v libx264 -crf 26 -g 10 -movflags +faststart tour.mp4
  2. Set TOUR.video to its path, e.g. 'media/tour.mp4'. The stills then only show while it loads.
  3. Set each chapter's `from` to its start time in seconds divided by the film's length.
  4. Set TOUR.scrollVh to about 45 to 60 per second of film.
  5. Replace the drawings in TOUR.floors with the real plans (same 400 x 300 box, or change viewBox).
  6. Re-plot TOUR.route. Each point is { p, x, y, h, floor, cut }: p = progress 0..1,
     x/y in plan units, h = camera heading in degrees clockwise from up (north),
     floor = key in TOUR.floors, cut = jump here instead of gliding from the previous point.
*/
const TOUR = {
  video: '',
  holding: { src: 'img/street', origin: '55% 60%' },
  scrollVh: 1300,
  holdVh: 150, // scroll distance a chapter's text stays on screen before the picture runs on alone
  chapters: [
    { from: 0, place: 'Site entrance', floor: 'Chancel Mews', title: 'Arrive at Chancel Mews',
      text: 'Three contemporary homes on the edge of Eccles, set back behind planting.',
      facts: [['Homes', '3 detached'], ['Bedrooms', '4 in each home'], ['Garages', 'Double, in each home']],
      still: { src: 'img/street', zoom: [1, 1.08], origin: '55% 60%' } },
    { from: 0.1087, place: 'Shared drive', floor: 'Chancel Mews', title: 'Along the shared drive',
      text: 'One block-paved drive serves all three homes.',
      facts: [['Surface', 'Block paving'], ['Serves', 'All three homes']],
      still: { src: 'img/street', zoom: [1.08, 1.3], origin: '55% 60%' } },
    { from: 0.2174, place: 'Chancel House', floor: 'Roadside end', title: 'Chancel House',
      text: 'The first home on the drive and the largest of the three.',
      facts: [['Bedrooms', '4'], ['Garage', 'Double'], ['Floor area', '290.82 m² *']],
      link: ['See Chancel House', 'chancel-house.html'],
      still: { src: 'img/front-dusk', zoom: [1, 1.1], origin: '50% 65%' } },
    { from: 0.3261, place: 'Saxon House', floor: 'Middle of the three', title: 'Saxon House',
      text: 'The middle home, a mirrored version of the Glebe House design.',
      facts: [['Bedrooms', '4'], ['Garage', 'Double'], ['Floor area', '258.02 m² *']],
      link: ['See Saxon House', 'saxon-house.html'],
      hold: 'Saxon House visual to follow' },
    { from: 0.4348, place: 'Glebe House', floor: 'Southern end', title: 'Glebe House',
      text: 'The home at the end of the drive. The tour continues inside.',
      facts: [['Bedrooms', '4'], ['Garage', 'Double'], ['Floor area', '258.02 m² *']],
      link: ['See Glebe House', 'glebe-house.html'],
      still: { src: 'img/front-day', zoom: [1, 1.12], origin: '45% 70%' } },
    { from: 0.5435, place: 'Hallway', floor: 'Glebe House · Ground floor', title: 'Into the hallway',
      text: 'Room description to follow.',
      facts: [['Ceiling height', null], ['Flooring', null]], hold: 'Interior film to follow' },
    { from: 0.6522, place: 'Kitchen and lounge', floor: 'Glebe House · Ground floor', title: 'Kitchen and lounge',
      text: 'Room description to follow.',
      facts: [['Kitchen', null], ['Appliances', null], ['Opens onto', null]], hold: 'Interior film to follow' },
    { from: 0.7609, place: 'Living room', floor: 'Glebe House · Ground floor', title: 'The living room',
      text: 'Room description to follow.',
      facts: [['Size', null], ['Feature', null]], hold: 'Interior film to follow' },
    { from: 0.8696, place: 'Master suite', floor: 'Glebe House · First floor', title: 'Upstairs to the master suite',
      text: 'Room description to follow.',
      facts: [['Bedroom', null], ['En suite', null], ['Dressing', null]], hold: 'Interior film to follow' }
  ],
  route: [
    { p: 0.000, x: 200, y: 6,   h: 180, floor: 'site' },
    { p: 0.105, x: 200, y: 36,  h: 180, floor: 'site' },
    { p: 0.215, x: 200, y: 88,  h: 180, floor: 'site' },
    { p: 0.222, x: 198, y: 96,  h: 245, floor: 'site' },
    { p: 0.320, x: 198, y: 106, h: 290, floor: 'site' },
    { p: 0.330, x: 202, y: 140, h: 70,  floor: 'site' },
    { p: 0.430, x: 202, y: 156, h: 110, floor: 'site' },
    { p: 0.440, x: 200, y: 176, h: 180, floor: 'site' },
    { p: 0.540, x: 200, y: 244, h: 180, floor: 'site' },
    { p: 0.545, x: 200, y: 284, h: 0,   floor: 'ground', cut: true },
    { p: 0.610, x: 200, y: 214, h: -25, floor: 'ground' },
    { p: 0.650, x: 200, y: 200, h: 25,  floor: 'ground' },
    { p: 0.700, x: 150, y: 150, h: -45, floor: 'ground' },
    { p: 0.760, x: 108, y: 104, h: -95, floor: 'ground' },
    { p: 0.800, x: 258, y: 120, h: 40,  floor: 'ground' },
    { p: 0.840, x: 300, y: 96,  h: 120, floor: 'ground' },
    { p: 0.870, x: 290, y: 220, h: 180, floor: 'ground' },
    { p: 0.875, x: 290, y: 220, h: 0,   floor: 'first', cut: true },
    { p: 0.930, x: 140, y: 120, h: -45, floor: 'first' },
    { p: 1.000, x: 132, y: 112, h: -160, floor: 'first' }
  ],
  floors: {
    site: { label: 'Site plan', svg: `
      <rect width="400" height="300" fill="#efe9dc"/>
      <rect width="400" height="30" fill="#d6cdbb"/>
      <text x="12" y="20" font-size="11" fill="#6f6358">Road</text>
      <g fill="#e3e3cf" stroke="#a99a85" stroke-dasharray="4 3">
        <rect x="18" y="40" width="158" height="112"/>
        <rect x="224" y="100" width="162" height="112"/>
        <rect x="96" y="252" width="208" height="44"/>
      </g>
      <path d="M182 30 V210 H160 V250 H240 V210 H218 V30 Z" fill="#e2d9c8" stroke="#a99a85"/>
      <g fill="#fbf8f2" stroke="#684437" stroke-width="2">
        <path d="M40 58 H150 V96 H118 V132 H40 Z"/>
        <path d="M246 120 H364 V192 H286 V166 H246 Z"/>
        <path d="M128 258 H272 V290 H128 Z"/>
      </g>
      <g font-size="10.5" fill="#684437" text-anchor="middle">
        <text x="82" y="100">Chancel House</text><text x="318" y="152">Saxon House</text><text x="200" y="278">Glebe House</text>
      </g>
      <g transform="translate(378 52)" fill="#684437"><path d="M0 -14 L5 0 L0 -3 L-5 0 Z"/><text y="12" font-size="9" text-anchor="middle">N</text></g>` },
    ground: { label: 'Glebe House · Ground floor', svg: `
      <rect width="400" height="300" fill="#efe9dc"/>
      <g fill="#fbf8f2" stroke="#684437" stroke-width="2">
        <rect x="30" y="20" width="170" height="160"/><rect x="200" y="20" width="170" height="160"/>
        <rect x="30" y="180" width="130" height="110"/><rect x="160" y="180" width="80" height="110"/>
        <rect x="240" y="180" width="130" height="110"/>
      </g>
      <g stroke="#684437" stroke-width="1">${Array.from({ length: 8 }, (_, i) => `<line x1="250" x2="360" y1="${194 + i * 12}" y2="${194 + i * 12}"/>`).join('')}</g>
      <rect x="186" y="286" width="28" height="8" fill="#efe9dc"/>
      <g font-size="11" fill="#684437" text-anchor="middle">
        <text x="115" y="64">Kitchen and lounge</text><text x="285" y="64">Living room</text>
        <text x="200" y="238">Hall</text><text x="305" y="176" font-size="10">Stairs</text>
      </g>` },
    first: { label: 'Glebe House · First floor', svg: `
      <rect width="400" height="300" fill="#efe9dc"/>
      <g fill="#fbf8f2" stroke="#684437" stroke-width="2">
        <rect x="30" y="20" width="170" height="160"/><rect x="200" y="20" width="85" height="160"/>
        <rect x="285" y="20" width="85" height="160"/><rect x="30" y="180" width="90" height="110"/>
        <rect x="120" y="180" width="120" height="110"/><rect x="240" y="180" width="130" height="110"/>
      </g>
      <g stroke="#684437" stroke-width="1">${Array.from({ length: 8 }, (_, i) => `<line x1="250" x2="360" y1="${194 + i * 12}" y2="${194 + i * 12}"/>`).join('')}</g>
      <g font-size="11" fill="#684437" text-anchor="middle">
        <text x="115" y="64">Master suite</text><text x="75" y="238">En suite</text>
        <text x="180" y="238">Landing</text><text x="305" y="176" font-size="10">Stairs</text>
      </g>` }
  }
};

{
  const $ = id => document.getElementById(id);
  const sec = $('tour'), video = $('tourVideo'), svg = $('planSvg'), stage = sec.querySelector('.stage');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const C = TOUR.chapters;
  const ACCENT = '#995b45';

  // Chapters. Each is as tall as its share of the tour; inside it, a wrap of at most holdVh
  // holds the sticky text, so text slides in, pins, fades, then the picture runs on alone.
  $('chapters').innerHTML = C.map((c, i) => {
    const to = i < C.length - 1 ? C[i + 1].from : 1;
    const h = (to - c.from) * TOUR.scrollVh;
    const next = C[i + 1];
    const starred = c.facts.some(([, v]) => v && v.includes('*'));
    return `<article class="ch" id="ch-${i}" style="height:${h.toFixed(2)}vh">
      <div class="ch-wrap" style="height:${Math.min(h, TOUR.holdVh).toFixed(2)}vh">
        <div class="ch-body">
          <p class="ch-place">${c.place} · ${c.floor}</p>
          <h2>${c.title}</h2>
          <p class="ch-text">${c.text}</p>
          <dl class="facts-list">${c.facts.map(([k, v]) => `<div><dt>${k}</dt><dd${v ? '' : ' class="tbc"'}>${v || 'To follow'}</dd></div>`).join('')}</dl>
          ${starred ? '<p class="ch-note">* Indicative, taken from the drawings, to be confirmed</p>' : ''}
          <p class="ch-links">
            ${c.link ? `<a class="see" href="${c.link[1]}">${c.link[0]}</a>` : ''}
            ${next
              ? `<a class="next" href="#ch-${i + 1}" data-go="${i + 1}">Next: ${next.place}</a>`
              : `<a class="next" href="#homes">Compare the three homes</a>`}
          </p>
        </div>
      </div>
    </article>`;
  }).join('');
  const bodies = [...document.querySelectorAll('.ch-body')];
  const wraps = [...document.querySelectorAll('.ch-wrap')];

  // Facts pop in once each chapter arrives.
  const factWatch = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); factWatch.unobserve(e.target); }
  }), { rootMargin: '0px 0px -25% 0px' });
  bodies.forEach(b => factWatch.observe(b));

  // Still images that hold the film's place: one layer per chapter still, plus the holding image.
  const size = innerWidth > 900 ? 2400 : 1200;
  const layer = (s, key) => `<img data-k="${key}" src="${s.src}-${size}.webp" alt="" loading="lazy" decoding="async" style="transform-origin:${s.origin || '50% 50%'}">`;
  $('stills').innerHTML = layer(TOUR.holding, 'hold') + C.map((c, i) => c.still ? layer(c.still, i) : '').join('');
  const layers = [...$('stills').children];
  const holdTag = $('holdTag');
  let shownKey = null;
  const showStill = (ci, cp) => {
    const c = C[ci], key = c.still ? String(ci) : 'hold';
    if (key + ci !== shownKey) {
      shownKey = key + ci;
      layers.forEach(el => el.classList.toggle('on', el.dataset.k === key));
      stage.classList.toggle('holding', !c.still);
      if (!c.still) holdTag.textContent = c.hold || 'Film to follow';
    }
    if (c.still && !reduced) {
      const [a, b] = c.still.zoom || [1, 1.08];
      layers.find(el => el.dataset.k === key).style.transform = `scale(${(a + (b - a) * cp).toFixed(4)})`;
    }
  };

  // Where text pins: below the readout, and on phones as low as it fits.
  const hud = sec.querySelector('.hud');
  const pinTops = [];
  const layout = () => {
    const hudBottom = hud.offsetTop + hud.offsetHeight + 24;
    const phone = innerWidth <= 700;
    bodies.forEach((b, i) => {
      const fit = innerHeight - b.offsetHeight - 32;
      pinTops[i] = Math.max(hudBottom, phone ? fit : Math.min(innerHeight * 0.3, fit));
      b.style.top = pinTops[i] + 'px';
    });
  };
  addEventListener('resize', layout);
  document.fonts?.ready.then(layout);
  layout();

  // Text opacity: fades in on the way up to its pin, fades out before the pin releases.
  const fadeText = () => {
    bodies.forEach((b, i) => {
      const w = wraps[i].getBoundingClientRect();
      if (w.bottom < 0 || w.top > innerHeight) return;
      const r = b.getBoundingClientRect();
      const fadeIn = clamp(1 - (r.top - pinTops[i]) / (innerHeight * 0.3), 0, 1);
      const fadeOut = clamp((w.bottom - r.bottom) / (innerHeight * 0.22), 0, 1);
      const o = reduced ? 1 : Math.min(fadeIn, fadeOut);
      b.style.opacity = o.toFixed(3);
      b.style.pointerEvents = o < 0.3 ? 'none' : '';
    });
  };

  // Plan: route position at progress p.
  const pointAt = p => {
    const r = TOUR.route;
    if (p <= r[0].p) return { ...r[0] };
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i];
      if (p <= b.p) {
        if (b.cut) return p < b.p ? { ...a } : { ...b };
        const t = (p - a.p) / (b.p - a.p || 1);
        const dh = ((b.h - a.h + 540) % 360) - 180;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, h: a.h + dh * t, floor: a.floor };
      }
    }
    return { ...r[r.length - 1] };
  };
  const path = pts => 'M' + pts.map(q => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' L');

  let floor = null;
  const drawFloor = key => {
    floor = key;
    $('planFloor').textContent = TOUR.floors[key].label;
    const pts = TOUR.route.filter(r => r.floor === key);
    const wps = C.map((c, i) => [i, pointAt(c.from + 0.002)]).filter(([, q]) => q.floor === key);
    svg.innerHTML = `
      <g>${TOUR.floors[key].svg}</g>
      <path d="${path(pts)}" fill="none" stroke="#684437" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="3 4"/>
      <path id="trail" fill="none" stroke="${ACCENT}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${wps.map(([i, q]) => `<g class="wp" data-i="${i}" tabindex="0" role="button" aria-label="Go to ${C[i].place}">
        <circle cx="${q.x}" cy="${q.y}" r="11" fill="transparent"/>
        <circle cx="${q.x}" cy="${q.y}" r="3.5" fill="#f5f0e6" stroke="#684437" stroke-width="1.5"/></g>`).join('')}
      <g id="me">
        <path d="M0 0 L-18 -36 A40 40 0 0 1 18 -36 Z" fill="${ACCENT}" fill-opacity=".3"/>
        <circle r="7" fill="${ACCENT}" stroke="#fff" stroke-width="2.5"/>
      </g>`;
  };
  const updatePlan = p => {
    const q = pointAt(p);
    if (q.floor !== floor) drawFloor(q.floor);
    $('me').setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${q.h.toFixed(1)})`);
    const walked = TOUR.route.filter(r => r.floor === q.floor && r.p < p);
    $('trail').setAttribute('d', walked.length ? path([...walked, q]) : '');
  };

  // Readout, top left.
  let current = -1;
  const setChapter = i => {
    if (i === current) return;
    current = i;
    $('hudPlace').textContent = C[i].place;
    $('hudFloor').textContent = C[i].floor;
    $('hudNext').textContent = C[i + 1] ? `Next: ${C[i + 1].place}` : 'End of tour';
    $('hudStep').textContent = `${i + 1} of ${C.length}`;
  };

  // Jumps: plan waypoints and "Next" links land where that chapter's text has pinned.
  const goTo = i => {
    const top = sec.offsetTop + C[i].from * (sec.offsetHeight - innerHeight) + Math.max(0, innerHeight * 0.4 - pinTops[i]) + 2;
    scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  };
  $('chapters').addEventListener('click', e => {
    const a = e.target.closest('[data-go]');
    if (a) { e.preventDefault(); goTo(+a.dataset.go); }
  });
  svg.addEventListener('click', e => { const w = e.target.closest('.wp'); if (w) goTo(+w.dataset.i); });
  svg.addEventListener('keydown', e => {
    const w = e.target.closest('.wp');
    if (w && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); goTo(+w.dataset.i); }
  });
  $('planToggle').addEventListener('click', e => {
    const closed = $('plan').classList.toggle('closed');
    e.currentTarget.textContent = closed ? 'Show' : 'Hide';
    e.currentTarget.setAttribute('aria-expanded', !closed);
  });

  // The film, when there is one: load the whole file into memory so seeking never waits on the network.
  if (TOUR.video) {
    const load = $('tourLoad');
    load.hidden = false;
    (async () => {
      try {
        const res = await fetch(TOUR.video);
        if (!res.ok || !res.body) throw new Error('fetch failed');
        const total = +res.headers.get('Content-Length') || 0;
        const reader = res.body.getReader(), parts = [];
        let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value); got += value.length;
          load.textContent = total ? `Loading tour ${Math.round(got / total * 100)}%` : `Loading tour ${(got / 1e6).toFixed(1)} MB`;
        }
        video.src = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
      } catch {
        video.src = TOUR.video;
      }
    })();
    video.addEventListener('loadeddata', () => { load.hidden = true; video.hidden = false; stage.classList.add('film'); });
    // iOS paints seeked frames only after one play() inside a user gesture.
    addEventListener('touchstart', () => { video.play().then(() => video.pause()).catch(() => {}); }, { once: true, passive: true });
  }

  // Main loop.
  const bar = $('hudBar');
  let sp = 0, running = false;
  const target = () => {
    const r = sec.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight), 0, 1);
  };
  const tick = () => {
    const p = target();
    sp = reduced ? p : sp + (p - sp) * 0.14;
    if (Math.abs(p - sp) < 0.0002) sp = p;
    const d = video.duration;
    if (d && !video.seeking) {
      const t = Math.min(sp * d, d - 0.05);
      if (Math.abs(video.currentTime - t) > 0.008) video.currentTime = t;
    }
    let ci = 0;
    C.forEach((c, i) => { if (sp >= c.from) ci = i; });
    const to = C[ci + 1] ? C[ci + 1].from : 1;
    setChapter(ci);
    showStill(ci, clamp((sp - C[ci].from) / (to - C[ci].from), 0, 1));
    updatePlan(sp);
    bar.style.width = (sp * 100).toFixed(2) + '%';
    fadeText();
    if (running) requestAnimationFrame(tick);
  };
  const tourWatch = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; requestAnimationFrame(tick); }
    else if (!e.isIntersecting) running = false;
  });
  tourWatch.observe(sec);
  drawFloor(TOUR.route[0].floor);
  updatePlan(0);
  setChapter(0);
  showStill(0, 0);
  fadeText();
}
