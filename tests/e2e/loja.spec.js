// Vitrine da loja (loja.html, scripts/loja.js, data/produtos.json).
const fs = require('fs');
const path = require('path');
const fixture = (nome) => fs.readFileSync(path.join(__dirname, '..', 'fixtures', nome), 'utf8');
const responde = (corpo, status = 200) => ({ page }) => page.route('**/data/produtos.json', (r) => r.fulfill({ status, contentType: 'application/json', body: corpo }));

async function run({ server, browser, lib, assert }) {
  const url = `${server.url}/loja.html`;
  const abrir = (corpo, opts = {}) => lib.openPage(browser, url, { beforeGoto: responde(corpo, opts.status), ignore404: true, ...opts });
  const visiveis = (page) => page.locator('#grade-produtos li:not([hidden])').count();

  // ---- três produtos
  {
    const { page, context } = await abrir(fixture('produtos-3.json'));
    assert.equal(await page.locator('#grade-produtos li').count(), 3, '3 produtos → 3 cartões');
    const links = await page.locator('#grade-produtos a').evaluateAll((as) => as.map((a) => ({ href: a.href, alvo: a.target, rel: a.rel, nome: a.getAttribute('aria-label') || a.innerText })));
    assert.ok(links.length === 3 && links.every((l) => l.alvo === '_blank' && /noopener/.test(l.rel) && l.href.startsWith('https://loja.exemplo.com/')), 'cartões abrem a plataforma em nova aba com rel noopener');
    assert.ok(links.length === 3 && links.every((l) => /abre em nova aba/i.test(l.nome)), 'nome acessível do cartão avisa que abre em nova aba');
    assert.ok(await page.locator('#grade-produtos img').evaluateAll((is) => is.length === 3 && is.every((i) => i.alt.length > 5 && i.complete && i.naturalWidth > 0)), 'toda imagem de produto carrega e tem alt');
    const primeiro = await page.locator('#grade-produtos li').first().innerText();
    assert.ok(/R\$ 89,90/.test(primeiro) && /comprar/i.test(primeiro), 'cartão mostra "a partir de" e o botão Comprar');
    assert.ok(!/R\$/.test(await page.locator('#grade-produtos li').nth(1).innerText()), 'produto sem preço não mostra preço');
    assert.equal(await page.locator('#grade-produtos li:nth-child(3) b').count(), 0, 'HTML dentro do nome NÃO é interpretado (sem injeção)');
    assert.equal(await page.locator('#grade-produtos li:nth-child(3) .produto__nome').textContent(), 'Camiseta <b>Hate</b> Branca', 'HTML do nome aparece como texto literal');
    assert.ok(await page.locator('#loja-vazia').isHidden(), 'estado vazio escondido quando há produtos');
    assert.ok(await page.locator('.loja__filtros').isVisible(), 'filtros visíveis quando há produtos');

    await page.click('[data-filtro="canecas"]');
    assert.equal(await visiveis(page), 1, 'filtro "canecas" mostra só a caneca');
    assert.equal(await page.locator('[data-filtro="canecas"]').getAttribute('aria-pressed'), 'true', 'aria-pressed do filtro ativo');
    assert.equal(await page.locator('[data-filtro="todos"]').getAttribute('aria-pressed'), 'false', 'aria-pressed do filtro anterior volta a false');
    await page.click('[data-filtro="acessorios"]');
    assert.equal(await visiveis(page), 0, 'categoria sem produtos: nenhum cartão visível');
    assert.ok(await page.locator('#loja-filtro-vazio').isVisible(), 'categoria sem produtos: mensagem visível');
    await page.click('[data-filtro="todos"]');
    assert.equal(await visiveis(page), 3, 'filtro "todos" volta aos 3');
    assert.ok(await page.locator('#loja-filtro-vazio').isHidden(), 'mensagem de categoria vazia some');

    await page.focus('[data-filtro="todos"]'); await page.keyboard.press('Tab');
    const ordem = [];
    for (let i = 0; i < 5; i++) { ordem.push(await page.evaluate(() => { const e = document.activeElement; return e.dataset.filtro || (e.closest('#grade-produtos') ? 'cartao' : e.tagName); })); await page.keyboard.press('Tab'); }
    assert.ok(ordem.slice(0, 3).join() === 'camisetas,canecas,acessorios' && ordem.slice(3).every((x) => x === 'cartao'), 'Tab: filtros e depois os cartões (' + ordem.join(' ') + ')');
    await context.close();
  }

  // ---- catálogo vazio, inválido, erro de servidor, e sem JavaScript
  {
    const { page, context } = await abrir('[]');
    assert.ok(await page.locator('#loja-vazia').isVisible(), 'lista vazia: "Coleção em preparação" visível');
    assert.ok(await page.locator('.loja__filtros').isHidden(), 'lista vazia: filtros escondidos');
    assert.equal(await page.locator('#grade-produtos li').count(), 0, 'lista vazia: nenhum cartão');
    await context.close();
  }
  {
    const { page, context } = await abrir(fixture('produtos-invalidos.json'));
    assert.equal(await page.locator('#grade-produtos li').count(), 1, 'catálogo com 7 itens inválidos: só o produto válido aparece');
    await context.close();
  }
  {
    const { page, context, issues } = await abrir('{"erro":true}', { status: 500 });
    assert.ok(await page.locator('#loja-vazia').isVisible(), 'servidor com erro 500: mensagem de coleção em preparação');
    assert.equal(issues.filter((i) => i.startsWith('exceção')).length, 0, 'servidor com erro 500: nenhuma exceção sem tratamento');
    await context.close();
  }
  {
    const { page, context } = await lib.openPage(browser, url, { javaScriptEnabled: false });
    assert.ok(await page.locator('#loja-vazia').isVisible(), 'sem JavaScript: mensagem de coleção em preparação visível');
    assert.ok(await page.locator('.loja__filtros').isHidden(), 'sem JavaScript: filtros escondidos');
    await context.close();
  }
  {
    const { page, context, issues } = await lib.openPage(browser, url);
    assert.ok(await page.locator('#loja-vazia').isVisible(), 'catálogo real (vazio por enquanto): coleção em preparação');
    assert.ok(issues.length === 0, 'catálogo real: sem erros de console' + (issues.length ? ' — ' + issues.join(' ; ') : ''));
    assert.equal(await page.locator('h1').count(), 1, 'um único h1');
    await context.close();
  }
}
module.exports = { run };
