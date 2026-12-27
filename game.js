'use strict';
/* Арканоид. Координаты поля: x от -13 до 13, y от -17 (пропасть) до 15, z к зрителю. */
const $ = id => document.getElementById(id);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const W = 13, TOP = 15, LOST = -18, PY = -13.4, R = 0.42, COLS = 13, ROW0 = 12.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = (a, b) => a + Math.random() * (b - a);

const CAPS = {
  E: { color: '#6fa8ff', name: 'Длинная ракетка', w: 20 },
  S: { color: '#ffa04a', name: 'Медленный мяч', w: 18 },
  C: { color: '#6fd68e', name: 'Липкая ракетка', w: 18 },
  L: { color: '#ff7565', name: 'Лазер', w: 18 },
  D: { color: '#6fdcf2', name: 'Три мяча', w: 20 },
  P: { color: '#f3eadb', name: 'Ещё одна жизнь', w: 5 },
};

const RELIC_K = 10, RELIC_AGAIN = 3, SET_K = 30; // караты за реликвию, за повторную и за полную коллекцию страны
const RELICS = COUNTRIES.flatMap(c => c.relics.map((name, n) => ({ id: c.id + (n + 1), name })));

/* ---------- Прогресс, хранится в браузере ---------- */
const hero = { k: 0, stones: {}, relics: [], sets: [], up: {}, done: [] };
try { Object.assign(hero, JSON.parse(localStorage.getItem('arkanoid.hero') || '{}')); } catch {}
const keep = () => { try { localStorage.setItem('arkanoid.hero', JSON.stringify(hero)); } catch {} };
const up = id => hero.up[id] || 0;
const OPEN_ALL = location.hash === '#all'; // для проверки: открыть все страны
const isDone = i => hero.done.includes(i);
// Уровни страны открываются по очереди, новая страна после первого пройденного уровня предыдущей
const isOpen = i => OPEN_ALL || i === 0 || (i % 3 ? isDone(i - 1) : [1, 2, 3].some(d => isDone(i - d)));
const nextLevel = () => { const i = LEVELS.findIndex((_, i) => isOpen(i) && !isDone(i)); return i < 0 ? 0 : i; };
const karat = n => `${nf.format(n)} ${n % 10 === 1 && n % 100 !== 11 ? 'карат' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'карата' : 'карат'}`;
const nf = new Intl.NumberFormat('ru-RU');

/* ---------- Сцена ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(ratio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2a922');
const camera = new THREE.PerspectiveCamera(28, 1, 1, 400);

// Отражения: маленькая студия со светящимися панелями
{
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  const wall = (c, k, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); s.add(m);
  };
  wall('#8d8a86', 0.55, 0, 0, 0, 40, 40, 40);
  wall('#f2a922', 0.6, 0, 0, -19, 38, 38, 1);
  wall('#fff6e6', 9, -9, 13, 15, 14, 5, 1);
  wall('#fff6e6', 5, 13, 4, 14, 3, 18, 1);
  wall('#cfeaff', 3, -17, -4, 8, 1, 14, 8);
  wall('#15282b', 1, 4, -18, 8, 26, 1, 12);
  const g = new THREE.PMREMGenerator(renderer);
  scene.environment = g.fromScene(s, 0.02).texture;
}
scene.add(new THREE.HemisphereLight('#fff8ea', '#c98a3a', 0.75));
const sun = new THREE.DirectionalLight('#fff3dd', 2.1);
sun.position.set(-16, 22, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 90 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
scene.add(sun);
const lamp = new THREE.PointLight('#fff0c8', 0, 9, 1.6);
scene.add(lamp);

/* ---------- Модели Sculta (GLB) ---------- */
const GLOSS = { enamel: 1, lacquer: 1, lacquer2: 1, pearl: 1, shell: 0.9, case: 0.55, chrome: 1.25, gem: 1.7, treasure: 1.35, silver: 1.3, steel: 1.15, copper: 1.2, gold: 1.35 };
const kit = {};
function readGLB(b64) {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), dv = new DataView(bytes.buffer);
  const n = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + n))), base = 28 + n;
  const read = i => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], at = base + (v.byteOffset || 0) + (a.byteOffset || 0);
    return new THREE.BufferAttribute(new T(bytes.buffer.slice(at, at + a.count * size * T.BYTES_PER_ELEMENT)), size);
  };
  const parts = [];
  for (const node of j.nodes) if (node.mesh !== undefined) for (const p of j.meshes[node.mesh].primitives) {
    const g = new THREE.BufferGeometry(), m = j.materials[p.material], q = m.pbrMetallicRoughness;
    g.setAttribute('position', read(p.attributes.POSITION));
    g.setAttribute('normal', read(p.attributes.NORMAL));
    g.setIndex(read(p.indices));
    g.rotateX(Math.PI / 2); // из Y вверх обратно в Z вверх
    const c = q.baseColorFactor || [1, 1, 1, 1];
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(c[0], c[1], c[2]), metalness: q.metallicFactor ?? 1, roughness: q.roughnessFactor ?? 1 });
    if (m.emissiveFactor) mat.emissive = new THREE.Color(...m.emissiveFactor);
    mat.envMapIntensity = GLOSS[m.name] ?? 0.8;
    parts.push({ name: node.name, kind: m.name, g, mat });
  }
  return parts;
}
for (const k in MODELS) kit[k] = readGLB(MODELS[k]);
const tintCache = {};
function tinted(part, color) {
  const key = part.kind + color;
  if (!tintCache[key]) { tintCache[key] = part.mat.clone(); tintCache[key].color.set(color); }
  return tintCache[key];
}
// Собирает модель; color красит только эмаль
function make(name, color) {
  const o = new THREE.Group();
  for (const p of kit[name]) {
    const m = new THREE.Mesh(p.g, color && p.kind === 'enamel' ? tinted(p, color) : p.mat);
    m.castShadow = m.receiveShadow = true; m.name = p.name;
    o.add(m);
  }
  return o;
}

// Камни: одна модель на огранку, материал свой у каждого камня
const stoneMat = COUNTRIES.map(c => c.stones.map(d => new THREE.MeshPhysicalMaterial({
  color: d.color, emissive: d.glow, metalness: 0.08, roughness: ['cab', 'pearl', 'band'].includes(d.cut) ? 0.16 : 0.04, envMapIntensity: 1.6,
  ...(d.iri && { iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 420] }) })));
function makeStone(ci, n) {
  const m = new THREE.Mesh(kit['cut_' + COUNTRIES[ci].stones[n].cut][0].g, stoneMat[ci][n]);
  m.castShadow = true; return m;
}
// Картинки для интерфейса снимаем с тех же моделей
const icons = {};
{
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1.08, 1.08, 1.08, -1.08, 0.1, 20), key = new THREE.DirectionalLight('#fff', 2.4);
  s.environment = scene.environment; key.position.set(-3, 4, 6); s.add(key, new THREE.HemisphereLight('#fff', '#c98a3a', 0.9));
  cam.position.z = 8;
  renderer.setPixelRatio(1); renderer.setSize(96, 96, false); renderer.setClearColor(0, 0);
  const snap = (id, o) => { o.rotation.x = -0.25; s.add(o); renderer.render(s, cam); icons[id] = renderer.domElement.toDataURL(); s.remove(o); };
  COUNTRIES.forEach((c, ci) => c.stones.forEach((_, n) => { const o = new THREE.Group(), m = makeStone(ci, n); m.scale.setScalar(1.7); o.add(m); snap(c.id + 's' + n, o); }));
  for (const q of RELICS) snap(q.id, make('relic_' + q.id));
  renderer.setPixelRatio(ratio);
}

