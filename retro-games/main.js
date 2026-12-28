// Adnan's Retro game collection: a 3D front for the games in Jellyfin. The games themselves run in JellyEmu.
const $ = (s, e = document) => e.querySelector(s), $$ = s => [...document.querySelectorAll(s)], PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => '&#' + c.charCodeAt() + ';');
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt()) >>> 0; return h; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// the public showcase (../showcase) is this same page without Jellyfin: look, do not play
const SHOW = document.documentElement.dataset.view == 'show';
let PLAIN = SHOW ? '' : '/web/#/home';
function fail(text, label, href) { $('#load').innerHTML = `<div><p>${esc(text)}</p>${href ? `<a href="${esc(href)}">${esc(label)}</a>` : ''}</div>`; $('#load').hidden = false; }

/* ---------- who is here: the login Jellyfin keeps in this browser ---------- */
const me = SHOW ? {} : (() => { try { const s = JSON.parse(localStorage.jellyfin_credentials).Servers.find(s => s.AccessToken && s.UserId); return s && { id: s.UserId, token: s.AccessToken }; } catch { } })();
if (!me) { fail('Sign in to Jellyfin first, then come back here.', 'Sign in', '/web/'); throw new Error('not signed in'); }
const api = async (path, o = {}) => { const r = await fetch('/' + path, { ...o, headers: { Authorization: `MediaBrowser Token="${me.token}"` } }); if (!r.ok) throw Object.assign(new Error(path), { status: r.status }); return r; };
const store = { get: (k, d) => { try { return JSON.parse(localStorage['arcade.' + k]) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage['arcade.' + k] = JSON.stringify(v); } catch { } } };

const T = await import('./three.min.js?v=165'), V3 = T.Vector3;
const SYS = ['NES', 'SNES', 'N64', 'Master System', 'Mega Drive', 'PlayStation', 'PlayStation 2', 'PSP', 'Xbox', 'Game Boy', 'Game Boy Color', 'Game Boy Advance', 'Game Gear'];
const TINT = { NES: '#c8202c', SNES: '#6d5bb0', N64: '#1f7a43', 'Mega Drive': '#c8202c', PlayStation: '#2d5fb8', 'PlayStation 2': '#1b2f9c', Xbox: '#4c8c12', PSP: '#8a93a3', 'Game Boy Advance': '#4a53c4', 'Game Boy Color': '#148f88' };
const tint = s => TINT[s] ??= '#' + new T.Color().setHSL(hash(s) % 360 / 360, .5, .38).getHexString();
// systems without a model of their own borrow one
const MODEL = s => K[s] ? s : /CD|Saturn|Arcade|PC Engine/.test(s) ? 'PlayStation' : /^Game Boy|Pocket|WonderSwan|Lynx|DS$/.test(s) ? 'Game Boy Color' : 'Mega Drive';

/* ---------- renderer, light, environment ---------- */
const cv = $('#gl'); let R;
try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { fail('This browser cannot draw 3D.', 'Open the plain game list', PLAIN); throw e; }
R.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2)); R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMappingExposure = 1.32; R.setClearColor(0, 0);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 80); scene.add(cam);
{ const e = new T.Scene(), box = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.background = new T.Color('#2a2724'); box('#fff2df', 9, -5, 6, 5, 5, 2.4); box('#dfeaff', 5, 7, 2, 4, 1.4, 6); box('#fff6ea', 5, 0, 9, 0, 7, 3); box('#ffffff', 2.6, -8, 0, 1, 1, 7); box('#6b5a4a', 1, 0, -6, 2, 12, 5);
  scene.environment = new T.PMREMGenerator(R).fromScene(e, .025).texture; scene.environmentIntensity = .8; }
const key = new T.DirectionalLight('#fff1de', 2.7); key.castShadow = true; key.shadow.mapSize.setScalar(innerWidth < 800 ? 1024 : 2048); key.shadow.radius = 4.5; key.shadow.bias = -.0006; key.shadow.normalBias = .02; scene.add(key, key.target);
const fill = new T.DirectionalLight('#cfe0ff', .45); scene.add(fill, fill.target);

