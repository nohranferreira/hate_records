// Spotify e YouTube só carregam depois de um clique (scripts/embeds.js).
async function run({ server, browser, lib, assert }) {
  const url = `${server.url}/__fixtures__/embeds.html`;

  // Nenhuma rede real: respostas simuladas para os dois hosts permitidos.
  const simular = async (context, pedidos) => {
    await context.route(/https:\/\/(open\.spotify\.com|www\.youtube-nocookie\.com)\/.*/, (r) => { pedidos.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/html', body: '<p>player simulado</p>' }); });
    await context.route(/https?:\/\/(malicioso\.example)\/.*/, (r) => { pedidos.push(r.request().url()); return r.abort(); });
  };

  {
    const { page, context, issues } = await lib.openPage(browser, url);
    const pedidos = []; await simular(context, pedidos);
    await page.reload(); await page.waitForTimeout(500);
    assert.equal(pedidos.length, 0, 'ao abrir a página não há requisição ao Spotify, ao YouTube nem a outro host');
    assert.equal((await context.cookies()).length, 0, 'nenhum cookie antes do clique');
    assert.equal(await page.locator('iframe').count(), 0, 'nenhum iframe antes do clique');

    await page.click('#e-spotify .embed__botao');
    const f = page.locator('#e-spotify iframe');
    assert.equal(await f.count(), 1, 'clique no Spotify cria 1 iframe');
    assert.equal(await f.getAttribute('title'), 'Player do Spotify, faixa de teste', 'iframe do Spotify tem title');
    assert.ok((await f.getAttribute('src')).startsWith('https://open.spotify.com/embed/track/'), 'iframe do Spotify aponta para o host certo');
    assert.ok(await page.evaluate(() => document.activeElement === document.querySelector('#e-spotify iframe')), 'o foco vai para o iframe criado');
    assert.equal(await page.locator('#e-spotify .embed__botao').count(), 0, 'o botão sai de cena depois do clique');

    await page.focus('#e-youtube .embed__botao');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#e-youtube iframe').count(), 1, 'Enter no botão do YouTube também ativa');
    assert.ok((await page.locator('#e-youtube iframe').getAttribute('src')).startsWith('https://www.youtube-nocookie.com/embed/'), 'YouTube usa youtube-nocookie.com');

    await page.click('#e-ruim .embed__botao');
    assert.equal(await page.locator('#e-ruim iframe').count(), 0, 'host não permitido: nenhum iframe é criado');
    await page.click('#e-http .embed__botao');
    assert.equal(await page.locator('#e-http iframe').count(), 0, 'http sem TLS: nenhum iframe é criado');
    assert.ok(!pedidos.some((p) => p.includes('malicioso.example')), 'nenhuma requisição foi feita ao host não permitido');
    assert.ok(issues.length === 0, 'sem erros de console/CSP' + (issues.length ? ' — ' + issues.join(' ; ') : ''));
    await context.close();
  }

  // Espaço também ativa (botão nativo)
  {
    const { page, context } = await lib.openPage(browser, url);
    await simular(context, []);
    await page.focus('#e-spotify .embed__botao'); await page.keyboard.press('Space');
    assert.equal(await page.locator('#e-spotify iframe').count(), 1, 'Espaço no botão também ativa');
    await context.close();
  }

  // Páginas reais: os players existem como botões, sem iframe
  for (const [pagina, tipo, minimo] of [['index', 'spotify', 3], ['formularioInscricao', 'youtube', 5]]) {
    const { page, context } = await lib.openPage(browser, `${server.url}/${pagina}.html`);
    const n = await page.locator(`.embed[data-embed="${tipo}"] .embed__botao`).count();
    assert.ok(n >= minimo, `${pagina}: pelo menos ${minimo} players de ${tipo} sob clique (${n})`);
    assert.equal(await page.locator('iframe').count(), 0, `${pagina}: nenhum iframe antes do clique`);
    await context.close();
  }
}
module.exports = { run };
