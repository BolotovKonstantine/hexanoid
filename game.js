'use strict';
/* Арканоид по Книге Мормона. Координаты поля: x от -13 до 13, y от -17 (пропасть) до 15, z к зрителю. */
const $ = id => document.getElementById(id);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const W = 13, TOP = 15, LOST = -18, PY = -13.4, R = 0.42, COLS = 13, ROW0 = 12.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// Язык: тексты хранятся парами [русский, английский]
const store = (k, v) => { try { return v === undefined ? localStorage.getItem('mormon.' + k) : localStorage.setItem('mormon.' + k, v); } catch { return null; } };
let lang = ['ru', 'en'].indexOf(store('lang') || (/^(ru|uk|be|kk)/i.test(navigator.language) ? 'ru' : 'en'));
if (lang < 0) lang = 0;
const T = (ru, en) => lang ? en : ru;
const tr = pair => pair[lang];

// bad: вредный бонус, его лучше не ловить; time: сколько секунд действует
const CAPS = {
  E: { color: '#6fa8ff', name: ['Длинная ракетка', 'Long paddle'], w: 20 },
  S: { color: '#ffa04a', name: ['Медленный мяч', 'Slow ball'], w: 18 },
  C: { color: '#6fd68e', name: ['Липкая ракетка', 'Sticky paddle'], w: 18 },
  L: { color: '#ff7565', name: ['Лазер', 'Laser'], w: 18 },
  D: { color: '#6fdcf2', name: ['Три мяча', 'Three balls'], w: 20 },
  P: { color: '#f3eadb', name: ['Ещё одна жизнь', 'Extra life'], w: 5 },
  N: { color: '#5b3a6e', name: ['Короткая ракетка', 'Short paddle'], w: 12, bad: true, time: 14 },
  F: { color: '#5b3a6e', name: ['Быстрый мяч', 'Fast ball'], w: 12, bad: true, time: 9 },
  R: { color: '#5b3a6e', name: ['Всё наоборот', 'Reversed controls'], w: 9, bad: true, time: 9 },
  M: { color: '#5b3a6e', name: ['Тёмная мгла', 'Mist of darkness'], w: 10, bad: true, time: 10 },
};

const RELIC_K = 10, RELIC_AGAIN = 3, SET_K = 30; // караты за реликвию, за повторную и за полную коллекцию главы
const WHOLE = LEVELS.filter(l => !l.verse).length;

/* ---------- Прогресс, хранится в браузере ----------
   done: пройденные уровни (ключи), cleared: пройденные главы, они остаются открытыми навсегда,
   run: попытка пройти текущую главу. Кончились жизни: глава начинается с первого уровня. */
const hero = { k: 0, stones: {}, relics: [], sets: [], up: {}, done: [], cleared: [], run: null };
try { Object.assign(hero, JSON.parse(store('hero') || '{}')); } catch {}
// Страницу закрыли на последней жизни: это тоже проигрыш
if (hero.run && hero.run.lives < 1) { const lost = CHAPTERS.find(c => c.id === hero.run.ch); hero.done = hero.done.filter(k => !lost?.levels.some((_, n) => k === lost.id + (n + 1))); hero.run = null; }
const keep = () => store('hero', JSON.stringify(hero));
const up = id => hero.up[id] || 0;
const OPEN_ALL = location.hash === '#all'; // для проверки: открыть все главы
const isDone = i => hero.done.includes(LEVELS[i].key);
const isCleared = ci => hero.cleared.includes(CHAPTERS[ci].id);
const chapterOpen = ci => OPEN_ALL || ci === 0 || isCleared(ci) || isCleared(ci - 1);
// Уровни главы идут по порядку, стихи открыты вместе с главой, следующую главу открывают три основных уровня
const isOpen = i => { const l = LEVELS[i]; return chapterOpen(l.chapter) && (OPEN_ALL || l.verse || l.n === 0 || isCleared(l.chapter) || isDone(i - 1)); };
const versesOf = ci => LEVELS.flatMap((l, i) => l.verse && l.chapter === ci ? [i] : []);
function nextLevel() {
  const main = LEVELS.findIndex((l, i) => !l.verse && !isCleared(l.chapter) && isOpen(i) && !isDone(i));
  if (main >= 0) return main;
  const v = LEVELS.findIndex((l, i) => l.verse && !isDone(i));
  return v < 0 ? 0 : v;
}
const count = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many;
const num = n => n.toLocaleString(T('ru-RU', 'en-US'));
const karat = n => `${num(n)} ${lang ? (n === 1 ? 'carat' : 'carats') : count(n, 'карат', 'карата', 'карат')}`;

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
const stoneMat = CHAPTERS.map(c => c.stones.map(d => new THREE.MeshPhysicalMaterial({
  color: d.color, emissive: d.glow, metalness: 0.08, roughness: ['cab', 'pearl', 'band'].includes(d.cut) ? 0.16 : 0.04, envMapIntensity: 1.6,
  ...(d.iri && { iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 420] }) })));