/* ---------- textures drawn in code ---------- */
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const grain = tex(canvas(256, 256, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + Math.random() * 22; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }), false);
grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.repeat.set(2.4, 2.4);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wood = canvas(2048, 512, (x, w, h) => { x.fillStyle = '#8a5a38'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 620; i++) { const y0 = rnd() * h, a = 2 + rnd() * 9, f = .0015 + rnd() * .003, ph = rnd() * 6, dark = rnd() < .62; x.strokeStyle = dark ? `rgba(48,24,10,${.05 + rnd() * .17})` : `rgba(196,134,84,${.04 + rnd() * .12})`; x.lineWidth = .5 + rnd() * 2.6; x.beginPath(); for (let u = 0; u <= w; u += 32) x.lineTo(u, y0 + Math.sin(u * f + ph) * a + Math.sin(u * f * 2.7) * a * .25); x.stroke(); }
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(35,16,6,${.12 + rnd() * .25})`; x.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 34, .8); } });
const woodT = tex(wood); woodT.wrapS = woodT.wrapT = T.RepeatWrapping; const woodB = tex(wood, false); woodB.wrapS = woodB.wrapT = T.RepeatWrapping;
const blobT = tex(canvas(128, 128, x => { const g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(.55, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));

/* ---------- materials ---------- */
const plastic = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .5, bumpMap: grain, bumpScale: .35, ...o });
const M = { snes: plastic('#bdbac2'), snesD: plastic('#8e8b95'), n64: plastic('#74767d'), n64D: plastic('#4d4f56'), gold: plastic('#d2a02c', { metalness: .75, roughness: .33 }), goldD: plastic('#8d6714', { metalness: .75, roughness: .4 }),
  gba: plastic('#3c3c49'), gbaD: plastic('#22222b'), md: plastic('#141417', { roughness: .42 }), black: plastic('#0f0f12', { roughness: .35 }), pcb: new T.MeshStandardMaterial({ color: '#1d6b45', roughness: .45 }), chip: new T.MeshStandardMaterial({ color: '#17181b', roughness: .4 }), pin: new T.MeshStandardMaterial({ color: '#e0b554', metalness: 1, roughness: .28 }),
  gloss: new T.MeshPhysicalMaterial({ color: 0, roughness: .08, transparent: true, blending: T.AdditiveBlending, depthWrite: false, envMapIntensity: .75 }),
  clear: new T.MeshPhysicalMaterial({ color: '#e8f0f5', roughness: .06, transparent: true, opacity: .1, depthWrite: false, envMapIntensity: 1.2 }),
  smoke: new T.MeshPhysicalMaterial({ color: '#cdd3da', roughness: .12, transparent: true, opacity: .42, envMapIntensity: 1.4 }),
  frost: plastic('#bcc3cc', { roughness: .28 }), umd: plastic('#e4e4e6', { roughness: .34 }), cart: plastic('#19191d', { roughness: .4 }), tray: plastic('#5a5b66', { roughness: .55 }),
  dvd: plastic('#101013', { roughness: .4 }), green: plastic('#3f9a1f', { roughness: .32 }),
  disc: new T.MeshPhysicalMaterial({ color: '#c9ccd2', metalness: 1, roughness: .16, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 620], side: 2 }),
  blob: new T.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false }) };
const gbc = ['#7a4fd0', '#12a79c', '#b9c0c8', '#d43a4a'].map(c => new T.MeshPhysicalMaterial({ color: c, roughness: .16, transparent: true, opacity: .56, envMapIntensity: 1.3, clearcoat: .6 }));

// clear plastic mirrors the room but not the lamp, so covers never wash out
for (const m of [M.gloss, M.clear, M.smoke]) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.);'); };

/* ---------- geometry ---------- */
const rr = (w, h, r, cx = 0, cy = 0, P = T.Shape) => { const s = new P(), x = cx - w / 2, y = cy - h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, PI / 2, PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5); return s; };
const cutout = (s, hs) => { for (const h of hs) s.holes.push(rr(...h, T.Path)); return s; };
const ext = (s, z0, z1, b = .012) => { const g = new T.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 9 }); g.translate(0, 0, z0 + b); return g; };
const face = (w, h, r = .02) => { const g = new T.ShapeGeometry(rr(w, h, r), 5), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
const slots = (n, x, y0, y1, w, h) => [...Array(n)].map((_, i) => [w, h, h * .45, x, y0 + (y1 - y0) * i / (n - 1)]);
const n64shape = () => { const s = new T.Shape(); s.moveTo(-.86, .06); s.quadraticCurveTo(-.86, 0, -.8, 0); s.lineTo(.8, 0); s.quadraticCurveTo(.86, 0, .86, .06); s.lineTo(.9, .3); s.lineTo(.9, 1.13); s.quadraticCurveTo(.9, 1.22, .8, 1.25); s.quadraticCurveTo(0, 1.46, -.8, 1.25); s.quadraticCurveTo(-.9, 1.22, -.9, 1.13); s.lineTo(-.9, .3); s.closePath(); return s; };
const snesshape = () => { const s = new T.Shape(); s.moveTo(-.97, 0); s.lineTo(.97, 0); s.lineTo(.97, 1.2); s.quadraticCurveTo(.97, 1.36, .8, 1.36); s.lineTo(-.8, 1.36); s.quadraticCurveTo(-.97, 1.36, -.97, 1.2); s.closePath(); return s; };
const gbcshape = () => { const s = new T.Shape(); s.moveTo(-.57, .04); s.lineTo(-.53, 0); s.lineTo(.53, 0); s.lineTo(.57, .04); s.lineTo(.57, 1.18); s.lineTo(.5, 1.18); s.lineTo(.5, 1.3); s.lineTo(-.53, 1.3); s.lineTo(-.57, 1.26); s.closePath(); return s; };
const gbashape = () => { const s = new T.Shape(); s.moveTo(-.68, 0); s.lineTo(.68, 0); s.lineTo(.68, .2); s.lineTo(.73, .25); s.lineTo(.73, 1.02); s.quadraticCurveTo(.73, 1.12, .63, 1.12); s.lineTo(-.63, 1.12); s.quadraticCurveTo(-.73, 1.12, -.73, 1.02); s.lineTo(-.73, .25); s.lineTo(-.68, .2); s.closePath(); return s; };
// a UMD: a pale shell, round at the top, wider at the foot, with a window on the disc
const umdshape = () => { const s = new T.Shape(); s.moveTo(-.35, -.05); s.lineTo(-.35, -.25); s.lineTo(-.25, -.335); s.quadraticCurveTo(0, -.375, .25, -.335); s.lineTo(.35, -.25); s.lineTo(.35, -.05); s.lineTo(.33, -.03); s.absarc(0, 0, .331, -.09, PI + .09); s.closePath(); return s; };
// a Mega Drive cartridge: straight sides, a wide arch on top
const mdshape = () => { const s = new T.Shape(); s.moveTo(-.46, -.36); s.lineTo(.46, -.36); s.lineTo(.46, -.27); s.lineTo(.52, -.22); s.lineTo(.52, .22); s.quadraticCurveTo(.51, .31, .4, .335); s.quadraticCurveTo(0, .4, -.4, .335); s.quadraticCurveTo(-.51, .31, -.52, .22); s.lineTo(-.52, -.22); s.lineTo(-.46, -.27); s.closePath(); return s; };
// w,h,d: size. side: the straight part of the left side, for its label. a: art [w,h,centre y,z,corner]. crop: the part of the cover that is used
const K = {
  SNES: { w: 1.94, h: 1.36, d: .3, side: [.05, 1.16], back: .55, a: [1.3, .94, .77, .118, .05], crop: [0, 0, 1, 1], parts: () => [['snesD', ext(snesshape(), -.15, .115)], ['snes', ext(cutout(snesshape(), [[1.35, .99, .06, 0, .77], [1.1, .05, .02, 0, .14], ...slots(7, -.83, .42, 1.18, .2, .055), ...slots(7, .83, .42, 1.18, .2, .055)]), .1, .15)]] },
  N64: { w: 1.8, h: 1.36, d: .3, side: [.33, 1.1], back: .5, a: [1.2, .86, .74, .118, .07], crop: [0, 0, 1, 1], parts: g => { const z = /Zelda/.test(g.t) ? ['goldD', 'gold'] : ['n64D', 'n64']; return [[z[0], ext(n64shape(), -.15, .115)], [z[1], ext(cutout(n64shape(), [[1.25, .91, .08, 0, .74], [.05, .7, .02, -.76, .72], [.05, .7, .02, .76, .72], [.8, .04, .015, 0, .13]]), .1, .15)]]; } },
  'Game Boy Advance': { w: 1.46, h: 1.12, d: .19, side: [.28, 1], back: .6, a: [1.24, .88, .53, .073, .05], crop: [.17, 0, 1, .62], parts: () => [['gbaD', ext(gbashape(), -.095, .07)], ['gba', ext(cutout(gbashape(), [[1.29, .93, .07, 0, .53], ...slots(2, 0, 1.03, 1.07, .5, .016)]), .06, .095)]] },
  'Game Boy Color': { w: 1.14, h: 1.3, d: .18, side: [.08, 1.14], back: .6, a: [.92, .86, .56, .092, .05], crop: [.2, 0, 1, .82], parts: g => { const b = gbc[hash(g.t) % 4]; return [['pcb', new T.BoxGeometry(.98, 1.08, .02).translate(0, .6, -.02)], ['chip', new T.BoxGeometry(.4, .28, .05).translate(-.15, .75, -.05)], ['chip', new T.BoxGeometry(.22, .22, .05).translate(.24, .35, -.05)], ['pin', new T.BoxGeometry(.8, .1, .03).translate(0, .08, -.02)], [b, ext(cutout(gbcshape(), [[.84, .15, .07, 0, 1.13]]), -.09, .09)], [b, ext(rr(.8, .11, .05, 0, 1.13), .02, .075)]]; } },
  'Mega Drive': { w: 1.34, h: 1.84, d: .34, a: [1.25, 1.75, .92, .174, .015], crop: [0, 0, 1, 1], back: 1, lid: 1, box: 'md', r: .035 },
  PSP: { w: 1.1, h: 1.84, d: .19, a: [1.02, 1.74, .92, .088, .015], crop: [0, 0, 1, 1], back: 1, lid: 1, box: 'frost', r: .06 },
  PlayStation: { w: 1.6, h: 1.4, d: .17, a: [1.35, 1.33, .7, .052, .01], crop: [0, 0, 1, 1], back: 1, ax: .1, lid: 1 },
  'PlayStation 2': { w: 1.31, h: 1.84, d: .15, a: [1.25, 1.77, .92, .078, .012], crop: [0, 0, 1, 1], back: 1, lid: 1, shell: 'dvd' },
  Xbox: { w: 1.31, h: 1.84, d: .15, a: [1.25, 1.77, .92, .078, .012], crop: [0, 0, 1, 1], back: 1, lid: 1, shell: 'green' },
};
const cache = {}, geo = (k, f) => cache[k] ??= f();
const mesh = (g, m, sh = true) => { const o = new T.Mesh(g, typeof m == 'string' ? M[m] : m), see = o.material.transparent; o.castShadow = sh && !see; o.receiveShadow = !see; return o; };

/* ---------- printed parts: label, spine, back ---------- */
function wrapText(x, s, X, Y, W, lh, max) { let l = '', n = 0; for (const w of s.split(' ')) { if (l && x.measureText(l + w).width > W) { x.fillText(l, X, Y); Y += lh; l = ''; if (++n >= max) return Y; } l += w + ' '; } x.fillText(l, X, Y); return Y + lh; }
// shown until the cover arrives, and for good when a game has none
const labelTexture = (g, k) => tex(canvas(320, Math.round(320 * k.a[1] / k.a[0]), (x, w, h) => { x.fillStyle = '#f3ead6'; x.fillRect(0, 0, w, h); x.fillStyle = tint(g.s); x.fillRect(0, 0, w, 46); x.fillRect(0, h - 12, w, 12); x.fillStyle = '#fff'; x.font = '30px Jersey, monospace'; x.fillText(g.s, 14, 33); x.fillStyle = '#231a12'; x.font = '38px Jersey, monospace'; wrapText(x, g.t, 14, 90, w - 28, 36, 5); }));
const spineTexture = (g, md, [sw, sh]) => tex(canvas(sh / sw < 7 ? 96 : 64, Math.round((sh / sw < 7 ? 96 : 64) * sh / sw), (x, w, h) => {
  const ps = md == 'PlayStation', pale = md == 'SNES' || md == 'PSP', c = tint(g.s);
  x.fillStyle = ps ? '#0c0c0e' : pale ? '#ebe8ef' : c; x.fillRect(0, 0, w, h); x.fillStyle = ps ? '#f1f1f3' : c; x.fillRect(0, 0, w, ps ? 60 : pale ? 46 : 0);
  x.translate(w / 2, 0); x.rotate(PI / 2); x.fillStyle = pale ? '#16161c' : '#fff'; let f = Math.round(w * .62);
  const room = h - (ps ? 100 : pale ? 78 : 44), left = ps ? 78 : pale ? 60 : 22, wide = t => x.measureText(t).width, fit = (L, top) => { let f = top; do x.font = `700 ${f}px "Arial Narrow",Arial,sans-serif`; while (Math.max(...L.map(wide)) > room && --f > w * .2); return f; };
  let L = [g.t]; f = fit(L, f); // a long title takes two lines when that makes it larger
  if (f < w * .4 && g.t.includes(' ')) { const W = g.t.split(' '), two = W.slice(1).map((_, i) => [W.slice(0, i + 1).join(' '), W.slice(i + 1).join(' ')]).sort((a, b) => Math.max(...a.map(wide)) - Math.max(...b.map(wide)))[0], n = fit(two, Math.round(w * .4)); if (n > f) { L = two; f = n; } else fit(L, f); }
  x.textBaseline = 'middle'; L.forEach((l, i) => x.fillText(l, left, 2 + (i - (L.length - 1) / 2) * f * 1.06, room));
}));
// a cartridge has a sticker on its back: loud colours taken from its cover, one of four patterns, the system on the band below
const stickerTexture = (g, k) => tex(canvas(480, Math.round(480 * k.h / k.w), (x, W, H) => {
  const n = hash(g.t), h = {}; new T.Color(g.k == '#445' ? tint(g.s) : g.k).getHSL(h); if (h.s < .18) new T.Color(tint(g.s)).getHSL(h);
  const c = (turn, l) => '#' + new T.Color().setHSL((h.h + turn) % 1, .82, l).getHexString(), A = c(0, .46), B = c(.08, .6), C = c(.5, .56), D = c(0, .16), foot = H * .2;
  x.fillStyle = A; x.fillRect(0, 0, W, H); x.fillStyle = B;
  if (n % 4 == 0) for (let i = 0; i < 24; i += 2) { x.beginPath(); x.moveTo(W, H - foot); x.arc(W, H - foot, W * 1.4, PI + i * PI / 24, PI + (i + 1) * PI / 24); x.fill(); }
  else if (n % 4 == 1) for (let i = -H; i < W; i += 84) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H, 0); x.lineTo(i + H + 42, 0); x.lineTo(i + 42, H); x.fill(); }
  else if (n % 4 == 2) for (let r = 0; r < 14; r++) for (let i = 0; i < 18; i++) { const s = 3 + r * 1.1; x.beginPath(); x.arc(i * 30 + (r % 2) * 15, r * 26, s, 0, PI * 2); x.fill(); }
  else for (let i = 5; i > 0; i--) { x.fillStyle = i % 2 ? B : A; x.beginPath(); x.arc(W * .82, H * .2, i * W * .13, 0, PI * 2); x.fill(); }
  x.fillStyle = C; x.beginPath(); x.moveTo(0, H - foot - 26); x.lineTo(W, H - foot - 58); x.lineTo(W, H); x.lineTo(0, H); x.fill(); x.fillStyle = D; x.beginPath(); x.moveTo(0, H - foot); x.lineTo(W, H - foot - 26); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.lineJoin = 'round'; x.strokeStyle = D; x.lineWidth = 11; x.fillStyle = '#fff'; let f = 62; const lines = () => { x.font = `400 ${f}px Anton, Impact, sans-serif`; const o = ['']; for (const w of g.t.split(' ')) { const l = o[o.length - 1]; if (l && x.measureText(l + ' ' + w).width > W - 48) o.push(w); else o[o.length - 1] = l ? l + ' ' + w : w; } return o; };
  let L; while ((L = lines()).length * f * 1.12 > H - foot - 70 || L.some(l => x.measureText(l).width > W - 40)) if ((f -= 3) < 24) break;
  L.forEach((l, i) => { const y = 26 + f * (.92 + i * 1.12); x.strokeText(l, 24, y); x.fillText(l, 24, y); });
  x.font = '400 27px Anton, Impact, sans-serif'; x.fillStyle = C; x.fillText(g.s, 24, H - foot * .3, W * .55); x.textAlign = 'right'; x.fillStyle = '#fff'; x.fillText([g.m, g.y].filter(Boolean).join(', '), W - 24, H - foot * .3, W * .48);
}));
const backTexture = (g, k) => k.back < 1 ? stickerTexture(g, k) : tex(canvas(Math.round(420 * k.w / k.h), 420, (x, W, H) => {
  x.fillStyle = '#15161a'; x.fillRect(0, 0, W, H); x.fillStyle = g.k; x.fillRect(0, 0, W, 74); x.fillStyle = '#fff'; x.font = '700 21px Arial'; wrapText(x, g.t, 16, 31, W - 32, 25, 2);
  x.font = '13.5px Arial'; x.fillStyle = '#d9dbe2'; wrapText(x, g.d || '', 16, 102, W - 32, 19, 11);
  x.fillStyle = '#fff'; x.fillRect(W - 94, H - 58, 78, 42); x.fillStyle = '#111'; let i = W - 88; while (i < W - 22) { const b = 1 + (hash(g.t + i) % 3); x.fillRect(i, H - 53, b, 32); i += b + 2; }
  x.fillStyle = '#a9adb8'; x.font = '13px Arial'; x.fillText([g.p, g.y].filter(Boolean).join(', '), 16, H - 20, W - 124);
}));

/* ---------- covers: a few at a time, only for games that stay on screen ---------- */
const ANI = Math.min(8, R.capabilities.getMaxAnisotropy()), pctx = canvas(20, 20, () => { }).getContext('2d', { willReadFrequently: true });
let loading = 0;
const url = (g, e) => SHOW ? `art/${g.f.slice(0, 10)}.jpg` : `art/${g.r0 ? 'nas' : 'sd'}/${encodeURIComponent(g.s)}/${encodeURIComponent(g.f.replace(/\.[^.]+$/, ''))}.${e}`;
function mainColor(im) {
  pctx.drawImage(im, 0, 0, 20, 20); const d = pctx.getImageData(0, 0, 20, 20).data, bins = {};
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0, k = (r >> 5) + '.' + (g >> 5) + '.' + (b >> 5), o = bins[k] ??= [0, 0, 0, 0, 0]; o[0] += .05 + sat * (.3 + mx / 255); o[1] += r; o[2] += g; o[3] += b; o[4]++; }
  const o = Object.values(bins).sort((a, b) => b[0] - a[0])[0]; return '#' + [1, 2, 3].map(i => Math.round(o[i] / o[4]).toString(16).padStart(2, '0')).join('');
}
function loadArt(it) {
  const g = it.g, v = it.v; v.asked = true; if (!g.c) return; loading++; const im = v.im = new Image(); let over = false; const end = () => { if (!over) { over = true; loading--; v.im = null; dirty = Math.max(dirty, 2); } }; v.end = end;
  im.onload = () => {
    end(); if (it.v != v) return; const t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = ANI; const k = it.k, [x0, y0, x1, y1] = k.crop; let w = x1 - x0, h = y1 - y0, x = x0, y = y0; const want = k.a[0] / k.a[1], have = (w * im.naturalWidth) / (h * im.naturalHeight);
    if (have / want > 1.12) { const n = w * want / have; x += (w - n) / 2; w = n; } else if (want / have > 1.12) { const n = h * have / want; y += (h - n) * .25; h = n; }
    t.repeat.set(w, h); t.offset.set(x, 1 - y - h); t.needsUpdate = true; v.art.map.dispose(); v.art.map = t; if (v.label) v.label.map = t;
    g.k = mainColor(im); v.paper?.color.set(g.k).lerp(new T.Color('#fff'), .25); if (v.backM) reback(it); if (list[S.sel] == it) caption(); dirty = 3;
  };
  im.onerror = end; im.src = url(g, g.c == 2 ? 'png' : 'jpg');
}
function reback(it) { const v = it.v; if (!v?.backM) return; v.backM.map.dispose(); v.backM.map = backTexture(it.g, it.k); dirty = 3; }

/* ---------- one game as a 3D object ---------- */
const pickM = new T.MeshBasicMaterial(), built = new Set(), KEEP = innerWidth < 800 ? 70 : 150;
function build(it) {
  const g = it.g, md = it.md, k = it.k, o = new T.Group(), v = it.v = { o, own: [], born: performance.now(), open: 0 }, own = m => (v.own.push(m), m), add = (m, p = o) => { p.add(m); return m; };
  const art = v.art = own(new T.MeshStandardMaterial({ map: labelTexture(g, k), roughness: .68, envMapIntensity: .7 }));
  if (md == 'PlayStation') {
    const y = .7; add(mesh(geo('psT', () => ext(rr(1.58, 1.38, .02, 0, y), -.075, -.005, .008)), 'black')); add(mesh(geo('psB', () => ext(rr(1.6, 1.4, .025, 0, y), -.085, -.06, .008)), 'clear'));
    const d = v.disc = add(new T.Group()); d.position.set(.08, y, .008); add(mesh(geo('dsc', () => new T.RingGeometry(.2, .62, 64)), 'disc', false), d);
    v.label = own(new T.MeshPhysicalMaterial({ map: art.map, roughness: .3, clearcoat: .7, clearcoatRoughness: .1 })); add(mesh(geo('dlb', () => new T.RingGeometry(.215, .6, 64)), v.label, false), d).position.z = .003; add(mesh(geo('hub', () => new T.RingGeometry(.085, .2, 40)), 'clear', false), d).position.z = .002;
    const l = v.lid = add(new T.Group()); l.position.set(-.8, 0, .01); const p = add(mesh(geo('psA', () => face(k.a[0], k.a[1], k.a[4])), art), l); p.position.set(.8 + k.ax, y, .05);
    v.paper = own(new T.MeshStandardMaterial({ color: '#d8d4cc', side: 1, roughness: .7 })); const bk = add(mesh(p.geometry, v.paper, false), l); bk.position.copy(p.position); bk.position.z -= .004;
    add(mesh(geo('psL', () => ext(rr(1.6, 1.4, .025, .8, y), .0, .075, .008)), 'clear'), l); add(mesh(geo('psG', () => ext(rr(1.6, 1.4, .025, .8, y), .0, .076, .008)), 'gloss'), l);
    add(mesh(geo('rib', () => ext([...Array(9)].map((_, j) => rr(.007, 1.3, .003, .03 + j * .0145, y)), .07, .082, .003)), 'clear', false), l);
  } else if (k.shell) {                                  // a DVD case: the cover sits on the lid, the disc lies inside
    add(mesh(geo('dvB', () => ext(rr(k.w, k.h, .03, 0, .92), -.075, -.004, .01)), k.shell));
    const d = v.disc = add(new T.Group()); d.position.set(.03, .92, .008); add(mesh(geo('dsc', () => new T.RingGeometry(.2, .62, 64)), 'disc', false), d);
    v.label = own(new T.MeshPhysicalMaterial({ map: art.map, roughness: .3, clearcoat: .7, clearcoatRoughness: .1 })); add(mesh(geo('dlb', () => new T.RingGeometry(.215, .6, 64)), v.label, false), d).position.z = .003; add(mesh(geo('hub', () => new T.RingGeometry(.085, .2, 40)), 'clear', false), d).position.z = .002;
    const l = v.lid = add(new T.Group()); l.position.set(-k.w / 2, 0, .012); add(mesh(geo('dvL', () => ext(rr(k.w, k.h, .03, k.w / 2, .92), .004, .062, .01)), k.shell), l);
    add(mesh(geo('dvA', () => face(k.a[0], k.a[1], k.a[4])), art, false), l).position.set(k.w / 2, .92, .0635); add(mesh(geo('dvG', () => ext(rr(k.w * .985, k.h * .985, .025, k.w / 2, .92), .063, .069, .002)), 'gloss'), l);
  } else if (k.box) {                                    // a hollow case: what is inside shows when the lid opens
    const W = k.w, H = k.h, Z = k.d / 2, c = k.box, wall = (x, z0, z1) => ext(cutout(rr(W, H, k.r, x, .92), [[W - .1, H - .1, k.r * .6, x, .92]]), z0, z1, .008);
    add(mesh(geo('bxB' + md, () => ext(rr(W, H, k.r, 0, .92), -Z, -Z + .03, .01)), c)); add(mesh(geo('bxW' + md, () => wall(0, -Z + .02, -.002)), c));
    const d = v.disc = add(new T.Group()), l = v.lid = add(new T.Group()); l.position.x = -W / 2;
    add(mesh(geo('bxL' + md, () => ext(rr(W, H, k.r, W / 2, .92), Z - .03, Z - .004, .01)), c), l); add(mesh(geo('bxX' + md, () => wall(W / 2, .002, Z - .02)), c), l);
    add(mesh(geo('bxA' + md, () => face(k.a[0], k.a[1], k.a[4])), art, false), l).position.set(W / 2, .92, Z - .002); add(mesh(geo('bxG' + md, () => ext(rr(W * .985, H * .985, k.r * .9, W / 2, .92), Z - .002, Z + .005, .002)), 'gloss'), l);
    const inn = v.inner = new T.Group(), book = new T.Group(); o.add(inn); l.add(book); v.book = book; const b = add(mesh(geo('bxM' + md, () => face(W * .8, W * .8 * k.a[1] / k.a[0], .01)), art, false), book); b.rotation.y = PI; b.position.set(W / 2, .92, Z - .045);
    for (const y of [.42, 1.42]) add(mesh(geo('bxC', () => ext(rr(.05, .2, .015), 0, .03, .006)), c, false), book).position.set(W * .93, y, Z - .075);
    if (md == 'PSP') {
      v.z0 = -.045; d.position.set(.02, .72, v.z0); add(mesh(geo('uTr', () => ext(cutout(rr(.98, 1.7, .05, 0, .92), [[.8, .8, .4, .02, .72], [.44, .3, .04, .02, 1.45]]), -.07, -.035, .006)), 'frost'), inn);
      add(mesh(geo('uB', () => ext(umdshape(), 0, .012, .003)), 'umd'), d); add(mesh(geo('uF', () => { const s = umdshape(), w = new T.Path(); w.absarc(0, 0, .292, 0, PI * 2); s.holes.push(w); for (const x of [-.21, .21]) { const p = new T.Path(); p.absarc(x, -.295, .016, 0, PI * 2); s.holes.push(p); } return ext(s, .01, .046, .006); }), 'umd'), d);
      const t = v.spin = add(new T.Group(), d); t.position.z = .022; v.label = own(new T.MeshPhysicalMaterial({ map: art.map, roughness: .3, clearcoat: .7, clearcoatRoughness: .1 }));
      add(mesh(geo('uD', () => { const g = new T.RingGeometry(.085, .286, 56), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / .59 + .5, p.getY(i) / .59 * k.a[0] / k.a[1] + .62); return g; }), v.label, false), t); add(mesh(geo('uH', () => new T.RingGeometry(.012, .085, 40)), 'disc', false), t); add(mesh(geo('uG', () => new T.CircleGeometry(.29, 48)), 'gloss', false), d).position.z = .04;
    } else {
      v.z0 = -.08; d.position.set(0, .92, v.z0); add(mesh(geo('mTr', () => ext(cutout(rr(1.22, 1.72, .03, 0, .92), [[1.08, .8, .04, 0, .92]]), -.14, -.06, .01)), 'tray'), inn);
      add(mesh(geo('mC', () => ext(mdshape(), -.055, .06, .014)), 'cart'), d); add(mesh(geo('mF', () => ext(cutout(mdshape(), [[.78, .54, .03, 0, .01], ...slots(4, -.455, -.12, .16, .07, .03), ...slots(4, .455, -.12, .16, .07, .03)]), .055, .085, .01)), 'cart'), d);
      add(mesh(geo('mP', () => new T.BoxGeometry(.8, .06, .03).translate(0, -.375, 0)), 'pin', false), d);
      add(mesh(geo('mA', () => { const g = face(.75, .51, .02), u = g.attributes.uv, n = .51 / .75 * k.a[0] / k.a[1]; for (let i = 0; i < u.count; i++) u.setY(i, .9 - n + u.getY(i) * n); return g; }), art, false), d).position.z = .066;
    }
  } else {
    const variant = md == 'Game Boy Color' ? hash(g.t) % 4 : md == 'N64' ? /Zelda/.test(g.t) : 0; for (const [m, ge] of (cache['p' + md + variant] ??= k.parts(g))) add(mesh(ge, m));
    add(mesh(geo('a' + md, () => face(k.a[0], k.a[1], k.a[4])), art, false)).position.set(0, k.a[2], k.a[3]);
  }
  const cart = md == 'SNES' || md == 'N64', at = k.side || [k.h * .035, k.h * .965], sz = [md == 'PlayStation' ? .13 : k.d * .8, at[1] - at[0]], sp = add(mesh(geo('s' + md, () => new T.PlaneGeometry(...sz)), own(new T.MeshStandardMaterial({ map: spineTexture(g, md, sz), roughness: .45 })), false));
  sp.rotation.y = -PI / 2; sp.position.set(-k.w / 2 - .006, (at[0] + at[1]) / 2, cart ? -.02 : 0);
  if (k.back) { v.backM = own(new T.MeshStandardMaterial({ map: backTexture(g, k), roughness: .4 })); const b = v.back = add(mesh(geo('b' + md, () => new T.PlaneGeometry(k.w * Math.min(k.back, .95), k.h * Math.min(k.back, .95))), v.backM, false)); b.rotation.y = PI; b.position.set(0, k.h / 2, -k.d / 2 - .012); }
  const bl = v.bl = add(new T.Mesh(geo('blob', () => new T.PlaneGeometry(1, 1)), M.blob)); bl.rotation.x = -PI / 2; bl.position.y = .006; bl.scale.set(k.w * 1.25, k.d + .55, 1); bl.renderOrder = -1;
  const pick = v.pick = new T.Mesh(geo('k' + md, () => new T.BoxGeometry(k.w, k.h, Math.max(k.d, .2)).translate(0, k.h / 2, 0)), pickM); pick.visible = false; pick.userData.it = it; o.add(pick);
  o.traverse(m => m.userData.rs = m.receiveShadow); it.fresh = true; rack.add(o); built.add(it);
}
function drop(it) { const v = it.v; it.v = null; built.delete(it); rack.remove(v.o); if (v.im) { v.im.onload = v.im.onerror = null; v.im.src = ''; v.end(); } for (const m of v.own) { m.map?.dispose(); m.dispose(); } }

/* ---------- the collection: the list on the Pi, joined with what Jellyfin knows about this person ---------- */
await document.fonts.load('30px Jersey').catch(() => { });
let items, alone = false; // alone: no connection, only the games kept on this device can be played
try {
  const res = await fetch('games.json', { cache: 'no-cache' }), j = await res.json(); alone = res.headers.get('x-keep') == 'device';
  items = j.games.map(([s, r0, f, t, y, m, p, g, r, e, c, id, b]) => ({ id, g: { s: j.systems[s], r0, f, t, y, m, p, g: g.map(i => j.genres[i]), r, e, c, b, k: '#445', key: j.systems[s] + '/' + f } }));
} catch { fail('The game list did not load.', 'Try again', SHOW ? './' : '/arcade/'); throw new Error('no list'); }
const col = new Intl.Collator('en', { numeric: true }), rank = s => (SYS.indexOf(s) + 1 || 99);
for (const it of items) { it.md = MODEL(it.g.s); it.k = K[it.md]; it.name = it.g.t.replace(/^(The|A) /, ''); it.tp = new V3; it.tq = new T.Quaternion; it.ts = 1; }
// the same title twice in one system: say which one is which
const same = {}, WHERE = { U: 'USA', E: 'Europe', J: 'Japan', G: 'Germany', F: 'France', S: 'Spain', I: 'Italy', UE: 'USA, Europe', JU: 'Japan, USA', JUE: 'World', W: 'World' };
for (const it of items) (same[it.g.s + it.g.t] ??= []).push(it);
const marks = f => (f.match(/\(([^)]+)\)/g) || []).map(m => WHERE[m.slice(1, -1)] || m.slice(1, -1).trim()).filter(m => !/^M\d+$/.test(m));
for (const a of Object.values(same)) if (a.length > 1) { const all = a.map(i => marks(i.g.f)); a.forEach((it, n) => { const own = all[n].filter(m => !all.every(o => o.includes(m))).slice(0, 2).join(', '); if (own) it.g.t += ` (${own})`; }); }
const byKey = new Map(items.map(i => [i.g.key, i])), byId = new Map(items.map(i => [i.id, i])); let known = false;
async function sync() {
  if (SHOW) return; if (alone) return noServer();
  try {
    const views = (await (await api('UserViews?userId=' + me.id)).json()).Items, lib = views.find(v => v.Name == 'Games'); if (!lib) return fail('Your account cannot see the games yet. Ask Adnan to turn them on.', 'Back to Jellyfin', '/web/');
    PLAIN = `/web/#/books?topParentId=${lib.Id}&collectionType=books`; $('#plain').href = PLAIN;
    const [l, s, t] = await Promise.all([api(`Items?userId=${me.id}&ParentId=${lib.Id}&Recursive=true&IncludeItemTypes=Book${items.some(i => !i.id) ? '&Fields=Path' : ''}&EnableImages=false&EnableTotalRecordCount=false`).then(r => r.json()), api('jellyemu/saves/' + me.id).then(r => r.json()).catch(() => []), api('jellyemu/playtime/' + me.id).then(r => r.json()).then(r => r.games || []).catch(() => [])]), mine = new Set();
    for (const x of l.Items) { const it = byId.get(x.Id) || byKey.get((x.Path || '').split('/').slice(-2).join('/')); if (!it) continue; it.id = x.Id; byId.set(x.Id, it); mine.add(it); it.fav = x.UserData?.IsFavorite; it.last = x.UserData?.LastPlayedDate || ''; it.saves = []; }
    for (const x of s) byId.get(x.itemId)?.saves?.push(x);
    for (const x of t) { const it = byId.get(x.itemId); if (!it) continue; it.secs = x.seconds; const at = new Date(x.lastPlayedUtc); if (!isNaN(at)) it.last = at.toISOString(); }
    known = true; if (localStorage['arcade.alone']) { delete localStorage['arcade.alone']; if (S.f.w == HERE_NOW) wipe(); } Keep.send(me).then(n => n && toast(n == 1 ? 'Your save from offline play is on the server now.' : `${n} saves from offline play are on the server now.`)).catch(() => { });
    if (mine.size < items.length || S.f.w || /played|most/.test(S.f.o)) { items = items.filter(i => mine.has(i)); if (!S.focus) apply(true); else ui(); } else ui();
  } catch (e) { if (e.status == 504 || !navigator.onLine) return noServer(); if (e.status == 401) fail('Your Jellyfin sign-in has ended.', 'Sign in again', '/web/'); else toast('Jellyfin did not answer. Reload the page to try again.'); }
}

