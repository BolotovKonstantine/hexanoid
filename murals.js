// Мозаики поля: у каждой страны свой пейзаж. Рисуется на маленьком холсте, плитки берут с него цвет.
// Координаты те же, что в игре: x от -13 до 13, y от -17.5 (низ) до 15.5 (верх).
const MURALS = {
  egypt: p => {
    p.sky('#1a4c86', '#3f86a8'); p.circ(7.5, 7, 2.8, '#f4b63c'); p.circ(7.5, 7, 1.9, '#ffd872');
    p.poly('#c98a3a', -13, -5, -4, 5.5, 5, -5); p.poly('#e8b35a', -13, -5, -4, 5.5, -2, -5);
    p.poly('#b3742e', 2, -5, 8, 1.6, 13.5, -5); p.poly('#d99f4a', 2, -5, 8, 1.6, 9, -5);
    p.rect(-13, -18, 26, 13.2, '#c08a42'); p.poly('#1f7f94', -13, -8.5, 13, -7, 13, -10.5, -13, -12);
    for (let i = -12; i < 13; i += 4) p.wave(i, -9.6, 1.6, '#5cc0c4');
    p.palm(-9.5, -13.5, 5, '#6b4324', '#2f8a4c'); p.palm(10, -15.5, 4.4, '#6b4324', '#2f8a4c');
  },
  india: p => {
    p.fill('#7a1f52'); // мандала-лотос
    [[11.5, 16, '#a33a5e'], [9, 16, '#e0803a'], [6.6, 12, '#c2305e'], [4.4, 12, '#f2b04a'], [2.6, 8, '#7a1f52']].forEach(([r, n, c]) => p.petals(0, -2.5, r, n, c));
    p.circ(0, -2.5, 1.5, '#ffd872');
    for (const x of [-13, 13]) for (const y of [-17.5, 13]) { p.petals(x, y, 5.5, 12, '#e0803a'); p.petals(x, y, 3.4, 10, '#f2b04a'); }
  },
  china: p => {
    p.sky('#0f4f56', '#5aa08a'); p.circ(-6.5, 6.5, 2.8, '#f0e6bc');
    p.hill(-7, -3, 7, 8, '#3f8a78'); p.hill(5, -3, 8, 11, '#2f7a6a'); p.hill(-1, -6, 9, 7, '#236656'); p.hill(10, -8, 8, 7, '#1c5548');
    p.line('#d9a45a', 1.5, -13, -9.5, -8.5, -7.5, -4, -8.5, 1, -5, 5, -5.8, 9, -2.6, 13, -3.6); for (const [x, y] of [[-8.5, -7], [1, -4.6], [9, -2.2]]) { p.rect(x - 1.3, y - 2, 2.6, 3.4, '#d0603f'); p.poly('#f0c05a', x - 2, y + 1.4, x, y + 3, x + 2, y + 1.4); }
    p.rect(-13, -18, 26, 5.5, '#17685e'); for (let i = -11; i < 13; i += 5) { p.wave(i, -14, 1.8, '#6cc0a8'); p.wave(i + 2.5, -16, 1.8, '#6cc0a8'); }
    p.cloud(5, 9.5, '#cfe4d4'); p.cloud(-3, 2.6, '#a9d0c0');
  },
  japan: p => {
    p.sky('#3a3f7c', '#d58aa6'); p.circ(6.5, 5, 3.4, '#e4473c');
    p.hill(-2.5, -8, 12, 13, '#4d5a9a', 1); p.poly('#eef0f8', -5.4, 1.8, -3.4, 5, -1.6, 5, 0.4, 1.8, -0.8, 2.6, -1.8, 1.2, -2.8, 2.6, -4, 1.2);
    p.rect(-13, -18, 26, 10, '#2a4a86');
    for (let r = 0; r < 5; r++) for (let i = -7; i <= 7; i++) { const x = i * 3.2 + (r % 2) * 1.6, y = -8.8 - r * 2; p.circ(x, y, 1.7, '#8fb2da'); p.circ(x, y, 1.15, '#2f5a9c'); }
  },
  russia: p => {
    p.sky('#27356e', '#8a86b8'); p.circ(-8, 9, 1.8, '#f6eec8'); for (const [x, y] of [[-3, 11], [2, 9.5], [8, 11], [11, 7], [-11, 5]]) p.circ(x, y, 0.45, '#fff');
    for (const [x, h, w, c] of [[-6, -7, 1.7, '#2fa86a'], [6, -7, 1.7, '#4a7ae0'], [0, -6, 2.3, '#f2b434']]) { p.rect(x - w * 0.6, -12, w * 1.2, h + 12, '#e6d8cc'); p.onion(x, h, w, c); }
    p.rect(-8.5, -14, 17, 5.4, '#c0403a'); for (const x of [-5.5, 0, 5.5]) p.arch(x, -14, 1.1, 2.6, '#f0c860');
    p.hill(-10, -18, 8, 6, '#dfe8f4'); p.hill(10, -18, 8, 6, '#c4d4ea'); p.rect(-13, -18, 26, 3.6, '#eef4fb');
    for (const [x, y, s] of [[-11, -11.5, 1], [11, -11.5, 1.1]]) p.fir(x, y, s * 4, '#1f6a50');
  },
  norway: p => {
    p.sky('#22336a', '#3f7f96'); // сияние, фьорд
    p.band('#3fd08a', 9.5, 2.2, 1.6); p.band('#2fa8a0', 6.6, 1.6, 1.9); p.band('#7a6ad0', 12.6, 1.4, 1.3);
    p.poly('#6a7f9c', -13, -12, -13, -4, -9.5, -0.6, -6, -6, -3.5, -5, 0.5, -12); p.poly('#f2f8fc', -11.6, -2.6, -9.5, -0.6, -7.4, -4, -8.8, -3.2, -10, -4.4);
    p.poly('#566a88', 0, -12, 4.5, -4, 6.5, -6, 9.5, -0.4, 13, -5, 13, -12); p.poly('#f2f8fc', 7.8, -3.6, 9.5, -0.4, 11.8, -3.4, 10.4, -2.8, 9.4, -4.4);
    p.rect(-13, -18, 26, 6.2, '#2a6488'); for (let i = 0; i < 7; i++) p.wave(-10.5 + (i * 7) % 22, -13 - i * 0.65, 1.7, i % 2 ? '#4fd0b0' : '#7ab4d4');
    p.rect(-6.6, -12, 3, 2, '#d8503f'); p.poly('#f2f8fc', -7.2, -10, -5.1, -8.4, -3, -10);
  },
  mexico: p => {
    p.sky('#c8502e', '#f2a53a'); p.rays(0, 3, 12, 16, '#e87a30'); p.circ(0, 3, 4.6, '#ffd04a'); p.circ(0, 3, 3.3, '#f28a2e');
    p.hill(-9, -9, 8, 6, '#a03a4a', 1); p.hill(9, -9, 9, 7, '#8a2f4a', 1);
    p.rect(-13, -18, 26, 9.2, '#0f7a74'); for (let i = 0; i < 9; i++) { const x = -12 + i * 3; p.poly('#f2c04a', x - 1.5, -17.5, x, -15.4, x + 1.5, -17.5); p.poly('#d8483a', x - 0.8, -17.5, x, -16.4, x + 0.8, -17.5); }
    p.cactus(-8.5, -13.5, 6.5, '#2f9a5a'); p.cactus(8.5, -14, 5.4, '#2f9a5a');
  },
  brazil: p => {
    p.sky('#1f6aa8', '#7ac8c0'); p.circ(6, 8, 2.4, '#ffe07a'); p.hill(-6, -6, 5, 13, '#2f7a5a', 0.6); p.hill(1, -6, 8, 6, '#3a8a5c'); p.hill(9, -6, 6, 9, '#286a50', 0.7);
    p.rect(-13, -18, 26, 11.5, '#17699c'); for (let i = 0; i < 6; i++) p.wave(-10 + i * 4, -8.4 - (i % 2), 1.7, '#7ad0d8');
    p.poly('#e8d49a', -13, -11.5, 13, -13.5, 13, -18, -13, -18); for (let i = -13; i < 14; i += 2) p.poly(i % 4 ? '#2c3440' : '#eee8d8', i, -18, i + 1, -16, i + 2, -18);
    p.palm(-10, -13, 7, '#7a5230', '#2f9a4a'); p.palm(10.4, -14.5, 6, '#7a5230', '#2f9a4a');
  },
  tanzania: p => {
    p.sky('#8a2f3a', '#f08a34'); p.circ(-4.5, -1, 4.4, '#ffce5a'); p.hill(5, -7, 10, 11, '#7a4a5a', 0.8); p.poly('#f4ecec', 2.3, 1.4, 3.6, 3.8, 6.4, 3.8, 7.7, 1.4, 6, 2, 5, 1, 3.8, 2);
    p.rect(-13, -18, 26, 11, '#a8662a'); p.rect(-13, -13.5, 26, 5, '#c8863a'); p.rect(-13, -18, 26, 3, '#7a4420');
    p.line('#3a2018', 0.8, -9, -15, -8.6, -6.5); p.line('#3a2018', 0.6, -8.7, -9, -11, -6.2); for (const [x, y, w] of [[-8.6, -5.6, 5], [-11, -5, 3], [-6.4, -4.6, 3.4]]) p.oval(x, y, w, 0.9, '#3a5a2a');
    p.line('#3a2018', 0.55, 7, -14.5, 7, -10.5); p.line('#3a2018', 0.55, 9.4, -14.5, 9.4, -10.5); p.oval(8.2, -10.4, 2, 0.9, '#3a2018'); p.line('#3a2018', 0.6, 6.8, -10, 5.6, -5.4); p.oval(5.2, -5.2, 0.9, 0.5, '#3a2018');
  },
  australia: p => {
    p.sky('#d8603a', '#f4b86a'); p.oval(0, -1.5, 11, 5.2, '#a83a28'); p.oval(1.5, -0.6, 7, 3.4, '#c4492e'); p.rect(-13, -7, 26, 5.4, '#c8783a');
    p.rect(-13, -18, 26, 11.4, '#0f7a98'); p.poly('#e8d8a4', -13, -6.4, 13, -5.4, 13, -7.4, -13, -8.4); // спираль и точки
    for (const [x, y, r] of [[-7, -12.6, 3.6], [7, -12.2, 3.6], [0, -15.4, 2.4], [-8, 9, 3.2], [8, 9, 3.2]]) for (let k = 0; k < 3; k++) p.ring(x, y, r - k * 1.15, k % 2 ? '#f4d8a0' : '#f0a040');
    p.circ(0, 9.5, 2.2, '#fff0b8');
  },
};

