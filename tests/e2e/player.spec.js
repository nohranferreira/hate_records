// Player original × mixado (scripts/ab-player.js): troca sem perder o ponto, teclado e tratamento de falhas.
const { gerar, SEGUNDOS } = require('../fixtures/make_tones');

async function run({ server, browser, lib, assert }) {
  gerar();
  const url = `${server.url}/__fixtures__/player.html`;
  const ctl = (page, expr) => page.evaluate(`(() => { const c = window.HateAB.get(document.querySelector('[data-ab]')); return ${expr}; })()`);

  // ---- caminho feliz
  {
    const { page, context, issues } = await lib.openPage(browser, url);
    assert.ok(await page.locator('[data-ab]').isVisible(), 'player visível');
    assert.equal(await ctl(page, 'c.mode'), 'original', 'começa no modo original');
    assert.equal(await ctl(page, 'c.playing'), false, 'não toca sozinho');
    await page.waitForTimeout(500);
    assert.equal(await ctl(page, 'c.position()'), 0, 'posição parada em 0 sem ação do visitante');

    await page.click('[data-ab-play]');
    await page.waitForFunction(() => window.HateAB.get(document.querySelector('[data-ab]')).playing === true, null, { timeout: 8000 });
    await page.waitForTimeout(900);
    const p1 = await ctl(page, 'c.position()');
    assert.ok(p1 > 0.2 && p1 < 2.5, `play: a posição avança (${p1.toFixed(2)} s)`);
    assert.equal(await page.locator('[data-ab-play]').textContent(), 'Pausar', 'botão passa a dizer "Pausar"');
    assert.ok(Math.abs((await ctl(page, 'c.duration')) - SEGUNDOS) < 0.1, `duração lida do áudio (${SEGUNDOS} s)`);

    await page.click('[data-ab-modo="mixado"]');
    const p2 = await ctl(page, 'c.position()');
    assert.ok(Math.abs(p2 - p1) < 0.4 && p2 >= p1, `trocar de modo mantém o ponto (${p1.toFixed(2)} → ${p2.toFixed(2)} s)`);
    assert.equal(await ctl(page, 'c.playing'), true, 'trocar de modo não pausa');
    assert.equal(await ctl(page, 'c.mode'), 'mixado', 'modo atual é mixado');
    assert.equal(await page.locator('[data-ab-modo="mixado"]').getAttribute('aria-pressed'), 'true', 'aria-pressed do mixado = true');
    assert.equal(await page.locator('[data-ab-modo="original"]').getAttribute('aria-pressed'), 'false', 'aria-pressed do original = false');
    await page.waitForTimeout(500);
    assert.ok((await ctl(page, 'c.position()')) > p2 + 0.3, 'depois da troca a música segue avançando');

    await page.click('[data-ab-play]');
    const parada = await ctl(page, 'c.position()');
    await page.waitForTimeout(500);
    assert.ok(Math.abs((await ctl(page, 'c.position()')) - parada) < 0.05 && !(await ctl(page, 'c.playing')), 'pausar congela a posição');

    // busca pelo controle deslizante (pausado)
    await page.evaluate(() => { const r = document.querySelector('[data-ab-seek]'); r.value = '500'; r.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.ok(Math.abs((await ctl(page, 'c.position()')) - SEGUNDOS / 2) < 0.1, 'seek em 50% leva ao meio da faixa');
    assert.ok(/0:02 \/ 0:04/.test(await page.locator('[data-ab-tempo]').innerText()), 'texto de tempo mostra 0:02 / 0:04');
    assert.ok(issues.length === 0, 'sem erros de console' + (issues.length ? ' — ' + issues.join(' ; ') : ''));
    await context.close();
  }

  // ---- clique duplo no primeiro "Tocar": cada faixa inicia uma vez e tudo é parado ao pausar
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__fontes = { inicios: 0, paradas: 0 };
      // simula o contexto de áudio "suspended" até o resume() terminar (Safari e políticas rígidas de autoplay)
      window.__suspenso = true;
      const estado = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get;
      Object.defineProperty(BaseAudioContext.prototype, 'state', { get() { return window.__suspenso ? 'suspended' : estado.call(this); } });
      const resume = AudioContext.prototype.resume;
      AudioContext.prototype.resume = function () { return new Promise((ok) => setTimeout(() => { window.__suspenso = false; ok(resume.call(this)); }, 120)); };
      const orig = AudioBufferSourceNode.prototype;
      const start = orig.start, stop = orig.stop;
      orig.start = function (...a) { window.__fontes.inicios++; return start.apply(this, a); };
      orig.stop = function (...a) { window.__fontes.paradas++; return stop.apply(this, a); };
    });
    await page.goto(url);
    await page.click('[data-ab-play]', { clickCount: 2, delay: 5 });
    await page.waitForFunction(() => window.HateAB.get(document.querySelector('[data-ab]')).playing === true, null, { timeout: 8000 });
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => window.__fontes.inicios), 2, 'clique duplo: só 2 fontes iniciadas (uma por faixa), não 4');
    await page.click('[data-ab-play]');
    await page.waitForTimeout(300);
    const f = await page.evaluate(() => window.__fontes);
    assert.equal(f.paradas, f.inicios, `ao pausar, toda fonte iniciada foi parada (${f.inicios} iniciadas, ${f.paradas} paradas)`);
    await ctx.close();
  }

  // ---- teclado
  {
    const { page, context } = await lib.openPage(browser, url);
    const ordem = [];
    for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); ordem.push(await page.evaluate(() => { const e = document.activeElement; return e.getAttribute('data-ab-play') !== null ? 'play' : e.getAttribute('data-ab-modo') || (e.getAttribute('data-ab-seek') !== null ? 'seek' : e.tagName); })); }
    assert.ok(JSON.stringify(ordem) === JSON.stringify(['play', 'original', 'mixado', 'seek']), 'Tab percorre play, original, mixado, seek: ' + ordem.join(' '));
    await page.focus('[data-ab-modo="mixado"]');
    await page.keyboard.press('Space');
    assert.equal(await ctl(page, 'c.mode'), 'mixado', 'Espaço no botão "Mixado" troca o modo');
    await page.focus('[data-ab-modo="original"]');
    await page.keyboard.press('Enter');
    assert.equal(await ctl(page, 'c.mode'), 'original', 'Enter no botão "Original" troca o modo');
    await page.focus('[data-ab-play]');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.HateAB.get(document.querySelector('[data-ab]')).playing === true, null, { timeout: 8000 });
    assert.ok(true, 'Enter no botão de play inicia a música');
    await context.close();
  }

  // ---- falhas: 404, arquivo corrompido, sem AudioContext
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage(); const erros = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.route('**/audio/mixado.wav', (r) => r.fulfill({ status: 404, body: 'nada' }));
    await page.goto(url); await page.evaluate(() => window.__eventos = []);
    await page.evaluate(() => document.querySelector('[data-ab]').addEventListener('ab:erro', () => window.__eventos.push('erro')));
    await page.click('[data-ab-play]'); await page.waitForTimeout(1200);
    assert.ok(!(await page.locator('[data-ab]').isVisible()), 'áudio 404: o bloco do player se esconde');
    assert.equal((await page.evaluate(() => window.__eventos)).length, 1, 'áudio 404: dispara o evento ab:erro uma vez');
    assert.ok(erros.length === 0, 'áudio 404: nenhuma exceção sem tratamento' + (erros.length ? ' — ' + erros.join(';') : ''));
    await ctx.close();
  }
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage(); const erros = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.route('**/audio/original.wav', (r) => r.fulfill({ status: 200, contentType: 'audio/wav', body: Buffer.from('isto nao e um audio de verdade') }));
    await page.goto(url);
    await page.click('[data-ab-play]'); await page.waitForTimeout(1200);
    assert.ok(!(await page.locator('[data-ab]').isVisible()), 'arquivo corrompido: o bloco se esconde');
    assert.ok(erros.length === 0, 'arquivo corrompido: nenhuma exceção sem tratamento');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage(); const erros = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
    await page.goto(url); await page.waitForTimeout(400);
    assert.ok(!(await page.locator('[data-ab]').isVisible()), 'sem Web Audio no navegador: o bloco se esconde de saída');
    assert.ok(erros.length === 0, 'sem Web Audio: nenhuma exceção sem tratamento');
    await ctx.close();
  }
}
module.exports = { run };
