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

// Камни в оправах: очки за пойманный; w: насколько часто встречается
const GEMS = {
  ruby: { name: 'Рубин', color: '#f2264a', pts: 500, w: 40 },
  emerald: { name: 'Изумруд', color: '#1fd27a', pts: 800, w: 30 },
  sapphire: { name: 'Сапфир', color: '#3a6bff', pts: 1200, w: 20 },
  diamond: { name: 'Бриллиант', color: '#e2f7ff', pts: 2000, w: 10 },
};
// По одной реликвии на уровень, модели relic_1 … relic_8
const RELICS = ['Монета', 'Ключ', 'Перстень', 'Кубок', 'Корона', 'Амфора', 'Звезда', 'Скипетр'];
const RELIC_PTS = 5000, SET_PTS = 5000;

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
const GLOSS = { enamel: 1, lacquer: 1, lacquer2: 1, pearl: 1, shell: 0.9, case: 0.55, tile: 0.35, chrome: 1.25, gem: 1.7, treasure: 1.35, lacquer3: 1, steel: 1.15, copper: 1.2, gold: 1.35 };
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
    m.castShadow = m.receiveShadow = true;
    o.add(m);
  }
  return o;
}

// Картинки сокровищ для интерфейса снимаем с тех же моделей
const icons = {};
{
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1.08, 1.08, 1.08, -1.08, 0.1, 20), key = new THREE.DirectionalLight('#fff', 2.4);
  s.environment = scene.environment; key.position.set(-3, 4, 6); s.add(key, new THREE.HemisphereLight('#fff', '#c98a3a', 0.9));
  cam.position.z = 8;
  renderer.setPixelRatio(1); renderer.setSize(112, 112, false); renderer.setClearColor(0, 0);
  for (const n of [...Object.keys(GEMS).map(g => 'gem_' + g), ...RELICS.map((_, i) => 'relic_' + (i + 1))]) {
    const o = make(n); if (n.startsWith('gem')) o.scale.setScalar(1.7); o.rotation.x = -0.25; s.add(o);
    renderer.render(s, cam); icons[n] = renderer.domElement.toDataURL(); s.remove(o);
  }
  renderer.setPixelRatio(ratio);
}