function makeStone(ci, n) {
  const m = new THREE.Mesh(kit['cut_' + CHAPTERS[ci].stones[n].cut][0].g, stoneMat[ci][n]);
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
  CHAPTERS.forEach((c, ci) => c.stones.forEach((_, n) => { const o = new THREE.Group(), m = makeStone(ci, n); m.scale.setScalar(1.7); o.add(m); snap(c.id + 's' + n, o); }));
  for (const { relic } of LEVELS) if (icons[relic.model]) icons[relic.id] = icons[relic.model]; else { snap(relic.model, make('relic_' + relic.model)); icons[relic.id] = icons[relic.model]; }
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
// Символ главы и её камни на столе; цвета стола, плитки и труб
const decor = new THREE.Group(); scene.add(decor);
let chapter = -1;
const tableGoal = new THREE.Color();
function visit(ci) {
  if (ci === chapter) return;
  const c = CHAPTERS[ci], first = chapter < 0; chapter = ci;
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
const shot = { shotNow: { value: blank }, shotWas: { value: blank }, shotMix: { value: 1 }, fog: { value: 0 }, waves: { value: Array.from({ length: WAVES }, () => new THREE.Vector4(0, 0, 9, 0)) } };
const floorMat = new THREE.MeshLambertMaterial();
floorMat.defines = { USE_UV: '' };
floorMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, shot);
  s.fragmentShader = `uniform sampler2D shotNow, shotWas; uniform float shotMix, fog; uniform vec4 waves[${WAVES}];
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
    diffuseColor.rgb = pic * 1.22 * max(0.0, 1.0 + glow) * (1.0 - fog * 0.5);`);
};
const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), floorMat);
floor.position.set(0, FY, -0.66); floor.receiveShadow = true; scene.add(floor);
const loader = new THREE.TextureLoader(), prints = {};
let shown = -1;
// Снимки лежат в отдельных файлах photos/data/, файл сам кладёт картинку в PRINTS
const fetchPrint = key => new Promise((ok, no) => {
  if (PRINTS[key]) return ok(PRINTS[key]);
  const s = document.createElement('script'); s.src = `photos/data/${key}.js`; s.onload = () => { s.remove(); ok(PRINTS[key]); }; s.onerror = no; document.head.append(s);
});
const develop = i => prints[i] ??= fetchPrint(LEVELS[i].key).then(src => new Promise((ok, no) => loader.load(src, t => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); renderer.initTexture(t); ok(t);
}, undefined, no)));
function lay(i) {
  if (i === shown) return;
  shown = i;
  develop(i).then(t => {
    if (shown !== i) return; // пока снимок загружался, выбрали другой уровень
    shot.shotWas.value = shot.shotNow.value; shot.shotNow.value = t; shot.shotMix.value = 0;
    // В памяти держим только соседние снимки
    for (const k in prints) if (Math.abs(k - i) > 1) { const old = prints[k]; delete prints[k]; old.then(o => o !== shot.shotWas.value && o.dispose()); }
    if (LEVELS[i + 1]) develop(i + 1).catch(() => { delete prints[i + 1]; });
  }).catch(() => { delete prints[i]; if (shown === i) shown = -1; });
}
// Стих на поле: слова проступают по мере того, как разбиваются блоки, ещё по слову дают сбитые противники.
// Точка в конце считается отдельным словом. Когда она открыта, стих виден целиком и начинается сбор сокровищ
const PACE = 0.9; // стих открывается целиком, когда разбито столько блоков, даже если противников не сбивали
const wordsOf = l => [...l[T('ru', 'en')].replace(/\.$/, '').split(' '), '.'];
const openWords = n => Math.min(n, Math.floor(n * (1 - bricks.filter(b => !b.solid).length / (G.total || 1)) / PACE + 1e-6) + G.words);
const verseOpen = () => { const n = wordsOf(LEVELS[G.level]).length; return openWords(n) >= n; };
const page = document.createElement('canvas'), ink = page.getContext('2d'), pageTex = new THREE.CanvasTexture(page);
page.width = 1380; page.height = 580; pageTex.colorSpace = THREE.SRGBColorSpace;
const leafMesh = new THREE.Mesh(new THREE.PlaneGeometry(23, 23 * page.height / page.width), new THREE.MeshBasicMaterial({ map: pageTex, transparent: true, depthWrite: false, opacity: 0.92 }));
leafMesh.position.set(0, -6.5, -0.62); scene.add(leafMesh);
let written = '';
function writeVerse(force) {
  const l = LEVELS[G.level], words = wordsOf(l), fin = G.state === 'finale' || G.state === 'clear' || (G.state === 'pause' && before === 'finale');
  const open = G.demo ? 0 : fin ? words.length : openWords(words.length), wait = fin && G.state !== 'clear' ? treasureLeft() ? Math.max(1, Math.ceil(LOOT_T - G.t)) : G.t > READ_T ? -1 : 0 : 0, id = [l.key, lang, open, G.demo, wait].join();
  if (id === written && !force) return;
  written = id; leafMesh.visible = !G.demo;
  const font = s => `700 ${s}px "Golos Text", system-ui, sans-serif`, W0 = page.width - 40;
  let size = 76, lines = [];
  for (; size > 26; size -= 2) {
    ink.font = font(size); lines = [[]]; let x = 0; const gap = ink.measureText(' ').width;
    words.forEach((w, i) => { const m = ink.measureText(w).width; if (w === '.' && i === words.length - 1) { lines.at(-1).push([i, w, x - gap, m]); return; } if (x + m > W0) { lines.push([]); x = 0; } lines.at(-1).push([i, w, x, m]); x += m + gap; });
    if ((lines.length + 1) * size * 1.32 < page.height - 20) break;
  }
  ink.clearRect(0, 0, page.width, page.height); ink.textBaseline = 'alphabetic';
  const h = size * 1.32; let y = (page.height - h * (lines.length + 1)) / 2 + size;
  for (const row of lines) {
    const last = row.at(-1), dx = (page.width - last[2] - last[3]) / 2;
    for (const [i, w, x, m] of row) {
      if (i < open) { ink.shadowColor = '#000c'; ink.shadowBlur = 10; ink.shadowOffsetY = 3; ink.fillStyle = i === open - 1 && open < words.length ? '#ffd774' : '#fff3d2'; ink.fillText(w, dx + x, y); }
      else { ink.shadowColor = '#0006'; ink.shadowBlur = 4; ink.shadowOffsetY = 1; ink.fillStyle = '#fff3d255'; ink.fillRect(dx + x + 2, y - 2, Math.max(4, m - 4), 4); }
    }
    y += h;
  }
  ink.shadowBlur = 6; ink.fillStyle = '#ffd774'; ink.font = font(Math.max(34, size * 0.62)); ink.textAlign = 'center'; ink.fillText(tr(l.at) + (wait > 0 ? `. ${T('Ловите сокровища', 'Catch the treasures')}: ${wait}` : wait ? `. ${TOUCH ? T('Дальше: коснитесь экрана', 'Next: tap the screen') : T('Дальше: пробел', 'Next: press Space')}` : ''), page.width / 2, y); ink.textAlign = 'left';
  pageTex.needsUpdate = true;
}
document.fonts?.ready.then(() => writeVerse(true));
// Тёмная мгла: тёмные клубы над полем, видно только вокруг мячей и у ракетки
const mist = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, uniforms: { fog: shot.fog, time: { value: 0 }, eyes: { value: [0, 1, 2].map(() => new THREE.Vector2(0, -99)) } },
  vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 p; uniform float fog, time; uniform vec2 eyes[3];
    float h(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main(){
      vec2 q = p * 0.22 + vec2(time * 0.25, 0.0);
      float c = n(q) * 0.55 + n(q * 2.1 - time * 0.2) * 0.3 + n(q * 4.3) * 0.15, a = 0.8 + 0.2 * smoothstep(0.3, 0.7, c);
      for (int i = 0; i < 3; i++) a *= smoothstep(2.2, 6.0 + c, distance(p, eyes[i]));
      a *= smoothstep(${(PY - FY + 1.5).toFixed(1)}, ${(PY - FY + 7).toFixed(1)}, p.y + c * 2.0);
      gl_FragColor = vec4(mix(vec3(0.05, 0.04, 0.08), vec3(0.24, 0.2, 0.32), c * c), a * fog);
    }` }));
mist.position.set(0, FY, 1.2); mist.renderOrder = 5; mist.visible = false; scene.add(mist);
const waves = [];
const wave = (x, y, a = 1) => { if (!CALM) { waves.push({ x, y, a, t: 0 }); if (waves.length > WAVES) waves.shift(); } };
function drawFloor(dt) {
  table.material.color.lerp(tableGoal, 1 - Math.exp(-dt * 3));
  shot.shotMix.value = Math.min(1, shot.shotMix.value + dt * 1.4);
  shot.fog.value += ((G.curse === 'M' ? 1 : 0) - shot.fog.value) * (1 - Math.exp(-dt * 4));
  const talk = $('say').classList.contains('on'); leafMesh.material.opacity += ((talk ? 0.1 : 0.92) - leafMesh.material.opacity) * (1 - Math.exp(-dt * 8)); // надпись не спорит со стихом
  mist.visible = shot.fog.value > 0.01; mist.material.uniforms.time.value += dt;
  mist.material.uniforms.eyes.value.forEach((v, i) => balls[i] ? v.set(balls[i].x, balls[i].y - FY) : v.set(0, -99));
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
const markGeo = new THREE.RingGeometry(1.05, 1.4, 28), markMat = new THREE.MeshBasicMaterial({ color: '#ff3b24', transparent: true, opacity: 0.85, depthWrite: false });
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
  glow.emissive.set(G.curse ? '#a03cff' : G.power ? CAPS[G.power].color : '#37e6cf'); glow.color.copy(glow.emissive);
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
const G = { state: 'title', demo: true, level: 0, score: 0, lives: 3, best: 0, nextLife: 20000, slots: [], total: 0, curse: null, curseT: 0, relic: null, relicGot: false, net: 0, won: 0, power: null, t: 0, dry: 0, foe: 12, shake: 0 };
G.best = +store('best') || 0;
let grid = [], bricks = [], balls = [], drops = [], bolts = [], foes = [], loot = [];
const keys = {};

const drop3 = list => { list.forEach(o => scene.remove(o.mesh)); list.length = 0; };
function clearField() { drop3(husks); [...foes].forEach(dropFoe); [balls, drops, bolts, loot].forEach(drop3); }
function setPower(p) {
  if (G.power === 'C' && p !== 'C') balls.forEach(b => b.stuck && G.state === 'play' && launch(b));
  G.power = p; pad.goal = (p === 'E' ? 7.6 : G.curse === 'N' ? 3.1 : 5) * (1 + up('width') * 0.1); hud();
}
// Вредный бонус действует недолго, полезный бонус снимает его сразу
function setCurse(k) {
  G.curse = k; G.curseT = k ? CAPS[k].time : 0; setPower(k ? null : G.power);
}
function loadLevel(i, saved, treasure) {
  drop3(bricks); drop3(husks); clearField();
  G.level = i; G.dry = 0; G.foe = 12; G.won = 0; G.words = 0; G.net = up('net');
  visit(LEVELS[i].chapter); lay(i);
  grid = LEVELS[i].map.map(() => Array(COLS).fill(null));
  LEVELS[i].map.forEach((row, r) => [...row].forEach((ch, c) => {
    const def = BRICKS[ch], hp = saved ? saved[r * COLS + c] : ch === 'S' ? (LEVELS[i].hard < 12 ? 2 : 3) : 1;
    if (!def || !hp) return;
    const mesh = make(def.model || 'brick', def.color), x = (c - 6) * 2, y = ROW0 - r;
    mesh.position.set(x, y, -0.5); scene.add(mesh);
    const b = { r, c, x, y, ch, def, hp, solid: ch === 'X', mesh, hit: 0, drop: CALM ? 1 : -r * 0.05 - c * 0.018 };
    grid[r][c] = b; bricks.push(b);
  }));
  G.total = saved ? LEVELS[i].map.join('').replace(/[.X]/g, '').length : bricks.filter(b => !b.solid).length;
  if (treasure) G.words = treasure.words || 0;
  hideTreasure(saved && treasure); writeVerse();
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
  for (let n = 0; n < 5 + (LEVELS[G.level].verse ? 1 : LEVELS[G.level].n) + up('digger'); n++) {
    const b = pick(bricks.filter(plain)); if (!b) break;
    const x = Math.random();
    G.slots.push({ k: x < 0.52 ? 0 : x < 0.83 ? 1 : 2, got: null });
    setGem(b, n);
  }
  hideRelic();
}
function setGem(b, n) {
  b.gem = n;
  const o = make('setting'), g = makeStone(chapter, G.slots[n].k);
  o.position.z = 0.74; g.position.z = 0.96; g.scale.setScalar(0.86); b.mesh.add(o, g);
}
// Реликвия прячется в обычном блоке без камня. Возвращает false, если прятать уже негде
function hideRelic() { return !!(G.relic = pick(bricks.filter(plain)) || null); }
function addBall(x, y, vx, vy, stuck) {
  const mesh = make('ball'); scene.add(mesh);
  const b = { x, y, vx, vy, mesh, stuck: !!stuck, off: 0, hold: 0, past: [] };
  balls.push(b); return b;
}
const baseSpeed = () => 15 + LEVELS[G.level].hard * 0.18, topSpeed = () => 22.5 + LEVELS[G.level].hard * 0.12;
function serve() {
  clearTimeout(toastT);
  clearField(); G.curse = null; setPower(null); pad.x = 0; pad.v = 0; pad.w = pad.goal;
  G.speed = baseSpeed();
  const b = addBall(0, PY + 1, 0, 0, true); b.off = 0.5;
  G.state = 'ready'; G.t = 0;
  if (!G.demo) invite();
}
function aim(b, off) {
  const a = clamp(off / (pad.w / 2 + R), -1, 1) * 1.08;
  b.vx = Math.sin(a) * G.speed; b.vy = Math.cos(a) * G.speed;
}
function launch(b) { b.stuck = false; aim(b, b.off); tone(420, 0.1, 'triangle', 0.12, 640); }
const invite = () => say(tr(LEVELS[G.level].name), `${tr(CHAPTERS[chapter].name)}. ${TOUCH ? T('Коснитесь экрана', 'Tap the screen') : T('Пробел, чтобы запустить мяч', 'Press Space to launch')}`);
// Попытка главы хранит жизни и счёт. У стихов и у пройденных глав свои жизни, на попытку они не влияют
const inRun = () => !G.demo && !LEVELS[G.level].verse && !isCleared(LEVELS[G.level].chapter);
function saveRun() { if (inRun()) { hero.run = { ch: CHAPTERS[LEVELS[G.level].chapter].id, lives: G.lives, score: G.score }; keep(); } }
function newGame(i = nextLevel()) {
  const l = LEVELS[i], run = !l.verse && !isCleared(l.chapter) && hero.run?.ch === CHAPTERS[l.chapter].id && hero.run.lives > 0 ? hero.run : null;
  Object.assign(G, { demo: false, score: run ? run.score : 0, lives: run ? run.lives : 3 + up('life'), nextLife: 20000 });
  while (G.nextLife <= G.score) G.nextLife += 60000;
  enter(i);
}
function enter(i) {
  paddle.visible = true; hidePanel(); loadLevel(i); serve(); saveRun(); hud();
  const s = CHAPTERS[chapter].scale; tune([0, 2, 4, 2, 5, 4].map(n => 392 * 2 ** (((s[n % s.length]) + 12 * Math.floor(n / s.length)) / 12)), 0.11);
}
function points(n) {
  if (G.demo) return;
  G.score += n;
  if (G.score >= G.nextLife) { G.nextLife += 60000; G.lives++; tune([784, 988, 1175], 0.07); }
  if (G.score > G.best) { G.best = G.score; store('best', G.best); }
  hud();
}

/* ---------- Правила ---------- */
function hitBrick(b, laser) {
  wave(b.x, b.y, 0.9); b.hit = 1;
  if (b.solid) { G.dry += 0.25; return tone(1500, 0.12, 'sine', 0.06, 1300); }
  G.dry = 0;
  if (--b.hp > 0) return tone(1050, 0.1, 'sine', 0.09, 900);
  grid[b.r][b.c] = null; bricks.splice(bricks.indexOf(b), 1); scene.remove(b.mesh); writeVerse();
  burst(b.x, b.y, b.def.color);
  // Высота ноты зависит от ряда, лад от страны
  { const s = CHAPTERS[chapter].scale, n = LEVELS[G.level].map.length - 1 - b.r; tone(294 * 2 ** ((s[n % s.length] + 12 * Math.floor(n / s.length)) / 12), 0.16, 'triangle', 0.14); }
  if (b.gem !== undefined) dropLoot(b, b.gem);
  if (b === G.relic) { G.relic = null; dropLoot(b); tune([659, 831, 988, 1319], 0.08, 'sine'); }
  else if (G.relic && Math.max(Math.abs(G.relic.r - b.r), Math.abs(G.relic.c - b.c)) <= 2 + up('compass')) hint(G.relic);
  points(b.ch === 'S' ? 50 * (LEVELS[G.level].hard + 1) : b.def.pts);
  if (!laser && G.curse !== 'F') G.speed = Math.min(G.speed + 0.1, topSpeed());
  if (b.ch !== 'S' && !drops.length && balls.length === 1 && Math.random() < 0.24) dropCap(b.x, b.y);
  if (verseOpen()) finale();
}
// «Горячо»: блок с реликвией вздрагивает и искрит, когда рядом разбили соседа
function hint(b) { b.hit = 1.6; burst(b.x, b.y, '#fff0a0', 7, 0.7); tone(1760, 0.25, 'sine', 0.05, 2300, 0.08); }
function dropLoot(b, slot) {
  const relic = slot === undefined, mesh = relic ? make('relic_' + LEVELS[G.level].relic.model) : makeStone(chapter, G.slots[slot].k); mesh.scale.setScalar(relic ? 1.35 : 1.5); scene.add(mesh);
  loot.push({ x: clamp(b.x, -11.8, 11.8), y: b.y, vy: 5, relic, slot, mesh, t: rnd(0, 6) });
  if (relic) { burst(b.x, b.y, '#ffd34d', 24, 1); wave(b.x, b.y, 2); toast(tr(LEVELS[G.level].relic.name), T('Реликвия! Ловите её', 'A relic! Catch it')); }
}
function grab(l) {
  scene.remove(l.mesh); loot.splice(loot.indexOf(l), 1);
  const c = CHAPTERS[chapter];
  if (l.relic) {
    const id = LEVELS[G.level].relic.id, fresh = !hero.relics.includes(id);
    G.relicGot = true; points(5000); burst(l.x, l.y, '#ffd34d', 24, 1); wave(l.x, PY, 2);
    if (!G.demo && fresh) hero.relics.push(id);
    earn(fresh ? RELIC_K : RELIC_AGAIN);
    toast(tr(LEVELS[G.level].relic.name), `${T('Реликвия найдена, плюс', 'Relic found, plus')} ${karat(fresh ? RELIC_K : RELIC_AGAIN)}`); tune([523, 659, 784, 1047, 1319], 0.08);
  } else {
    const s = G.slots[l.slot], g = c.stones[s.k], id = c.id + s.k; s.got = true;
    if (!G.demo) hero.stones[id] = (hero.stones[id] || 0) + 1;
    points(g.k * 400); earn(g.k); burst(l.x, l.y, g.color, 12, 0.6); wave(l.x, PY, 1); tune([988, 1319, 1568], 0.05, 'sine');
  }
  // Полная коллекция главы: три реликвии и все три камня
  if (!G.demo && !hero.sets.includes(c.id) && c.levels.every((_, n) => hero.relics.includes(c.id + (n + 1))) && c.stones.every((_, n) => hero.stones[c.id + n])) {
    hero.sets.push(c.id); earn(SET_K); toast(`${tr(c.name)}: ${T('коллекция собрана', 'collection complete')}`, `${T('Плюс', 'Plus')} ${karat(SET_K)}`); tune([784, 988, 1175, 1568, 1976], 0.09);
  }
  hud();
}
function earn(n) { if (!G.demo) { hero.k += n; G.won += n; keep(); } }
function missLoot(l) {
  scene.remove(l.mesh); loot.splice(loot.indexOf(l), 1);
  if (!l.relic) G.slots[l.slot].got = false;
  else if (G.state !== 'finale' && hideRelic()) toast(T('Упущена', 'Missed'), T('Реликвия спряталась в другом блоке', 'The relic hid in another block'));
  tone(220, 0.25, 'sine', 0.08, 110); hud();
}
function dropCap(x, y, forced) {
  let k = forced;
  if (!k) {
    const pool = Object.keys(CAPS).filter(c => c !== G.power && !(CAPS[c].bad && G.curse));
    let s = Math.random() * pool.reduce((a, c) => a + CAPS[c].w, 0);
    k = pool.find(c => (s -= CAPS[c].w) < 0) || 'S';
  }
  const mesh = make('cap_' + k, CAPS[k].color); mesh.scale.setScalar(1.15); scene.add(mesh);
  drops.push({ x: clamp(x, -11.8, 11.8), y, k, mesh, t: 0 });
}
function take(k) {
  if (CAPS[k].bad) {
    wave(pad.x, PY, 1.8); burst(pad.x, PY, '#5b3a6e', 18, 1.4); tone(300, 0.5, 'sawtooth', 0.07, 90); setCurse(k);
    if (k === 'F') G.speed = Math.min(G.speed * 1.45, topSpeed() * 1.15);
    return toast(tr(CAPS[k].name), T('Не ловите тёмные капсулы', 'Avoid the dark capsules'));
  }
  if (G.curse) setCurse(null);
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
function hitFoe(f) {
  if (f.cool > 0) return;
  f.cool = 0.25; f.hit = 1;
  if (--f.hp > 0) { burst(f.x, f.y, '#fbb81f', 6, 0.4); return tone(420, 0.12, 'square', 0.05, 300); }
  burst(f.x, f.y, '#fbb81f', 16, 0.5); wave(f.x, f.y, 1); dropFoe(f);
  if (!G.demo) { G.words++; writeVerse(); burst(0, -6.5, '#ffd774', 14, 5); }
  points(f.big ? 400 : 150); tone(700, 0.2, 'square', 0.05, 180); tune([784, 1175], 0.08, 'sine');
  if (!G.demo && verseOpen()) finale();
}
const dropFoe = f => { scene.remove(f.mesh, f.mark); foes.splice(foes.indexOf(f), 1); };
function fire() {
  if (bolts.length > 6) return;
  for (const s of [-1, 1]) {
    const mesh = new THREE.Mesh(boltGeo, boltMat); scene.add(mesh);
    bolts.push({ x: pad.x + s * (pad.w / 2 - 1.35), y: PY + 1, mesh });
  }
  pad.kick = 1; tone(1300, 0.12, 'sawtooth', 0.045, 300);
}
function lose() {
  G.curse = null;
  setPower(null); drop3(drops); drop3(bolts); [...foes].forEach(dropFoe); [...loot].forEach(missLoot);
  burst(pad.x, PY, '#e8402c', 26, 2); wave(pad.x, PY, 2.2); G.shake = CALM ? 0 : 1;
  tone(320, 0.7, 'sawtooth', 0.09, 50);
  G.state = 'dying'; G.t = 0; paddle.visible = false;
  if (!G.demo) { G.lives--; saveRun(); }
  hud();
}
// Стих открыт целиком: оставшиеся блоки исчезают, из них по очереди выпадают сокровища, мяч больше не нужен
const LOOT_T = 10, READ_T = 2, husks = [];
const treasureLeft = () => loot.length || husks.some(b => b.keep);
function finale() {
  if (G.state !== 'play') return;
  if (G.demo) return levelDone();
  setCurse(null); clearTimeout(toastT); hush();
  G.state = 'finale'; G.t = 0; complete();
  for (const b of balls) burst(b.x, b.y, '#ffffff', 10, 0.4);
  drop3(balls); drop3(bolts); [...foes].forEach(dropFoe);
  for (const d of [...drops]) if (CAPS[d.k].bad) { scene.remove(d.mesh); drops.splice(drops.indexOf(d), 1); }
  // Пустые блоки уходят волной от центра, блоки с сокровищами по одному чуть позже
  let n = 0;
  for (const b of bricks) { b.keep = b === G.relic || b.gem !== undefined; b.gone = 0.2 + Math.hypot(b.x, b.y - 6) * 0.05; if (b === G.relic) b.gone = 1.1; }
  const full = bricks.filter(b => b.keep && b !== G.relic).sort(() => Math.random() - 0.5), gap = Math.min(0.5, 2.6 / (full.length || 1));
  for (const b of full) b.gone = 1.4 + n++ * gap;
  husks.push(...bricks); bricks.length = 0; grid.forEach(row => row.fill(null));
  writeVerse(); tune([523, 659, 784, 1047], 0.12, 'sine');
}
function clearHusks() {
  for (const b of [...husks]) if (G.t >= b.gone) {
    husks.splice(husks.indexOf(b), 1); scene.remove(b.mesh); burst(b.x, b.y, b.def.color, b.keep ? 11 : 4);
    if (b === G.relic) { G.relic = null; dropLoot(b); tune([659, 831, 988, 1319], 0.08, 'sine'); }
    if (b.gem !== undefined) { dropLoot(b, b.gem); tone(880, 0.1, 'sine', 0.06, 1100); }
  }
}
// Уровень засчитан: сразу, как открылся стих, чтобы закрытая страница не отняла его
function complete() {
  const l = LEVELS[G.level], c = CHAPTERS[l.chapter];
  if (!isDone(G.level)) hero.done.push(l.key);
  if (!isCleared(l.chapter) && c.levels.every((_, n) => hero.done.includes(c.id + (n + 1)))) { hero.cleared.push(c.id); hero.run = null; G.cleared = true; } else G.cleared = false;
  saveRun(); keep();
}
function levelDone() {
  G.state = 'clear'; G.t = 0; drop3(drops); drop3(bolts); [...foes].forEach(dropFoe);
  [...loot].forEach(grab); // последнее, что падало, достаётся игроку
  clearTimeout(toastT);
  if (!G.demo) { saveRun(); keep(); writeVerse(); }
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
  if (G.state !== 'play' && G.state !== 'ready' && G.state !== 'finale') return;
  if (G.state === 'finale') {
    clearHusks(); writeVerse();
    if (G.t > LOOT_T) return levelDone();
  }

  let dir = ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * (G.curse === 'R' ? -1 : 1);
  if (G.curse && G.state === 'play' && (G.curseT -= dt) <= 0) { if (G.curse === 'F') G.speed = Math.max(baseSpeed(), G.speed / 1.4); setCurse(null); }
  if (G.demo) {
    const low = balls.reduce((a, b) => (!a || b.y < a.y ? b : a), null);
    const d = low ? low.x + Math.sin(G.t * 1.7) * 1.4 - pad.x : 0;
    dir = clamp(d * 1.5, -1, 1);
    if (G.state === 'ready' && G.t > 1.2) press();
    if (G.power === 'C') balls.forEach(b => b.stuck && b.hold > 0.4 && launch(b));
  }
  if (touchX !== null) pad.v = clamp(((G.curse === 'R' ? -touchX : touchX) - pad.x) * 18, -60, 60);
  else {
    // Быстрый разгон и ещё более быстрая остановка: короткое нажатие двигает чуть-чуть
    const f = 1 + up('speed') * 0.12, goal = dir * 27 * f, rate = (dir && Math.sign(dir) === Math.sign(pad.v || dir) ? 210 : 420) * f;
    pad.v += clamp(goal - pad.v, -rate * dt, rate * dt);
  }
  const lim = W - pad.w / 2;
  pad.x += pad.v * dt;
  if (Math.abs(pad.x) > lim) { pad.x = clamp(pad.x, -lim, lim); pad.v = 0; }

  for (const b of [...balls]) { moveBall(b, dt); if (G.state === 'clear' || G.state === 'finale') return; }
  if (G.state === 'play') {
    if (G.curse !== 'F') G.speed = Math.min(G.speed + dt * 0.05, topSpeed());
    G.dry += dt;
    if (!balls.length) return lose();
    G.foe -= dt;
    if (G.foe < 0 && foes.length < 2) {
      G.foe = rnd(11, 18);
      const kind = Math.random() < 0.6 ? 0 : 1, mesh = make('foe_' + CHAPTERS[chapter].foes[kind][0]), x = Math.random() < 0.5 ? -7 : 7, mark = new THREE.Mesh(markGeo, markMat);
      mark.position.set(x, PY, -0.5); mark.visible = false; scene.add(mesh, mark);
      foes.push({ x, y: TOP + 0.3, x0: x, t: 0, mesh, mark, big: kind === 1, hp: kind ? 2 : 1, cool: 0, hit: 0 });
      if (!G.warned && !G.demo) { G.warned = true; toast(tr(CHAPTERS[chapter].foes[kind].slice(1)), T('Сбейте мячом. Касаться ракеткой нельзя!', 'Hit it with the ball. Do not touch it with the paddle!')); }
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
      if (f) { f.cool = 0; hitFoe(f); } else if (b) hitBrick(b, true);
      if (G.state === 'clear' || G.state === 'finale') return;
    }
  }
  for (const f of [...foes]) {
    // У ракетки противник перестаёт метаться и падает прямо: от него можно увернуться
    f.t += dt; f.cool -= dt; f.y -= 2.6 * dt;
    if (f.y > -6) f.x = clamp(f.x0 + Math.sin(f.t * 1.1) * 4.6, -12, 12);
    // Касание ракеткой отнимает жизнь
    if (Math.abs(f.y - PY) < 1 && Math.abs(f.x - pad.x) < pad.w / 2 + (f.big ? 1 : 0.7)) { if (G.state === 'play' && !G.demo) { say(tr(CHAPTERS[chapter].foes[f.big ? 1 : 0].slice(1)), T('Противника нельзя касаться ракеткой', 'Never touch a foe with the paddle')); return lose(); } dropFoe(f); }
    else if (f.y < LOST) dropFoe(f);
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
    if (G.state === 'clear' || G.state === 'finale') return;
  }
  const f = foes.find(f => Math.hypot(f.x - b.x, f.y - b.y) < (f.big ? 1.45 : 1.05) + R);
  if (f) {
    const a = Math.atan2(b.x - f.x, b.y - f.y); b.vx = Math.sin(a) * G.speed; b.vy = Math.cos(a) * G.speed;
    hitFoe(f);
  }
}

/* ---------- Интерфейс ---------- */
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
const img = (id, name, cls = '') => `<img class="${cls}" src="${icons[id]}" alt="${esc(name)}" title="${esc(name)}">`;
// Подписи, которые стоят прямо в index.html
function labels() {
  document.documentElement.lang = T('ru', 'en');
  document.title = T('Золотые листы: арканоид по Книге Мормона', 'Golden Plates: a Book of Mormon brick breaker');
  document.querySelectorAll('[data-ru]').forEach(e => { e.textContent = e.dataset[T('ru', 'en')]; });
  $('snd').textContent = muted ? T('звук выключен', 'sound off') : T('звук', 'sound');
  document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.lang === lang));
}
function setLang(n) {
  lang = n; store('lang', T('ru', 'en')); labels(); hud(); writeVerse();
  if (!$('panel').hidden && screen) { const y = $('panel').scrollTop; screen(); $('panel').scrollTop = y; shownAt = 0; }
  else if (G.state === 'ready') invite();
  else hush();
}
function hud() {
  const l = LEVELS[G.level];
  $('score').textContent = num(G.demo ? 0 : G.score); $('best').textContent = num(G.best); $('karat').textContent = num(hero.k);
  $('where').textContent = tr(CHAPTERS[chapter].name); $('level').textContent = l.verse ? tr(l.at) : `${l.n + 1}/3`; $('level').classList.toggle('ref', !!l.verse);
  $('lives').innerHTML = '<i></i>'.repeat(clamp(G.lives, 0, 8)); $('lives').setAttribute('aria-label', T('Жизней: ', 'Lives: ') + G.lives);
  const p = !G.demo && (G.curse || G.power);
  $('bonus').innerHTML = p ? `<b class="${CAPS[p].bad ? 'bad' : ''}" style="background:${CAPS[p].color}">${p}</b><br>${tr(CAPS[p].name)}` : '';
  $('loot').innerHTML = lootRow();
}
// Камни уровня по порядку: тень, пойман или упущен; последней стоит реликвия
function lootRow() {
  const c = CHAPTERS[chapter], q = LEVELS[G.level].relic;
  return G.slots.map(s => img(c.id + 's' + s.k, tr(c.stones[s.k].name), s.got ? 'got' : s.got === false ? 'lost' : '')).join('') + img(q.id, tr(q.name), G.relicGot ? 'got' : '');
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
  if (b.dataset.lang) setLang(+b.dataset.lang);
  else if (b.dataset.act) acts[b.dataset.act]();
  else if (b.dataset.level) newGame(+b.dataset.level);
  else if (b.dataset.buy) buy(b.dataset.buy);
});
function hidePanel() { $('panel').hidden = true; document.activeElement?.blur?.(); window.focus(); }
const help = () => `<div class="keys"><span><kbd>←</kbd> <kbd>→</kbd></span><div>${T('двигать ракетку (или A и D)', 'move the paddle (or A and D)')}</div><span><kbd>${T('Пробел', 'Space')}</kbd></span><div>${T('запустить мяч, стрелять лазером', 'launch the ball, fire the laser')}</div><span><kbd>P</kbd> <kbd>M</kbd> <kbd>L</kbd></span><div>${T('пауза, звук, язык', 'pause, sound, language')}</div></div>
  <div class="caps">${Object.entries(CAPS).map(([k, c]) => `<div class="${c.bad ? 'bad' : ''}"><b style="background:${c.color}">${k}</b>${tr(c.name)}</div>`).join('')}</div>`;
const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const credit = p => `<p class="shot">${T('На поле', 'On the field')}: ${tr(p.place)}. ${T('Фото', 'Photo')}: ${link(p.url, p.author)}, ${link(p.licenseUrl, p.license)}, ${T('обработано', 'edited')}.</p>`;
// Стих целиком и ссылка на официальный текст
function verseCard(l) {
  const [book, ch, vs] = l.ref, first = parseInt(vs, 10), ids = vs.split(',').map(p => p.split('-').map(v => 'p' + v).join('-')).join(',');
  return `<div class="verse"><q>${l[T('ru', 'en')]}</q>${link(`https://www.churchofjesuschrist.org/study/scriptures/bofm/${BOOKS[book][2]}/${ch}?lang=${T('rus', 'eng')}&id=${ids}#p${first}`, `${tr(l.at)}. ${T('Официальный текст', 'Official text')}`)}</div>`;
}
const links = back => [[T('Главы', 'Chapters'), () => world(back), 1], [T('Мастерская', 'Workshop'), () => shop(back), 1]];
function title() {
  const i = nextLevel(), l = LEVELS[i];
  show(title, T('Золотые листы', 'Golden Plates'), `<p>${T('Арканоид по Книге Мормона. Разбивайте блоки и сбивайте противников, и на поле слово за словом проступит стих. Ловите камни и ищите спрятанную реликвию.', 'A Book of Mormon brick breaker. Break blocks and hit foes, and a verse appears word by word. Catch the stones and find the hidden relic.')}</p>
    <p>${T('Летающих противников сбивайте мячом: касание ракеткой отнимает жизнь. Тёмные капсулы вредят.', 'Hit flying foes with the ball: touching one with the paddle costs a life. Dark capsules do harm.')}</p>` + help(),
    [[hero.done.length ? `${T('Дальше', 'Next')}: ${tr(l.name)}` : T('Играть', 'Play'), () => newGame()], ...links(title)]);
}
function results() {
  const i = G.level, l = LEVELS[i], n = G.slots.filter(s => s.got).length, c = CHAPTERS[l.chapter], verses = versesOf(l.chapter).filter(v => v !== i && !isDone(v));
  G.state = 'result';
  const go = to => {
    // Внутри попытки жизни и счёт переходят дальше, за пройденную главу даётся ещё одна жизнь
    if (!l.verse && !LEVELS[to].verse) { if (LEVELS[to].n === 0) G.lives++; enter(to); } else newGame(to);
  };
  const buttons = [];
  if (l.verse) { if (verses.length) buttons.push([`${T('Дальше', 'Next')}: ${tr(LEVELS[verses[0]].at)}`, () => go(verses[0])]); if (nextLevel() !== verses[0]) buttons.push([`${T('К истории', 'To the story')}: ${tr(LEVELS[nextLevel()].name)}`, () => newGame(), buttons.length]); }
  else {
    if (i + 1 < WHOLE) buttons.push([`${T('Дальше', 'Next')}: ${tr((l.n === 2 ? CHAPTERS[l.chapter + 1] : LEVELS[i + 1]).name)}`, () => go(i + 1)]);
    if (l.n === 2 && verses.length) buttons.push([`${T('Стихи главы', 'Chapter verses')}: ${verses.length}`, () => go(verses[0]), buttons.length]);
  }
  show(results, G.cleared ? T('Глава пройдена', 'Chapter complete') : T('Уровень пройден', 'Level complete'), `${verseCard(l)}<div class="haul">${lootRow()}</div>
    <p>${T(`Камней поймано: ${n} из ${G.slots.length}`, `Stones caught: ${n} of ${G.slots.length}`)}. ${tr(l.relic.name)}: ${G.relicGot ? T('у вас', 'yours') : T('не поймано, можно сыграть уровень ещё раз', 'missed, you can replay the level')}. <b>${T('Заработано', 'Earned')}: ${karat(G.won)}</b>.</p>`,
    [...buttons, ...links(results)]);
}
function over() {
  const i = G.level, l = LEVELS[i], best = G.score && G.score >= G.best, lost = inRun(), first = l.chapter * 3;
  G.state = 'over'; clearField();
  // Проигрыш в незаконченной главе: её основные уровни надо пройти заново. Реликвии, камни и стихи остаются
  if (lost) { const c = CHAPTERS[l.chapter]; hero.done = hero.done.filter(k => !c.levels.some((_, n) => k === c.id + (n + 1))); hero.run = null; keep(); }
  const again = lost ? first : i;
  const view = () => show(view, T('Жизни кончились', 'Out of lives'), `<p>${tr(CHAPTERS[l.chapter].name)}, «${tr(l.name)}». ${T('Счёт', 'Score')} ${num(G.score)}.${best ? T(' Это новый рекорд!', ' A new record!') : ''}</p>
    <p>${lost ? T('Глава начнётся с первого уровня. Пройденные главы остаются открытыми, сокровища остаются у вас.', 'The chapter starts over from its first level. Completed chapters stay open and you keep your treasures.') : T('Уровень можно сыграть ещё раз, прогресс не потерян.', 'You can try the level again. No progress is lost.')}</p>`,
    [[lost ? T('Начать главу заново', 'Restart the chapter') : T('Ещё раз', 'Try again'), () => newGame(again)], ...links(view)]);
  view(); tune([392, 349, 311, 262], 0.18);
}
function world(back) {
  const verses = LEVELS.filter((l, i) => l.verse && isDone(i)).length;
  show(() => world(back), T('Главы', 'Chapters'), `<p>${T(`Глав пройдено: ${hero.cleared.length} из ${CHAPTERS.length}. Стихов: ${verses} из ${VERSES.length}. Пройденные главы остаются открытыми. За три реликвии и три камня главы: ${karat(SET_K)}.`, `Chapters completed: ${hero.cleared.length} of ${CHAPTERS.length}. Verses: ${verses} of ${VERSES.length}. Completed chapters stay open. Three relics and three stones of a chapter earn ${karat(SET_K)}.`)}</p>
    <div class="world">${CHAPTERS.map((c, ci) => `<section class="${chapterOpen(ci) ? '' : 'shut'}" style="background:${c.table}"><h3>${ci + 1}. ${tr(c.name)}${isCleared(ci) ? ' ✓' : ''}${hero.sets.includes(c.id) ? ' ★' : ''}</h3>
      <div class="shelf">${c.levels.map((q, n) => { const has = hero.relics.includes(c.id + (n + 1)); return img(c.id + (n + 1), has ? tr(q.relic) : T('Не найдена', 'Not found'), has ? 'got' : ''); }).join('')}</div>
      <div class="gems">${c.stones.map((d, n) => { const k = hero.stones[c.id + n] || 0; return `<span>${img(c.id + 's' + n, tr(d.name), k ? 'got' : '')}${tr(d.name)}${k ? ` ×${k}` : ''}</span>`; }).join('')}</div>
      <div class="lv">${c.levels.map((l, n) => { const i = ci * 3 + n; return `<button data-level="${i}" title="${esc(tr(l.name))}" aria-label="${esc(`${tr(c.name)}, ${n + 1}: ${tr(l.name)}`)}" ${isOpen(i) ? '' : 'disabled'}>${n + 1}${isDone(i) ? ' ✓' : ''}</button>`; }).join('')}</div>
      ${versesOf(ci).length ? `<div class="vv">${versesOf(ci).map(i => { const l = LEVELS[i]; return `<button data-level="${i}" class="${isDone(i) ? 'ok' : ''}" title="${esc(tr(l.name))}" aria-label="${esc(`${tr(l.at)}: ${tr(l.name)}`)}${isDone(i) ? T(', пройден', ', completed') : ''}" ${isOpen(i) ? '' : 'disabled'}>${tr(l.at)}</button>`; }).join('')}</div>` : ''}</section>`).join('')}</div>
    <p class="fine">${T('Стихи: списки семинарии doctrinal mastery и scripture mastery. Русский перевод сделан для игры, официальный текст открывается по ссылке после уровня. Игра не является изданием Церкви Иисуса Христа Святых последних дней.', 'Verses: the seminary doctrinal mastery and scripture mastery lists. The official text is linked after each level. This game is not a product of The Church of Jesus Christ of Latter-day Saints.')}</p>`,
    [[T('Назад', 'Back'), back]], true);
}
function shop(back) {
  show(() => shop(back), T('Мастерская', 'Workshop'), `<p>${T('У вас', 'You have')} <b>${karat(hero.k)}</b>. ${T('Траты не убирают камни и реликвии из коллекции.', 'Spending does not remove stones or relics from your collection.')}</p>
    <div class="shop">${UPGRADES.map(u => { const l = up(u.id), c = u.cost[l]; return `<div><div><h3>${tr(u.name)}</h3>${tr(u.text)}<div class="pips">${u.cost.map((_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>
      <button data-buy="${u.id}" ${c === undefined || c > hero.k ? 'disabled' : ''}>${c === undefined ? T('Куплено', 'Owned') : karat(c)}</button></div>`; }).join('')}</div>`, [[T('Назад', 'Back'), back]], true);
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
  if (G.demo || !['play', 'ready', 'dying', 'finale', 'clear'].includes(G.state)) return;
  before = G.state; G.state = 'pause'; release(); paused();
}
function paused() {
  const l = LEVELS[G.level];
  show(paused, T('Пауза', 'Paused'), `<p>${tr(CHAPTERS[chapter].name)}, «${tr(l.name)}». ${T('Счёт', 'Score')} ${num(G.score)}.</p>` + help() + credit(PHOTOS[l.key]), [[T('Продолжить', 'Resume'), resume], ...links(paused)]);
}
function resume() {
  G.state = before; hidePanel();
  if (before === 'ready') invite();
}
function press() {
  if (G.state === 'ready') { G.state = 'play'; hush(); balls.forEach(b => b.stuck && launch(b)); }
  else if (G.state === 'finale') { if (G.t > READ_T && !treasureLeft()) levelDone(); } // всё собрано, ждать не обязательно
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
  if (e.code === 'KeyM') { muted = !muted; labels(); return; }
  if (e.code === 'KeyL' && !e.repeat) { setLang(1 - lang); return; }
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
  if (!CALM) stoneMat[chapter].forEach((m, i) => { m.envMapIntensity = 1.6 + Math.sin(performance.now() / 420 + i * 2) * 0.7; });
  net.visible = G.net > 0 && !G.demo;
  for (const l of bolts) l.mesh.position.set(l.x, l.y, 0.4);
  for (const f of foes) {
    // Смотрит на игрока, покачивается, крылья машут
    const o = f.mesh, flap = Math.sin(f.t * 13) * 0.7;
    o.position.set(f.x, f.y, 1.1 + Math.sin(f.t * 3) * 0.2); f.hit *= Math.exp(-dt * 8); o.scale.setScalar((f.big ? CHAPTERS[chapter].foes[1][0] === 'lion' ? 0.95 : 1.6 : 1.15) * (1 + f.hit * 0.25));
    f.mark.visible = f.y < 2 && f.y > PY - 2; f.mark.position.x = f.x; f.mark.scale.setScalar(1 + Math.sin(f.t * 9) * 0.12);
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
  labels();
  if (saved && saved.map && saved.v === 3) {
    Object.assign(G, { demo: false, score: saved.score, lives: saved.lives, nextLife: saved.nextLife });
    loadLevel(saved.level, saved.map, saved.treasure); serve(); hud(); pause();
  } else { loadLevel(nextLevel()); serve(); hud(); title(); }
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => {
  if (G.demo || ['over', 'finale', 'clear', 'result'].includes(G.state) || G.lives < 1) return {};
  const map = Array(grid.length * COLS).fill(0); bricks.forEach(b => { map[b.r * COLS + b.c] = b.hp; });
  return { v: 3, level: G.level, score: G.score, lives: G.lives, nextLife: G.nextLife, map,
    treasure: { slots: G.slots, relicGot: G.relicGot, relic: G.relic && [G.relic.r, G.relic.c], words: G.words, gems: bricks.filter(b => b.gem !== undefined).map(b => [b.r, b.c, b.gem]) } };
});
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
