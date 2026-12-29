// Roda os specs que não dependem de fixtures locais contra um site já publicado.  Uso: node live.js https://endereco
const { chromium } = require('playwright');
const lib = require('./lib');
const url = (process.argv[2] || '').replace(/\/$/, '');
if (!url) { console.log('uso: node live.js <url>'); process.exit(2); }
let total = 0, falhas = 0;
const assert = { ok(c, m) { total++; if (!c) falhas++; console.log((c ? 'OK    ' : 'FALHA ') + m); return !!c; }, equal(a, b, m) { return assert.ok(a === b, `${m} (esperado ${JSON.stringify(b)}, obtido ${JSON.stringify(a)})`); } };
(async () => {
  const browser = await chromium.launch();
  for (const f of ['smoke', 'a11y', 'home', 'menu', 'paginas', 'loja', 'peso']) {
    console.log('\n== ' + f);
    try { await require(`./${f}.spec.js`).run({ server: { url }, browser, lib, assert }); } catch (e) { total++; falhas++; console.log('FALHA erro: ' + String(e.message).split('\n')[0].slice(0, 160)); }
  }
  await browser.close();
  console.log(`\n${total - falhas}/${total} verificações passaram contra ${url}` + (falhas ? ` — ${falhas} FALHA(S)` : ''));
  process.exit(falhas ? 1 : 0);
})();