/* ---------- Стол, корпус, плитка ---------- */
const table = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#f0a01c', roughness: 0.75, envMapIntensity: 0.25 }));
table.position.z = -1.95; table.receiveShadow = true; scene.add(table);
scene.add(make('frame'));
// Запасные детали рядом с корпусом
for (const [n, c, x, y, r] of [['brick', '#e8402c', -20.4, -8.6, 0.5], ['brick', '#5cc8ee', -22.8, -6.2, -0.35], ['gold', 0, 19.4, -15.4, -0.4], ['brick', '#f0709f', 22, -12.8, 0.9], ['ball', 0, 20.6, -10.6, 0], ['steel', 0, 18.4, -11.6, 0.3]]) {
  const o = make(n, c); o.position.set(x, y, n === 'ball' ? -1.5 : -1.95); o.rotation.z = r; o.scale.setScalar(1.15); scene.add(o);
}
const tiles = [], M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), COL = new THREE.Color();
for (let c = -9; c <= 9; c++) for (let r = -10; r <= 9; r++) {
  const x = c * 1.5, y = (r + (c & 1) / 2) * Math.sqrt(3) + 0.2;
  if (y < TOP + 1 && y > -17 && Math.abs(x) < 14) tiles.push({ x, y, k: rnd(0.86, 1.12), z: 0 });
}
const floor = new THREE.InstancedMesh(kit.hex[0].g, kit.hex[0].mat, tiles.length);
floor.receiveShadow = true; floor.frustumCulled = false; scene.add(floor);
const floorColor = new THREE.Color(LEVELS[0].floor), floorGoal = floorColor.clone();
const waves = [];
const wave = (x, y, a = 1) => { if (!CALM) { waves.push({ x, y, a, t: 0 }); if (waves.length > 7) waves.shift(); } };
function drawFloor(dt) {
  floorColor.lerp(floorGoal, 1 - Math.exp(-dt * 3));
  for (const w of waves) w.t += dt;
  while (waves[0] && waves[0].t > 1.6) waves.shift();
  tiles.forEach((t, i) => {
    let h = 0;
    for (const w of waves) {
      const d = Math.hypot(t.x - w.x, t.y - w.y) - w.t * 15;
      if (d > -4 && d < 4) h += w.a * Math.exp(-w.t * 2.6 - d * d * 0.35);
    }
    M.makeTranslation(t.x, t.y, -0.72 + h * 0.34);
    floor.setMatrixAt(i, M);
    floor.setColorAt(i, COL.copy(floorColor).multiplyScalar(t.k + h * 1.5));
  });
  floor.instanceMatrix.needsUpdate = floor.instanceColor.needsUpdate = true;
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
const G = { state: 'title', demo: true, level: 0, score: 0, lives: 3, best: 0, nextLife: 20000, slots: [], relic: null, relicGot: false, power: null, t: 0, dry: 0, foe: 12, shake: 0 };
let found = []; // номера найденных реликвий, копятся между играми
try {
  G.best = +localStorage.getItem('arkanoid.best') || 0;
  found = JSON.parse(localStorage.getItem('arkanoid.relics') || '[]').filter(n => RELICS[n]);
} catch {}
let grid = [], bricks = [], balls = [], drops = [], bolts = [], foes = [], loot = [];
const keys = {};

const drop3 = list => { list.forEach(o => scene.remove(o.mesh)); list.length = 0; };
function clearField() { [balls, drops, bolts, foes, loot].forEach(drop3); }
function setPower(p) {
  if (G.power === 'C' && p !== 'C') balls.forEach(b => b.stuck && G.state === 'play' && launch(b));
  G.power = p; pad.goal = p === 'E' ? 7.6 : 5; hud();
}
function loadLevel(i, saved, treasure) {
  drop3(bricks); clearField();
  G.level = i; G.dry = 0; G.foe = 12;
  grid = LEVELS[i].map.map(() => Array(COLS).fill(null));
  floorGoal.set(LEVELS[i].floor);
  LEVELS[i].map.forEach((row, r) => [...row].forEach((ch, c) => {
    const def = BRICKS[ch], hp = saved ? saved[r * COLS + c] : ch === 'S' ? (i < 4 ? 2 : 3) : 1;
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
  for (let n = 0; n < 5 + (G.level >> 1); n++) {
    const b = pick(bricks.filter(plain)); if (!b) break;
    let s = Math.random() * 100;
    G.slots.push({ k: Object.keys(GEMS).find(k => (s -= GEMS[k].w) < 0) || 'ruby', got: null });
    setGem(b, n);
  }
  hideRelic();
}
function setGem(b, n) {
  b.gem = n;
  const o = make('setting'), g = make('gem_' + G.slots[n].k);
  o.position.z = 0.74; g.position.z = 0.96; g.scale.setScalar(0.86); b.mesh.add(o, g);
}
// Реликвия прячется в обычном блоке без камня. Возвращает false, если прятать уже негде
function hideRelic() { return !!(G.relic = pick(bricks.filter(plain)) || null); }
function addBall(x, y, vx, vy, stuck) {
  const mesh = make('ball'); scene.add(mesh);
  const b = { x, y, vx, vy, mesh, stuck: !!stuck, off: 0, hold: 0, past: [] };
  balls.push(b); return b;
}
const baseSpeed = () => 15.5 + G.level * 0.6;
function serve() {
  clearTimeout(toastT);
  clearField(); setPower(null); pad.x = 0; pad.v = 0; pad.w = 5;
  G.speed = baseSpeed();
  const b = addBall(0, PY + 1, 0, 0, true); b.off = 0.5;
  G.state = 'ready'; G.t = 0;
  if (!G.demo) say(`Уровень ${G.level + 1}`, `${LEVELS[G.level].name}. ${TOUCH ? 'Коснитесь экрана' : 'Пробел, чтобы запустить мяч'}`);
}
function aim(b, off) {
  const a = clamp(off / (pad.w / 2 + R), -1, 1) * 1.08;
  b.vx = Math.sin(a) * G.speed; b.vy = Math.cos(a) * G.speed;
}
function launch(b) { b.stuck = false; aim(b, b.off); tone(420, 0.1, 'triangle', 0.12, 640); }
function newGame() {
  Object.assign(G, { demo: false, score: 0, lives: 3, nextLife: 20000 });
  loadLevel(0); serve(); hidePanel(); hud();
  tune([392, 523, 659, 784, 0, 659, 784], 0.1);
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
  tone(330 * 2 ** ((LEVELS[G.level].map.length - b.r) / 12), 0.12, 'triangle', 0.14);
  if (b.gem !== undefined) dropLoot(b, 'gem_' + G.slots[b.gem].k, b.gem);
  if (b === G.relic) { G.relic = null; dropLoot(b, 'relic_' + (G.level + 1)); tune([659, 831, 988, 1319], 0.08, 'sine'); }
  else if (G.relic && Math.abs(G.relic.r - b.r) <= 2 && Math.abs(G.relic.c - b.c) <= 2) hint(G.relic);
  points(b.ch === 'S' ? 50 * (G.level + 1) : b.def.pts);
  if (!laser) G.speed = Math.min(G.speed + 0.1, 25);
  if (b.ch !== 'S' && !drops.length && balls.length === 1 && Math.random() < 0.2) dropCap(b.x, b.y);
  if (!bricks.some(q => !q.solid)) levelDone();
}
// «Горячо»: блок с реликвией вздрагивает и искрит, когда рядом разбили соседа
function hint(b) { b.hit = 1.6; burst(b.x, b.y, '#fff0a0', 7, 0.7); tone(1760, 0.25, 'sine', 0.05, 2300, 0.08); }
function dropLoot(b, model, slot) {
  const relic = slot === undefined, mesh = make(model); mesh.scale.setScalar(relic ? 1.35 : 1.5); scene.add(mesh);
  loot.push({ x: clamp(b.x, -11.8, 11.8), y: b.y, vy: 5, relic, slot, mesh, t: rnd(0, 6) });
  if (relic) { burst(b.x, b.y, '#ffd34d', 24, 1); wave(b.x, b.y, 2); toast(RELICS[G.level], 'Реликвия! Ловите её'); }
}
function grab(l) {
  scene.remove(l.mesh); loot.splice(loot.indexOf(l), 1);
  if (l.relic) {
    G.relicGot = true; points(RELIC_PTS); burst(l.x, l.y, '#ffd34d', 24, 1); wave(l.x, PY, 2);
    if (!G.demo && !found.includes(G.level)) { found.push(G.level); try { localStorage.setItem('arkanoid.relics', JSON.stringify(found)); } catch {} }
    toast(RELICS[G.level], `Реликвия найдена, ${found.length} из ${RELICS.length}`); tune([523, 659, 784, 1047, 1319], 0.08);
  } else {
    const s = G.slots[l.slot], g = GEMS[s.k]; s.got = true;
    points(g.pts); burst(l.x, l.y, g.color, 12, 0.6); wave(l.x, PY, 1); tune([988, 1319, 1568], 0.05, 'sine');
    if (G.slots.every(q => q.got)) { points(SET_PTS); toast('Все камни собраны', `Премия ${nf.format(SET_PTS)} очков`); tune([784, 988, 1175, 1568], 0.08); }
  }
  hud();
}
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
  if (!G.demo) {
    clearTimeout(toastT); const n = G.slots.filter(s => s.got).length;
    say('Уровень пройден', `Камни: ${n} из ${G.slots.length}. ${RELICS[G.level]}: ${G.relicGot ? 'у вас' : 'не найдена'}`);
  }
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
      else if (G.lives > 0) serve(); else finish(false);
    }
    return;
  }
  if (G.state === 'clear') {
    if (G.t > 2.6) {
      if (G.demo) { loadLevel((G.level + 1) % LEVELS.length); serve(); }
      else if (G.level + 1 < LEVELS.length) { loadLevel(G.level + 1); serve(); hud(); } else finish(true);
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
    const goal = dir * 27, rate = dir && Math.sign(dir) === Math.sign(pad.v || dir) ? 210 : 420;
    pad.v += clamp(goal - pad.v, -rate * dt, rate * dt);
  }
  const lim = W - pad.w / 2;
  pad.x += pad.v * dt;
  if (Math.abs(pad.x) > lim) { pad.x = clamp(pad.x, -lim, lim); pad.v = 0; }

  for (const b of [...balls]) moveBall(b, dt);
  if (G.state === 'clear') return;
  if (G.state === 'play') {
    G.speed = Math.min(G.speed + dt * 0.05, 25);
    G.dry += dt;
    if (!balls.length) return lose();
    G.foe -= dt;
    if (G.foe < 0 && foes.length < 2) {
      G.foe = rnd(11, 18);
      const mesh = make('drone'), x = Math.random() < 0.5 ? -7 : 7; scene.add(mesh);
      foes.push({ x, y: TOP + 0.3, x0: x, t: 0, mesh });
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
    if (l.y < PY + 1 && l.y > PY - 0.8 && Math.abs(l.x - pad.x) < pad.w / 2 + 0.7) grab(l);
    else if (l.y < LOST) missLoot(l);
  }
  for (const l of [...bolts]) {
    l.y += 34 * dt;
    const b = brickAt(l.x, l.y + 0.5), f = foes.find(f => Math.hypot(f.x - l.x, f.y - l.y) < 1);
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
  const f = foes.find(f => Math.hypot(f.x - b.x, f.y - b.y) < 0.75 + R);
  if (f) {
    const a = Math.atan2(b.x - f.x, b.y - f.y); b.vx = Math.sin(a) * G.speed; b.vy = Math.cos(a) * G.speed;
    killFoe(f);
  }
}

/* ---------- Интерфейс ---------- */
const nf = new Intl.NumberFormat('ru-RU');
function hud() {
  $('score').textContent = nf.format(G.demo ? 0 : G.score); $('best').textContent = nf.format(G.best); $('level').textContent = G.level + 1;
  $('lives').innerHTML = '<i></i>'.repeat(Math.min(G.lives, 8)); $('lives').setAttribute('aria-label', 'Жизней: ' + G.lives);
  const p = !G.demo && G.power;
  $('bonus').innerHTML = p ? `<b style="background:${CAPS[p].color}">${p}</b><br>${CAPS[p].name}` : '';
  // Камни уровня по порядку: тень, пойман или упущен; последней стоит реликвия
  const cls = got => got ? 'got' : got === false ? 'lost' : '';
  $('loot').innerHTML = G.slots.map(s => `<img class="${cls(s.got)}" src="${icons['gem_' + s.k]}" alt="${GEMS[s.k].name}">`).join('')
    + `<img class="relic ${G.relicGot ? 'got' : ''}" src="${icons['relic_' + (G.level + 1)]}" alt="${RELICS[G.level]}">`;
}
let toastT = 0;
function toast(h, p) {
  if (G.demo || G.state !== 'play') return;
  say(h, p); clearTimeout(toastT); toastT = setTimeout(hush, 1700);
}
function drawShelf() {
  $('found').textContent = `Реликвии: ${found.length} из ${RELICS.length}`;
  $('shelf').innerHTML = RELICS.map((n, i) => `<img class="${found.includes(i) ? 'got' : ''}" src="${icons['relic_' + (i + 1)]}" alt="${found.includes(i) ? n : 'Не найдена'}" title="${found.includes(i) ? n : 'Ещё не найдена'}">`).join('');
}
function say(h, p) { const s = $('say'); s.children[0].textContent = h; s.children[1].textContent = p; s.classList.add('on'); }
const hush = () => $('say').classList.remove('on');
function showPanel(title, text, go, again) {
  clearTimeout(toastT); hush(); drawShelf(); $('ptitle').textContent = title; $('ptext').textContent = text; $('go').textContent = go; $('again').hidden = !again;
  $('panel').hidden = false; $('go').focus({ preventScroll: true });
}
function hidePanel() { $('panel').hidden = true; document.activeElement?.blur?.(); window.focus(); }
let before = 'play';
function pause() {
  if (G.demo || !['play', 'ready', 'dying', 'clear'].includes(G.state)) return;
  before = G.state; G.state = 'pause'; release();
  showPanel('Пауза', `Уровень ${G.level + 1}, счёт ${nf.format(G.score)}.`, 'Продолжить', true);
}
function resume() {
  G.state = before; hidePanel();
  if (before === 'ready') say(`Уровень ${G.level + 1}`, TOUCH ? 'Коснитесь экрана' : 'Пробел, чтобы запустить мяч');
}
function finish(win) {
  G.state = 'over'; clearField();
  const rec = G.score > 0 && G.score >= G.best ? ' Это новый рекорд!' : '';
  showPanel(win ? 'Победа!' : 'Игра окончена', `${win ? 'Все восемь уровней пройдены.' : `Вы дошли до уровня ${G.level + 1}.`} Счёт ${nf.format(G.score)}.${rec}`, 'Играть ещё', false);
  tune(win ? [523, 659, 784, 1047, 0, 784, 1047, 1319] : [392, 349, 311, 262], win ? 0.12 : 0.18);
}
function go() { wakeAudio(); G.state === 'pause' ? resume() : newGame(); }
function press() {
  if (G.state === 'ready') { G.state = 'play'; hush(); balls.forEach(b => b.stuck && launch(b)); }
  else if (G.state === 'play') {
    if (balls.some(b => b.stuck)) balls.forEach(b => b.stuck && launch(b));
    else if (G.power === 'L') fire();
  }
}
$('go').onclick = go;
$('again').onclick = () => { wakeAudio(); paddle.visible = true; newGame(); };
$('caps').innerHTML = Object.entries(CAPS).map(([k, c]) => `<div><b style="background:${c.color}">${k}</b>${c.name}</div>`).join('');

/* ---------- Управление ---------- */
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const release = () => { keys.left = keys.right = false; };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const open = !$('panel').hidden;
  if (e.code === 'KeyM') { muted = !muted; $('snd').textContent = muted ? 'звук выключен' : 'звук'; return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { if (e.repeat) return; wakeAudio(); G.state === 'pause' ? resume() : pause(); return; }
  if (open) {
    // На кнопке пробел и Enter сработают сами
    if ((e.code === 'Space' || e.code === 'Enter') && document.activeElement?.tagName !== 'BUTTON' && !e.repeat) { e.preventDefault(); go(); }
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
  if (!CALM) for (const k in GEMS) kit['gem_' + k][0].mat.envMapIntensity = 1.6 + Math.sin(performance.now() / 420 + GEMS[k].w) * 0.7;
  for (const l of bolts) l.mesh.position.set(l.x, l.y, 0.4);
  for (const f of foes) { f.mesh.position.set(f.x, f.y, 1.1); f.mesh.rotation.set(0.35 * Math.sin(f.t * 2), 0.35 * Math.cos(f.t * 2.3), f.t * 3); }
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
  if (saved && saved.map) {
    Object.assign(G, { demo: false, score: saved.score, lives: saved.lives, nextLife: saved.nextLife });
    loadLevel(saved.level, saved.map, saved.treasure); serve(); hud(); pause();
  } else {
    loadLevel(0); serve(); hud();
    showPanel('Арканоид', 'Разбивайте блоки и ловите камни. На каждом уровне в обычном блоке спрятана реликвия: если разбить соседний, он заискрит.', 'Играть', false);
  }
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => {
  if (G.demo || G.state === 'over' || G.state === 'clear' || G.lives < 1) return {};
  const map = Array(grid.length * COLS).fill(0); bricks.forEach(b => { map[b.r * COLS + b.c] = b.hp; });
  return { level: G.level, score: G.score, lives: G.lives, nextLife: G.nextLife, map,
    treasure: { slots: G.slots, relicGot: G.relicGot, relic: G.relic && [G.relic.r, G.relic.c], gems: bricks.filter(b => b.gem !== undefined).map(b => [b.r, b.c, b.gem]) } };
});
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