/* ---------- games kept on this device (keep.js) ---------- */
const kept = new Map(), HERE_NOW = 'On this device';
async function look() {
  if (SHOW) return; const l = await Keep.list().catch(() => []); kept.clear(); for (const m of l) kept.set(m.id, m);
  const b = $('#kept'), n = l.filter(m => m.done).length; b.hidden = !l.length && !Keep.busy.size; b.textContent = Keep.busy.size ? 'Downloading' : n ? `Downloads (${n})` : 'Downloads';
}
async function noServer() {
  alone = true; localStorage['arcade.alone'] = 1; await look(); const s = await Keep.saves(me).catch(() => []); for (const it of items) it.saves = []; for (const x of s) byId.get(x.itemId)?.saves.push(x);
  if ([...kept.values()].some(m => m.done)) { S.f = { q: '', s: '', g: '', d: '', m: '', e: '', w: HERE_NOW, o: S.f.o }; $('#q').value = ''; apply(); toast('No connection. These are the games on this device.'); } else toast('No connection, and no games are kept on this device yet.');
}

/* ---------- state and filters ---------- */
let dirty = 3; const rack = new T.Group(); scene.add(rack);
const old = store.get('state', {}), S = { mode: old.mode || 'shelf', face: old.face || 'cover', ring: old.ring || 'ring', sel: 0, hover: null, focus: null, play: 0, f: { q: '', s: '', g: '', d: '', m: '', e: '', w: '', o: 'system', ...old.f } };
let list = [], cur = 0, scroll = 0, scrollT = 0, vel = 0, slotsOf = [], rows = [], at0 = old.at;
const save = () => store.set('state', { mode: S.mode, face: S.face, ring: S.ring, f: S.f, at: list[S.sel]?.g.key });
const uniq = a => [...new Set(a.filter(Boolean))].sort(col.compare), dec = g => g.y ? g.y.slice(0, 3) + '0s' : '', most = a => { const c = {}; for (const x of a) if (x) c[x] = (c[x] || 0) + 1; return Object.keys(c).filter(k => c[k] > 2).sort(col.compare); };
const FIL = { s: ['System', uniq(items.map(i => i.g.s)).sort((a, b) => rank(a) - rank(b)), i => [i.g.s]], g: ['Genre', uniq(items.flatMap(i => i.g.g)), i => i.g.g], d: ['Years', uniq(items.map(i => dec(i.g))), i => [dec(i.g)]], m: ['Maker', most(items.map(i => i.g.m)), i => [i.g.m]], e: ['Age rating', uniq(items.map(i => i.g.e)), i => [i.g.e]], w: ['My games', ['Recently played', 'Most played', 'Favourites', 'With a save', HERE_NOW], i => [kept.get(i.id)?.done && HERE_NOW, i.last && 'Recently played', i.secs && 'Most played', i.fav && 'Favourites', i.saves?.length && 'With a save']] };
if (SHOW) { delete FIL.w; S.f.w = ''; if (/played|most/.test(S.f.o)) S.f.o = 'system'; }
const ORDER = { system: (a, b) => rank(a.g.s) - rank(b.g.s) || col.compare(a.g.s, b.g.s) || col.compare(a.name, b.name), name: (a, b) => col.compare(a.name, b.name), year: (a, b) => (a.g.y || 9999) - (b.g.y || 9999) || col.compare(a.name, b.name), rating: (a, b) => b.g.r - a.g.r || col.compare(a.name, b.name), played: (a, b) => (b.last || '').localeCompare(a.last || '') || col.compare(a.name, b.name), most: (a, b) => (b.secs || 0) - (a.secs || 0) || col.compare(a.name, b.name) };
// the two "played" filters bring their own order
const order = () => ({ 'Recently played': 'played', 'Most played': 'most' })[S.f.w] || S.f.o;
const letter = i => (i.name[0] || '#').normalize('NFD')[0].toUpperCase().replace(/[^A-Z]/, '#');
const HEAD = { system: i => i.g.s, name: letter, year: i => dec(i.g) || 'Unknown year', rating: () => 'Best rated first', played: i => i.last ? 'Recently played' : 'Not played yet', most: i => i.secs ? 'Most played' : 'Not played yet' };
function apply(keep) {
  const was = keep && (at0 || list[S.sel]?.g.key), f = S.f, w = f.q.toLowerCase().split(/\s+/).filter(Boolean), on = Object.entries(FIL).filter(([k]) => f[k]); at0 = null;
  list = items.filter(i => w.every(x => (i.g.t + ' ' + i.g.m).toLowerCase().includes(x)) && on.every(([k, x]) => x[2](i).includes(f[k]))).sort(ORDER[order()]);
  S.focus = S.hover = null; S.play = 0; S.sel = was ? Math.max(0, list.findIndex(i => i.g.key == was)) : 0; cur = S.goal = S.sel; vel = 0; layout(); ui(); save();
}

