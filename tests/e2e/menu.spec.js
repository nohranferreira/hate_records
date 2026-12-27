// Topo, menu acessível e rodapé comuns (scripts/menu.js, styles/components.css).
const ESPERADO = ['/#servicos', '/#trabalhos', '/formularioInscricao.html', '/quemsomos.html', '/loja.html'];

async function run({ server, browser, lib, assert }) {
  const url = `${server.url}/quemsomos.html`;

  // desktop: menu aberto, botão do menu escondido
  {
    const { page, context } = await lib.openPage(browser, url, { viewport: lib.VIEWPORTS.desktop });
    assert.ok(await page.locator('#menu-principal').isVisible(), 'desktop: menu visível');
    assert.ok(!(await page.locator('button.menu-toggle').isVisible()), 'desktop: botão do menu escondido');
    assert.equal(await page.locator('a.topo__cta').count(), 1, 'desktop: um botão "Peça um orçamento" no topo');
    assert.ok(await page.locator('a.topo__cta').isVisible(), 'desktop: botão de orçamento visível');
    await context.close();
  }

  // celular: menu fechado, abre e fecha pelo botão e pelo Esc, foco volta ao botão
  {
    const { page, context } = await lib.openPage(browser, url, { viewport: lib.VIEWPORTS.mobile, isMobile: true });
    const botao = page.locator('button.menu-toggle');
    const menu = page.locator('#menu-principal');
    assert.ok(await botao.isVisible(), 'celular: botão do menu visível');
    assert.ok(!(await menu.isVisible()), 'celular: menu começa fechado');
    assert.equal(await botao.getAttribute('aria-expanded'), 'false', 'celular: aria-expanded começa "false"');
    assert.equal(await botao.getAttribute('aria-controls'), 'menu-principal', 'botão aponta para #menu-principal');

    await botao.click();
    assert.equal(await botao.getAttribute('aria-expanded'), 'true', 'clique: aria-expanded vira "true"');
    assert.ok(await menu.isVisible(), 'clique: menu abre');

    await botao.focus();
    await page.keyboard.press('Escape');
    assert.equal(await botao.getAttribute('aria-expanded'), 'false', 'Esc: fecha o menu');
    assert.ok(!(await menu.isVisible()), 'Esc: menu some');

    await botao.click();
    await page.locator('#menu-principal a').first().focus();
    await page.keyboard.press('Escape');
    assert.ok(await botao.evaluate((el) => el === document.activeElement), 'Esc com o foco dentro do menu: foco volta ao botão');

    await botao.click(); // abre de novo e testa a ordem do Tab
    await botao.focus();
    const ordem = [];
    for (let i = 0; i < ESPERADO.length + 1; i++) {
      await page.keyboard.press('Tab');
      ordem.push(await page.evaluate(() => { const a = document.activeElement; return a.getAttribute('href'); }));
    }
    assert.ok(JSON.stringify(ordem.slice(0, 5)) === JSON.stringify(ESPERADO), 'Tab percorre os 5 links do menu na ordem: ' + ordem.slice(0, 5).join(' '));
    assert.ok(/^https:\/\/wa\.me\//.test(ordem[5] || ''), 'depois do menu, o Tab chega ao botão de orçamento');

    await botao.focus();
    const antes = await botao.getAttribute('aria-expanded');
    await page.keyboard.press('Enter');
    const depois = await botao.getAttribute('aria-expanded');
    assert.ok(antes !== depois, `Enter no botão do menu alterna o estado (${antes} → ${depois})`);
    await context.close();
  }

  // sem JavaScript: tudo acessível
  {
    const { page, context } = await lib.openPage(browser, url, { viewport: lib.VIEWPORTS.mobile, isMobile: true, javaScriptEnabled: false });
    assert.ok(await page.locator('#menu-principal').isVisible(), 'sem JavaScript: menu visível no celular');
    assert.ok(await page.locator('a.topo__cta').isVisible(), 'sem JavaScript: botão de orçamento visível');
    const links = await page.locator('#menu-principal a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    assert.ok(JSON.stringify(links) === JSON.stringify(ESPERADO), 'sem JavaScript: os 5 links existem');
    await context.close();
  }

  // pular para o conteúdo: primeiro item do Tab, escondido até receber foco, leva o foco ao <main>
  for (const nome of lib.PAGES) {
    const { page, context } = await lib.openPage(browser, `${server.url}/${nome}.html`);
    const fora = await page.evaluate(() => { const l = document.querySelector('a.pular'); if (!l) return null; const r = l.getBoundingClientRect(); return r.right < 0 || r.bottom < 0 || r.left > innerWidth; });
    assert.equal(fora, true, `${nome}: link "Pular para o conteúdo" existe e fica fora da tela até receber foco`);
    await page.keyboard.press('Tab');
    const foco = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { pular: e.classList.contains('pular'), dentro: r.left >= 0 && r.top >= 0 && r.right <= innerWidth }; });
    assert.ok(foco.pular && foco.dentro, `${nome}: o primeiro Tab foca o link e ele aparece na tela`);
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'conteudo', `${nome}: Enter leva o foco ao <main id="conteudo">`);
    await context.close();
  }

  // todas as páginas: link da própria página marcado, rodapé com 3 redes nomeadas
  for (const nome of lib.PAGES) {
    const { page, context } = await lib.openPage(browser, `${server.url}/${nome}.html`);
    const redes = await page.locator('footer.rodape a[target=_blank]').evaluateAll((as) => as.map((a) => ({ rel: a.rel, nome: a.getAttribute('aria-label') })));
    assert.equal(redes.length, 3, `${nome}: rodapé com 3 links de redes`);
    assert.ok(redes.every((r) => /noopener/.test(r.rel) && /\(abre em nova aba\)$/.test(r.nome || '')), `${nome}: redes com rel noopener e nome acessível`);
    const logo = await page.evaluate(() => { const i = document.querySelector('.topo__logo img'); const r = i.getBoundingClientRect(); return { alt: i.alt, razao: r.width / r.height }; });
    assert.ok(logo.alt.length > 3 && Math.abs(logo.razao - 1) < 0.02, `${nome}: logo do topo com alt e proporção 1:1`);
    await context.close();
  }
}
module.exports = { run };
