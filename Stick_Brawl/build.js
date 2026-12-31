// node build.js          -> joins src/ into the single playable file stick-brawl.html
// node build.js --check  -> only verifies that stick-brawl.html matches src/ (exit code 1 if it does not)
// All scripts share one scope and are joined in file-name order, exactly as if they were one <script>.
const fs = require('fs'), path = require('path'), vm = require('vm');
const S = path.join(__dirname, 'src'), OUT = path.join(__dirname, 'stick-brawl.html');
const read = f => fs.readFileSync(path.join(S, f), 'utf8');
const all = d => fs.readdirSync(path.join(S, d)).sort().map(f => read(d + '/' + f)).join('');
const js = all('js');
try { new vm.Script(js, { filename: 'stick-brawl.js' }); }
catch (e) { console.error('Syntax error:', e.message, '\n' + String(e.stack).split('\n').slice(0, 3).join('\n').slice(0, 400)); process.exit(1); }
const ver = require('crypto').createHash('sha256').update(js).digest('hex').slice(0, 10);   // online: both players need the same build
const html = read('page/1-head.html') + all('css') + read('page/2-body.html') + js.replace("'__BUILD__'", "'" + ver + "'") + read('page/3-tail.html');
if (process.argv.includes('--check')) {
  const ok = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === html;
  console.log(ok ? 'stick-brawl.html is up to date' : 'stick-brawl.html does not match src/: run "node build.js"');
  process.exit(ok ? 0 : 1);
}
fs.writeFileSync(OUT, html);
console.log('built stick-brawl.html', (html.length / 1024).toFixed(0) + ' KB');
