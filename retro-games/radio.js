// The store's music, one song after the other, as if it came from the speakers in the ceiling. Which songs and in what order
// is chosen in the dashboard; a visit starts with the first one. The effect is made here while a song plays; the files stay as they are.
// The browser only allows sound after a first click or key, so the music starts then. Once in a visit the player then comes out of
// the Music button, takes the cassette, starts, and goes back in.
(() => {
  const $ = s => document.querySelector(s), EXT = /\.(mp3|m4a|aac|ogg|opus|flac|wav)$/i, AT = 'music/', SHOW = document.documentElement.dataset.view == 'show';
  const get = () => { try { return JSON.parse(localStorage['arcade.radio']) || {}; } catch { return {}; } }, st = { on: true, mute: false, vol: 7, song: '', t: 0, ...get() };
  try { if (!sessionStorage['arcade.visit']) { st.song = ''; st.t = 0; sessionStorage['arcade.visit'] = 1; } } catch { /* private window */ }
  const save = () => { try { localStorage['arcade.radio'] = JSON.stringify({ ...st, t: Math.floor(tape.currentTime) || 0 }); } catch { /* private window */ } };
  const tape = new Audio; tape.preload = 'none'; let songs = [], n = 0, ac, out, started = false, bad = 0, hush = false; // hush: the song is held until its cassette is in
  const level = () => hush || st.mute ? 0 : (st.vol / 7) ** 1.6, loud = () => out?.gain.setTargetAtTime(level(), ac.currentTime, .05); // 7 is as loud as a store should be
  const title = f => f.replace(/^.*\//, '').replace(EXT, '').replace(/^(\d{2,3}[\s._-]+|\d[._-]+\s*)(?=\D)/, '').replace(/_/g, ' ').trim();

  /* small ceiling speakers in a big room: no bass, no treble, a little overdriven, heard several times over */
  function wire() {
    ac = new AudioContext(); const src = ac.createMediaElementSource(tape), f = (type, freq, q = .7, gain = 0) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; b.gain.value = gain; return b; };
    const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, chain = (...l) => l.reduce((a, b) => (a.connect(b), b));
    const mono = gain(1); mono.channelCount = 1; mono.channelCountMode = 'explicit';
    const drive = ac.createWaveShaper(); drive.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 1.8) / Math.tanh(1.8)); drive.oversample = '2x';
    const even = ac.createDynamicsCompressor(); even.threshold.value = -26; even.ratio.value = 5; even.attack.value = .01; even.release.value = .3;
    const horn = chain(src, mono, f('highpass', 340), f('highpass', 260), f('peaking', 1500, .9, 6), drive, f('lowpass', 3600), f('lowpass', 4600), even);
    out = gain(level()); const sum = gain(.5); chain(sum, out, ac.destination);
    // four speakers, each farther away: later, softer, duller
    for (const [late, vol, side, dull] of [[.004, .5, -.35, 3400], [.027, .34, .5, 2600], [.049, .22, -.8, 2000], [.083, .15, .85, 1500]]) {
      const d = ac.createDelay(.2), p = ac.createStereoPanner(); d.delayTime.value = late; p.pan.value = side; chain(horn, d, f('lowpass', dull), gain(vol), p, sum);
    }
    const len = Math.round(ac.sampleRate * 1.5), hall = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = hall.getChannelData(c); let low = 0; for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * .35; d[i] = low * Math.exp(-i / ac.sampleRate * 4.2); } }
    const room = ac.createConvolver(); room.buffer = hall; chain(horn, room, gain(.55), sum);
  }

  const load = (i, t = 0) => { n = (i + songs.length) % songs.length; st.song = songs[n]; tape.src = AT + songs[n].split('/').map(encodeURIComponent).join('/'); tape.currentTime = t; };
  async function start() {
    if (!songs.length) return; if (!ac) wire(); ac.resume(); if (!tape.src) load(Math.max(0, songs.indexOf(st.song)), songs.includes(st.song) ? st.t : 0);
    try { await tape.play(); started = true; } catch (e) { if (e.name == 'NotAllowedError') started = false; } draw();
  }
  function play(on) { if (!on) begin(); st.on = on; on ? start() : tape.pause(); save(); draw(); }
  function skip(d) { if (!songs.length) return; load(n + d); st.on = true; start(); save(); }
  function mute(on) { st.mute = on; if (!on && !st.vol) st.vol = 3; loud(); save(); draw(); }
  function volume(v) { st.vol = Math.max(0, Math.min(10, Math.round(v))); st.mute = false; loud(); save(); draw(); }
  tape.onended = () => skip(1); tape.onplaying = () => { bad = 0; };
  tape.onerror = () => { if (++bad < songs.length) skip(1); else { st.on = false; draw(); } }; // a file the browser cannot play

  /* ---------- the cassette player ---------- */
  const P = $('#radio'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, W = 470, H = 304, wait = ms => new Promise(r => setTimeout(r, ms));
  const icon = { prev: 'M3 2h2v12H3zM14 2v12L6 8z', next: 'M11 2h2v12h-2zM2 2v12l8-6z', play: 'M3 1l11 7-11 7z', pause: 'M3 2h4v12H3zM9 2h4v12H9z', mute: 'M1 5h3l4-4v14l-4-4H1zM10.500 5.500l4 5M14.500 5.500l-4 5' };
  const ic = k => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${icon[k]}"/></svg>`;
  const screw = (x, y) => `<circle cx="${x}" cy="${y}" r="4.300" fill="#6d7278"/><circle cx="${x}" cy="${y - .6}" r="3.400" fill="#c9cdd1"/><path d="M${x - 2.300} ${y + 1.300}l4.600-3.700" stroke="#4a4e53" stroke-width="1.300"/>`;
  const reel = x => `<g transform="translate(${x} 99)"><circle r="18" fill="#f4f1e6"/><g class="reel"><circle r="15" fill="#15161a"/>${[0, 60, 120, 180, 240, 300].map(a => `<path d="M0-15v6.300" stroke="#f4f1e6" stroke-width="5" transform="rotate(${a})"/>`).join('')}</g></g>`;
  const TAPES = [ // the songs take turns with these: shell, edge, where the coloured band starts, its colour, its stripes
    ['#e7e3d6', '#8f8b7e', 100, '#e4572e', '#f2a541'], ['#2a2d32', '#0e0f11', 108, '#3cc4c0', ''], ['#c2352b', '#7d1711', 108, '#10307a', '']];
  const DEEP = 13; // the body of the cassette: this many slices behind its front
  const cassette = ([shell, edge, y, band, stripe]) => `${Array.from({ length: DEEP }, (_, i) => `<b style="--i:${DEEP - i};--c:${DEEP - i == 7 ? '#0008' : DEEP - i == 6 ? '#fff5' : '#0000'};--s:${shell};--e:${edge}"></b>`).join('')}<svg viewBox="0 0 300 188" aria-hidden="true">
    <defs><clipPath id="rd-win"><rect x="70" y="76" width="160" height="46" rx="7"/></clipPath><linearGradient id="rd-sheen" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".12" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-opacity="0"/><stop offset="1" stop-opacity=".3"/></linearGradient></defs>
    <rect x="1" y="1" width="298" height="186" rx="11" fill="${shell}" stroke="${edge}" stroke-width="2"/><rect x="13" y="12" width="274" height="126" rx="6" fill="#fffdf2"/><path d="M23 46h254M23 68h254" stroke="#1b2a6b" stroke-opacity=".28" stroke-width="1.500"/>
    <path d="M13 ${y}h274v${132 - y}a6 6 0 0 1-6 6H19a6 6 0 0 1-6-6z" fill="${band}"/>${stripe && `<path d="M13 ${y + 12}h274v9H13zM13 ${y + 28}h274v9H13z" fill="${stripe}"/>`}
    <rect x="67" y="73" width="166" height="52" rx="10" fill="${shell}"/><rect x="70" y="76" width="160" height="46" rx="7" fill="#0d0e10"/>
    <g clip-path="url(#rd-win)" fill="#4a2c1d"><circle class="pl" cx="98" cy="99" r="41"/><circle class="pr" cx="202" cy="99" r="21"/></g>${reel(98)}${reel(202)}
    <path d="M55 187l11-39h168l11 39z" fill="#000" fill-opacity=".35"/>
    ${[[10, 10], [290, 10], [10, 178], [290, 178]].map(p => screw(...p)).join('')}
    <rect x="1" y="1" width="298" height="186" rx="11" fill="url(#rd-sheen)"/><path d="M12 3.500h276" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><path d="M70 82a7 7 0 0 1 7-6h146a7 7 0 0 1 7 6" fill="none" stroke="#000" stroke-width="5" stroke-opacity=".5"/></svg><h3><span></span></h3><u></u>${[1, 2, 3].map(i => `<s style="--i:${i};--s:${i < 3 ? edge : shell};--e:${edge}"></s>`).join('')}`;
  const key = (k, name) => `<button type="button" class="key ${k}" data-r="${k}" title="${name}" aria-label="${name}">${ic(k)}</button>`;
  const PLAYER = `<div class="deck"><svg viewBox="0 0 470 304" aria-hidden="true">
    <defs><linearGradient id="rd-b" x2="0" y2="1"><stop offset="0" stop-color="#2d6299"/><stop offset=".45" stop-color="#224c79"/><stop offset="1" stop-color="#193a5e"/></linearGradient><linearGradient id="rd-n" x2="0" y2="1"><stop offset="0" stop-color="#36427f"/><stop offset="1" stop-color="#20284f"/></linearGradient>
    <linearGradient id="rd-m"><stop offset="0" stop-color="#8d9298"/><stop offset=".1" stop-color="#eceef0"/><stop offset=".45" stop-color="#cfd2d6"/><stop offset=".84" stop-color="#b4b8bd"/><stop offset=".87" stop-color="#868b91"/><stop offset="1" stop-color="#6d7278"/></linearGradient></defs>
    <path d="M10 282h360v18H10z" fill="#0c1a30"/><path d="M370 282h70v18h-70z" fill="#4a4e53"/><path d="M370 22h70v268h-70z" fill="url(#rd-m)"/><path d="M10 72h360v218H10z" fill="url(#rd-b)"/><path d="M10 22h360v50H10z" fill="url(#rd-n)"/>
    <path d="M10 23.500h360" stroke="#8391d6" stroke-width="3"/><path d="M370 23.500h70" stroke="#fff" stroke-width="3"/><path d="M10 72.500h360" stroke="#0c1230" stroke-width="3"/><path d="M10 75h360" stroke="#5f93cb" stroke-width="1.500"/><path d="M370 22v268" stroke="#0c1230" stroke-width="2.500"/><path d="M14 80v205h352" fill="none" stroke="#7fb0e2" stroke-width="3" stroke-opacity=".75"/>
    <rect x="36" y="81" width="308" height="200" rx="8" fill="#0a1c33"/><rect x="40" y="85" width="300" height="192" rx="6" fill="#0b0c0e"/><path d="M42 88h296v14H42z" fill="#000"/><path d="M60 118h260M60 252h260" stroke="#23272b" stroke-width="3"/>${[140, 240].map(x => `<circle cx="${x}" cy="185" r="17" fill="#1b1e21"/><circle cx="${x}" cy="185" r="9" fill="#c9cdd1"/><path d="M${x} 174v22M${x - 11} 185h22" stroke="#8d9298" stroke-width="4"/>`).join('')}${screw(381, 34)}${screw(429, 34)}${screw(429, 279)}</svg>
    <div class="shade"></div><div class="lid"><i></i><div class="tape"></div><svg viewBox="0 0 308 200" aria-hidden="true"><defs><linearGradient id="rd-g" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient><linearGradient id="rd-l" x2="0" y2="1"><stop offset="0" stop-color="#356ca6"/><stop offset="1" stop-color="#1c4068"/></linearGradient></defs>
      <path d="M214 193L301 54v50l-55 89z" fill="url(#rd-g)" opacity=".85"/><path d="M8 0h292a8 8 0 0 1 8 8v184a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8zM11 7a4 4 0 0 0-4 4v178a4 4 0 0 0 4 4h286a4 4 0 0 0 4-4V11a4 4 0 0 0-4-4z" fill="url(#rd-l)" fill-rule="evenodd"/>
      <rect x=".8" y=".8" width="306.400" height="198.400" rx="7.500" fill="none" stroke="#0a1c33" stroke-width="1.600"/><path d="M7 2.500h294" stroke="#86b6e6" stroke-width="1.800"/><rect x="7" y="7" width="294" height="186" rx="4" fill="none" stroke="#071322" stroke-width="2"/></svg></div>
    ${key('play', 'Play') + key('mute', 'Mute') + key('prev', 'Previous') + key('next', 'Next')}
    <div class="vol"><svg viewBox="0 0 30 104" aria-hidden="true"><defs><linearGradient id="rd-k" x2="0" y2="1"><stop offset="0" stop-color="#6b7177"/><stop offset=".3" stop-color="#3a3e42"/><stop offset="1" stop-color="#1b1d20"/></linearGradient></defs><rect x="11" y="4" width="8" height="96" rx="4" fill="#1c1f22"/><path d="M18.500 7v90" stroke="#fff" stroke-opacity=".55" stroke-width="1.300"/>
      <g class="knob"><rect x="3" y="-6" width="24" height="19" rx="3" fill-opacity=".35"/><rect x="3" y="-9" width="24" height="18" rx="3" fill="url(#rd-k)" stroke="#0d0e10"/><path d="M5.500-7h19" stroke="#a3a9af" stroke-width="1.200"/><path d="M7 0h16" stroke="#ff8a2b" stroke-width="2.500"/></g></svg><input type="range" min="0" max="10" step="1" aria-label="Volume" title="Volume"></div></div>`;

  const face = (k, i, text) => { const b = P.querySelector(`[data-r=${k}]`); if (b.title != text) { b.innerHTML = ic(i); b.title = text; b.setAttribute('aria-label', text); } };
  let inside = -1; // the song whose cassette is in the player
  function wound() { const f = tape.duration ? tape.currentTime / tape.duration : 0; P.querySelector('.pl')?.setAttribute('r', 41 - 20 * f); P.querySelector('.pr')?.setAttribute('r', 21 + 20 * f); }
  function draw() {
    const b = $('#tunes'); if (!songs.length) return; const on = st.on && !tape.paused && !hush, going = st.on && started && !hush, v = st.mute ? 0 : st.vol; b.hidden = false; b.textContent = !v ? 'Music muted' : st.on ? 'Music on' : 'Music off';
    if (!P.firstChild) P.innerHTML = PLAYER;
    if (inside != n) { const seen = inside >= 0 && !calm && !hush && P.classList.contains('on'); inside = n; seen ? swap() : put(); }
    P.firstChild.classList.toggle('on', on); P.querySelector('.play').classList.toggle('down', going); P.querySelector('.mute').classList.toggle('down', !v);
    face('play', going ? 'pause' : 'play', going ? 'Pause' : 'Play'); face('mute', 'mute', v ? 'Mute' : 'Unmute');
    P.querySelector('input').value = st.vol; P.querySelector('.knob').setAttribute('transform', `translate(0 ${92 - v * 8})`); wound();
  }
  let flat;
  const lid = on => { // "solid" only while it moves: at rest it is drawn flat, which keeps the writing sharp
    const c = P.querySelector('.lid').classList; clearTimeout(flat); if (on) { c.add('solid'); void P.offsetWidth; } else flat = setTimeout(() => c.remove('solid'), 230); c.toggle('open', on);
  };
  function put() { const t = P.querySelector('.tape'); t.innerHTML = cassette(TAPES[n % TAPES.length]); t.querySelector('span').textContent = title(songs[n]); fit(); wound(); }
  // the way of the cassette: from above the page, turning, until it stands straight over the lid; then down behind the glass
  const IN = 'translate3d(0, 0, -9px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)', OVER = 'translate3d(0, -196px, -9px) rotateX(3deg) rotateY(-3deg) rotateZ(0deg)';
  const far = (x, y, z) => `translate3d(${x}px, ${-(P.getBoundingClientRect().top / (+P.style.zoom || 1) + 330)}px, 60px) rotateX(${y}deg) rotateY(${z}deg) rotateZ(${z / 5}deg)`;
  const slide = async ms => {
    P.querySelector('.shade').animate([{ translate: '40px -70px', opacity: 0 }, { translate: '14px -60px', opacity: .5, offset: .5 }, { translate: '4px -20px', opacity: 0 }], ms);
    P.querySelector('.tape u').animate([{ backgroundPosition: '130% 0' }, { backgroundPosition: '-60% 0' }], { duration: ms * 1.1, easing: 'ease-in-out' });
    setTimeout(() => { if (P.querySelector('.lid').classList.contains('open')) knock('glide'); }, ms * .62);
    await P.querySelector('.tape').animate([{ transform: far(70, 34, -48), easing: 'cubic-bezier(.2, .6, .4, 1)' }, { transform: OVER, offset: .56, easing: 'cubic-bezier(.5, 0, .7, 1)' }, { transform: IN }], ms).finished;
  };
  const eject = async ms => { await P.querySelector('.tape').animate([{ transform: IN, easing: 'ease-out' }, { transform: OVER, offset: .45, easing: 'ease-in' }, { transform: far(-60, 30, 40) }], ms).finished; };
  const shut = async () => { lid(false); await wait(190); knock('tape', 12); P.firstChild.animate([{ translate: '0 0' }, { translate: '0 3px' }, { translate: '0 0' }], 130); };
  let job = 0;
  async function swap() { // another song: lid open, old cassette out, new one in, lid shut. Pressed again meanwhile: the last press counts
    const me = ++job, t = P.querySelector('.tape'); for (const a of t.getAnimations()) a.cancel(); lid(true); knock('lid', 6);
    try {
      await wait(230); if (me != job) return; await eject(380);
      if (me != job) return; put(); await slide(620); if (me == job) await shut();
    } catch { /* the next press took over */ } finally { if (me == job) { if (P.querySelector('span').textContent != title(songs[n])) put(); lid(false); } }
  }
  function fit() { // a long title is written smaller
    const h = P.querySelector('h3'), s = h?.firstChild; if (!h?.offsetHeight) return; let z = 20; h.style.fontSize = z + 'px'; while (z > 13 && s.offsetHeight > h.offsetHeight) h.style.fontSize = --z + 'px';
  }
  function place() {
    const r = $('#tunes').getBoundingClientRect(), top = r.bottom + 10, z = Math.max(.55, Math.min(1, (innerWidth - 24) / W, (innerHeight - top - 8) / H));
    P.style.zoom = z; P.style.top = top / z + 'px'; P.style.left = Math.max(12, Math.min(r.left, innerWidth - W * z - 12)) / z + 'px';
  }

  /* It comes out of the Music button and goes back into it. The promise says whether nothing came in between. */
  let turn = 0;
  const knock = (n, ms) => window.radio.sfx?.(n, ms), side = k => k == 'prev' || k == 'next'; // the sounds and the buzz are made in main.js, and follow its Sound button
  function turnTo(v) { const was = st.mute ? 0 : st.vol; volume(v); if (st.vol != was) knock('notch', 4); }
  async function open(on) {
    const was = P.classList.contains('on'), B = $('#tunes'), me = on == was ? turn : ++turn; if (on == was) return true;
    B.setAttribute('aria-expanded', on); P.classList.toggle('on', on); P.classList.toggle('away', !on && !calm); if (!on) { begin(); P.classList.remove('auto'); } else { draw(); place(); fit(); }
    if (calm) return true;
    for (const a of P.getAnimations()) a.cancel(); const b = B.getBoundingClientRect(), r = P.getBoundingClientRect(), z = +P.style.zoom || 1;
    P.style.transformOrigin = `${(b.x + b.width / 2 - r.x) / z}px ${(b.y + b.height / 2 - r.y) / z}px`; const small = { transform: 'scale(.05)', opacity: .3 }, full = { transform: 'none', opacity: 1 };
    B.animate([{ scale: 1 }, { scale: on ? 1.14 : .9 }, { scale: 1 }], { duration: 260, delay: on ? 0 : 230 });
    try { await P.animate(on ? [small, full] : [full, small], { duration: on ? 460 : 300, easing: on ? 'cubic-bezier(.2, 1.5, .4, 1)' : 'cubic-bezier(.6, 0, .9, .4)' }).finished; } catch { return false; }
    if (me != turn) return false; if (!on) P.classList.remove('away'); return true;
  }

  /* The first song of a visit. A browser only lets sound start in the click itself, so the song is started there without sound,
     and held as soon as it can play. Only then does the player come out, and the song starts the moment its cassette is in. */
  let from = 0, kept = false;
  function begin() {
    if (!hush) return; hush = false; P.querySelector('.tape').style.visibility = ''; lid(false);
    if (st.on) { if (started) try { tape.currentTime = from; } catch { /* not loaded yet: it starts there anyway */ } start(); } loud(); draw();
  }
  const ready = () => new Promise(r => { if (tape.readyState > 3) return r(); tape.addEventListener('canplaythrough', r, { once: true }); setTimeout(r, 6000); });
  async function opening(stay) {
    try { sessionStorage['arcade.tape'] = 1; } catch { /* private window */ }
    kept = stay; hush = true; from = songs.includes(st.song) ? st.t : 0; draw(); const t = P.querySelector('.tape');
    try {
      await start(); if (!hush) return; if (!started) { try { delete sessionStorage['arcade.tape']; } catch { /* private window */ } return; }
      tape.pause(); await ready(); if (!hush) return; if (P.classList.contains('on')) return; // opened by hand meanwhile: just play
      t.style.visibility = 'hidden'; P.classList.toggle('auto', !stay);
      if (document.body.classList.contains('shut')) { $('#tab').click(); await wait(330); } // the button is on the toolbar, which may be folded
      if (!hush || !await open(true)) return; await wait(120); if (!hush) return;
      lid(true); knock('lid', 6); await wait(330); if (!hush) return; t.style.visibility = ''; await slide(950); if (!hush) return; await shut(); if (!hush) return;
      begin(); await wait(2300); if (!kept) open(false);
    } catch { /* cut short */ } finally { begin(); P.classList.remove('auto'); }
  }
  const stay = () => { kept = true; P.classList.remove('auto'); };
  P.addEventListener('pointermove', e => { if (e.movementX || e.movementY) stay(); }); P.addEventListener('focusin', stay); 
  let cut = false, held = ''; // cut: this press ended the opening and started the song, so it must not pause it again
  P.addEventListener('pointerdown', e => { stay(); cut = hush; begin(); held = e.target.closest('[data-r]')?.dataset.r || ''; if (held) knock(side(held) ? 'side' : 'down', 8); });
  for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { if (held) knock(side(held) ? 'sideup' : 'up', 4); held = ''; });
  P.addEventListener('input', e => turnTo(+e.target.value));
  P.addEventListener('wheel', e => { if (!e.target.closest('.vol')) return; e.preventDefault(); turnTo((st.mute ? 0 : st.vol) - Math.sign(e.deltaY)); }, { passive: false });
  tape.ontimeupdate = () => { if (!hush && P.classList.contains('on')) wound(); };
  window.radio = { open, play, skip, mute, volume, get state() { return { ...st, songs: songs.length, n, time: tape.currentTime, paused: tape.paused, ac, out }; } };

  let fresh = 0; // the click that started the opening is not a click to close it
  $('#tunes').addEventListener('click', e => { e.stopPropagation(); if (performance.now() - fresh > 600) open(!P.classList.contains('on')); });
  P.addEventListener('click', e => {
    const k = e.target.closest('button')?.dataset.r; if (!k) return; e.stopPropagation();
    if (!e.detail) { cut = hush; begin(); knock(side(k) ? 'side' : 'down', 8); setTimeout(() => knock(side(k) ? 'sideup' : 'up', 4), 90); } // a key or a controller
    ({ prev: () => skip(-1), next: () => skip(1), play: () => cut ? 0 : play(!(st.on && started)), mute: () => mute(!st.mute && st.vol > 0) })[k]();
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest?.('#radio,#tunes')) open(false); });
  addEventListener('resize', () => { if (P.classList.contains('on')) place(); });
  // quiet when the page is not looked at, or a game opens
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); tape.pause(); } else if (st.on && started) start(); });
  addEventListener('pagehide', () => { save(); tape.pause(); });
  addEventListener('pageshow', e => { if (e.persisted && st.on && started) start(); });
  setInterval(() => { if (!tape.paused) save(); }, 5000);

  let ran = false; try { ran = !!sessionStorage['arcade.tape']; } catch { /* private window */ }
  const first = e => {
    if (st.on && !started && songs.length) {
      if (ran || calm || st.mute || !st.vol) start();
      // a press of another key must not count: only what the browser takes as permission for sound
      else if (navigator.userActivation?.isActive !== false) { ran = true; const own = !!e.target.closest?.('#tunes'); if (own) fresh = performance.now(); opening(own); }
    }
    if (started || !st.on) for (const e of WAKE) removeEventListener(e, first, true);
  }, WAKE = ['pointerup', 'keydown', 'click'];
  const list = async () => { const r = await fetch(SHOW ? 'music.json' : AT, { cache: 'no-cache' }); return r.ok ? (await r.json()).map(f => f.name || f).filter(f => EXT.test(f)) : []; };
  list().then(l => { songs = l; if (!songs.length) return; n = Math.max(0, songs.indexOf(st.song)); draw();
    if (st.on && !st.mute && st.vol && !navigator.connection?.saveData) { tape.preload = 'auto'; load(n, songs.includes(st.song) ? st.t : 0); } // so that it is ready at the first click
    for (const e of WAKE) addEventListener(e, first, true); }).catch(() => { /* no music folder */ });
})();