/* ---------- Стол, корпус, плитка ---------- */
const table = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#f0a01c', roughness: 0.75, envMapIntensity: 0.25 }));
table.position.z = -1.95; table.receiveShadow = true; scene.add(table);
const frame3 = make('frame'), pipeMat = frame3.children.find(m => m.material.metalness === 1 && m.material.roughness > 0.19).material;
scene.add(frame3);
const net = make('net'); net.position.set(0, -15.9, 0); scene.add(net);
// Запасные детали рядом с корпусом
for (const [n, c, x, y, r] of [['gold', 0, 19.4, -15.4, -0.4], ['brick', '#f0709f', 22, -12.8, 0.9], ['ball', 0, 20.6, -10.6, 0], ['steel', 0, 18.4, -11.6, 0.3]]) {
  const o = make(n, c); o.position.set(x, y, n === 'ball' ? -1.5 : -1.95); o.rotation.z = r; o.scale.setScalar(1.15); scene.add(o);
}
// Символ страны и её камни на столе; цвета стола, плитки и труб
const decor = new THREE.Group(); scene.add(decor);
let country = -1;
const tableGoal = new THREE.Color();
function visit(ci) {
  if (ci === country) return;
  const c = COUNTRIES[ci], first = country < 0; country = ci;
  decor.clear();
  const l = make('land_' + c.id); l.position.set(-21.6, -7.6, -0.4); l.rotation.x = -1.0; l.scale.setScalar(0.94); decor.add(l);
  [[19.2, -3.4, 0.3], [22.2, -4.6, -0.4], [20.4, -6.6, 0.9]].forEach(([x, y, a], n) => {
    const m = makeStone(ci, n); m.scale.setScalar(2.1); m.position.set(x, y, -1.3); m.rotation.z = a; decor.add(m);
  });
  tableGoal.set(c.table); pipeMat.color.set(c.pipe);
  if (first) { table.material.color.copy(tableGoal); }
  document.documentElement.style.setProperty('--table', c.table);
}
const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), COL = new THREE.Color();
// Поле: фотография места под стеклом. По снимку от ударов расходятся волны, кадры уровней плавно сменяют друг друга
const WAVES = 7, FW = 27, FH = 33, FY = -0.7, blank = new THREE.DataTexture(new Uint8Array([30, 34, 40, 255]), 1, 1);
blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true;
const shot = { shotNow: { value: blank }, shotWas: { value: blank }, shotMix: { value: 1 }, waves: { value: Array.from({ length: WAVES }, () => new THREE.Vector4(0, 0, 9, 0)) } };
const floorMat = new THREE.MeshLambertMaterial();
floorMat.defines = { USE_UV: '' };
floorMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, shot);
  s.fragmentShader = `uniform sampler2D shotNow, shotWas; uniform float shotMix; uniform vec4 waves[${WAVES}];
` + s.fragmentShader.replace('#include <map_fragment>', `
    const vec2 size = vec2(${FW}.0, ${FH}.0);
    vec2 at = (vUv - 0.5) * size, bend = vec2(0.0); float glow = 0.0;
    for (int i = 0; i < ${WAVES}; i++) {
      vec2 to = at - waves[i].xy; float r = length(to), d = r - waves[i].z * 15.0;
      float h = waves[i].w * exp(-waves[i].z * 2.6 - d * d * 0.35);
      bend += to / max(r, 0.4) * d * h * 0.6; glow += h * (0.85 - d * 0.6);
    }
    vec2 uvw = clamp(vUv + bend / size, 0.0, 1.0);
    vec3 pic = mix(texture2D(shotWas, uvw).rgb, texture2D(shotNow, uvw).rgb, shotMix);
    // Мелкое зерно скрывает увеличение снимка, края чуть темнее
    pic *= 1.0 + (fract(sin(dot(floor(vUv * size * 40.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.09;
    vec2 edge = abs(vUv - 0.5) * 2.0;
    pic *= 1.0 - 0.32 * smoothstep(0.55, 1.05, max(edge.x, edge.y));
    diffuseColor.rgb = pic * 1.22 * max(0.0, 1.0 + glow);`);
};
const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), floorMat);
floor.position.set(0, FY, -0.66); floor.receiveShadow = true; scene.add(floor);
const loader = new THREE.TextureLoader(), prints = {};
let shown = -1;
const develop = i => prints[i] ??= new Promise((ok, no) => loader.load(PHOTOS[i].src, t => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); renderer.initTexture(t); ok(t);
}, undefined, no));
function lay(i) {
  if (i === shown) return;
  shown = i;
  develop(i).then(t => {
    if (shown !== i) return; // пока снимок загружался, выбрали другой уровень
    shot.shotWas.value = shot.shotNow.value; shot.shotNow.value = t; shot.shotMix.value = 0;
    // В памяти держим только соседние снимки
    for (const k in prints) if (Math.abs(k - i) > 1) { const old = prints[k]; delete prints[k]; old.then(o => o !== shot.shotWas.value && o.dispose()); }
    if (PHOTOS[i + 1]) develop(i + 1);
  }).catch(() => { delete prints[i]; if (shown === i) shown = -1; });
}
const waves = [];
const wave = (x, y, a = 1) => { if (!CALM) { waves.push({ x, y, a, t: 0 }); if (waves.length > WAVES) waves.shift(); } };
function drawFloor(dt) {
  table.material.color.lerp(tableGoal, 1 - Math.exp(-dt * 3));
  shot.shotMix.value = Math.min(1, shot.shotMix.value + dt * 1.4);
  for (const w of waves) w.t += dt;
  while (waves[0] && waves[0].t > 1.6) waves.shift();
  shot.waves.value.forEach((v, i) => { const w = waves[i]; if (w) v.set(w.x, w.y - FY, w.t, w.a); else v.set(0, 0, 9, 0); });
}

