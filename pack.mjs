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

// Снимки для поля вместе с подписями
const shots = JSON.parse(fs.readFileSync('photos/photos.json', 'utf8')).map(({ file, ...p }) => '  ' + JSON.stringify({ ...p, src: 'data:image/jpeg;base64,' + fs.readFileSync('photos/' + file, 'base64') }));
fs.writeFileSync('photos.js', '// Фотографии поля из photos/, по одной на уровень. Авторы и лицензии: photos/README.md\nconst PHOTOS = [\n' + shots.join(',\n') + '\n];\n');
const md = s => s.replace(/([|*_\[\]])/g, '\\$1');
fs.writeFileSync('photos/README.md', `# Фотографии поля

Снимки взяты с Викисклада. Они обрезаны до формата поля, приглушены по яркости и увеличены. Обработанные снимки распространяются на условиях лицензии исходного снимка, она указана в таблице.

| Файл | Место | Исходный снимок | Автор | Лицензия |
| --- | --- | --- | --- | --- |
${JSON.parse(fs.readFileSync('photos/photos.json', 'utf8')).map(p => `| ${p.file} | ${p.place} | [${md(p.title)}](<${p.url}>) | ${md(p.author)} | [${p.license}](${p.licenseUrl}) |`).join('\n')}
`);
