// Убирает из GLB служебные поля и складывает модели в models.js как base64
import fs from 'fs';
const strip = o => { if (o && typeof o === 'object') { delete o.extras; Object.values(o).forEach(strip); } return o; };
const rows = fs.readdirSync('out').filter(f => f.endsWith('.glb')).sort().map(f => {
  const b = fs.readFileSync('out/' + f), n = b.readUInt32LE(12);
  let j = JSON.stringify(strip(JSON.parse(b.subarray(20, 20 + n))));
  while (Buffer.byteLength(j) % 4) j += ' ';
  const js = Buffer.from(j), bin = b.subarray(20 + n), h = Buffer.alloc(20);
  h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + js.length + bin.length, 8);
  h.writeUInt32LE(js.length, 12); h.write('JSON', 16);
  return `  ${f.slice(0, -4)}: "${Buffer.concat([h, js, bin]).toString('base64')}"`;
});
fs.writeFileSync('models.js', '// Модели из models/*.sculta, собраны движком Sculta (build.sh). GLB в base64.\nconst MODELS = {\n' + rows.join(',\n') + '\n};\n');