/* ---------- Осколки, след, выстрелы ---------- */
const SH = 360, shards = Array.from({ length: SH }, () => ({ life: 0 }));
const shardMesh = new THREE.InstancedMesh(kit.shard[0].g, kit.shard[0].mat, SH);
shardMesh.frustumCulled = false; shardMesh.castShadow = true; scene.add(shardMesh);
for (let i = 0; i < SH; i++) shardMesh.setColorAt(i, COL.set('#fff'));
let shardAt = 0;
function burst(x, y, color, n = 11, sx = 0.9) {
  if (CALM) n = 4;
  COL.set(color);
  for (let i = 0; i < n; i++) {
    const s = shards[shardAt];
    Object.assign(s, { x: x + rnd(-sx, sx), y: y + rnd(-0.35, 0.35), z: rnd(0, 0.6), vx: rnd(-6, 6), vy: rnd(-5, 7), vz: rnd(4, 14), a: rnd(0, 6), b: rnd(0, 6), w: rnd(-14, 14), life: rnd(0.5, 1), size: rnd(0.7, 1.6) });
    shardMesh.setColorAt(shardAt, COL);
    shardAt = (shardAt + 1) % SH;
  }
  shardMesh.instanceColor.needsUpdate = true;
}
const E3 = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function drawShards(dt) {
  shards.forEach((s, i) => {
    if (s.life <= 0) return shardMesh.setMatrixAt(i, ZERO);
    s.life -= dt; s.vz -= 34 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.a += s.w * dt; s.b += s.w * 0.7 * dt;
    if (s.z < -0.55) { s.z = -0.55; s.vz *= -0.4; s.vx *= 0.7; s.vy *= 0.7; }
    const k = s.size * clamp(s.life * 4, 0, 1);
    shardMesh.setMatrixAt(i, M.compose(V.set(s.x, s.y, s.z), Q.setFromEuler(E3.set(s.a, s.b, 0)), S1.set(k, k, k)));
  });
  shardMesh.instanceMatrix.needsUpdate = true;
}
const TR = 14, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(R, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff3c9', transparent: true, opacity: 0.16, depthWrite: false }), TR * 3);
trail.frustumCulled = false; scene.add(trail);
const boltGeo = new THREE.CapsuleGeometry(0.1, 0.9, 4, 10), boltMat = new THREE.MeshBasicMaterial({ color: '#fff1a8' });

/* ---------- Ракетка ---------- */
const paddle = new THREE.Group(), pMid = make('paddle_mid'), pR = make('paddle_cap'), pL = make('paddle_cap'), gR = make('gun'), gL = make('gun');
pL.rotation.z = Math.PI; // поворот вместо отражения, чтобы не выворачивать нормали
paddle.add(pMid, pR, pL, gR, gL); scene.add(paddle);
const glow = pMid.children.find(m => m.material.emissive.r + m.material.emissive.g > 0.5).material;
const pad = { x: 0, v: 0, w: 5, goal: 5, kick: 0 };
function drawPaddle() {
  const h = pad.w / 2 - 1;
  paddle.position.set(pad.x, PY - pad.kick * 0.3, -0.25);
  pMid.scale.x = h * 2; pR.position.x = h; pL.position.x = -h;
  const armed = G.power === 'L';
  gR.visible = gL.visible = armed;
  gR.position.set(h - 0.35, 0.35, 0.66); gL.position.set(-h + 0.35, 0.35, 0.66);
  glow.emissive.set(G.power ? CAPS[G.power].color : '#37e6cf'); glow.color.copy(glow.emissive);
}

/* ---------- Звук ---------- */
let ac = null, muted = false;
function tone(f, len = 0.08, type = 'triangle', vol = 0.12, to = f, delay = 0) {
  if (!ac || muted || G.demo) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
const tune = (notes, step = 0.1, type = 'triangle') => notes.forEach((f, i) => f && tone(f, step * 1.8, type, 0.11, f, i * step));
function wakeAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { ac = null; } }

/* ---------- Состояние ---------- */
const G = { state: 'title', demo: true, level: 0, score: 0, lives: 3, best: 0, nextLife: 20000, slots: [], relic: null, relicGot: false, net: 0, won: 0, power: null, t: 0, dry: 0, foe: 12, shake: 0 };
try { G.best = +localStorage.getItem('arkanoid.best') || 0; } catch {}
let grid = [], bricks = [], balls = [], drops = [], bolts = [], foes = [], loot = [];
const keys = {};

const drop3 = list => { list.forEach(o => scene.remove(o.mesh)); list.length = 0; };
function clearField() { [balls, drops, bolts, foes, loot].forEach(drop3); }
function setPower(p) {
  if (G.power === 'C' && p !== 'C') balls.forEach(b => b.stuck && G.state === 'play' && launch(b));
  G.power = p; pad.goal = (p === 'E' ? 7.6 : 5) * (1 + up('width') * 0.1); hud();
}
function loadLevel(i, saved, treasure) {
  drop3(bricks); clearField();
  G.level = i; G.dry = 0; G.foe = 12; G.won = 0; G.net = up('net');
  visit(LEVELS[i].country); lay(i);
  grid = LEVELS[i].map.map(() => Array(COLS).fill(null));
  LEVELS[i].map.forEach((row, r) => [...row].forEach((ch, c) => {
    const def = BRICKS[ch], hp = saved ? saved[r * COLS + c] : ch === 'S' ? (i < 12 ? 2 : 3) : 1;
    if (!def || !hp) return;
    const mesh = make(def.model || 'brick', def.color), x = (c - 6) * 2, y = ROW0 - r;
    mesh.position.set(x, y, -0.5); scene.add(mesh);
    const b = { r, c, x, y, ch, def, hp, solid: ch === 'X', mesh, hit: 0, drop: CALM ? 1 : -r * 0.05 - c * 0.018 };
    grid[r][c] = b; bricks.push(b);
  }));
  hideTreasure(saved && treasure);
}
const plain = b => !b.def.model && b.gem === undefined;
const pick = list => list[Math.floor(Math.random() * list.length)];
function hideTreasure(old) {
  G.slots = []; G.relic = null; G.relicGot = false;
  if (old) {
    G.slots = old.slots; G.relicGot = old.relicGot;
    old.gems.forEach(([r, c, n]) => at(r, c) && setGem(at(r, c), n));
    G.relic = old.relic ? at(...old.relic) : null;
    return;
  }
  for (let n = 0; n < 5 + LEVELS[G.level].n + up('digger'); n++) {
    const b = pick(bricks.filter(plain)); if (!b) break;
    const x = Math.random();
    G.slots.push({ k: x < 0.52 ? 0 : x < 0.83 ? 1 : 2, got: null });
    setGem(b, n);
  }
  hideRelic();
}
function setGem(b, n) {
  b.gem = n;
  const o = make('setting'), g = makeStone(country, G.slots[n].k);
  o.position.z = 0.74; g.position.z = 0.96; g.scale.setScalar(0.86); b.mesh.add(o, g);
}
// Реликвия прячется в обычном блоке без камня. Возвращает false, если прятать уже негде
function hideRelic() { return !!(G.relic = pick(bricks.filter(plain)) || null); }
function addBall(x, y, vx, vy, stuck) {
  const mesh = make('ball'); scene.add(mesh);
  const b = { x, y, vx, vy, mesh, stuck: !!stuck, off: 0, hold: 0, past: [] };
  balls.push(b); return b;
}
const baseSpeed = () => 15 + G.level * 0.18, topSpeed = () => 22.5 + G.level * 0.12;
function serve() {
  clearTimeout(toastT);
  clearField(); setPower(null); pad.x = 0; pad.v = 0; pad.w = pad.goal;
  G.speed = baseSpeed();
  const b = addBall(0, PY + 1, 0, 0, true); b.off = 0.5;
  G.state = 'ready'; G.t = 0;
  if (!G.demo) say(LEVELS[G.level].name, `${COUNTRIES[country].name}. ${TOUCH ? 'Коснитесь экрана' : 'Пробел, чтобы запустить мяч'}`);
}
function aim(b, off) {
  const a = clamp(off / (pad.w / 2 + R), -1, 1) * 1.08;
  b.vx = Math.sin(a) * G.speed; b.vy = Math.cos(a) * G.speed;
}
function launch(b) { b.stuck = false; aim(b, b.off); tone(420, 0.1, 'triangle', 0.12, 640); }
// Новая экспедиция с выбранного уровня
function newGame(i = nextLevel()) {
  Object.assign(G, { demo: false, score: 0, lives: 3 + up('life'), nextLife: 20000 });
  enter(i);
}
function enter(i) {
  paddle.visible = true; hidePanel(); loadLevel(i); serve(); hud();
  const s = COUNTRIES[country].scale; tune([0, 2, 4, 2, 5, 4].map(n => 392 * 2 ** (((s[n % s.length]) + 12 * Math.floor(n / s.length)) / 12)), 0.11);
}
function points(n) {
  if (G.demo) return;
  G.score += n;
  if (G.score >= G.nextLife) { G.nextLife += 60000; G.lives++; tune([784, 988, 1175], 0.07); }
  if (G.score > G.best) { G.best = G.score; try { localStorage.setItem('arkanoid.best', G.best); } catch {} }
  hud();
}

/* ---------- Правила ---------- */
function hitBrick(b, laser) {
  wave(b.x, b.y, 0.9); b.hit = 1;
  if (b.solid) { G.dry += 0.25; return tone(1500, 0.12, 'sine', 0.06, 1300); }
  G.dry = 0;
  if (--b.hp > 0) return tone(1050, 0.1, 'sine', 0.09, 900);
  grid[b.r][b.c] = null; bricks.splice(bricks.indexOf(b), 1); scene.remove(b.mesh);
  burst(b.x, b.y, b.def.color);
  // Высота ноты зависит от ряда, лад от страны
  { const s = COUNTRIES[country].scale, n = LEVELS[G.level].map.length - 1 - b.r; tone(294 * 2 ** ((s[n % s.length] + 12 * Math.floor(n / s.length)) / 12), 0.16, 'triangle', 0.14); }
  if (b.gem !== undefined) dropLoot(b, b.gem);
  if (b === G.relic) { G.relic = null; dropLoot(b); tune([659, 831, 988, 1319], 0.08, 'sine'); }
  else if (G.relic && Math.max(Math.abs(G.relic.r - b.r), Math.abs(G.relic.c - b.c)) <= 2 + up('compass')) hint(G.relic);
  points(b.ch === 'S' ? 50 * (G.level + 1) : b.def.pts);
  if (!laser) G.speed = Math.min(G.speed + 0.1, topSpeed());
  if (b.ch !== 'S' && !drops.length && balls.length === 1 && Math.random() < 0.2) dropCap(b.x, b.y);
  if (!bricks.some(q => !q.solid)) levelDone();
}
// «Горячо»: блок с реликвией вздрагивает и искрит, когда рядом разбили соседа
function hint(b) { b.hit = 1.6; burst(b.x, b.y, '#fff0a0', 7, 0.7); tone(1760, 0.25, 'sine', 0.05, 2300, 0.08); }
function dropLoot(b, slot) {
  const relic = slot === undefined, mesh = relic ? make('relic_' + RELICS[G.level].id) : makeStone(country, G.slots[slot].k); mesh.scale.setScalar(relic ? 1.35 : 1.5); scene.add(mesh);
  loot.push({ x: clamp(b.x, -11.8, 11.8), y: b.y, vy: 5, relic, slot, mesh, t: rnd(0, 6) });
  if (relic) { burst(b.x, b.y, '#ffd34d', 24, 1); wave(b.x, b.y, 2); toast(RELICS[G.level].name, 'Реликвия! Ловите её'); }
}
function grab(l) {
  scene.remove(l.mesh); loot.splice(loot.indexOf(l), 1);
  const c = COUNTRIES[country];
  if (l.relic) {
    const id = RELICS[G.level].id, fresh = !hero.relics.includes(id);
    G.relicGot = true; points(5000); burst(l.x, l.y, '#ffd34d', 24, 1); wave(l.x, PY, 2);
    if (!G.demo && fresh) hero.relics.push(id);
    earn(fresh ? RELIC_K : RELIC_AGAIN);
    toast(RELICS[G.level].name, `Реликвия найдена, плюс ${karat(fresh ? RELIC_K : RELIC_AGAIN)}`); tune([523, 659, 784, 1047, 1319], 0.08);
  } else {
    const s = G.slots[l.slot], g = c.stones[s.k], id = c.id + s.k; s.got = true;
    if (!G.demo) hero.stones[id] = (hero.stones[id] || 0) + 1;
    points(g.k * 400); earn(g.k); burst(l.x, l.y, g.color, 12, 0.6); wave(l.x, PY, 1); tune([988, 1319, 1568], 0.05, 'sine');
  }
  // Полная коллекция страны: три реликвии и все три камня
  if (!G.demo && !hero.sets.includes(c.id) && c.relics.every((_, n) => hero.relics.includes(c.id + (n + 1))) && c.stones.every((_, n) => hero.stones[c.id + n])) {
    hero.sets.push(c.id); earn(SET_K); toast(`${c.name}: коллекция собрана`, `Плюс ${karat(SET_K)}`); tune([784, 988, 1175, 1568, 1976], 0.09);
  }
  hud();
}
function earn(n) { if (!G.demo) { hero.k += n; G.won += n; keep(); } }
function missLoot(l) {
  scene.remove(l.mesh); loot.splice(loot.indexOf(l), 1);
  if (!l.relic) G.slots[l.slot].got = false;
  else if (hideRelic()) toast('Упущена', 'Реликвия спряталась в другом блоке');
  tone(220, 0.25, 'sine', 0.08, 110); hud();
}
function dropCap(x, y, forced) {
  let k = forced;
  if (!k) {
    const pool = Object.keys(CAPS).filter(c => c !== G.power);
    let s = Math.random() * pool.reduce((a, c) => a + CAPS[c].w, 0);
    k = pool.find(c => (s -= CAPS[c].w) < 0) || 'S';
  }
  const mesh = make('cap_' + k, CAPS[k].color); mesh.scale.setScalar(1.15); scene.add(mesh);
  drops.push({ x: clamp(x, -11.8, 11.8), y, k, mesh, t: 0 });
}
function take(k) {
  points(1000); wave(pad.x, PY, 1.4); tune([523, 659, 880], 0.06);
  if (k === 'P') { if (!G.demo) G.lives++; return hud(); }
  setPower(k === 'D' || k === 'S' ? null : k);
  if (k === 'S') G.speed = Math.max(12.5, G.speed * 0.62);
  if (k === 'D') {
    const b = balls[0]; if (!b) return;
    if (b.stuck) launch(b);
    for (const s of [-0.35, 0.35]) {
      const a = Math.atan2(b.vx, b.vy) + s;
      addBall(b.x, b.y, Math.sin(a) * G.speed, Math.cos(a) * G.speed);
    }
  }
}
function killFoe(f) {
  burst(f.x, f.y, '#fbb81f', 16, 0.5); wave(f.x, f.y, 1); scene.remove(f.mesh); foes.splice(foes.indexOf(f), 1);
  points(100); tone(700, 0.2, 'square', 0.05, 180);
}
function fire() {
  if (bolts.length > 6) return;
  for (const s of [-1, 1]) {
    const mesh = new THREE.Mesh(boltGeo, boltMat); scene.add(mesh);
    bolts.push({ x: pad.x + s * (pad.w / 2 - 1.35), y: PY + 1, mesh });
  }
  pad.kick = 1; tone(1300, 0.12, 'sawtooth', 0.045, 300);
}
function lose() {
  setPower(null); drop3(drops); drop3(bolts); drop3(foes); [...loot].forEach(missLoot);
  burst(pad.x, PY, '#e8402c', 26, 2); wave(pad.x, PY, 2.2); G.shake = CALM ? 0 : 1;
  tone(320, 0.7, 'sawtooth', 0.09, 50);
  G.state = 'dying'; G.t = 0; paddle.visible = false;
  if (!G.demo) G.lives--;
  hud();
}
function levelDone() {
  G.state = 'clear'; G.t = 0; drop3(drops); drop3(bolts); drop3(foes);
  [...loot].forEach(grab); // последнее, что падало, достаётся игроку
  clearTimeout(toastT);
  if (!G.demo) { if (!isDone(G.level)) hero.done.push(G.level); keep(); say('Уровень пройден', ''); }
  for (let i = 0; i < 4; i++) wave(rnd(-9, 9), rnd(-8, 10), 1.5);
  tune([523, 659, 784, 1047, 784, 1047], 0.09);
}

/* ---------- Физика, шаг 1/240 с ---------- */
function step(dt) {
  G.t += dt;
  pad.w += (pad.goal - pad.w) * (1 - Math.exp(-dt * 12));
  if (G.state === 'dying') {
    if (G.t > 1.1) {
      paddle.visible = true;
      if (G.demo) { loadLevel(G.level); serve(); }
      else if (G.lives > 0) serve(); else over();
    }
    return;
  }
  if (G.state === 'clear') {
    if (G.t > 1.5) {
      if (G.demo) { loadLevel((G.level + 1) % LEVELS.length); serve(); }
      else results();
    }
    return;
  }
  if (G.state !== 'play' && G.state !== 'ready') return;

  let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (G.demo) {
    const low = balls.reduce((a, b) => (!a || b.y < a.y ? b : a), null);
    const d = low ? low.x + Math.sin(G.t * 1.7) * 1.4 - pad.x : 0;
    dir = clamp(d * 1.5, -1, 1);
    if (G.state === 'ready' && G.t > 1.2) press();
    if (G.power === 'C') balls.forEach(b => b.stuck && b.hold > 0.4 && launch(b));
  }
  if (touchX !== null) pad.v = clamp((touchX - pad.x) * 18, -60, 60);
  else {
    // Быстрый разгон и ещё более быстрая остановка: короткое нажатие двигает чуть-чуть
    const f = 1 + up('speed') * 0.12, goal = dir * 27 * f, rate = (dir && Math.sign(dir) === Math.sign(pad.v || dir) ? 210 : 420) * f;
    pad.v += clamp(goal - pad.v, -rate * dt, rate * dt);
  }
  const lim = W - pad.w / 2;
  pad.x += pad.v * dt;
  if (Math.abs(pad.x) > lim) { pad.x = clamp(pad.x, -lim, lim); pad.v = 0; }

  for (const b of [...balls]) moveBall(b, dt);
  if (G.state === 'clear') return;
  if (G.state === 'play') {
    G.speed = Math.min(G.speed + dt * 0.05, topSpeed());
    G.dry += dt;
    if (!balls.length) return lose();
    G.foe -= dt;
    if (G.foe < 0 && foes.length < 2) {
      G.foe = rnd(11, 18);
      const kind = Math.random() < 0.5 ? 1 : 2, mesh = make(`foe_${COUNTRIES[country].id}${kind}`), x = Math.random() < 0.5 ? -7 : 7; scene.add(mesh);
      foes.push({ x, y: TOP + 0.3, x0: x, t: 0, mesh, big: kind === 2 });
    }
  }
  for (const d of [...drops]) {
    d.y -= 6.2 * dt; d.t += dt;
    if (d.y < PY + 1 && d.y > PY - 0.8 && Math.abs(d.x - pad.x) < pad.w / 2 + 0.8) { scene.remove(d.mesh); drops.splice(drops.indexOf(d), 1); take(d.k); }
    else if (d.y < LOST) { scene.remove(d.mesh); drops.splice(drops.indexOf(d), 1); }
  }
  for (const l of [...loot]) {
    // Сначала подскакивает, потом падает с постоянной скоростью
    l.vy = Math.max(l.vy - 16 * dt, l.relic ? -4.2 : -5.4); l.y = Math.min(l.y + l.vy * dt, TOP - 0.8); l.t += dt;
    const pull = [0, 4, 6.5, 9][up('magnet')], gap = pad.x - l.x;
    if (l.y < 3 && l.y > PY - 1 && Math.abs(gap) < pull + pad.w / 2) l.x += clamp(gap, -pull * dt, pull * dt);
    if (l.y < PY + 1 && l.y > PY - 0.8 && Math.abs(l.x - pad.x) < pad.w / 2 + 0.7) grab(l);
    else if (l.y < LOST) missLoot(l);
  }
  for (const l of [...bolts]) {
    l.y += 34 * dt;
    const b = brickAt(l.x, l.y + 0.5), f = foes.find(f => Math.hypot(f.x - l.x, f.y - l.y) < 1.2);
    if (b || f || l.y > TOP) {
      scene.remove(l.mesh); bolts.splice(bolts.indexOf(l), 1);
      if (f) killFoe(f); else if (b) hitBrick(b, true);
      if (G.state === 'clear') return;
    }
  }
  for (const f of [...foes]) {
    f.t += dt; f.y -= 2.3 * dt; f.x = clamp(f.x0 + Math.sin(f.t * 1.1) * 4.6, -12, 12);
    if (Math.abs(f.y - PY) < 1 && Math.abs(f.x - pad.x) < pad.w / 2 + 0.7) killFoe(f);
    else if (f.y < LOST) { scene.remove(f.mesh); foes.splice(foes.indexOf(f), 1); }
  }
}
function cell(x, y) { return [Math.round(ROW0 - y), Math.round(x / 2) + 6]; }
const at = (r, c) => (grid[r] && grid[r][c]) || null;
function brickAt(x, y) { const [r, c] = cell(x, y); return at(r, c); }

function moveBall(b, dt) {
  if (b.stuck) {
    b.off = clamp(b.off, -pad.w / 2, pad.w / 2);
    b.x = pad.x + b.off; b.y = PY + 0.5 + R; b.hold += dt;
    if (G.state === 'play' && b.hold > 3.5) launch(b);
    return;
  }
  // Держим скорость ровной и не даём мячу летать почти горизонтально
  let l = Math.hypot(b.vx, b.vy) || 1; b.vx *= G.speed / l; b.vy *= G.speed / l;
  const min = G.speed * 0.2;
  if (Math.abs(b.vy) < min) { b.vy = b.vy < 0 ? -min : min; b.vx = Math.sign(b.vx || 1) * Math.sqrt(G.speed ** 2 - min ** 2); }
  // Мяч долго не задевает целей: чуть меняем угол, чтобы не застрял
  if (G.dry > 14) { G.dry = 7; const a = Math.atan2(b.vx, b.vy) + (Math.random() < 0.5 ? -0.3 : 0.3); b.vx = Math.sin(a) * G.speed; b.vy = Math.cos(a) * G.speed; }
  b.x += b.vx * dt; b.y += b.vy * dt;

  if (Math.abs(b.x) > W - R) { b.x = Math.sign(b.x) * (W - R); b.vx = -Math.sign(b.x) * Math.abs(b.vx); wave(b.x, b.y, 0.45); tone(240, 0.05, 'triangle', 0.07); }
  if (b.y > TOP - R) { b.y = TOP - R; b.vy = -Math.abs(b.vy); wave(b.x, b.y, 0.45); tone(240, 0.05, 'triangle', 0.07); }

  // Ракетка
  if (b.vy < 0 && b.y < PY + 0.5 + R && b.y > PY - 0.4 && Math.abs(b.x - pad.x) < pad.w / 2 + R * 0.8) {
    b.y = PY + 0.5 + R; pad.kick = 1; wave(b.x, PY, 0.8);
    if (G.power === 'C') { b.stuck = true; b.hold = 0; b.off = b.x - pad.x; tone(200, 0.1, 'sine', 0.12, 150); }
    else { aim(b, b.x - pad.x); tone(300, 0.07, 'triangle', 0.14, 380); }
  }
  if (G.net > 0 && b.vy < 0 && b.y < -15.4 && balls.length === 1) {
    G.net--; b.y = -15.4; b.vy = Math.abs(b.vy); burst(b.x, b.y, '#8ff5e4', 18, 2); wave(b.x, b.y, 1.6); tone(180, 0.3, 'sine', 0.15, 520);
  }
  if (b.y < LOST) { scene.remove(b.mesh); balls.splice(balls.indexOf(b), 1); return; }

  // Блоки: самый глубоко задетый сосед; внутренние швы между блоками не считаются гранями
  const [r0, c0] = cell(b.x, b.y);
  let best = null, deep = 0;
  for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
    const q = at(r, c); if (!q) continue;
    const dx = b.x - clamp(b.x, q.x - 1, q.x + 1), dy = b.y - clamp(b.y, q.y - 0.5, q.y + 0.5), d = R - Math.hypot(dx, dy);
    if (d > deep) { deep = d; best = { q, dx, dy }; }
  }
  if (best) {
    const { q } = best; let { dx, dy } = best;
    if (!dx && !dy) { dx = -b.vx * 1e-3; dy = -b.vy * 1e-3; }
    const sx = Math.sign(dx), sy = Math.sign(dy);
    let side = Math.abs(dx) > Math.abs(dy);
    if (side && at(q.r, q.c + sx) && sy) side = false;
    else if (!side && at(q.r - sy, q.c) && sx) side = true;
    if (side) { if (b.vx * sx < 0) b.vx = -b.vx; b.x = q.x + sx * (1 + R + 0.001); }
    else { if (b.vy * sy < 0) b.vy = -b.vy; b.y = q.y + sy * (0.5 + R + 0.001); }
    hitBrick(q);
    if (G.state === 'clear') return;
  }
  const f = foes.find(f => Math.hypot(f.x - b.x, f.y - b.y) < 1.05 + R);
  if (f) {
    const a = Math.atan2(b.x - f.x, b.y - f.y); b.vx = Math.sin(a) * G.speed; b.vy = Math.cos(a) * G.speed;
    killFoe(f);
  }
}

