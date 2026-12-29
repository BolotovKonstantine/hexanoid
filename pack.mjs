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

// Снимки для поля: подписи в photos.js, сама картинка каждого уровня в своём файле, чтобы игра открывалась быстро и без сервера
const list = JSON.parse(fs.readFileSync('photos/photos.json', 'utf8'));
fs.rmSync('photos/data', { recursive: true, force: true }); fs.mkdirSync('photos/data', { recursive: true });
for (const { key } of list) fs.writeFileSync(`photos/data/${key}.js`, `PRINTS.${key} = "data:image/jpeg;base64,${fs.readFileSync(`photos/${key}.jpg`, 'base64')}";\n`);
fs.writeFileSync('photos.js', '// Подписи к фотографиям поля, по одной на уровень. Картинки: photos/data/, авторы и лицензии: photos/README.md\nconst PRINTS = {};\nconst PHOTOS = {\n' + list.map(({ key, ...p }) => `  ${key}: ${JSON.stringify(p)}`).join(',\n') + '\n};\n');
const md = s => s.replace(/([|*_\[\]])/g, '\\$1');
fs.writeFileSync('photos/README.md', `# Фотографии поля / Field photos

Снимки взяты с Викисклада. Они обрезаны до формата поля, приглушены по яркости и увеличены. Обработанные снимки распространяются на условиях лицензии исходного снимка, она указана в таблице. Снимки подобраны по настроению и не означают, что события происходили именно в этих местах.

The photos come from Wikimedia Commons. They were cropped, toned down and upscaled; the edited versions are available under the licence of the original, listed below. They illustrate the mood of a level and make no claim about where events took place.

| Файл | Место / Place | Исходный снимок | Автор | Лицензия |
| --- | --- | --- | --- | --- |
${list.map(p => `| ${p.key}.jpg | ${p.place.join(' / ')} | [${md(p.title)}](<${p.url}>) | ${md(p.author)} | [${p.license}](${p.licenseUrl}) |`).join('\n')}
`);
