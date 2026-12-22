/* Packs everything into one file that opens with a double-click, no web server needed:  node tools/build.js  ->  aquarium.html */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script');
const files = {}; for (const f of fs.readdirSync(path.join(root, 'assets'))) files[f] = fs.readFileSync(path.join(root, 'assets', f)).toString('base64');
const out = fs.createWriteStream(path.join(root, 'aquarium.html'));
const credits = '<!--\n' + fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8').replace(/--+/g, '-') + '-->'; // the scans' licences ask for credit wherever they go
out.write(read('index.html').replace('<link rel="license" href="CREDITS.md">', () => credits).replace(/<\\\/script/g, '</script').replace(/<script src="([^"]+)"><\/script>/g, (m, f) =>
  '<script>\n' + read(f) + '\n</script>' + (f === 'js/util.js' ? '\n<script>AQ.EMBED=' + JSON.stringify(files) + '</script>' : '')));
out.end(() => console.log('aquarium.html', (fs.statSync(path.join(root, 'aquarium.html')).size / 1e6).toFixed(1) + ' MB'));
