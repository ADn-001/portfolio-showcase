// Controllers in the game player, on every device. Loaded by nginx into /jellyemu/play/ before pad.js.
// 1. Controllers the browser does not know (8BitDo over Bluetooth, for example) get the standard button order.
// 2. PlayStation games get the plain digital pad, which every game accepts; analog sticks can be turned on per game.
// 3. Where a game has no stick, the left stick steers like the cross.
// 4. The first controller that presses a button is player 1, the next one player 2.
// The shelf page loads this file too, for part 1 only.
(() => {
const SHELF = !!document.getElementById('gl'), CFG = SHELF ? {} : window.__JELLYEMU_PLAYER_DATA__, S = SHELF ? { buttons: [{ id: 16 }] } : CFG?.inputScheme; if (!S || !navigator.getGamepads) return;
const get = k => { try { return localStorage['gp.' + k]; } catch { return undefined; } }, set = (k, v) => { try { v === undefined ? delete localStorage['gp.' + k] : localStorage['gp.' + k] = v; } catch { /* private window */ } };
const ids = new Set((S.buttons || []).map(b => b.id)), isPs1 = S.id === 'psx', game = 'sticks.' + (CFG.itemId || location.pathname.split('/').pop());
let sticks = isPs1 ? get(game) === '1' : ids.has(16), panel = null, wizard = null;

/* ---------- button order ---------- */
const native = navigator.getGamepads.bind(navigator), raw = () => [...native()];
const OFF = { pressed: false, touched: false, value: 0 }, on = v => v > .5 ? { pressed: true, touched: true, value: v } : { ...OFF, value: Math.max(0, v) };
// A cross reported as one axis: eight steps from -1 (up) clockwise to 1 (up and left), above 1 at rest.
const HAT = { up: [7, 0, 1], right: [1, 2, 3], down: [3, 4, 5], left: [5, 6, 7] }, step = v => typeof v !== 'number' || v > 1.1 || v < -1.1 ? -1 : Math.round((v + 1) * 3.5);
const read = (p, s) => { // s: "b3" a button, "a2+" half an axis, "h9up" a direction of the cross
    const m = /^([bah])(\d+)(.*)$/.exec(s || ''); if (!m) return 0; const v = p.axes[m[2]];
    return m[1] === 'b' ? (b => b ? Math.max(b.value, +b.pressed) : 0)(p.buttons[m[2]]) : m[1] === 'h' ? +HAT[m[3]].includes(step(v)) : Math.max(0, m[3] === '-' ? -(v || 0) : v || 0);
};
const CROSS = ['h9up', 'h9down', 'h9left', 'h9right'], EIGHT = { b: ['b0', 'b1', 'b3', 'b4', 'b6', 'b7', 'b8', 'b9', 'b10', 'b11', 'b13', 'b14', ...CROSS, 'b12'], a: ['a0-', 'a0+', 'a1-', 'a1+', 'a2-', 'a2+', 'a5-', 'a5+'] };
const vendor = id => (/vendor:\s*([0-9a-f]{4})\s*product:\s*([0-9a-f]{4})/i.exec(id) || /^([0-9a-f]{4})-([0-9a-f]{4})-/i.exec(id) || []).slice(1).map(x => x.toLowerCase());
const saved = {};
function mapOf(p) {
    if (p.id in saved) return saved[p.id]; let m = null; try { m = JSON.parse(get('map.' + p.id) || 'null'); } catch { /* damaged entry */ }
    const [v, d] = vendor(p.id);
    if (!m && p.mapping !== 'standard' && v === '2dc8' && p.buttons.length > 11 && p.axes.length > 9) // the older ones carry A and B the Nintendo way round
        m = /^30|^31|^6012/.test(d) ? EIGHT : { a: EIGHT.a, b: ['b1', 'b0', 'b4', 'b3', ...EIGHT.b.slice(4)] };
    return saved[p.id] = m;
}
function standard(p, quiet) {
    if (!p) return p; const m = mapOf(p), steer = !sticks && !quiet;
    if (!m && !steer && !panel) return p;
    let b = m ? m.b.map(s => on(read(p, s))) : [...p.buttons], a = m ? [0, 2, 4, 6].map(i => read(p, m.a[i + 1]) - read(p, m.a[i])) : [...p.axes];
    while (b.length < 17) b.push(OFF);
    if (panel && !quiet) { b = b.map(() => OFF); a = a.map(() => 0); }
    else if (steer) [[1, -1, 12], [1, 1, 13], [0, -1, 14], [0, 1, 15]].forEach(([x, d, n]) => { if ((a[x] || 0) * d > .5) b[n] = on(1); });
    return { id: p.id, index: p.index, connected: p.connected, timestamp: p.timestamp, mapping: m ? 'standard' : p.mapping, buttons: b, axes: a, hapticActuators: p.hapticActuators || [], vibrationActuator: p.vibrationActuator };
}
navigator.getGamepads = () => raw().map(p => standard(p));
if (SHELF) return; // the shelf page needs only the button order

/* ---------- who is player 1 ---------- */
let order = [], told = false; const busy = p => p.buttons.some(b => b.pressed);
const players = () => { const i = window.emu?.input, r = []; if (i) for (let n = 0; n < 8; n++) try { r.push(i.player(n)); } catch { break; } return r; }; // all of them: a one-player system still keeps four
function assign() {
    const now = raw().filter(Boolean).map(p => p.index), list = [...order.filter(i => now.includes(i)), ...now.filter(i => !order.includes(i))];
    players().forEach((p, n) => { const to = list[n] ?? null; if (p.assignedGamepadIndex === to) return; p.handleGamepadState({ axes: [0, 0, 0, 0], buttons: Array(17).fill(OFF) }); p.assignGamepad(to); });
}
setInterval(() => {
    let news = false; for (const p of raw()) if (p && !order.includes(p.index) && busy(standard(p, true))) { order.push(p.index); news = true; if (!told) { told = true; hello(p); } }
    if (news) assign();
}, 100);
addEventListener('gamepadconnected', () => setTimeout(assign)); addEventListener('gamepaddisconnected', e => { order = order.filter(i => i !== e.gamepad.index); setTimeout(assign); });

/* ---------- PlayStation: digital pad or analog sticks ---------- */
let core = null, set0 = null; const plug = () => { if (set0) for (let i = 0; i < 4; i++) try { set0(i, sticks ? 517 : 1); } catch { /* core is busy */ } };
if (isPs1) {
    const t = setInterval(() => {
        const m = window.emu?._adapter?._module, f = m?._retro_set_controller_port_device; if (!f || m === core) return;
        core = m; set0 = f.bind(m); m._retro_set_controller_port_device = (port, d) => set0(port, d === 517 && !sticks ? 1 : d); // the player asks for 517 by itself
        for (const ms of [0, 700, 1500, 4000]) setTimeout(plug, ms);
    }, 50); addEventListener('pagehide', () => clearInterval(t));
}
const setSticks = v => { sticks = v; set(game, v ? '1' : undefined); plug(); dispatchEvent(new Event('sticks')); };

/* ---------- the panel ---------- */
const NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'Left stick click', 'Right stick click', 'Up', 'Down', 'Left', 'Right'];
const ASK = [['b', 0, 'Press the bottom face button (A)'], ['b', 1, 'Press the right face button (B)'], ['b', 2, 'Press the left face button (X)'], ['b', 3, 'Press the top face button (Y)'], ['b', 4, 'Press the left shoulder'], ['b', 5, 'Press the right shoulder'], ['b', 6, 'Press the left trigger'], ['b', 7, 'Press the right trigger'], ['b', 8, 'Press Select'], ['b', 9, 'Press Start'],
    ['b', 12, 'Press up on the cross'], ['b', 13, 'Press down on the cross'], ['b', 14, 'Press left on the cross'], ['b', 15, 'Press right on the cross'], ['a', 1, 'Push the left stick right'], ['a', 3, 'Pull the left stick down'], ['a', 5, 'Push the right stick right'], ['a', 7, 'Pull the right stick down'], ['b', 10, 'Click the left stick in'], ['b', 11, 'Click the right stick in']];
const css = document.createElement('style'); css.textContent = `
#gp,#gp-open,#gp-hello{font:600 16px/1.3 system-ui,sans-serif;color:#e9e6dc;z-index:60;box-sizing:border-box}#gp *{box-sizing:border-box}
#gp{position:fixed;inset:0;background:#000a;display:grid;place-items:center;padding:12px}#gp>div{background:#1b1c20;border:2px solid #3a3c43;width:min(440px,100%);max-height:100%;overflow:auto;padding:20px}
#gp h2{font-size:20px;margin:0 0 4px}#gp p{margin:0 0 14px;color:#b9bbc3;font-weight:500;overflow-wrap:anywhere}#gp .keys{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px}#gp .keys span{padding:5px 9px;background:#2a2c32;color:#c6c8cf;font-size:14px}#gp .keys .on{background:#ffc95c;color:#17181c}
#gp button,#gp-hello button{font:inherit;min-height:44px;padding:8px 14px;border:0;background:#33363e;color:#fff;cursor:pointer}#gp button.main{background:#e2614a;color:#17181c}#gp .do{display:grid;gap:8px}#gp .ask{font-size:22px;color:#ffc95c;min-height:60px}#gp button:focus-visible,#gp-open:focus-visible{outline:3px solid #ffc95c;outline-offset:2px}
#gp-open{position:fixed;right:14px;bottom:14px;width:46px;height:46px;border:2px solid #3a3c43;background:#1b1c20;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .2s}#gp-open.on,#gp-open:focus-visible{opacity:1;pointer-events:auto}#gp-open svg{display:block;margin:auto;width:26px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#gp-hello{position:fixed;left:50%;top:16px;transform:translateX(-50%);background:#1b1c20;border:2px solid #3a3c43;padding:8px 8px 8px 16px;display:flex;gap:14px;align-items:center;max-width:calc(100vw - 24px)}`;
const name = p => p.id.replace(/\s*\((?=.*(vendor|standard|xinput)).*$/i, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Controller', first = () => raw().find(p => p && p.index === order[0]) || raw().find(Boolean);
function hello(p) {
    if (panel || !document.body) return; document.head.append(css); const d = document.createElement('div'); d.id = 'gp-hello'; d.setAttribute('role', 'status');
    d.innerHTML = '<span></span><button>Set up</button>'; d.firstChild.textContent = (mapOf(p) || p.mapping === 'standard') ? `${name(p)} is player 1` : `${name(p)}: the browser does not know its buttons`;
    d.lastChild.onclick = () => { d.remove(); open(); }; document.body.append(d); setTimeout(() => d.remove(), mapOf(p) || p.mapping === 'standard' ? 4000 : 12000);
}
let held = false; // paused by this panel
function open() {
    if (panel) return; document.head.append(css); panel = document.createElement('div'); panel.id = 'gp'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Controller'); panel.innerHTML = '<div></div>'; document.body.append(panel);
    held = !window.emu?._adapter?.isPausedInternal && !!window.togglePause; if (held) window.togglePause(); draw(); requestAnimationFrame(live); panel.querySelector('button').focus();
}
function close() { panel?.remove(); panel = wizard = null; if (held) window.togglePause?.(); held = false; }
function draw() {
    const p = first(), b = panel.firstChild; b.innerHTML = '';
    const el = (tag, text, cls, fn) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; if (fn) e.onclick = fn; return e; }, box = el('div', '', 'do');
    b.append(el('h2', wizard ? 'Set up the buttons' : 'Controller'));
    if (wizard) { b.append(el('p', `${wizard.i + 1} of ${ASK.length}`), el('p', ASK[wizard.i][2], 'ask')); box.append(el('button', 'Skip, it has none', '', () => next(null)), el('button', 'Cancel', '', () => { wizard = null; draw(); })); }
    else {
        b.append(el('p', p ? `${name(p)}. Press the buttons to check them.` : 'No controller found. Connect it, then press any button on it.'));
        const k = el('div', '', 'keys'); if (p) for (const n of NAMES) k.append(el('span', n)); b.append(k);
        if (isPs1) box.append(el('button', sticks ? 'Turn analog sticks off' : 'Turn analog sticks on', '', () => { setSticks(!sticks); draw(); }), el('p', sticks ? 'Sticks are on for this game. If its buttons stop working, turn them off.' : 'The left stick steers like the cross. Some later 3D games can use real analog sticks.'));
        if (p) box.append(el('button', 'Set up the buttons', '', () => { wizard = { i: 0, b: Array(17).fill(''), a: Array(8).fill(''), rest: null }; draw(); }));
        if (p && get('map.' + p.id)) box.append(el('button', 'Forget my setup', '', () => { set('map.' + p.id); delete saved[p.id]; draw(); }));
        box.append(el('button', 'Back to the game', 'main', close));
    }
    b.append(box);
}
function next(src) {
    const [k, n] = ASK[wizard.i]; if (src) { wizard[k][n] = src; if (k === 'a') wizard.a[n - 1] = src.replace(/[+-]$/, c => c === '+' ? '-' : '+'); }
    wizard.wait = true; if (++wizard.i < ASK.length) return draw();
    const p = first(); if (p) { set('map.' + p.id, JSON.stringify({ b: wizard.b, a: wizard.a })); delete saved[p.id]; } wizard = null; draw();
}
// What changed since the controller was at rest: a button, the one-axis cross, or half an axis.
function pressed(p, rest) {
    const b = p.buttons.findIndex((x, i) => (x.pressed || x.value > .6) && !rest.b[i]); if (b > -1) return 'b' + b;
    for (let i = 0; i < p.axes.length; i++) { const v = p.axes[i], r = rest.a[i]; if (r > 1.1 || r < -1.1) { const s = step(v), d = { 0: 'up', 2: 'right', 4: 'down', 6: 'left' }[s]; if (d) return `h${i}${d}`; } else if (Math.abs(v - r) > .6) return `a${i}${v > r ? '+' : '-'}`; }
    return null;
}
function live() {
    if (!panel) return; const p = first();
    if (wizard && p) {
        if (!wizard.rest) { if (!busy(p)) wizard.rest = { b: p.buttons.map(x => x.pressed), a: [...p.axes] }; }
        else { const s = pressed(p, wizard.rest); if (!s) wizard.wait = false; else if (!wizard.wait) next(s); }
    } else if (!wizard) { const k = panel.querySelectorAll('.keys span'); if (p && !k.length || !p && k.length) draw(); else if (p) { const s = standard(p, true); k.forEach((e, i) => e.classList.toggle('on', !!s.buttons[i]?.pressed)); } }
    requestAnimationFrame(live);
}
addEventListener('keydown', e => { if (!panel) return; e.stopImmediatePropagation(); if (e.key === 'Escape') close(); }, true);

/* ---------- the button with a mouse: shown while the mouse moves ---------- */
const btn = document.createElement('button'); btn.id = 'gp-open'; btn.title = 'Controller'; btn.setAttribute('aria-label', 'Controller'); btn.onclick = open;
btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 7h10a5 5 0 015 5l-1 5a2.500 2.500 0 01-4.500 1L15 16H9l-1.500 2A2.500 2.500 0 013 17l-1-5a5 5 0 015-5zM8 10v4M6 12h4M15.500 11v.01M17.500 13v.01"/></svg>';
let hide = 0; addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; if (!btn.isConnected) { document.head.append(css); document.body.append(btn); } btn.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => btn.classList.remove('on'), 2500); });
window.gamepads = { open, setSticks, get sticks() { return sticks; }, isPs1 };
})();
