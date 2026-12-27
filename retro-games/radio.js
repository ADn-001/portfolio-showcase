// The store's music, one song after the other, as if it came from the speakers in the ceiling. Which songs and in what order
// is chosen in the dashboard; a visit starts with the first one. The effect is made here while a song plays; the files stay as they are.
// The browser only allows sound after a first click or key, so the music starts then.
(() => {
  const $ = s => document.querySelector(s), EXT = /\.(mp3|m4a|aac|ogg|opus|flac|wav)$/i, AT = 'music/', SHOW = document.documentElement.dataset.view == 'show';
  const get = () => { try { return JSON.parse(localStorage['arcade.radio']) || {}; } catch { return {}; } }, st = { on: true, mute: false, song: '', t: 0, ...get() };
  try { if (!sessionStorage['arcade.visit']) { st.song = ''; st.t = 0; sessionStorage['arcade.visit'] = 1; } } catch { /* private window */ }
  const save = () => { try { localStorage['arcade.radio'] = JSON.stringify({ ...st, t: Math.floor(tape.currentTime) || 0 }); } catch { /* private window */ } };
  const tape = new Audio; tape.preload = 'none'; let songs = [], n = 0, ac, out, started = false, bad = 0;
  const title = f => f.replace(/^.*\//, '').replace(EXT, '').replace(/^(\d{2,3}[\s._-]+|\d[._-]+\s*)(?=\D)/, '').replace(/_/g, ' ').trim();

  /* small ceiling speakers in a big room: no bass, no treble, a little overdriven, heard several times over */
  function wire() {
    ac = new AudioContext(); const src = ac.createMediaElementSource(tape), f = (type, freq, q = .7, gain = 0) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; b.gain.value = gain; return b; };
    const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, chain = (...l) => l.reduce((a, b) => (a.connect(b), b));
    const mono = gain(1); mono.channelCount = 1; mono.channelCountMode = 'explicit';
    const drive = ac.createWaveShaper(); drive.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 1.8) / Math.tanh(1.8)); drive.oversample = '2x';
    const even = ac.createDynamicsCompressor(); even.threshold.value = -26; even.ratio.value = 5; even.attack.value = .01; even.release.value = .3;
    const horn = chain(src, mono, f('highpass', 340), f('highpass', 260), f('peaking', 1500, .9, 6), drive, f('lowpass', 3600), f('lowpass', 4600), even);
    out = gain(st.mute ? 0 : 1); const sum = gain(.5); chain(sum, out, ac.destination);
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
  function play(on) { st.on = on; on ? start() : tape.pause(); save(); draw(); }
  function skip(d) { if (!songs.length) return; load(n + d); st.on = true; start(); save(); }
  function mute(on) { st.mute = on; out?.gain.setTargetAtTime(on ? 0 : 1, ac.currentTime, .05); save(); draw(); }
  tape.onended = () => skip(1); tape.onplaying = () => { bad = 0; };
  tape.onerror = () => { if (++bad < songs.length) skip(1); else { st.on = false; draw(); } }; // a file the browser cannot play

  const icon = { prev: 'M3 2h2v12H3zM14 2v12L6 8z', next: 'M11 2h2v12h-2zM2 2v12l8-6z', play: 'M3 1l11 7-11 7z', pause: 'M3 2h4v12H3zM9 2h4v12H9z', mute: 'M1 5h3l4-4v14l-4-4H1zM10 5l5 6M15 5l-5 6', loud: 'M1 5h3l4-4v14l-4-4H1zM10.500 5q2.500 3 0 6M12.500 3q4 5 0 10' };
  const face = (k, i, text) => { const b = $(`#radio [data-r=${k}]`); if (b.title != text) b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${icon[i]}"/></svg>${b.title = text}`; };
  function draw() {
    const P = $('#radio'), b = $('#tunes'); if (!songs.length) return; const on = st.on && !tape.paused, going = st.on && started; b.hidden = false; b.textContent = st.mute ? 'Music muted' : st.on ? 'Music on' : 'Music off';
    if (!P.firstChild) P.innerHTML = '<p></p><h3></h3><div>' + ['prev', 'play', 'next', 'mute'].map(k => `<button data-r="${k}"></button>`).join('') + '</div>';
    P.querySelector('p').textContent = `${on ? 'Now playing' : 'Paused'}, ${n + 1} of ${songs.length}`; P.querySelector('h3').textContent = title(songs[n] || '');
    face('prev', 'prev', 'Previous'); face('next', 'next', 'Next'); face('play', going ? 'pause' : 'play', going ? 'Pause' : 'Play'); face('mute', st.mute ? 'loud' : 'mute', st.mute ? 'Unmute' : 'Mute');
  }
  function open(on) {
    const P = $('#radio'), r = $('#tunes').getBoundingClientRect(); $('#tunes').setAttribute('aria-expanded', on); P.classList.toggle('on', on); if (!on) return;
    draw(); P.style.top = r.bottom + 9 + 'px'; P.style.left = Math.max(8, Math.min(r.left, innerWidth - P.offsetWidth - 12)) + 'px';
  }
  window.radio = { open, play, skip, mute, get state() { return { ...st, songs: songs.length, n, time: tape.currentTime, paused: tape.paused, ac, out }; } };

  $('#tunes').addEventListener('click', e => { e.stopPropagation(); open(!$('#radio').classList.contains('on')); });
  $('#radio').addEventListener('click', e => {
    const k = e.target.closest('button')?.dataset.r; if (!k) return; e.stopPropagation();
    ({ prev: () => skip(-1), next: () => skip(1), play: () => play(!(st.on && started)), mute: () => mute(!st.mute) })[k]();
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest?.('#radio,#tunes')) open(false); });
  addEventListener('resize', () => open(false));
  // quiet when the page is not looked at, or a game opens
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); tape.pause(); } else if (st.on && started) start(); });
  addEventListener('pagehide', () => { save(); tape.pause(); });
  addEventListener('pageshow', e => { if (e.persisted && st.on && started) start(); });
  setInterval(() => { if (!tape.paused) save(); }, 5000);

  const first = () => { if (st.on && !started && songs.length) start(); if (started || !st.on) for (const e of WAKE) removeEventListener(e, first, true); }, WAKE = ['pointerup', 'keydown', 'click'];
  const list = async () => { const r = await fetch(SHOW ? 'music.json' : AT, { cache: 'no-cache' }); return r.ok ? (await r.json()).map(f => f.name || f).filter(f => EXT.test(f)) : []; };
  list().then(l => { songs = l; if (!songs.length) return; n = Math.max(0, songs.indexOf(st.song)); draw(); for (const e of WAKE) addEventListener(e, first, true); }).catch(() => { /* no music folder */ });
})();
