// node tests/run.js [name-filter] [browsers at once = half the logical processors]
// Runs the in-game test suite in parallel headless Chromes. Every test runs exactly once. The tests are split into many small shards by the time they took
// last time (tests/out/times.json); a few browsers work through them, longest first, so a slow machine never loses a big shard to the time limit. Results: tests/out/results.txt. Exit code 1 on any error.
// Set CHROME to the browser's path if it is not in the default place.
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const D = __dirname, OUT = path.join(D, 'out'), GAME = path.join(D, '..', 'stick-brawl.html'), t0 = Date.now();
const only = process.argv[2] && process.argv[2] != '-' ? new RegExp(process.argv[2]) : null, PAR = +(process.argv[3] || Math.max(2, Math.min(8, os.cpus().length >> 1)));
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
if (!CHROME) { console.error('Chrome not found: set the CHROME environment variable'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
let times = {}; try { times = JSON.parse(fs.readFileSync(OUT + '/times.json', 'utf8')); } catch (e) {}
const { head, test } = require('./harness.js');
const order = Object.entries(times).filter(([n]) => !only || only.test(n)).sort((a, b) => b[1] - a[1]), N = Math.max(1, Math.min(PAR * 5, order.length || PAR)), load = Array(N).fill(0), plan = {};
for (const [n, t] of order) { const i = load.indexOf(Math.min(...load)); plan[n] = i; load[i] += t + 30; }
const game = fs.readFileSync(GAME, 'utf8').replace(/<script src="https:[^>]*><\/script>/, '').replace(/<head>/i, () => '<head>' + head);
const profiles = [];
const run = i => new Promise(res => {
  const f = path.join(OUT, 'shard' + i + '.html'), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'sbtest-')); profiles.push(prof);
  const pre = `<script>window.__plan=${JSON.stringify(plan)};window.__shard=${i};window.__n=${N};window.__only=${only ? only.toString() : 'null'};</script>`;
  fs.writeFileSync(f, game.replace(/<\/body>\s*<\/html>\s*$/i, () => pre + test + '</body></html>'));
  const c = cp.spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + prof, '--virtual-time-budget=60000', '--dump-dom', 'file:///' + encodeURI(f.replace(/\\/g, '/'))]);
  let o = ''; const kill = setTimeout(() => { console.log('SHARD ' + i + ' stopped after 5 minutes'); c.kill(); }, 300000); c.on('close', () => clearTimeout(kill)); c.stdout.setEncoding('utf8'); c.stdout.on('data', d => o += d); c.on('close', () => { fs.rmSync(f, { force: true }); res(o); });
});
const queue = [...Array(N).keys()].sort((a, b) => load[b] - load[a]), outs = [];
const worker = async () => { while (queue.length) { const i = queue.shift(); outs[i] = await run(i); } };
Promise.all(Array.from({ length: PAR }, worker)).then(() => outs).then(os_ => {
  let n = 0, err = 0; const L = [];
  os_.forEach((o, i) => {
    const m = /<pre id="testout">@@([\s\S]*?)@@<\/pre>/.exec(o); if (!m) { L.push('SHARD ' + i + ' NO OUTPUT'); err++; return; }
    const j = JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')); Object.assign(times, j.times);
    for (const k in j.R) { n++; const s = JSON.stringify(j.R[k]) || 'undefined'; if (/^"(THREW|FAIL)/.test(s)) err++; L.push(k.padEnd(20) + ' ' + s.slice(0, 2200)); }
    err += j.errors.length; if (j.errors.length) L.push('ERRORS ' + JSON.stringify(j.errors.slice(0, 5)));
    const l = /<pre id="lateerr">##([\s\S]*?)##/.exec(o); if (!l || l[1] != '[]') { err++; L.push('LATE ' + (l && l[1].slice(0, 500))); }
  });
  fs.writeFileSync(OUT + '/times.json', JSON.stringify(times)); fs.writeFileSync(OUT + '/results.txt', L.join('\n'));
  L.filter(l => only || /^(SHARD|ERRORS|LATE)|"(THREW|FAIL)/.test(l)).forEach(l => console.log(l.slice(0, 900)));
  for (const p of profiles) try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
  console.log(n + ' tests, ' + err + ' errors, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s'); process.exit(err ? 1 : 0);
});