/* ---------- the shelf: only the boards in view exist ---------- */
const BAY = 2.42, shelf = new T.Group(); scene.add(shelf); R.localClippingEnabled = true;
const woodM = (rx, ry, o = {}) => { const m = new T.MeshPhysicalMaterial({ map: woodT.clone(), bumpMap: woodB.clone(), bumpScale: 1.2, roughness: .46, clearcoat: .25, clearcoatRoughness: .4, envMapIntensity: .7, ...o }); m.map.repeat.set(rx, ry); m.bumpMap.repeat.set(rx, ry); return m; };
const backM = new T.MeshStandardMaterial({ roughness: .85, envMapIntensity: .35, map: tex(canvas(256, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#e8d9a8'); g.addColorStop(.09, '#8fb3a0'); g.addColorStop(.4, '#4d7f76'); g.addColorStop(.88, '#34605a'); g.addColorStop(1, '#182e2b'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i * 28.4, 0, 1.4, 256); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(i * 28.4 + 1.4, 0, 1, 256); } })) }); backM.map.wrapS = T.RepeatWrapping;
const ledM = new T.MeshBasicMaterial({ color: new T.Color('#ffe3b8').multiplyScalar(1.6) }), brass = new T.MeshStandardMaterial({ color: '#c79a52', metalness: 1, roughness: .32 });
const topPlane = new T.Plane(new V3(0, -1, 0), 0), endPlane = new T.Plane(new V3(0, 1, 0), 0), boardM = woodM(1.6, .5), postM = woodM(1, 1, { clippingPlanes: [topPlane, endPlane] });
let inner = 10, view = { w: 10, h: 7, dist: 12, top: 0, bot: 0, base: 0 }, bays = new Map(), frame = [], sizes = {};
const labelTex = (s, n) => tex(canvas(768, 72, x => { x.fillStyle = '#f3ead6'; x.fillRect(0, 0, 768, 72); x.fillStyle = '#231a12'; x.textBaseline = 'middle'; x.font = '54px Jersey,monospace'; x.fillText(s, 24, 38); x.textAlign = 'right'; x.font = '40px Jersey,monospace'; x.fillText(n.toLocaleString() + (n == 1 ? ' game' : ' games'), 744, 39); }));
function sized(k, f) { const c = sizes[k], tag = inner + '/' + view.h; if (c?.tag == tag) return c.g; c?.g.dispose(); const g = f(); sizes[k] = { tag, g }; return g; }
function bay(n) {
  const y = -n * BAY, G = new T.Group(), put = (g, m, X, Y, Z) => { const o = new T.Mesh(g, m); o.position.set(X, Y, Z); G.add(o); return o; }; G.userData.own = [];
  const b = put(sized('board', () => new T.BoxGeometry(inner + .1, .15, 1.62)), boardM, 0, y - .075, 0); b.castShadow = b.receiveShadow = true;
  put(sized('lip', () => new T.CylinderGeometry(.018, .018, inner, 8).rotateZ(PI / 2)), brass, 0, y + .004, .8);
  put(sized('back', () => { const g = new T.PlaneGeometry(inner, BAY - .15), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, u.getX(i) * inner / 3.2); return g; }), backM, 0, y + BAY / 2 - .075, -.8).receiveShadow = true;
  put(sized('led', () => new T.BoxGeometry(inner - .1, .025, .05)), ledM, 0, y + BAY - .165, -.7);
  for (const [x, text, count] of rows[n]?.labels || []) { const m = new T.MeshStandardMaterial({ map: labelTex(text, count), roughness: .7 }), X = x + 1.25; G.userData.own.push(m); put(geo('lb', () => new T.PlaneGeometry(2.5, .234)), m, X, y - .078, .826); put(geo('lf', () => ext(rr(2.58, .29, .03), 0, .012, .004)), brass, X, y - .078, .811); }
  shelf.add(G); bays.set(n, G);
}
function unbay(n) { const G = bays.get(n); shelf.remove(G); G.userData.own.forEach(m => { m.map.dispose(); m.dispose(); }); bays.delete(n); }
const rowCount = () => Math.max(rows.length, Math.ceil(view.h / BAY));
function layout() {
  shelf.visible = S.mode == 'shelf'; susan.visible = S.mode == 'susan'; dirty = 3; if (S.mode != 'shelf') return;
  const a = innerWidth / innerHeight, spine = S.face == 'spine'; view.h = Math.max(spine ? 6.3 : 7.15, 5.3 / a); view.w = Math.min(16.5, view.h * a); inner = Math.round(Math.max(3.9, view.w - .75) * 20) / 20; view.dist = view.h / 2 / Math.tan(cam.fov * PI / 360);
  for (const n of [...bays.keys()]) unbay(n); frame.forEach(m => shelf.remove(m)); frame = [];
  rows = []; slotsOf = new Array(list.length); const gap = spine ? .035 : .17, W = i => spine ? i.k.d + (i.md == 'PlayStation' ? .01 : 0) : i.k.w, O = order(), cnt = {}; let row = null, head = null;
  list.forEach(i => { const h = HEAD[O](i); cnt[h] = (cnt[h] || 0) + 1; });
  list.forEach((it, i) => {
    const h = HEAD[O](it), need = W(it) + gap, nh = h != head && (O == 'system' || O == 'year' || O == 'played' || O == 'most' || !row) && !(spine && row && row.w - row.lw > 2.7 && inner - row.w > 3);
    if (!row || nh || row.w + need > inner - .3) rows.push(row = { it: [], w: 0, lw: 0, heads: h != head ? [[i, h]] : [], first: h }); else if (h != head && spine && O != 'name') { row.w += .25; row.lw = row.w; row.heads.push([i, h]); }
    head = h; row.it.push(i); row.w += need;
  });
  rows.forEach((r, n) => {
    const last = !rows[n + 1] || rows[n + 1].heads.length, free = inner - .3 - r.w, ex = spine || last && free > r.w * .3 ? 0 : free / r.it.length; let x = -inner / 2 + .15 + (gap + ex) / 2;
    for (const i of r.it) { if (i != r.it[0] && r.heads.some(m => m[0] == i)) x += .25; const w = W(list[i]); slotsOf[i] = { x: x + w / 2, y: -n * BAY, row: n }; x += w + gap + ex; }
    if (O == 'name') { const e = letter(list[r.it.at(-1)]), b = letter(list[r.it[0]]); r.labels = [[-inner / 2 + .12, b + (e != b ? ' to ' + e : ''), r.it.length]]; } else r.labels = r.heads.map(([i, h], j) => [j ? slotsOf[i].x - .08 : -inner / 2 + .12, h, cnt[h]]);
  });
  const N = rowCount(), end = -(N - 1) * BAY - .45, H = Math.ceil(view.h / 6) * 6 + 12; topPlane.constant = BAY + .1; endPlane.constant = -end;
  for (const s of [-1, 1]) { const p = new T.Mesh(sized('post', () => { const g = new T.BoxGeometry(.3, H, 1.78), u = g.attributes.uv; for (let j = 0; j < u.count; j++) { const X = u.getX(j), Y = u.getY(j); u.setXY(j, Y * H / 6, X * .4); } return g; }), postM); p.position.x = s * (inner / 2 + .15); p.receiveShadow = true; p.userData.post = 1; frame.push(p); }
  const c = new T.Mesh(sized('crown', () => new T.BoxGeometry(inner + .9, .3, 1.95)), boardM), c2 = c.clone(); c.position.y = BAY + .05; c2.position.y = end + .15; frame.push(c, c2); shelf.add(...frame);
  view.base = BAY + .42 - view.h / 2; view.bot = Math.min(view.base, end - .2 + view.h / 2); view.top = view.base + barT() / innerHeight * view.h; scrollT = scroll = S.sel && slotsOf[S.sel]?.row ? clamp(slotsOf[S.sel].y + .9, view.bot, view.top) : view.top;
}
// the open toolbar pushes the top of the bookcase down
function limits() { const was = view.top; view.top = view.base + barT() / innerHeight * view.h; if (scrollT >= was - .01 || scrollT > view.top) scrollT = view.top; }

/* ---------- the lazy Susan ---------- */
const RAD = 5.4, STEP = PI * 2 / 22, susan = new T.Group(); scene.add(susan);
const mir = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
const discT = tex(canvas(1024, 1024, (x, w) => { x.fillStyle = '#17181b'; x.fillRect(0, 0, w, w); x.translate(512, 512); for (let r = 60; r < 505; r += 2.5) { x.strokeStyle = `rgba(255,255,255,${.012 + rnd() * .035})`; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } for (let i = 0; i < 22; i++) { x.save(); x.rotate(i * STEP + STEP / 2); x.fillStyle = 'rgba(214,170,98,.8)'; x.fillRect(-1.2, -496, 2.4, 128); x.restore(); } x.strokeStyle = 'rgba(214,170,98,.9)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 366, 0, 7); x.stroke(); }));
const discM = new T.ShaderMaterial({ uniforms: { m: { value: discT }, r: { value: mir.texture }, px: { value: new T.Vector2 }, a: { value: 0 }, tint: { value: new T.Color }, flat_: { value: 0 } }, transparent: true,
  vertexShader: 'varying vec2 u;varying vec3 w;varying vec3 n;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `uniform sampler2D m,r;uniform vec2 px;uniform float a,flat_;uniform vec3 tint;varying vec2 u;varying vec3 w;void main(){vec2 s=gl_FragCoord.xy/px;float d=clamp((w.z+2.)*-.12+.2,0.,1.)+.35;vec3 q=vec3(0.);float n=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=1./(1.+float(i*i+j*j));q+=texture2D(r,s+vec2(float(i),float(j))*.0016*(1.+d)).rgb*k;n+=k;}q/=n;
  vec2 c=u-.5;float t=a;vec2 v=vec2(c.x*cos(t)-c.y*sin(t),c.x*sin(t)+c.y*cos(t))+.5;vec3 b=texture2D(m,v).rgb;vec3 V=normalize(cameraPosition-w);float f=.2+.8*pow(1.-V.y,3.);float sh=smoothstep(.5,.0,length(c-vec2(-.05,-.38)));vec3 col=mix(b*(.55+1.1*sh)+tint*.12*sh,vec3(.012)+tint*.05,flat_)+q*f*.75;float al=mix(1.,smoothstep(.5,.12,abs(c.x))*smoothstep(.5,.2,abs(c.y)),flat_);gl_FragColor=vec4(col,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb*=al;}`, premultipliedAlpha: true });
const discO = new T.Mesh(new T.CircleGeometry(RAD + 1.15, 128).rotateX(-PI / 2), discM); discO.position.set(0, 0, -RAD); discO.renderOrder = -5;
const rim = new T.Mesh(new T.CylinderGeometry(RAD + 1.15, RAD + 1.05, .3, 160, 1, true), woodM(9, .12)); rim.position.set(0, -.152, -RAD); const ringB = new T.Mesh(new T.TorusGeometry(RAD + 1.15, .022, 10, 200).rotateX(PI / 2), brass); ringB.position.set(0, 0, -RAD);
const flatO = new T.Mesh(new T.PlaneGeometry(34, 14).rotateX(-PI / 2), discM.clone()); flatO.material.uniforms.flat_.value = 1; flatO.material.uniforms.r.value = mir.texture; flatO.material.uniforms.m.value = discT; flatO.position.set(0, 0, -1); flatO.renderOrder = -5; susan.add(discO, rim, ringB, flatO);
const dim = new T.Mesh(new T.PlaneGeometry(60, 40), new T.MeshBasicMaterial({ color: '#07080a', transparent: true, opacity: 0, depthTest: false, depthWrite: false })); cam.add(dim); dim.position.z = -6.25; dim.renderOrder = 5;

/* ---------- where everything should be ---------- */
const eu = new T.Euler, tmp = new V3, tmp2 = new V3, narrow = () => innerWidth < 800;
let room = .45, ry = 0, rx = 0, mx = 0, my = 0, playT = 0, hop = 0, hopT = 0, live = new Set();
const wrap = o => { const n = list.length; return n > 23 ? ((o + n / 2) % n + n) % n - n / 2 : o; }, idx = i => { const n = list.length; return n > 23 ? ((i % n) + n) % n : i; };
const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
function targets(now) {
  const F = S.focus, want = new Set; let budget = 7, more = false;
  const use = it => {
    if (!it.v) { if (budget <= 0) { more = true; return false; } const t = performance.now(); build(it); budget -= performance.now() - t; }
    want.add(it); if (!it.v.asked) { if (now - it.v.born > 90 && loading < 10) loadArt(it); more = true; } return true;
  };
  if (S.mode == 'shelf') {
    const r0 = Math.max(0, Math.floor((-scroll - view.h / 2) / BAY)), r1 = Math.min(rowCount() - 1, Math.ceil((-scroll + view.h / 2 + 1.9) / BAY)), sp = S.face == 'spine', py = Math.round(scroll / 6) * 6;
    for (const n of [...bays.keys()]) if (n < r0 - 1 || n > r1 + 1) unbay(n); for (let n = r0; n <= r1; n++) if (!bays.has(n)) bay(n); for (const m of frame) if (m.userData.post) m.position.y = py;
    for (let n = r0; n <= r1; n++) for (const i of rows[n]?.it || []) {
      const it = list[i]; if (!use(it)) continue; const s = slotsOf[i], h = (S.hover == it || S.keys && S.sel == i) && !F;
      it.tp.set(s.x, s.y + .004, sp ? (h ? .62 : .1) : (h ? .52 : .12)); it.tq.setFromEuler(eu.set(sp || h ? 0 : -.05, sp ? PI / 2 - (h ? .2 : 0) : h ? .2 : 0, 0)); it.ts = h && !sp ? 1.04 : 1;
    }
  } else {
    const lim = S.ring == 'ring' ? 11 : 8, c = Math.round(cur), n = list.length, seen = new Set;
    for (let j = 0; j <= lim * 2; j++) {
      const d = j % 2 ? (j + 1) / 2 : -j / 2, i = idx(c + d); if (i < 0 || i >= n || seen.has(i)) continue; seen.add(i); const it = list[i]; if (!use(it)) continue; const o = c + d - cur, f = Math.exp(-o * o * 3.2);
      if (S.ring == 'ring') { const a = o * STEP; it.tp.set(Math.sin(a) * RAD, .004, Math.cos(a) * RAD - RAD + f * .95); it.tq.setFromEuler(eu.set(0, a, 0)); }
      else { const s = clamp(o, -1, 1); it.tp.set(s * 1.72 + (o - s) * .74, .004, -Math.abs(s) * 1.5 + f * .9 - Math.abs(o) * .05); it.tq.setFromEuler(eu.set(0, -s * 1.02, 0)); } it.ts = 1 + f * .3;
    }
  }
  if (F && (use(F) || F.v)) {
    want.add(F); const D = 5.6, wide = S.peek && F.k.lid ? 1.6 : 1, vh = 2 * D * Math.tan(cam.fov * PI / 360), vw = vh * cam.aspect, nr = narrow(), s = Math.min(vh * (nr ? room * .74 : .6) / F.k.h, vw * (nr ? .62 : .32) / F.k.w / wide), open = !!F.k.lid; F.ts = s * (1 + hop * .05);
    const p = tmp.set(nr ? (wide > 1 ? vw * .2 : 0) : wide > 1 ? -vw * .12 : -vw * .2, (nr ? vh * (.5 - room * .52) : .02 * vh) + hop * .07, -D); let turn = 0;
    if (playT) { if (open) p.x += vw * (nr ? .16 : .3) * Math.min(1, playT * 1.6); else { const t = Math.min(1, playT * 1.5); turn = ease(t) * PI * 2; p.y += Math.sin(t * PI) * .22 - Math.max(0, playT - .7) ** 2 * 16; } }
    p.applyMatrix4(cam.matrixWorld); eu.set(rx + .06 - my * .1 - hop * .05, ry + .42 + mx * .22 + hop * .12 - (playT && open ? .3 * Math.min(1, playT * 2) : 0) + turn, 0); F.tq.setFromEuler(eu).premultiply(cam.quaternion); tmp2.set(0, -F.k.h / 2 * F.ts, 0).applyQuaternion(F.tq); F.tp.copy(p).add(tmp2);
  }
  for (const it of built) { const w = want.has(it); if (!w) it.fresh = true; else it.v.used = now; it.v.o.visible = w; }
  if (built.size > KEEP) for (const it of [...built].filter(i => !want.has(i)).sort((a, b) => a.v.used - b.v.used).slice(0, built.size - KEEP)) drop(it);
  live = want; return more;
}
let offK = 0;
function camera(k) {
  const a = cam.aspect, off = S.mode == 'susan' ? Math.round(barT() * .3) : 0; if (off != offK) { offK = off; off ? cam.setViewOffset(innerWidth, innerHeight, 0, -off, innerWidth, innerHeight) : cam.clearViewOffset(); }
  const c = key.shadow.camera;
  if (S.mode == 'shelf') {
    scroll += (scrollT - scroll) * k; cam.position.set(mx * .45, scroll + .25 - my * .15, view.dist + .8); cam.lookAt(mx * .11, scroll, 0); key.position.set(-4.6, scroll + 2.1, 10); key.target.position.set(0, scroll - .6, 0);
    const w = inner / 2 + 1.5, h = view.h / 2 + 2; if (c.right != w || c.top != h) { c.left = -w; c.right = w; c.top = h; c.bottom = -h; c.near = 1; c.far = 24; c.updateProjectionMatrix(); }
  } else {
    const R0 = S.ring == 'ring', d = Math.max(R0 ? 7.6 : 7.1, (narrow() ? 3.3 : 5.2) / a / Math.tan(cam.fov * PI / 360) / (narrow() ? 1.25 : 2.6)); cam.position.set(mx * .35, R0 ? 2.75 + d * .06 : 1.75, d); cam.lookAt(0, narrow() ? .45 : .46, -.4); key.position.set(-3.4, 7.5, 6.5); key.target.position.set(0, .4, -1);
    if (c.right != 7) { c.left = -7; c.right = 7; c.top = 5; c.bottom = -7; c.near = 1; c.far = 24; c.updateProjectionMatrix(); }
  }
  fill.position.set(cam.position.x + 6, cam.position.y + 1, cam.position.z); fill.target.position.set(0, cam.position.y, 0); cam.updateMatrixWorld();
}

/* ---------- loop: draws only when something moves ---------- */
let last = performance.now();
function step(now) {
  const dt = Math.min(.05, (now - last) / 1000), k = calm ? 1 : 1 - Math.exp(-dt * 9), kf = calm ? 1 : 1 - Math.exp(-dt * 7.5); last = now; let mv = 0; pad(now);
  const bk = isOpen ? 1 : 0; if (Math.abs(bk - barK) > .002) { barK += (bk - barK) * k; mv = 1; if (S.mode == 'shelf') limits(); } else if (barK != bk) { barK = bk; if (S.mode == 'shelf') limits(); mv = 1; }
  if (S.mode == 'susan' && list.length) {
    if (drag) mv = 1; else if (Math.abs(vel) > .02) { cur += vel * dt; vel *= Math.exp(-dt * 3.2); if (Math.abs(vel) <= .4) { S.goal = Math.round(cur + vel * .2); vel = 0; } mv = 1; }
    else { S.goal ??= Math.round(cur); const d = S.goal - cur; if (Math.abs(d) > .0005) { cur += d * k; mv = 1; } else cur = S.goal; }
    const n = list.length; if (n <= 23) { if (cur < -.3) { cur = -.3; vel = 0; S.goal = 0; } if (cur > n - .7) { cur = n - .7; vel = 0; S.goal = n - 1; } }
    const s = clamp(idx(Math.round(cur)), 0, n - 1); if (s != S.sel) { S.sel = s; caption(); railSet(); sfx('tick'); }
  }
  if (Math.abs(scroll - scrollT) > .001) { mv = 1; railSet(); }
  if (Math.abs(hopT - hop) > .003) { hop += (hopT - hop) * (calm ? 1 : 1 - Math.exp(-dt * 16)); mv = 1; }
  if (S.play == 1) { playT += dt * 1.35; mv = 1; if (playT > (S.focus.k.lid ? 1.9 : 1.5)) { S.play = 2; ready(); } }
  if (roll(S.focus && !S.play ? S.focus : null, dt)) mv = 1;
  if (!mv && !dirty) return; camera(k); if (targets(now)) mv = 1;
  const spin = S.mode == 'susan' && (dragging || vel || Math.abs((S.goal ?? cur) - cur) > .001);
  for (const it of live) {
    const v = it.v, o = v.o, F = it == S.focus, kk = it.fresh && !F ? 1 : F || it.back ? kf : spin ? 1 : k; it.fresh = false;
    const e = o.position.distanceToSquared(it.tp) + Math.abs(o.scale.x - it.ts) + (1 - Math.abs(o.quaternion.dot(it.tq))) * 3; if (e > 1e-5) mv = 1; else it.back = false;
    o.position.lerp(it.tp, kk); o.quaternion.slerp(it.tq, kk); o.scale.setScalar(o.scale.x + (it.ts - o.scale.x) * kk);
    v.bl.visible = !F && !(it.back && e > .02); if (v.back) v.back.visible = F || !!it.back || S.mode == 'susan';
    if (v.lid) { v.disc.visible = F || !!it.back; if (v.inner) v.inner.visible = v.book.visible = v.disc.visible; const w = F && S.peek ? 1 : F && S.play ? Math.min(1, playT * 1.5) : 0; if (Math.abs(w - v.open) > .002) mv = 1; v.open += (w - v.open) * k; v.lid.rotation.y = -v.open * 2.25; v.disc.position.z = (v.z0 ?? .008) + (F && S.play ? Math.max(0, playT - .7) ** 2 * .55 : S.peek && F ? v.open * (v.inner ? .07 : .3) : 0); const turn = v.spin || (v.inner ? 0 : v.disc); if (turn) turn.rotation.z = F && S.play ? -(Math.max(0, playT - .5) ** 2) * 9 : S.peek && F ? (1 - v.open) * 5 : 0; }
  }
  const dw = S.focus ? .8 : 0; if (Math.abs(dim.material.opacity - dw) > .004) { dim.material.opacity += (dw - dim.material.opacity) * k; mv = 1; } else dim.material.opacity = dw; dim.visible = dim.material.opacity > .01;
  if (mv) dirty = 2; if (dirty > 0) { dirty--; draw(); }
}
function draw() {
  const F = S.focus;
  if (S.mode == 'susan') {
    const ring = S.ring == 'ring', c = new T.Color(list[S.sel]?.g.k || '#445'); discO.visible = rim.visible = ringB.visible = ring; flatO.visible = !ring;
    for (const o of [discM, flatO.material]) { o.uniforms.a.value = cur * STEP; o.uniforms.tint.value.copy(c); o.uniforms.px.value.set(cv.width, cv.height); }
    // the reflection: everything drawn upside down into a texture first
    const dv = dim.visible, bl = [...live].map(i => i.v.bl.visible); if (F?.v) F.v.o.visible = false; susan.visible = dim.visible = false; for (const i of live) i.v.bl.visible = false;
    rack.scale.y = -1; R.shadowMap.autoUpdate = false; R.setRenderTarget(mir); R.clear(); R.render(scene, cam); R.setRenderTarget(null); rack.scale.y = 1; R.shadowMap.autoUpdate = true;
    let n = 0; for (const i of live) i.v.bl.visible = bl[n++]; susan.visible = true; dim.visible = dv; if (F?.v) F.v.o.visible = true;
  }
  if (!F?.v) return R.render(scene, cam);
  // the game in hand is drawn on its own, over the darkened room
  const vis = [shelf, susan, dim, ...[...live].filter(i => i != F).map(i => i.v.o)].map(o => [o, o.visible]);
  F.v.o.visible = false; const k = reel?.k || 0; if (k < 1) R.render(scene, cam); else R.clear(); F.v.o.visible = true; if (k && k < 1) { R.autoClear = false; veil.material.uniforms.k.value = k; R.render(veils, cam); R.autoClear = true; } for (const [o] of vis) o.visible = false; F.v.o.traverse(m => m.receiveShadow = false);
  R.autoClear = R.shadowMap.autoUpdate = false; R.clearDepth(); R.render(scene, cam); R.autoClear = R.shadowMap.autoUpdate = true;
  F.v.o.traverse(m => m.receiveShadow = m.userData.rs); for (const [o, v] of vis) o.visible = v;
}
function resize() { const w = innerWidth, h = innerHeight, p = R.getPixelRatio(); R.setSize(w, h, false); mir.setSize(Math.round(w * p / 2), Math.round(h * p / 2)); cam.aspect = w / h; cam.clearViewOffset(); offK = 0; cam.updateProjectionMatrix(); measure(); layout(); }

/* ---------- sound: short soft notes, made on the spot ---------- */
let ac, mute = store.get('mute', false), lastTick = 0;
const SND = { tick: [[1500, 0, .012, .03]], take: [[392, 0, .06, .1], [587, .06, .1, .1]], put: [[659, 0, .07, .1], [440, .07, .07, .1], [294, .14, .12, .1]], press: [[180, 0, .04, .16]], play: [[392, 0, .08, .13], [523, .08, .08, .13], [659, .16, .08, .13], [1047, .24, .28, .14]], sw: [[660, 0, .04, .09], [990, .04, .05, .09]], fav: [[880, 0, .06, .1], [1319, .06, .16, .1]], over: [[740, 0, .03, .05]], over2: [[550, 0, .03, .05]], 
  // the cassette player. A fifth number makes it a knock of noise instead of a note: plastic, springs, a lid
  down: [[2700, 0, .014, .9, 1.1], [820, .002, .035, 1, .9], [135, 0, .05, .2], [1900, .042, .012, .5, 1.4]], up: [[3900, 0, .009, .55, 1.5], [1500, .005, .022, .5, 1]],
  side: [[3400, 0, .01, .8, 1.3], [1250, .002, .024, .8, 1], [210, 0, .03, .12]], sideup: [[4600, 0, .007, .4, 1.6], [2100, .003, .014, .3, 1.2]], notch: [[4300, 0, .008, .8, 1.8], [1700, .001, .012, .55, 1.4], [330, 0, .012, .03]],
  lid: [[2300, 0, .014, .7, 1.2], [640, .004, .05, .6, .9], [1100, .05, .16, .1, .7]], glide: [[2600, 0, .26, .07, .6], [1300, .2, .05, .3, 1]],
  tape: [[1600, 0, .02, 1, 1], [520, .002, .06, 1.2, .8], [115, 0, .08, .26], [3100, .034, .012, .5, 1.4]] };
let hiss; // a second of noise, made once
function sfx(n) {
  if (mute || !navigator.userActivation?.hasBeenActive) return; const t0 = performance.now(); if (n == 'tick') { if (t0 - lastTick < 45) return; lastTick = t0; }
  ac ??= new AudioContext; ac.resume();
  if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  for (const [f, at, len, vol, q] of SND[n]) {
    if (q) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol * .5, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b).connect(g).connect(ac.destination); s.start(t, Math.random() * .6); s.stop(t + len + .02); continue; }
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02); }
}
function burst(el, colors, n = 22) {
  if (calm || !el) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'), a = i / n * PI * 2 + Math.random() * .4, d = 70 + Math.random() * 110, z = 6 + (i % 3) * 4, X = Math.cos(a) * d, Y = Math.sin(a) * d; s.className = 'px'; s.style.cssText = `left:${x - z / 2}px;top:${y - z / 2}px;width:${z}px;height:${z}px;background:${colors[i % colors.length]}`; document.body.append(s);
    s.animate([{ transform: 'none' }, { transform: `translate(${X}px,${Y}px)`, offset: .5 }, { transform: `translate(${X * 1.15}px,${Y + 90}px)`, opacity: 0 }], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(.2, .7, .4, 1)' }).onfinish = () => s.remove();
  }
}
let lastPad = 0; // the controller that pressed something last
const gp = () => { const l = [...(navigator.getGamepads?.() || [])].filter(Boolean), p = l.find(p => p.buttons.some(b => b.pressed)) || l.find(p => p.index == lastPad) || l[0]; if (p) lastPad = p.index; return p; };
const buzz = (ms, f = .5) => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); gp()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 3, strongMagnitude: f, weakMagnitude: f }).catch(() => { }); };
if (window.radio) window.radio.sfx = (n, ms) => { sfx(n); if (ms) buzz(ms, .25); };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e.t); e.t = setTimeout(() => e.classList.remove('on'), 4200); }

/* ---------- the video behind the game in hand (film.js); it lies under the canvas, and the room fades away over it ---------- */
const reel = window.film && !calm ? { k: 0, was: false, it: null, box: Object.assign(document.createElement('div'), { id: 'film' }) } : null;
if (reel) { $('#stage').prepend(reel.box); reel.p = film.player(reel.box, () => { if (!reel.p.loud && reel.was) { reel.was = false; radio.play(true); } dirty = 3; ui(); }); }
const veil = reel && new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(0.,0.,0.,k);}', transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneMinusSrcAlphaFactor })), veils = new T.Scene(); if (veil) { veil.frustumCulled = false; veils.add(veil); }
function roll(it, dt) { // true while the picture is fading
  if (!reel) return false; if (reel.it != it) { reel.it = it; reel.p.show(it && !alone ? it.g : null); }
  const to = reel.p.on ? 1 : 0; if (reel.k == to) return false; reel.k = Math.abs(to - reel.k) < .003 ? to : reel.k + (to - reel.k) * (1 - Math.exp(-dt * 3)); reel.box.style.opacity = reel.k; return true;
}
function loud() {
  const on = !reel.p.loud, music = window.radio?.state; if (on && music?.on && !music.paused) { reel.was = true; radio.play(false); } reel.p.sound(on);
}
/* ---------- actions ---------- */
function take(i) {
  const it = list[i]; if (!it) return; S.sel = i; S.focus = it; S.play = playT = S.peek = 0; ry = rx = hopT = 0; it.back = false; S.hover = null; sfx('take'); buzz(12, .25); bar(false, true); ui(); save(); dirty = 3;
  if (it.g.d == null) (SHOW ? about(it.g) : fetch(url(it.g, 'nfo')).then(r => r.ok ? r.text() : '').then(t => t && new DOMParser().parseFromString(t, 'text/xml').querySelector('plot')?.textContent.replace(/\s+/g, ' ').trim() || '')).then(d => { it.g.d = d; reback(it); const e = $('#info .d'); if (S.focus == it && e) { e.textContent = it.g.d; ui(); dirty = 3; } }).catch(() => { });
}
// the showcase keeps its descriptions in 256 small files
const about = g => fetch(`text/${g.f.slice(0, 2)}.json`).then(r => r.json()).then(t => t[g.f.slice(0, 10)] || '');
function put() {
  if ($('#start').classList.contains('on')) { $('#start').classList.remove('on'); S.play = playT = 0; dirty = 3; return ui(); }
  if (!S.focus || S.play) return; if (at) { document.activeElement?.blur?.(); mark(null); } sfx('put'); S.focus.back = true; S.focus = null; S.peek = 0; hopT = 0; ui(); dirty = 3;
}
// showcase: open the case and lift the disc, or look at the other side
function peek() { if (S.focus.k.lid) { S.peek = S.peek ? 0 : 1; ry = rx = 0; sfx(S.peek ? 'take' : 'put'); } else { ry += PI; sfx('sw'); } buzz(12, .3); ui(); dirty = 3; }
function play() {
  if (SHOW) return S.focus && peek();
  const it = S.focus; if (!it || S.play) return; if (!it.id) return toast(known ? 'Jellyfin has not added this game yet.' : 'Still connecting to Jellyfin. Try again in a moment.');
  sfx('play'); buzz(30, .8); const b = $('#info .go'); b?.classList.add('down'); burst(b, ['#ffd400', '#ffffff', '#ff4d5e', '#4da3ff'], 30); $('#stage').classList.add('shake'); setTimeout(() => $('#stage').classList.remove('shake'), 400); hopT = 0; S.play = 1; playT = 0; dirty = 3; setTimeout(() => $('#info').classList.remove('on'), 260);
}
function launch(slot) { save(); location.href = `/jellyemu/play/${S.focus.id}?userId=${me.id}` + (slot ? '&slot=' + slot : ''); }
/* too big for a browser: these come to the device and run there, in the system's own emulator.
   A Windows PC gets one zip with everything in it (../game-pack); other devices get the game file */
const HERE = {
  'PlayStation 2': { pc: 'PCSX2', phone: 'NetherSX2', bios: 'It asks once for the BIOS file of your own PlayStation 2.' },
  Xbox: { pc: 'xemu', phone: '', bios: 'It asks once for the start-up files of your own Xbox.' }
};
const mobile = /Android|iPhone|iPad/.test(navigator.userAgent), windows = /Windows/.test(navigator.userAgent);
const sheet = (t, body) => { $('#start').innerHTML = `<h2>${esc(t)}</h2><div class="here">${body}</div><div class="menu"><button data-a="back">Close</button></div>`; $('#start').classList.add('on'); $('#start button').focus(); };
async function install() {
  const it = S.focus, h = HERE[it.g.s], app = mobile ? h.phone : h.pc, open = () => S.focus == it && $('#start').classList.contains('on'); S.play ||= 2; ui();
  if (!windows) {
    sheet(it.g.t, `<p>${app ? `This game runs on this ${mobile ? 'device' : 'computer'}, not in the browser. It is downloading now${it.g.b ? `, ${size(it.g.b)}` : ''}.` : `${esc(it.g.s)} games need a computer. Open this page there to get the game.`}</p>${app ? `<ol><li>Install <b>${app}</b> if you do not have it. ${h.bios}</li><li>Wait until the download is finished.</li><li>Open the file in ${app}.</li></ol><p>On a Windows PC you get everything in one package, ready to start.</p>` : ''}`);
    if (app) saveFile(it, `/Items/${it.id}/Download`); return;
  }
  sheet(it.g.t, '<p>Getting the package ready.</p>');
  for (let bad = 0; open();) {
    const a = await api(`arcade/pack/${it.id}/about`).then(r => r.json()).catch(e => e); if (!open()) return;
    if (a instanceof Error) { if (++bad < 3) { await new Promise(r => setTimeout(r, 2000)); continue; } return sheet(it.g.t, `<p>${a.status == 401 ? 'Your account may not download games. Ask Adnan to turn it on.' : 'The server cannot read this game now. Try again in a few minutes.'}</p>`); }
    bad = 0; if (!a.ready) { const p = $('#start .here p'); if (p) p.textContent = `Getting the package ready, ${a.percent}%. This happens once for each new game.`; await new Promise(r => setTimeout(r, 2000)); continue; }
    sheet(it.g.t, `<p>Your package is downloading, ${size(a.size)}. It holds the game and <b>${a.app}</b>, the program that runs it${a.bios ? ', with everything set up' : ''}. There is nothing to install.</p>
<ol><li>When it is finished, right-click the zip file and choose <b>Extract All</b>.</li>${a.bios ? '' : `<li>Put the start-up files (BIOS) of your own ${esc(it.g.s)} into the folder <b>${a.app}\\bios</b>. They belong to the maker of the console, so they cannot be in the package. For the next game, copy them from this folder.</li>`}<li>Open the new folder and double-click <b>Play ${esc(it.g.t)}</b>. If Windows warns you, choose "More info", then "Run anyway".</li></ol>
<p>Plug in a controller first if you have one. It plays without a connection, and your saves stay in that folder.</p>`);
    return saveFile(it, `/arcade/pack/${it.id}`);
  }
}
async function saveFile(it, path) {
  if (window.NativeInterface?.downloadFiles) return NativeInterface.downloadFiles(JSON.stringify([{ itemId: it.id }])); // the Jellyfin app has its own downloader
  const url = await near.link(`${path}?ApiKey=${encodeURIComponent(me.token)}`), a = document.createElement('a'); a.href = url; a.download = ''; document.body.append(a); a.click(); a.remove(); sfx('sw');
}
function ready() {
  if (HERE[S.focus.g.s]) return install();
  if (alone && !kept.get(S.focus.id)?.done) { S.play = playT = 0; ui(); dirty = 3; return toast('This game is not on this device. Connect to play it.'); }
  const it = S.focus, sv = [...(it.saves || [])].sort((a, b) => b.lastModified.localeCompare(a.lastModified)); if (!sv.length) return launch();
  const when = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + new Date(d).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  $('#start').innerHTML = `<h2>${esc(it.g.t)}</h2><img alt="" hidden><div class="menu">${sv.map(s => `<button data-slot="${s.slot}">Continue from slot ${s.slot}<small>${esc(when(s.lastModified))}</small></button>`).join('')}<button data-slot="0">New game</button></div>`; $('#start').classList.add('on'); $('#start button').focus();
  if (sv[0].hasScreenshot && !alone) api(`jellyemu/save-screenshot/${it.id}/${me.id}/${sv[0].slot}`).then(r => r.blob()).then(b => { const i = $('#start img'); if (i && b.type.startsWith('image')) { i.src = URL.createObjectURL(b); i.hidden = false; } }).catch(() => { });
}
async function favourite() { const it = S.focus; if (SHOW || !it?.id) return; it.fav = !it.fav; sfx(it.fav ? 'fav' : 'sw'); ui(); if (it.fav) burst($('#info .fav'), ['#f2c230', '#fff'], 12); try { await api(`UserFavoriteItems/${it.id}?userId=${me.id}`, { method: it.fav ? 'POST' : 'DELETE' }); } catch { it.fav = !it.fav; ui(); toast('Jellyfin did not save that.'); } }
const size = b => b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' KB' : b < 1e9 ? Math.round(b / 1e6) + ' MB' : (b / 1e9).toFixed(1) + ' GB';
// Download keeps the game in this app, with its emulator and saves: Play then works with no connection.
// Only systems that do not run in a browser come as a file.
const inApp = it => !HERE[it.g.s] && 'serviceWorker' in navigator, mine = it => { const m = kept.get(it.id); return m?.done && !m.auto; };
const done = j => j.say || Math.floor(100 * j.done / (j.size || 1)) + '%', ofAll = j => j.say || `${size(j.done)} of ${size(j.size)}`;
function takeText(it) {
  const j = inApp(it) && Keep.busy.get(it.id), small = j ? done(j) : it.g.b ? size(it.g.b) : '';
  return (j ? 'Downloading' : inApp(it) && mine(it) ? HERE_NOW : 'Download') + (small ? `<small>${small}</small>` : '');
}
async function download() {
  const it = S.focus; if (!it) return; if (!it.id) return toast('Still connecting to Jellyfin. Try again in a moment.');
  if (inApp(it)) {
    if (Keep.busy.has(it.id) || mine(it)) return shelfBox(); if (alone) return toast('No connection. Try again when you are back on the server.');
    sfx('sw'); return keepIt(it);
  }
  if (HERE[it.g.s]) return install();
  saveFile(it, `/Items/${it.id}/Download`); toast(`Downloading ${it.g.t}.`);
}
const CLIP = { PlayStation: 'playstation', PSP: 'psp', N64: 'n64', SNES: 'snes', 'Mega Drive': 'mega-drive', 'Game Boy Color': 'game-boy-color', 'Game Boy Advance': 'game-boy-advance' };
async function keepIt(it) {
  try { const m = await Keep.add({ id: it.id, title: it.g.t, system: it.g.s, size: it.g.b, clip: CLIP[it.g.s], cover: it.g.c && '/arcade/' + url(it.g, it.g.c == 2 ? 'png' : 'jpg'), info: '/arcade/' + url(it.g, 'nfo') }, me); if (m) toast(`${it.g.t} is on this device. Play works without a connection now.`); }
  catch (e) { toast(/fetch|connection|server did/i.test(e.message) ? 'The connection broke. Open Downloads to continue.' : e.message); }
}
/* what is on this device: play it, delete it */
const CORE = { mgba: 'Game Boy Advance', gambatte: 'Game Boy Color', genesis_plus_gx: 'Mega Drive', snes9x: 'SNES', mupen64plus_next: 'N64', pcsx_rearmed: 'PlayStation', ppsspp: 'PSP' };
async function shelfBox() {
  const [l, c, o, f] = await Promise.all([Keep.list(), Keep.cores(), Keep.old(), Keep.free()]), D = $('#box');
  const row = (a, b, ...btn) => `<li><div><b>${esc(a)}</b><span>${b}</span></div>${btn.join('')}</li>`;
  const soon = [...Keep.busy.keys()].filter(id => !l.some(m => m.id == id)).map(id => ({ id, done: false }));
  const game = m => {
    const it = byId.get(m.id), j = Keep.busy.get(m.id), state = j ? `<i data-now="${m.id}">${ofAll(j)}</i>` : m.done ? size(m.size) + (m.auto ? ', kept after you played it' : '') : `stopped at ${size(m.got || 0)} of ${size(m.size)}`;
    return row(it?.g.t || m.title, `${esc(it?.g.s || m.system)}, ${state}`, m.done ? `<button class="btn yes" data-play="${m.id}">Play</button>` : j ? '' : `<button class="btn yes" data-more="${m.id}">Continue</button>`, j ? `<button class="btn" data-stop="${m.id}">Stop</button>` : `<button class="btn" data-del="${m.id}">Delete</button>`);
  };
  const emu = ([k, b]) => { const n = l.filter(m => m.core == k).length; return row(`${CORE[k] || k} emulator`, `${size(b)}, ${n ? `used by ${n == 1 ? '1 game' : n + ' games'} here` : 'not used by any game here'}`, `<button class="btn" data-core="${k}"${n ? ' data-used="1"' : ''}>Delete</button>`); };
  D.innerHTML = `<header><h2 id="boxt">On this device</h2><button class="btn" data-a="shut">Close</button></header>
<p>${l.some(m => m.done) ? 'These games play without a connection.' : 'No game is kept here yet. Take one off the shelf and press Download.'}${f ? ` Storage used: ${size(f.used)}. Free: ${size(f.free)}.` : ''}</p>
<ul>${[...soon, ...l].map(game).join('')}</ul>
${Object.keys(c).length ? `<h3>Emulators</h3><ul>${Object.entries(c).map(emu).join('')}</ul>` : ''}
${o?.length ? `<h3>Left by the old player</h3><ul>${row(o.length == 1 ? '1 game' : o.length + ' games', 'played before Downloads existed', '<button class="btn" data-old="1">Delete</button>')}</ul>` : ''}`;
  if (!D.open) D.showModal();
}
async function keepNews() {
  for (const e of $$('#box [data-now]')) { const j = Keep.busy.get(e.dataset.now); if (j) e.textContent = ofAll(j); }
  const b = $('#info .take'); if (b && S.focus) b.innerHTML = takeText(S.focus);
  if (Keep.busy.size && Keep.busy.size == look.n) return; look.n = Keep.busy.size; await look(); if ($('#box').open) shelfBox(); ui();
}
function startKeep() {
  // the connection is back: load the whole collection again, unless a game is being looked at
  const back = async () => { if (!alone || document.hidden || S.focus || $('#box').open) return; const r = await fetch('games.json', { method: 'GET', cache: 'no-cache' }).catch(() => 0); if (r?.ok && r.headers.get('x-keep') != 'device') location.reload(); };
  addEventListener('online', back); document.addEventListener('visibilitychange', back);
  Keep.start(); setTimeout(() => Keep.shell().catch(() => { }), 4000); addEventListener('keep', () => { clearTimeout(look.t); look.t = setTimeout(keepNews, 150); });
  // ?keep=<id>: the Download button on Jellyfin's own page of a game leads here
  look().then(() => {
    const k = new URLSearchParams(location.search).get('keep'); if (S.f.w == HERE_NOW) apply(true); if (!k) return; history.replaceState(0, '', '/arcade/');
    if (!list.some(x => x.id == k)) wipe(); const n = list.findIndex(x => x.id == k); if (n >= 0) { jump(n); take(n); download(); }
  });
  $('#box').addEventListener('click', async e => {
    if (e.target == e.currentTarget) return e.currentTarget.close(); const b = e.target.closest('button'), d = b?.dataset; if (!d) return; e.stopPropagation(); sfx('sw');
    if (d.a == 'shut') return $('#box').close(); if (d.play) { save(); location.href = `/jellyemu/play/${d.play}?userId=${me.id}`; return; }
    if (d.stop) return Keep.stop(d.stop); if (d.more) { const it = byId.get(d.more); if (it) keepIt(it); return setTimeout(shelfBox, 200); }
    // deleting asks once more, on the button itself
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = d.used ? 'Games need it. Delete?' : 'Delete it?'; return setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = 'Delete'; } }, 4000); }
    b.disabled = true; if (d.del) await Keep.remove(d.del); else if (d.core) await Keep.dropCore(d.core); else if (d.old) await Keep.dropOld(); await look(); if (S.f.w == HERE_NOW) apply(); shelfBox();
  });
}
function go(d) { if (S.focus) { ry += d * .5; dirty = 3; return; } const n = list.length; if (!n) return; S.keys = true; if (S.mode == 'susan') { vel = 0; S.goal = Math.round(S.goal ?? cur) + d; if (n <= 23) S.goal = clamp(S.goal, 0, n - 1); } else { S.sel = clamp(S.sel + d, 0, n - 1); seeSel(); sfx('tick'); } dirty = 3; }
function seeSel() { const s = slotsOf[S.sel]; if (s) { const y = s.y + .85; if (y > scrollT + view.h / 2 - 1.5) scrollT = y - view.h / 2 + 1.5; if (y < scrollT - view.h / 2 + 1.4) scrollT = y + view.h / 2 - 1.4; if (!s.row) scrollT = view.top; scrollT = clamp(scrollT, view.bot, view.top); } S.hover = null; tip(); }
function vert(d, n = 1) { if (S.focus) return; if (S.mode == 'susan') return go(d * 5 * n); S.keys = true; const s = slotsOf[S.sel], r = s && rows[clamp(s.row + d * n, 0, rows.length - 1)]; if (!r) return; S.sel = r.it.reduce((a, b) => Math.abs(slotsOf[b].x - s.x) < Math.abs(slotsOf[a].x - s.x) ? b : a); seeSel(); sfx('tick'); dirty = 3; }
function jump(i) { if (!list.length) return; i = clamp(Math.round(i), 0, list.length - 1); S.sel = i; if (S.mode == 'susan') { cur = S.goal = i; vel = 0; caption(); } else { scrollT = slotsOf[i].row ? clamp(slotsOf[i].y + .9, view.bot, view.top) : view.top; if (Math.abs(scrollT - scroll) > view.h * 2) scroll = scrollT + Math.sign(scroll - scrollT) * view.h; } dirty = 3; }

/* ---------- pointer, wheel, keys, gamepad ---------- */
const ray = new T.Raycaster, pt = new T.Vector2; let drag = null, dragging = false, hist = [], wAcc = 0;
function hit(e) { pt.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(pt, cam); if (S.focus) return S.focus.v && ray.intersectObject(S.focus.v.pick).length ? 'focus' : 'out'; return ray.intersectObjects([...live].filter(i => i.v).map(i => i.v.pick))[0]?.object.userData.it || null; }
cv.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, c: cur, s: scrollT, h: hit(e), v: vel }; dragging = false; hist = []; vel = 0; try { cv.setPointerCapture(e.pointerId); } catch { } document.activeElement?.blur?.(); });
cv.addEventListener('pointermove', e => {
  if (e.pointerType == 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; dirty = Math.max(dirty, 2); }
  if (!drag) { const h = hit(e); if (!S.focus && h !== S.hover && e.pointerType == 'mouse') { S.hover = h; S.keys = false; dirty = 3; tip(); } cv.style.cursor = h && h != 'out' ? 'pointer' : 'grab'; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!dragging && Math.hypot(dx, dy) > 7) dragging = true; if (!dragging) return;
  if (S.focus) { ry += (e.clientX - drag.lx) * .011; rx = clamp(rx + (e.clientY - drag.ly) * .007, -.9, .9); }
  else if (S.mode == 'susan') { cur = drag.c - dx / (innerWidth * (narrow() ? .3 : .13)); S.goal = null; hist.push([performance.now(), cur]); } else { scrollT = clamp(drag.s + dy / innerHeight * view.h, view.bot, view.top); hist.push([performance.now(), scrollT]); }
  drag.lx = e.clientX; drag.ly = e.clientY; dirty = 3;
});
const speed = () => { const h = hist.filter(a => a[0] > performance.now() - 110); return h.length > 1 ? (h.at(-1)[1] - h[0][1]) / Math.max(.016, (h.at(-1)[0] - h[0][0]) / 1000) : 0; };
addEventListener('pointerup', () => {
  hopT = Math.max(0, hopT); if (!drag) return; const d = drag; drag = null;
  if (dragging) { if (!S.focus) { if (S.mode == 'susan') { vel = clamp(speed(), -30, 30); if (Math.abs(vel) < .4) { vel = 0; S.goal = Math.round(cur); } } else scrollT = clamp(scrollT + speed() * .35, view.bot, view.top); } setTimeout(() => dragging = false); return; }
  if (d.h === 'focus') play(); else if (d.h === 'out') put(); else if (d.h && Math.abs(d.v) < 1) { const i = list.indexOf(d.h); if (S.mode == 'susan' && i != S.sel) { S.goal = Math.round(cur) + Math.round(wrap(i - idx(Math.round(cur)))); dirty = 3; } else take(i); }
});
addEventListener('pointercancel', () => { drag = null; dragging = false; S.goal ??= Math.round(cur); });
cv.addEventListener('wheel', e => { e.preventDefault(); if (S.focus) return; const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1); if (S.mode == 'shelf') { scrollT = clamp(scrollT - d * .0052, view.bot, view.top); S.hover = null; } else { wAcc += d; if (Math.abs(wAcc) > 45) { go(Math.sign(wAcc)); wAcc = 0; } } dirty = 3; }, { passive: false });
const lit = { left: 'dl', right: 'dr', up: 'du', down: 'dd', ok: 'pa', esc: 'pb', menu: 'ps' };
function act(a, byPad) {
  if (lit[a]) for (const e of $$('.nes .' + lit[a])) { e.classList.add('lit'); setTimeout(() => e.classList.remove('lit'), 130); }
  if (steer(a, byPad)) return;
  ({ left: () => go(-1), right: () => go(1), up: () => vert(-1), down: () => vert(1), pgup: () => vert(-1, 3), pgdn: () => vert(1, 3), home: () => S.focus || jump(0), end: () => S.focus || jump(list.length - 1), ok: () => S.focus ? play() : take(S.sel), esc: put, menu: () => enter(true), fav: favourite })[a]();
}

/* ---------- buttons without a mouse: the directions move a mark from one to the next, A presses the marked one ---------- */
let at = null, inBar = false;
const spots = z => [...z.querySelectorAll('button,a[href],select,input')].filter(e => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility != 'hidden');
// what the directions belong to now: the thing on top
function zone() {
  const f = document.activeElement;
  return $('#pick.on') || ($('#box')?.open ? $('#box') : null) || $('#start.on') || $('#radio.on:not(.auto)') || (isOpen && (inBar || $('#bar').contains(f)) ? $('#bar') : null) || (S.focus && !S.play ? $('#info') : null);
}
function mark(e) { if (at && at != e) at.classList.remove('at'); at = e; if (!e) return; e.classList.add('at'); if (!e.matches('input,select')) e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function marked(z) { // the text of #info is written anew now and then: find the same button again
  const f = document.activeElement; if (at && !at.isConnected) { const d = at.dataset, k = d.a ? `[data-a="${d.a}"]` : d.g ? `[data-g="${CSS.escape(d.g)}"]` : ''; at = k ? z.querySelector(k) : null; at?.classList.add('at'); }
  return at && z.contains(at) && spots(z).includes(at) ? at : z.contains(f) && f != z ? f : null;
}
const WAY = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
function nearest(z, from, [dx, dy]) {
  const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; }, [x, y, r] = mid(from); let best = null, least = 1e9;
  for (const e of spots(z)) {
    if (e == from) continue; const [X, Y, q] = mid(e), ahead = (X - x) * dx + (Y - y) * dy, gap = dx ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), off = dx ? Math.abs(Y - y) : Math.abs(X - x);
    if (ahead < 4 || dx && gap > 0 || dy && Math.abs(Y - y) < 12) continue; const cost = ahead + gap * 2 + off * .4; if (cost < least) { least = cost; best = e; }
  }
  return best;
}
// true: the press was for a button
function steer(a, byPad) {
  const z = zone(), way = WAY[a]; if (!z) return false; const now = marked(z), info = z.id == 'info';
  if (a == 'menu') { if (z.id == 'pick') shut(); else if (z.id == 'radio') window.radio.open(false); else if (z.id == 'bar') enter(false); else if (z.id == 'box') z.close(); else return info ? false : true; return true; }
  if (way) {
    if (info && !now && !way[1]) return false; // left and right turn the game around until a button is marked
    if (now?.type == 'range') { // the volume: up and down move it, left and right leave it
      if (way[1]) { now.value = +now.value - way[1]; now.dispatchEvent(new Event('input', { bubbles: true })); } else mark($(way[0] < 0 ? '.mute' : '.next', z)); return true;
    }
    const first = () => info ? $('.go', z) : z.id == 'bar' ? $('#q') : $('[aria-selected=true]', z) || spots(z)[0];
    const next = now ? nearest(z, now, way) || (z.id == 'radio' && way[0] ? $(way[0] > 0 ? '.prev' : '.mute', z) : now) : first(); if (next && next != at) { mark(next); sfx('tick'); } return true;
  }
  if (a == 'pgup' || a == 'pgdn') { if (info) return false; let e = now; for (let i = 0; e && i < 6; i++) { const n = nearest(z, e, a == 'pgup' ? WAY.up : WAY.down); if (!n) break; e = n; } if (e) mark(e); return true; }
  if (a == 'ok') {
    if (!now) return !info && z.id != 'start' ? true : z.id == 'start' ? (spots(z)[0]?.click(), true) : false;
    if (now.matches('select')) byPad ? list4(now) : (now.focus(), tryOpen(now)); else if (now.matches('input')) now.type == 'range' || (byPad ? keys4(now) : now.focus()); else now.click(); return true;
  }
  if (a == 'esc') { if (z.id == 'pick') shut(); else if (z.id == 'box') z.close(); else if (z.id == 'radio') { window.radio.open(false); if (inBar) mark($('#tunes')); } else if (z.id == 'bar') enter(false); else return false; return true; }
  return !info;
}
const tryOpen = e => { try { e.showPicker(); } catch { /* the arrow keys change it */ } };
function enter(on) { inBar = on; bar(on); if (on) mark(at && $('#bar').contains(at) ? at : $('#q')); else { mark(null); document.activeElement?.blur?.(); } }
// a list and a keyboard of our own: browsers open theirs only for a mouse, a finger or a real key
let from = null;
function shut() { $('#pick').className = 'card'; if (from) mark(from); from = null; wind(); }
function list4(sel) {
  from = sel; const P = $('#pick'), r = sel.getBoundingClientRect(); P.innerHTML = [...sel.options].map((o, i) => `<button data-n="${i}" aria-selected="${o.selected}"${o.style.getPropertyValue('--c') ? ` style="--c:${o.style.getPropertyValue('--c')}"` : ''}>${esc(o.dataset.all || o.textContent)}</button>`).join('');
  P.style.cssText = `left:${Math.min(r.left, innerWidth - 250)}px;top:${r.bottom + 9}px`; P.className = 'card on'; P.scrollTop = 0; mark($('[aria-selected=true]', P) || P.firstChild); sfx('sw');
  P.onclick = e => { const b = e.target.closest('button'); if (!b) return; sel.selectedIndex = +b.dataset.n; shut(); sel.dispatchEvent(new Event('change', { bubbles: true })); };
}
function keys4(inp) {
  from = inp; const P = $('#pick'), r = inp.getBoundingClientRect(), k = c => `<button data-k="${c}">${c.toUpperCase()}</button>`;
  P.innerHTML = `<output></output>${['1234567890', 'qwertyuiop', 'asdfghjkl', "zxcvbnm-'"].map(l => `<div>${[...l].map(k).join('')}</div>`).join('')}<div><button data-k=" ">Space</button><button data-k="del">Delete</button><button data-k="all">Clear</button><button data-k="ok">Done</button></div>`;
  P.style.cssText = `left:${Math.max(8, Math.min(r.left, innerWidth - 440))}px;top:${r.bottom + 9}px`; P.className = 'card on keys'; const show = () => { $('output', P).textContent = inp.value || 'Type a name'; }; show(); mark($('[data-k=q]', P)); sfx('sw');
  P.onclick = e => { const c = e.target.closest('button')?.dataset.k; if (!c) return; if (c == 'ok') return shut(); inp.value = c == 'del' ? inp.value.slice(0, -1) : c == 'all' ? '' : inp.value + c; inp.dispatchEvent(new Event('input', { bubbles: true })); show(); sfx('tick'); };
}
addEventListener('pointerdown', () => { if (at) { mark(null); inBar = false; } }, true);
addEventListener('gamepadconnected', () => { if (!sessionStorage.padTold) { sessionStorage.padTold = 1; toast('Controller ready. A takes a game, B puts it back, Start opens the toolbar.'); } });
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', PageUp: 'pgup', PageDown: 'pgdn', Home: 'home', End: 'end', Enter: 'ok', ' ': 'ok', Escape: 'esc', Backspace: 'esc', f: 'fav', m: 'menu' };
addEventListener('keydown', e => {
  const f = e.target.matches?.('input,select,option'); if (e.ctrlKey || e.metaKey || e.altKey || f && e.key != 'Escape' || (e.key == 'Enter' || e.key == ' ') && e.target.matches?.('button,a')) return;
  if (document.querySelector('[popover]:popover-open')) return; const a = KEYS[e.key]; if (e.target.matches?.('option')) return; /* Escape closes an open list by itself */ if (a) { e.preventDefault(); if (f) return e.target.blur(); act(a); } else if (e.key == '/') { e.preventDefault(); bar(true); $('#q').focus(); }
});
const held = {}, ONCE = new Set(['ok', 'esc', 'menu', 'fav']);
function pad(t) {
  const p = gp(); if (!p || document.hidden) return; const b = i => p.buttons[i]?.pressed, st = { ok: b(0), esc: b(1), fav: b(3), pgup: b(4), pgdn: b(5), menu: b(9), left: b(14) || p.axes[0] < -.6, right: b(15) || p.axes[0] > .6, up: b(12) || p.axes[1] < -.6, down: b(13) || p.axes[1] > .6 };
  for (const k in st) { if (st[k] && (!held[k] || !ONCE.has(k) && t > held[k])) { act(k, true); held[k] = t + (held[k] ? 95 : 360); } if (!st[k]) held[k] = 0; }
  if (S.focus && Math.abs(p.axes[2]) > .15) { ry += p.axes[2] * .05; dirty = 3; }
}

/* ---------- toolbar: folds down to a slim bar by itself ---------- */
const IDLE = 7000; let isOpen = true, barK = 1, barMin = 0, barH = 0, fuse;
const barT = () => barMin + (barH - barMin) * barK;
function measure() { const c = document.body.classList; c.add('still'); c.remove('shut'); barH = $('#bar').offsetHeight; c.add('shut'); barMin = $('#bar').offsetHeight; c.toggle('shut', !isOpen); void $('#bar').offsetHeight; c.remove('still'); }
function bar(on, quiet) { if (!on) { if (inBar && at) mark(null); inBar = false; } if (on == isOpen) { if (on) wind(); return; } isOpen = on; document.body.classList.toggle('shut', !on); $('#tab').setAttribute('aria-expanded', on); $('#tab span').textContent = on ? 'Hide' : 'Menu'; $('#filters').classList.remove('on'); dirty = 3; if (!quiet) sfx('sw'); if (on) wind(); else { clearTimeout(fuse); $('#bar').classList.remove('burn'); } }
$('#bar').addEventListener('click', e => { if (!isOpen && !e.target.closest('button')) bar(true); });
const busy = () => { const b = $('#bar'), a = document.activeElement; return inBar || $('#radio').classList.contains('on') || $('#pick').classList.contains('on') || b.matches(':hover') && matchMedia('(hover:hover)').matches || b.contains(a) && a.matches('input,select,option') || $('#filters').classList.contains('on'); };
function wind() { clearTimeout(fuse); const b = $('#bar'); b.classList.remove('burn'); if (!isOpen) return; if (busy()) { fuse = setTimeout(wind, 400); return; } void b.offsetWidth; b.classList.add('burn'); fuse = setTimeout(() => busy() ? wind() : bar(false, true), IDLE); }
for (const e of ['pointerleave', 'pointerenter', 'pointerdown', 'focusin', 'focusout', 'input', 'change']) $('#bar').addEventListener(e, () => wind());

/* ---------- the page around the scene ---------- */
function tip() { const g = S.hover?.g || S.keys && list[S.sel]?.g; $('#tip').textContent = S.mode == 'shelf' && !S.focus && g ? g.t : ''; }
const played = s => s < 60 ? 'under a minute' : s < 3600 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(s < 36000 ? 1 : 0) + ' h';
const meta = g => [g.y, g.m, g.g.join(', ')].filter(Boolean).join(', ');
function caption() { const g = list[S.sel]?.g, h = {}; $('#cap').classList.toggle('on', S.mode == 'susan' && !S.focus && !!g); if (g) { $('#cap h2').textContent = g.t; $('#cap p').textContent = g.s + ', ' + meta(g); } new T.Color(g ? g.k : '#445').getHSL(h); document.body.style.setProperty('--glow', `hsl(${h.h * 360} ${Math.min(62, h.s * 100)}% 34%)`); }
const rail = $('#rail'); let railing = false;
function railSet() { if (!railing && list.length) rail.value = S.mode == 'shelf' ? (view.top - scrollT) / Math.max(.001, view.top - view.bot) * 1000 : S.sel / Math.max(1, list.length - 1) * 1000; }
rail.addEventListener('input', () => {
  railing = true; const v = rail.value / 1000; let i = clamp(Math.round(v * (list.length - 1)), 0, list.length - 1);
  if (S.mode == 'shelf') { scrollT = view.top - v * (view.top - view.bot); if (Math.abs(scrollT - scroll) > view.h * 3) scroll = scrollT + Math.sign(scroll - scrollT) * view.h; i = rows[clamp(Math.floor((-scrollT + .9) / BAY), 0, rows.length - 1)]?.it[0] ?? 0; S.sel = i; } else jump(i);
  const it = list[i], b = $('#bubble'); b.textContent = order() == 'system' ? it.g.s + ', ' + letter(it) : order() == 'rating' ? (+it.g.r || 0).toFixed(1) : order() == 'most' && it.secs ? played(it.secs) : HEAD[order()](it); b.style.setProperty('--v', v); b.classList.add('on'); clearTimeout(b.t); b.t = setTimeout(() => { b.classList.remove('on'); railing = false; }, 900); sfx('tick'); dirty = 3;
});
function sw(id, opts, now) { const e = $('#' + id); e.style.setProperty('--i', opts.findIndex(o => o[0] == now)); if (e.dataset.k != opts[0][0]) { e.innerHTML = opts.map(([k, n]) => `<button data-${id}="${k}">${n}</button>`).join(''); e.dataset.k = opts[0][0]; } for (const b of e.children) b.setAttribute('aria-pressed', b.dataset[id] == now); }
function ui() {
  document.body.dataset.mode = S.mode; document.body.classList.toggle('held', !!S.focus); sw('mode', [['shelf', 'Shelf'], ['susan', 'Lazy Susan']], S.mode); S.mode == 'shelf' ? sw('view', [['cover', 'Fronts'], ['spine', 'Spines']], S.face) : sw('view', [['ring', 'Turntable'], ['flow', 'Flow']], S.ring);
  const n = Object.entries(S.f).filter(([k, x]) => k != 'o' && x).length; $('#count').textContent = list.length.toLocaleString() + (list.length == 1 ? ' game' : ' games'); $('#clear').hidden = !n; $('#more').textContent = n ? `Filters (${n})` : 'Filters'; $('#none').hidden = !!list.length; rail.hidden = list.length < 12;
  for (const k in FIL) { const e = $('#f-' + k); e.value = S.f[k]; e.classList.toggle('set', !!S.f[k]); } $('#f-o').value = S.f.o; $('#mute').textContent = mute ? 'Sound off' : 'Sound on';
  const F = S.focus, I = $('#info'); I.classList.toggle('on', !!F && !S.play);
  if (F && !S.play) {
    const g = F.g, line = [g.e && !/^Not/.test(g.e) ? 'Rated ' + g.e.replace(/^.* - /, '') : '', +g.r ? (+g.r).toFixed(1) + ' out of 10' : '', F.secs ? 'played for ' + played(F.secs) : '', F.saves?.length ? F.saves.length + (F.saves.length == 1 ? ' save' : ' saves') : ''].filter(Boolean).join(', ');
    I.innerHTML = `<h2>${esc(g.t)}</h2><p class="m">${esc([g.s, g.y, g.m].filter(Boolean).join(', '))}</p><p class="d">${esc(g.d || '')}</p><p class="m">${g.g.map(x => `<button class="tag" data-g="${esc(x)}">${esc(x)}</button>`).join('')}</p><p class="m">${esc(line)}</p>${SHOW ? '' : `<div class="more"><button class="tag fav" data-a="fav">${F.fav ? '★ Favourite' : '☆ Add to favourites'}</button>${reel?.p.on ? `<button class="tag" data-a="loud">${reel.p.loud ? 'Mute video' : 'Turn on video sound'}</button>` : ''}${F.k.lid ? `<button class="tag" data-a="peek">${S.peek ? 'Close case' : 'Open case'}</button>` : ''}</div>`}<div class="b"><button class="go" data-a="play">${!SHOW ? 'Play' : !F.k.lid ? 'Turn around' : S.peek ? 'Close case' : 'Open case'}</button><button class="note" data-a="back">Put back</button>${SHOW ? '' : `<button class="take" data-a="save">${takeText(F)}</button>`}</div>`;
  }
  if (at && !at.isConnected && F) marked(I);
  if (F && !S.play) room = clamp((innerHeight - 14 - I.offsetHeight) / innerHeight, .25, .6);
  tip(); caption(); railSet();
}
const ALL = { s: 'All systems', g: 'All genres', d: 'Any year', m: 'Any maker', e: 'Any rating', w: 'All games' };
$('#filters').innerHTML = Object.entries(FIL).map(([k, [n, o]]) => `<select id="f-${k}" data-f="${k}" aria-label="${n}"><option value="" data-all="${ALL[k]}">${n}</option>${o.map(x => `<option${k == 's' ? ` style="--c:${tint(x)}"` : ''}>${esc(x)}</option>`).join('')}</select>`).join('') + '<select id="f-o" data-f="o" aria-label="Sort"><option value="system">Sort by system</option><option value="name">Sort by name</option><option value="year">Sort by year</option><option value="rating">Sort by rating</option>' + (SHOW ? '' : '<option value="played">Sort by last played</option><option value="most">Sort by time played</option>') + '</select>';
for (const k in FIL) if (S.f[k] && !FIL[k][1].includes(S.f[k])) S.f[k] = '';
$('#filters').addEventListener('change', e => { const f = e.target.dataset.f; S.f[f] = e.target.value; sfx('sw'); apply(f == 'o'); if (!narrow()) e.target.blur(); });
let qt; $('#q').value = S.f.q; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { S.f.q = e.target.value.trim(); apply(); }, 140); });
const wipe = g => { S.f = { q: '', s: '', g: g || '', d: '', m: '', e: '', w: '', o: S.f.o }; $('#q').value = ''; apply(); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.mode) { if (d.mode == S.mode) return; S.mode = d.mode; S.focus = null; S.play = 0; cur = S.goal = S.sel; for (const i of built) i.fresh = true; sfx('sw'); layout(); ui(); save(); }
  else if (d.view) { S.mode == 'shelf' ? S.face = d.view : S.ring = d.view; for (const i of live) i.back = true; sfx('sw'); layout(); ui(); save(); }
  else if (d.a == 'play') play(); else if (d.a == 'back') put(); else if (d.a == 'fav') favourite(); else if (d.a == 'save') download(); else if (d.a == 'peek') peek(); else if (d.a == 'loud') loud(); else if (d.g) wipe(d.g); else if (d.slot) launch(+d.slot);
  else if (b.id == 'kept') shelfBox(); else if (b.id == 'clear') wipe(); else if (b.id == 'more') $('#filters').classList.toggle('on'); else if (b.id == 'tab') inBar ? enter(false) : bar(!isOpen);
  else if (b.id == 'mute') { mute = !mute; store.set('mute', mute); ui(); sfx('sw'); }
  if (e.detail && !d.slot) b.blur();
});
let over; document.addEventListener('pointerover', e => { if (e.pointerType != 'mouse') return; const b = e.target.closest?.('.b button'); hopT = b?.matches('.go') && !S.play ? 1 : 0; if (b != over && (over = b)) sfx(b.matches('.go') ? 'over' : 'over2'); });
document.addEventListener('pointerdown', e => { if (e.target.closest?.('.b button')) { sfx('press'); buzz(8, .2); hopT = -.6; dirty = 3; } });
addEventListener('resize', () => { resize(); ui(); });
if (!SHOW) startKeep();
addEventListener('pageshow', e => { if (e.persisted) { $('#start').classList.remove('on'); S.play = playT = 0; dirty = 3; ui(); sync(); } });

/* ---------- start ---------- */
new ResizeObserver(() => document.body.style.setProperty('--bar', $('#bar').offsetHeight + 'px')).observe($('#bar'));
$('#load').hidden = true; measure(); cam.aspect = innerWidth / innerHeight; apply(true); resize(); ui(); document.body.classList.add('ready'); wind(); sync(); R.setAnimationLoop(step);