/* ---------- Интерфейс ---------- */
const img = (id, name, cls = '') => `<img class="${cls}" src="${icons[id]}" alt="${name}" title="${name}">`;
function hud() {
  const c = COUNTRIES[country];
  $('score').textContent = nf.format(G.demo ? 0 : G.score); $('best').textContent = nf.format(G.best); $('karat').textContent = nf.format(hero.k);
  $('where').textContent = c.name; $('level').textContent = `${LEVELS[G.level].n + 1}/3`;
  $('lives').innerHTML = '<i></i>'.repeat(Math.min(G.lives, 8)); $('lives').setAttribute('aria-label', 'Жизней: ' + G.lives);
  const p = !G.demo && G.power;
  $('bonus').innerHTML = p ? `<b style="background:${CAPS[p].color}">${p}</b><br>${CAPS[p].name}` : '';
  $('loot').innerHTML = lootRow();
}
// Камни уровня по порядку: тень, пойман или упущен; последней стоит реликвия
function lootRow() {
  const c = COUNTRIES[country];
  return G.slots.map(s => img(c.id + 's' + s.k, c.stones[s.k].name, s.got ? 'got' : s.got === false ? 'lost' : '')).join('') + img(RELICS[G.level].id, RELICS[G.level].name, G.relicGot ? 'got' : '');
}
function say(h, p) { const s = $('say'); s.children[0].textContent = h; s.children[1].textContent = p; s.classList.add('on'); }
const hush = () => $('say').classList.remove('on');
let toastT = 0;
function toast(h, p) {
  if (G.demo || G.state !== 'play') return;
  say(h, p); clearTimeout(toastT); toastT = setTimeout(hush, 1700);
}

