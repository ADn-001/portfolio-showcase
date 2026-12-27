/* The gameplay video behind the game in hand, for the public showcase. There the video is YouTube's own embedded player,
   because the page has no server of its own. Same shape as film.js: window.film.player(box, changed). films.json has the ids. */
window.film = (() => {
  'use strict';
  function player(box, changed) {
    const FROM = 'https://www.youtube-nocookie.com', me = { on: false, loud: false, show, sound, state: null }; let list, f = null, turn = 0, timer = 0, seen = 0;
    const tell = (func, args = []) => f?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), FROM);
    const stop = () => { clearTimeout(timer); clearTimeout(seen); clearInterval(f?.hello); f?.remove(); f = null; timer = seen = 0; me.loud = false; me.state = null; if (me.on) { me.on = false; changed(); } };
    // as large as it takes to cover the box
    const fit = () => { if (!f) return; const w = box.clientWidth, h = box.clientHeight, W = Math.max(w, h * 16 / 9) * 1.04, H = W * 9 / 16; f.style.cssText = `position:absolute;border:0;pointer-events:none;width:${W}px;height:${H}px;left:${(w - W) / 2}px;top:${(h - H) / 2}px`; };
    function show(g) {
      const mine = ++turn, net = navigator.connection; stop(); if (!g || net?.saveData || /2g/.test(net?.effectiveType || '')) return;
      timer = setTimeout(async () => { // not for a game that is only passed by
        list ??= fetch('films.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({})); const v = (await list)[g.f.slice(0, 10)]; if (mine != turn || !v) return;
        f = document.createElement('iframe'); f.allow = 'autoplay; encrypted-media'; f.tabIndex = -1; f.title = `Gameplay video of ${g.t}`; f.referrerPolicy = 'strict-origin-when-cross-origin'; me.state = { f: { id: v[0] } };
        f.src = `${FROM}/embed/${v[0]}?` + new URLSearchParams({ autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, loop: 1, playlist: v[0], start: v[1] || 0, enablejsapi: 1, origin: location.origin });
        const me_ = f; f.onload = () => { me_.hello = setInterval(() => me_.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), FROM), 400); }; box.append(f); fit();
      }, 700);
    }
    // The player says when it plays. It shows its title for a moment first, so the picture comes a little later.
    addEventListener('message', e => {
      if (!f || e.source != f.contentWindow || e.origin != FROM) return; let d; try { d = JSON.parse(e.data); } catch { return; }
      if (f.hello) { clearInterval(f.hello); f.hello = 0; for (const n of ['onStateChange', 'onError']) tell('addEventListener', [n]); }
      if (d.event == 'onError') return stop(); const s = d.event == 'onStateChange' ? d.info : d.info?.playerState; if (s === 1 && !me.on && !seen) seen = setTimeout(() => { me.on = true; changed(); }, 3800);
    });
    function sound(on) { if (!f) return; me.loud = on; tell(on ? 'unMute' : 'mute'); if (on) tell('setVolume', [70]); changed(); }
    addEventListener('resize', fit); document.addEventListener('visibilitychange', () => tell(document.hidden ? 'pauseVideo' : 'playVideo')); addEventListener('pagehide', () => { turn++; stop(); });
    return me;
  }
  return { player };
})();
