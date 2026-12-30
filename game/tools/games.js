/* Puts every folder of games/order.json on every page and in the server.
   node game/tools/games.js         write
   node game/tools/games.js check   only say whether something is out of date */
const fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '..'),
  read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const games = JSON.parse(read('games/order.json')),
  check = process.argv[2] === 'check';
const each = (file, line) => games.map((g) => line(`games/${g}/${file}`)).join('\n');
const script = (f) => `<script src="${f}"></script>`,
  style = (f) => `<link rel="stylesheet" href="${f}">`;
const NOTE = 'games: written by tools/games.js';
const scripts = ['rules.js', 'words.js', 'view.js'].map((f) => each(f, script)).join('\n');

const jobs = ['index.html', 'play.html', 'host.html', 'screen.html'].flatMap((page) => [
  [page, `<!-- ${NOTE} styles -->`, '<!-- end games styles -->', each('style.css', style)],
  [page, `<!-- ${NOTE} scripts -->`, '<!-- end games scripts -->', scripts],
]);
jobs.push(['server/worker.js', `/* ${NOTE} */`, '/* end games */', each('rules.js', (f) => `import '../${f}';`)]);

let old = 0;
for (const [file, from, to, inside] of jobs) {
  const s = read(file),
    a = s.indexOf(from),
    b = s.indexOf(to);
  if (a < 0 || b < a) throw new Error(`${file} has lost its "${from}" marks`);
  const now = s.slice(0, a) + from + '\n' + inside + '\n' + s.slice(b);
  if (now === s) continue;
  old++;
  console.log(`${file} ${check ? 'is out of date' : 'updated'}`);
  if (!check) fs.writeFileSync(path.join(root, file), now);
}
if (check && old) {
  console.log('Run: node game/tools/games.js');
  process.exit(1);
}