/* Экраны. Каждый рисуется в одну карточку; кнопки: [подпись, действие, второстепенная] */
let shownAt = 0, acts = [], screen = null;
function show(fn, title, html, buttons, wide) {
  clearTimeout(toastT); hush(); screen = fn; acts = buttons.map(b => b[1]);
  $('ptitle').textContent = title; $('pbody').innerHTML = html;
  $('pbtns').innerHTML = buttons.map(([t, , alt], i) => `<button data-act="${i}" class="${alt ? 'alt' : ''}">${t}</button>`).join('');
  $('card').classList.toggle('wide', !!wide); $('panel').hidden = false; $('panel').scrollTop = 0; shownAt = performance.now();
  $('pbtns').firstElementChild.focus({ preventScroll: true });
}
$('card').addEventListener('click', e => {
  const b = e.target.closest('button');
  // Полсекунды защиты: пробел, нажатый в игре, не должен сразу закрыть новый экран
  if (!b || b.disabled || performance.now() - shownAt < 450) return;
  wakeAudio();
  if (b.dataset.act) acts[b.dataset.act]();
  else if (b.dataset.level) newGame(+b.dataset.level);
  else if (b.dataset.buy) buy(b.dataset.buy);
});
function hidePanel() { $('panel').hidden = true; document.activeElement?.blur?.(); window.focus(); }
const HELP = `<div class="keys"><span><kbd>←</kbd> <kbd>→</kbd></span><div>двигать ракетку (или A и D)</div><span><kbd>Пробел</kbd></span><div>запустить мяч, стрелять лазером</div><span><kbd>P</kbd> <kbd>M</kbd></span><div>пауза и звук</div></div>
  <div class="caps">${Object.entries(CAPS).map(([k, c]) => `<div><b style="background:${c.color}">${k}</b>${c.name}</div>`).join('')}</div>`;
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
const credit = p => `<p class="shot">На поле: ${p.place}. Фото: <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.author)}</a>, <a href="${p.licenseUrl}" target="_blank" rel="noopener">${p.license}</a>, обработано.</p>`;
const links = back => [['Карта мира', () => world(back), 1], ['Мастерская', () => shop(back), 1]];
function title() {
  const i = nextLevel();
  show(title, 'Арканоид', '<p>Охота за сокровищами в десяти странах. Ловите самоцветы, вставленные в блоки, и ищите спрятанную реликвию: если разбить блок рядом с ней, она заискрит.</p>' + HELP,
    [[hero.done.length ? `Дальше: ${COUNTRIES[LEVELS[i].country].name}` : 'Играть', () => newGame()], ...links(title)]);
}
function results() {
  G.state = 'result'; const last = G.level + 1 === LEVELS.length, n = G.slots.filter(s => s.got).length;
  show(results, 'Уровень пройден', `<div class="haul">${lootRow()}</div><p>Камней поймано: ${n} из ${G.slots.length}. ${RELICS[G.level].name}: ${G.relicGot ? 'у вас' : 'не найдена, за ней можно вернуться через карту'}.</p><p><b>Заработано ${karat(G.won)}</b>, всего ${nf.format(hero.k)}.</p>`,
    [last ? ['Начать новую экспедицию', () => newGame()] : [`Дальше: ${LEVELS[G.level + 1].name}`, () => { if (LEVELS[G.level + 1].n === 0) G.lives++; enter(G.level + 1); }], ...links(results)]);
}
function over() {
  G.state = 'over'; clearField(); const i = G.level;
  show(over, 'Экспедиция окончена', `<p>${COUNTRIES[country].name}, «${LEVELS[i].name}». Счёт ${nf.format(G.score)}.${G.score && G.score >= G.best ? ' Это новый рекорд!' : ''}</p><p>Собранные сокровища остаются у вас: ${karat(hero.k)}.</p>`,
    [['Ещё раз', () => newGame(i)], ...links(over)]);
  tune([392, 349, 311, 262], 0.18);
}
function world(back) {
  show(() => world(back), 'Карта мира', `<p>Реликвии: ${hero.relics.length} из ${RELICS.length}. Коллекции: ${hero.sets.length} из ${COUNTRIES.length}. За три реликвии и три камня страны: ${karat(SET_K)}.</p>
    <div class="world">${COUNTRIES.map((c, ci) => `<section class="${isOpen(ci * 3) ? '' : 'shut'}" style="background:${c.table}"><h3>${c.name}${hero.sets.includes(c.id) ? ' ★' : ''}</h3>
      <div class="shelf">${c.relics.map((q, n) => { const has = hero.relics.includes(c.id + (n + 1)); return img(c.id + (n + 1), has ? q : 'Не найдена', has ? 'got' : ''); }).join('')}</div>
      <div class="gems">${c.stones.map((d, n) => { const k = hero.stones[c.id + n] || 0; return `<span>${img(c.id + 's' + n, d.name, k ? 'got' : '')}${d.name}${k ? ` ×${k}` : ''}</span>`; }).join('')}</div>
      <div class="lv">${c.levels.map((l, n) => { const i = ci * 3 + n; return `<button data-level="${i}" title="${l.name}" aria-label="${c.name}, уровень ${n + 1}: ${l.name}" ${isOpen(i) ? '' : 'disabled'}>${n + 1}${isDone(i) ? ' ✓' : ''}</button>`; }).join('')}</div></section>`).join('')}</div>`,
    [['Назад', back]], true);
}
function shop(back) {
  show(() => shop(back), 'Мастерская', `<p>У вас <b>${karat(hero.k)}</b>. Траты не убирают камни и реликвии из коллекции.</p>
    <div class="shop">${UPGRADES.map(u => { const l = up(u.id), c = u.cost[l]; return `<div><div><h3>${u.name}</h3>${u.text}<div class="pips">${u.cost.map((_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>
      <button data-buy="${u.id}" ${c === undefined || c > hero.k ? 'disabled' : ''}>${c === undefined ? 'Куплено' : karat(c)}</button></div>`; }).join('')}</div>`, [['Назад', back]], true);
}
function buy(id) {
  const c = UPGRADES.find(u => u.id === id).cost[up(id)];
  if (c === undefined || c > hero.k) return;
  hero.k -= c; hero.up[id] = up(id) + 1; keep();
  if (id === 'net') G.net++;
  if (id === 'life' && !G.demo) G.lives++;
  setPower(G.power); tune([523, 784, 1047], 0.07);
  const y = $('panel').scrollTop; screen(); $('panel').scrollTop = y; shownAt = 0;
  (document.querySelector(`[data-buy="${id}"]:not(:disabled)`) || $('pbtns').firstElementChild).focus({ preventScroll: true });
}
let before = 'play';
function pause() {
  if (G.demo || !['play', 'ready', 'dying', 'clear'].includes(G.state)) return;
  before = G.state; G.state = 'pause'; release(); paused();
}
function paused() {
  show(paused, 'Пауза', `<p>${COUNTRIES[country].name}, «${LEVELS[G.level].name}». Счёт ${nf.format(G.score)}.</p>` + HELP + credit(PHOTOS[G.level]), [['Продолжить', resume], ...links(paused)]);
}
function resume() {
  G.state = before; hidePanel();
  if (before === 'ready') say(LEVELS[G.level].name, TOUCH ? 'Коснитесь экрана' : 'Пробел, чтобы запустить мяч');
}
function press() {
  if (G.state === 'ready') { G.state = 'play'; hush(); balls.forEach(b => b.stuck && launch(b)); }
  else if (G.state === 'play') {
    if (balls.some(b => b.stuck)) balls.forEach(b => b.stuck && launch(b));
    else if (G.power === 'L') fire();
  }
}

/* ---------- Управление ---------- */
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const release = () => { keys.left = keys.right = false; };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const open = !$('panel').hidden;
  if (e.code === 'KeyM') { muted = !muted; $('snd').textContent = muted ? 'звук выключен' : 'звук'; return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { if (e.repeat) return; wakeAudio(); G.state === 'pause' ? resume() : pause(); return; }
  if (open) {
    // Стрелки ходят по кнопкам, пробел и Enter нажимают выбранную
    const all = [...document.querySelectorAll('#card button:not(:disabled)')], cur = document.activeElement?.closest?.('#card button');
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    if (!cur && (d || e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); all.at(-1)?.focus(); }
    else if (d) {
      e.preventDefault();
      const mid = b => { const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, [x, y] = mid(cur);
      let best = null, low = Infinity;
      for (const b of all) {
        const [bx, by] = mid(b), f = (bx - x) * d[0] + (by - y) * d[1], side = Math.abs((bx - x) * d[1]) + Math.abs((by - y) * d[0]);
        if (b !== cur && f > 4 && f + side * 2.5 < low) { low = f + side * 2.5; best = b; }
      }
      best?.focus(); best?.scrollIntoView({ block: 'nearest' });
    } else if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault();
    return;
  }
  if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
  if (['Space', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.code)) { e.preventDefault(); if (!e.repeat && (e.code === 'Space' || e.code === 'ArrowUp')) press(); }
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { release(); pause(); });
document.addEventListener('visibilitychange', () => document.hidden && pause());
// На телефоне: вести пальцем, касание запускает мяч и стреляет
let touchX = null;
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), P2 = new THREE.Vector2();
const fieldX = e => { ray.setFromCamera(P2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); return ray.ray.intersectPlane(plane, V)?.x ?? null; };
$('view').addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { touchX = fieldX(e); press(); } });
addEventListener('pointermove', e => { if (touchX !== null && e.pointerType !== 'mouse') touchX = fieldX(e); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { touchX = null; });

/* ---------- Камера и кадр ---------- */
const eye = new THREE.Vector3();
function layout() {
  const w = innerWidth, h = innerHeight, narrow = w < h * 1.42;
  document.body.classList.toggle('narrow', narrow);
  const L = narrow ? 8 : 226, T = narrow ? 98 : 14, bw = Math.max(120, w - L * 2), bh = Math.max(120, h - T - 14);
  renderer.setSize(w, h, false);
  camera.aspect = bw / bh;
  camera.setViewOffset(bw, bh, -L, -T, w, h);
  // Ближайшее расстояние, с которого корпус целиком влезает в отведённое окно
  const tilt = narrow ? 0.18 : 0.4, tan = Math.tan(camera.fov * Math.PI / 360), s = Math.sin(tilt), c = Math.cos(tilt), cy = -0.4;
  let lo = 30, hi = 300;
  for (let i = 0; i < 24; i++) {
    const d = (lo + hi) / 2;
    const ok = [[-17.4, -0.7], [17.2, 0]].every(([y, z]) => {
      const py = y - cy, up = py * c + z * s, dep = d + py * s - z * c;
      return Math.abs(up) < dep * tan && 15.6 < dep * tan * camera.aspect;
    });
    ok ? hi = d : lo = d;
  }
  eye.set(0, cy - hi * s, hi * c);
  camera.position.copy(eye); camera.lookAt(0, cy, 0);
}
addEventListener('resize', layout); layout();

let last = 0, bank = 0, slow = 0, frames = 0;
function draw(dt) {
  drawFloor(dt); drawShards(dt);
  pad.kick *= Math.exp(-dt * 14); drawPaddle();
  for (const b of bricks) {
    if (b.drop < 1) b.drop = Math.min(1, b.drop + dt * 1.9);
    const k = clamp(b.drop, 0, 1), e = 1 - (1 - k) ** 3;
    b.hit *= Math.exp(-dt * 9);
    b.mesh.visible = k > 0; b.mesh.position.z = -0.5 + (1 - e) * 14 - b.hit * 0.28;
    b.mesh.rotation.x = (1 - e) * 2 + b.hit * 0.12;
  }
  let n = 0;
  for (const b of balls) {
    b.mesh.position.set(b.x, b.y, 0.05);
    if (!b.stuck) b.past.unshift([b.x, b.y]); else b.past.length = 0;
    b.past.length = Math.min(b.past.length, TR);
    if (n < TR * 3) b.past.forEach(([x, y], i) => { const k = 0.95 * (1 - i / TR); trail.setMatrixAt(n++, M.makeScale(k, k, k).setPosition(x, y, 0)); });
  }
  trail.count = CALM ? 0 : n; trail.instanceMatrix.needsUpdate = true;
  lamp.intensity = balls[0] ? 26 : 0; if (balls[0]) lamp.position.set(balls[0].x, balls[0].y, 1.6);
  // Покачивание вместо полного оборота, чтобы буква всегда читалась
  for (const d of drops) { d.mesh.position.set(d.x, d.y, 0.35); d.mesh.rotation.set(Math.sin(d.t * 5) * 0.45, 0, 0); }
  for (const l of loot) { l.mesh.position.set(l.x, l.y, 0.9); l.mesh.rotation.set(Math.sin(l.t * 2.3) * 0.5, Math.sin(l.t * 3.1) * 0.7, l.relic ? 0 : l.t); }
  // Камни в блоках переливаются
  if (!CALM) stoneMat[country].forEach((m, i) => { m.envMapIntensity = 1.6 + Math.sin(performance.now() / 420 + i * 2) * 0.7; });
  net.visible = G.net > 0 && !G.demo;
  for (const l of bolts) l.mesh.position.set(l.x, l.y, 0.4);
  for (const f of foes) {
    // Смотрит на игрока, покачивается, крылья машут
    const o = f.mesh, flap = Math.sin(f.t * 13) * 0.7;
    o.position.set(f.x, f.y, 1.1 + Math.sin(f.t * 3) * 0.2); o.scale.setScalar(f.big ? 0.75 : 1.2);
    o.rotation.set(0.12 * Math.sin(f.t * 2), 0.25 * Math.sin(f.t * 2.3), Math.cos(f.t * 1.1) * 0.35);
    for (const m of o.children) if (m.name === 'wingR') m.rotation.y = -flap; else if (m.name === 'wingL') m.rotation.y = flap;
  }
  G.shake *= Math.exp(-dt * 6);
  camera.position.set(eye.x + rnd(-0.4, 0.4) * G.shake, eye.y + rnd(-0.4, 0.4) * G.shake, eye.z);
  renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000 || 0, dt = Math.min(raw, 0.05); last = now;
  // Слабая видеокарта: сначала снижаем чёткость, потом отключаем тени
  if (raw < 0.5) { slow += raw; if (++frames === 90) { if (slow / 90 > 0.024) { if (ratio > 1) renderer.setPixelRatio(ratio = 1); else if (sun.castShadow) sun.castShadow = false; layout(); } slow = frames = 0; } }
  if (G.state !== 'pause') for (bank += dt; bank >= 1 / 240; bank -= 1 / 240) step(1 / 240);
  draw(G.state === 'pause' ? 0 : dt);
}

/* ---------- Запуск ---------- */
function start(saved) {
  if (saved && saved.map && saved.v === 2) {
    Object.assign(G, { demo: false, score: saved.score, lives: saved.lives, nextLife: saved.nextLife });
    loadLevel(saved.level, saved.map, saved.treasure); serve(); hud(); pause();
  } else { loadLevel(nextLevel()); serve(); hud(); title(); }
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => {
  if (G.demo || ['over', 'clear', 'result'].includes(G.state) || G.lives < 1) return {};
  const map = Array(grid.length * COLS).fill(0); bricks.forEach(b => { map[b.r * COLS + b.c] = b.hp; });
  return { v: 2, level: G.level, score: G.score, lives: G.lives, nextLife: G.nextLife, map,
    treasure: { slots: G.slots, relicGot: G.relicGot, relic: G.relic && [G.relic.r, G.relic.c], gems: bricks.filter(b => b.gem !== undefined).map(b => [b.r, b.c, b.gem]) } };
});
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
