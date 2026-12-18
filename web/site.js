/*
  Shared data and behaviour for every Chancel Mews page: navigation, footer, home cards,
  home pages, gallery with lightbox, and the enquiry form.
  Facts come from the Chancel Mews project information pack (R02). Public pages use the
  home names only, never plot numbers or drawing types.
*/
const SITE = {
  // Where enquiries go. Set ONE of these before launch:
  //   endpoint: a form service URL that accepts a JSON POST, or
  //   email:    an address; the visitor's own mail app opens with the enquiry filled in.
  // With neither set, the form tells the visitor it is not connected and sends nothing.
  enquiry: { endpoint: '', email: '', agent: 'Warners' },

  // Path to the brochure PDF once it exists, e.g. 'media/chancel-mews-brochure.pdf'.
  brochure: '',

  // img: the visual paired with each home (null shows a "visual to follow" holder).
  // CHECK these pairings against the correct plot before release.
  homes: [
    { slug: 'chancel-house', name: 'Chancel House', position: 'Roadside end',
      line: 'The first home on the drive and the largest of the three.',
      text: 'Chancel House stands at the roadside end of Chancel Mews. It has four bedrooms and a double garage over two floors, and is the largest of the three homes.',
      ground: '146.51', first: '144.31', total: '290.82',
      img: 'img/front-dusk', alt: 'Chancel House front elevation at dusk: white render, vertical cedar and red brick, with warm light in the glazing' },
    { slug: 'saxon-house', name: 'Saxon House', position: 'Middle of the three',
      line: 'The middle home, a mirrored version of the Glebe House design.',
      text: 'Saxon House is the middle home at Chancel Mews. It has four bedrooms and a double garage over two floors, and shares its design with Glebe House, mirrored.',
      ground: '126.99', first: '131.03', total: '258.02',
      img: null, alt: '' },
    { slug: 'glebe-house', name: 'Glebe House', position: 'Southern end',
      line: 'The home at the end of the shared drive.',
      text: 'Glebe House stands at the southern end of Chancel Mews, at the end of the shared drive. It has four bedrooms and a double garage over two floors.',
      ground: '126.99', first: '131.03', total: '258.02',
      img: 'img/front-day', alt: 'Glebe House front elevation in daylight, with planted borders and lawn' }
  ],

  // Six exterior and six interior slots. A slot without src shows as "to follow".
  gallery: {
    ext: [
      { src: 'img/front-day', alt: 'Front elevation in daylight, with planted borders and lawn' },
      { src: 'img/rear-garden', alt: 'Rear garden with a full-height glazed gable, cedar cladding and stone terrace' },
      { src: 'img/street', alt: 'Chancel Mews from the road, across the shared drive' },
      { src: 'img/front-dusk', alt: 'Front elevation at dusk with lit glazing' },
      {}, {}
    ],
    int: [{}, {}, {}, {}, {}, {}]
  }
};