// Рисует пейзаж и возвращает функцию «цвет в точке поля»
function paintMural(id) {
  const K = 10, cv = document.createElement('canvas'); cv.width = 26 * K; cv.height = 33 * K;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.setTransform(K, 0, 0, -K, 13 * K, 15.5 * K);
  const path = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); }, T = Math.PI * 2;
  const p = {
    fill: c => p.rect(-13, -18, 26, 34, c),
    sky: (a, b) => { const q = g.createLinearGradient(0, 15, 0, -8); q.addColorStop(0, a); q.addColorStop(1, b); p.fill(q); },
    rect: (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); },
    circ: (x, y, r, c) => path(c, () => g.arc(x, y, r, 0, T)),
    oval: (x, y, a, b, c) => path(c, () => g.ellipse(x, y, a, b, 0, 0, T)),
    poly: (c, ...q) => path(c, () => { for (let i = 0; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); }),
    line: (c, w, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); },
    ring: (x, y, r, c) => { g.strokeStyle = c; g.lineWidth = 0.6; g.beginPath(); g.arc(x, y, r, 0, T); g.stroke(); },
    wave: (x, y, w, c) => { g.strokeStyle = c; g.lineWidth = 0.55; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y + 0.9, x, y); g.quadraticCurveTo(x + w / 2, y - 0.9, x + w, y); g.stroke(); },
    band: (c, y, h, k) => { g.strokeStyle = c; g.lineWidth = h; g.beginPath(); for (let x = -14; x <= 14; x++) g.lineTo(x, y + Math.sin(x * 0.42 * k) * 1.3); g.stroke(); },
    hill: (x, y, w, h, c, sharp = 0.4) => path(c, () => { g.moveTo(x - w, y); g.bezierCurveTo(x - w * 0.45, y + h * 0.15, x - w * (0.55 - sharp * 0.4), y + h, x, y + h); g.bezierCurveTo(x + w * (0.55 - sharp * 0.4), y + h, x + w * 0.45, y + h * 0.15, x + w, y); }),
    petals: (x, y, r, n, c) => { for (let i = 0; i < n; i++) path(c, () => g.ellipse(x + Math.cos(i / n * T) * r * 0.62, y + Math.sin(i / n * T) * r * 0.62, r * 0.4, r * 1.9 / n, i / n * T, 0, T)); },
    rays: (x, y, r, n, c) => { for (let i = 0; i < n; i++) p.poly(c, x, y, x + Math.cos((i - 0.25) / n * T) * r, y + Math.sin((i - 0.25) / n * T) * r, x + Math.cos((i + 0.25) / n * T) * r, y + Math.sin((i + 0.25) / n * T) * r); },
    cloud: (x, y, c) => { p.oval(x, y, 3, 0.8, c); p.oval(x - 0.8, y + 0.7, 1.5, 0.9, c); },
    palm: (x, y, h, a, b) => { p.line(a, 0.7, x, y, x + 0.5, y + h); for (let i = 0; i < 6; i++) { const t = -0.35 + i * 0.77; g.strokeStyle = b; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x + 0.5, y + h); g.quadraticCurveTo(x + 0.5 + Math.cos(t) * 2, y + h + Math.sin(t) * 2 + 0.8, x + 0.5 + Math.cos(t) * 3, y + h + Math.sin(t) * 2 - 0.7); g.stroke(); } },
    onion: (x, y, w, c) => path(c, () => { g.moveTo(x - w * 0.6, y); g.bezierCurveTo(x - w * 1.9, y + w * 1.3, x - w * 0.3, y + w * 1.8, x, y + w * 3); g.bezierCurveTo(x + w * 0.3, y + w * 1.8, x + w * 1.9, y + w * 1.3, x + w * 0.6, y); }),
    arch: (x, y, w, h, c) => { p.rect(x - w, y, w * 2, h, c); p.circ(x, y + h, w, c); },
    fir: (x, y, h, c) => { for (let i = 0; i < 3; i++) p.poly(c, x - h * (0.42 - i * 0.09), y + i * h * 0.27, x, y + h * (0.5 + i * 0.25), x + h * (0.42 - i * 0.09), y + i * h * 0.27); },
    cactus: (x, y, h, c) => { p.line(c, 1.5, x, y, x, y + h); p.line(c, 1, x, y + h * 0.35, x - 2, y + h * 0.35, x - 2, y + h * 0.7); p.line(c, 1, x, y + h * 0.5, x + 2, y + h * 0.5, x + 2, y + h * 0.85); },
  };
  MURALS[id](p);
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  return (x, y, color) => {
    const i = (Math.min(cv.height - 1, Math.max(0, Math.round((15.5 - y) * K))) * cv.width + Math.min(cv.width - 1, Math.max(0, Math.round((x + 13) * K)))) * 4;
    return color.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, 'srgb');
  };
}
