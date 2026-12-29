// Executa os *.spec.js desta pasta.  Uso: node run.js [filtro-do-nome]
// Cada spec exporta: async function run({ server, browser, lib, assert }).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { startServer } = require('./serve');
const lib = require('./lib');

let falhas = 0;
let total = 0;
const assert = {
  ok(cond, msg) { total++; if (!cond) falhas++; console.log((cond ? 'OK    ' : 'FALHA ') + msg); return !!cond; },
  equal(a, b, msg) { return assert.ok(a === b, `${msg} (esperado ${JSON.stringify(b)}, obtido ${JSON.stringify(a)})`); },
};

(async () => {
  const filtro = process.argv[2] || '';
  const specs = fs.readdirSync(__dirname).filter((f) => f.endsWith('.spec.js') && f.includes(filtro)).sort();
  if (!specs.length) { console.log('nenhum spec encontrado para o filtro:', filtro); process.exit(1); }

  const server = await startServer();
  const browser = await chromium.launch();
  for (const f of specs) {
    console.log(`\n== ${f}`);
    try { await require(path.join(__dirname, f)).run({ server, browser, lib, assert }); }
    catch (e) { total++; falhas++; console.log('FALHA erro inesperado no spec: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
  }
  await browser.close();
  await server.close();
  console.log(`\n${total - falhas}/${total} verificações passaram` + (falhas ? ` — ${falhas} FALHA(S)` : ''));
  process.exit(falhas ? 1 : 0);
})();