{
  const $ = id => document.getElementById(id);
  const home = SITE.homes.find(h => h.slug === document.body.dataset.home);
  const onIndex = document.body.dataset.page === 'index';
  const idx = onIndex ? '' : 'index.html';
  // Pixel sizes of the 1200 and 2400 wide files, so the browser can reserve space before they load.
  const DIM = { 'img/front-day': [670, 1340, 2400], 'img/rear-garden': [670, 1340, 2400], 'img/street': [670, 1340, 2400], 'img/front-dusk': [800, 1568, 2352] };
  const wh = (src, big) => { const d = DIM[src]; return !d ? '' : big ? ` width="${d[2]}" height="${d[1]}"` : ` width="1200" height="${d[0]}"`; };

  /* Navigation */
  $('nav').innerHTML = `
    <a class="mark" href="index.html" aria-label="Chancel Mews home page"><img src="brand/tower-icon.svg" alt="" width="34" height="37"></a>
    <nav id="menu" aria-label="Main">
      <a href="${idx}#tour">Tour</a>
      <a href="${idx}#homes">The homes</a>
      ${SITE.homes.map(h => `<a class="sub-link" href="${h.slug}.html"${h === home ? ' aria-current="page"' : ''}>${h.name}</a>`).join('')}
      <a href="${idx}#gallery">Gallery</a>
      <a href="${idx}#location">Location</a>
    </nav>
    <a class="cta" href="${idx}#enquire" data-enquire="${home ? home.name : ''}">Register interest</a>
    <button id="menuBtn" type="button" aria-expanded="false" aria-controls="menu">Menu</button>`;
  const nav = $('nav'), menuBtn = $('menuBtn');
  const setMenu = open => {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.textContent = open ? 'Close' : 'Menu';
  };
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $('menu').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* Footer */
  $('foot').innerHTML = `
    <div class="foot-top">
      <div class="foot-brand"><img src="brand/tower-icon.svg" alt="" width="28" height="30"><span>Chancel Mews, Eccles, Norfolk</span></div>
      <nav aria-label="Homes">${SITE.homes.map(h => `<a href="${h.slug}.html">${h.name}</a>`).join('')}</nav>
    </div>
    <p>Developer: Bonnyrigg House Limited · Architect: AGORA Architects · Sales agent: ${SITE.enquiry.agent}</p>
    <p class="small">Images are design visualisations and are indicative only. Floor areas are indicative figures taken from the drawings and are to be confirmed.</p>`;

  /* Remember which home an enquiry link came from, so the form can preselect it. */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-enquire]');
    if (a && a.dataset.enquire) { try { sessionStorage.setItem('cm-home', a.dataset.enquire); } catch {} }
  });

  /* Lightbox */
  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="lightbox" aria-label="Image viewer">
      <img id="lbImg" alt="">
      <p id="lbCap"></p>
      <button id="lbPrev" type="button" aria-label="Previous image">‹</button>
      <button id="lbNext" type="button" aria-label="Next image">›</button>
      <button id="lbClose" type="button" aria-label="Close">Close</button>
    </dialog>`);
  const lb = $('lightbox');
  let shown = [], at = 0;
  const show = () => {
    const g = shown[at];
    $('lbImg').src = `${g.src}-2400.webp`;
    $('lbImg').alt = g.alt;
    $('lbCap').textContent = `${g.alt} · ${at + 1} of ${shown.length}`;
    $('lbPrev').hidden = $('lbNext').hidden = shown.length < 2;
  };
  const step = d => { at = (at + d + shown.length) % shown.length; show(); };
  $('lbPrev').addEventListener('click', () => step(-1));
  $('lbNext').addEventListener('click', () => step(1));
  $('lbClose').addEventListener('click', () => lb.close());
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  // Draws a set of gallery slots into a grid and opens the lightbox on click.
  const drawGrid = (grid, slots, kind) => {
    grid.innerHTML = slots.map((g, i) => g.src
      ? `<figure><button type="button" data-i="${i}" aria-label="Open image: ${g.alt}"><img src="${g.src}-1200.webp"${wh(g.src)} alt="${g.alt}" loading="lazy"></button></figure>`
      : `<figure><div class="todo">${kind} image to follow</div></figure>`).join('');
    grid.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      shown = slots.filter(g => g.src);
      at = shown.indexOf(slots[+b.dataset.i]);
      show();
      lb.showModal();
    };
  };

  /* Home cards */
  const card = h => `
    <article class="home-card">
      <a class="home-pic" href="${h.slug}.html" tabindex="-1" aria-hidden="true">${h.img
        ? `<img src="${h.img}-1200.webp"${wh(h.img)} alt="" loading="lazy">`
        : `<span class="pic-hold"><img src="brand/tower-icon.svg" alt="" width="44" height="48"><span>Visual to follow</span></span>`}</a>
      <div class="home-info">
        <h3><a href="${h.slug}.html">${h.name}</a></h3>
        <p class="sub">${h.position}</p>
        <dl>
          <div><dt>Bedrooms</dt><dd>4</dd></div>
          <div><dt>Garage</dt><dd>Double</dd></div>
          <div class="total"><dt>Floor area</dt><dd>${h.total} m²*</dd></div>
        </dl>
        <a class="more" href="${h.slug}.html">View ${h.name}</a>
      </div>
    </article>`;
  if ($('homeCards')) $('homeCards').innerHTML = SITE.homes.map(card).join('');

  /* Gallery with tabs (home page) */
  if ($('grid')) {
    const tabs = { ext: $('tab-ext'), int: $('tab-int') };
    const pick = k => {
      Object.entries(tabs).forEach(([j, t]) => t.setAttribute('aria-selected', j === k));
      drawGrid($('grid'), SITE.gallery[k], k === 'ext' ? 'Exterior' : 'Interior');
    };
    Object.entries(tabs).forEach(([k, b]) => b.addEventListener('click', () => pick(k)));
    pick('ext');
  }

  /* A page for one home */
  if (home && $('homeMain')) {
    const others = SITE.homes.filter(h => h !== home);
    const pics = [
      ...(home.img ? [{ src: home.img, alt: home.alt }] : []),
      { src: 'img/street', alt: 'Chancel Mews from the road, across the shared drive' },
      { src: 'img/rear-garden', alt: 'A rear garden at Chancel Mews, with a full-height glazed gable and stone terrace' }
    ];
    $('homeMain').innerHTML = `
      <section class="hero home-hero${home.img ? '' : ' none'}">
        ${home.img
          ? `<picture><source media="(max-width: 900px)" srcset="${home.img}-1200.webp"><img src="${home.img}-2400.webp"${wh(home.img, true)} alt="${home.alt}" fetchpriority="high"></picture>`
          : `<p class="hero-hold"><img src="brand/tower-icon.svg" alt="" width="72" height="78">Visual of ${home.name} to follow</p>`}
        <div class="hero-card left">
          <p class="kicker"><a href="index.html">Chancel Mews</a></p>
          <h1>${home.name}</h1>
          <p class="hero-line">${home.line}</p>
        </div>
      </section>

      <section class="band home-main">
        <div>
          <h2>Four bedrooms, double garage</h2>
          <p class="lede">${home.text}</p>
          <div class="btns">
            <a class="btn" href="index.html#enquire" data-enquire="${home.name}">Enquire about ${home.name}</a>
            <a class="btn ghost" href="index.html#tour">Take the tour</a>
          </div>
        </div>
        <div>
          <dl class="spec">
            <div><dt>Position</dt><dd>${home.position}</dd></div>
            <div><dt>Bedrooms</dt><dd>4</dd></div>
            <div><dt>Garage</dt><dd>Double</dd></div>
            <div><dt>Ground floor</dt><dd>${home.ground} m²*</dd></div>
            <div><dt>First floor</dt><dd>${home.first} m²*</dd></div>
            <div class="total"><dt>Total</dt><dd>${home.total} m²*</dd></div>
          </dl>
          <p class="note">* Indicative figures taken from the drawings, to be confirmed.</p>
        </div>
      </section>

      <section class="band tint">
        <div class="sec-head"><h2>Floor plans</h2><p>Ground and first floor plans for ${home.name} will be added here.</p></div>
        <div class="plans-two">
          <figure><div class="sheet">Ground floor plan to follow</div><figcaption>Ground floor · ${home.ground} m²*</figcaption></figure>
          <figure><div class="sheet">First floor plan to follow</div><figcaption>First floor · ${home.first} m²*</figcaption></figure>
        </div>
      </section>

      <section class="band">
        <div class="sec-head"><h2>Images</h2><p><a href="index.html#gallery">See the full gallery</a></p></div>
        <div class="grid three" id="homeGrid"></div>
      </section>

      <section class="band tint">
        <div class="sec-head"><h2>The other homes</h2></div>
        <div class="home-cards two">${others.map(card).join('')}</div>
        <p class="note">* Floor areas are indicative figures taken from the drawings, to be confirmed.</p>
      </section>

      <section class="band cta-band">
        <h2>Interested in ${home.name}?</h2>
        <p>Chancel Mews is marketed by ${SITE.enquiry.agent}.</p>
        <a class="btn light" href="index.html#enquire" data-enquire="${home.name}">Register your interest</a>
      </section>`;
    drawGrid($('homeGrid'), pics, 'Exterior');
  }

  /* Enquiry form */
  const form = $('enquireForm');
  if (form) {
    const { endpoint, email, agent } = SITE.enquiry;
    form.innerHTML = `
      <div class="row2">
        <div><label for="enq-name">Name</label><input id="enq-name" name="name" autocomplete="name" required></div>
        <div><label for="enq-email">Email</label><input id="enq-email" name="email" type="email" autocomplete="email" required></div>
      </div>
      <div class="row2">
        <div><label for="enq-phone">Phone <span class="opt">optional</span></label><input id="enq-phone" name="phone" type="tel" autocomplete="tel"></div>
        <div><label for="enq-home">Home of interest</label>
          <select id="enq-home" name="home"><option>Any of the three</option>${SITE.homes.map(h => `<option>${h.name}</option>`).join('')}</select></div>
      </div>
      <div><label for="enq-message">Message <span class="opt">optional</span></label><textarea id="enq-message" name="message" rows="4"></textarea></div>
      <button class="btn" type="submit">Send enquiry</button>
      <p class="form-status" id="enqStatus" role="status"></p>`;
    try {
      const want = sessionStorage.getItem('cm-home');
      if (want && SITE.homes.some(h => h.name === want)) $('enq-home').value = want;
    } catch {}
    const say = (text, bad) => { const s = $('enqStatus'); s.textContent = text; s.classList.toggle('bad', !!bad); };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      if (endpoint) {
        say('Sending…');
        try {
          const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
          if (!r.ok) throw new Error(r.status);
          form.reset();
          say(`Thank you. Your enquiry has gone to ${agent}.`);
        } catch {
          say('Sorry, your enquiry could not be sent. Please try again.', true);
        }
      } else if (email) {
        const body = `Name: ${data.name}\nEmail: ${data.email}\nPhone: ${data.phone || '-'}\nHome of interest: ${data.home}\n\n${data.message || ''}`;
        location.href = `mailto:${email}?subject=${encodeURIComponent('Chancel Mews enquiry')}&body=${encodeURIComponent(body)}`;
        say(`Your email app should open with your enquiry ready to send. If it does not, write to ${email}.`);
      } else {
        say(`This form is not connected yet, so nothing has been sent. Contact details for ${agent} will be added before launch.`, true);
      }
    });
  }

  /* Brochure link, once the file exists */
  const bro = $('brochure');
  if (bro) bro.innerHTML = SITE.brochure ? `<a href="${SITE.brochure}">Download the brochure (PDF)</a>` : 'Brochure to follow.';
}
