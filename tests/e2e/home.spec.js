// Página inicial: seis blocos, título, botões de orçamento, colagem de capas, aprimoramento progressivo.
const MENSAGEM = 'Olá, Hate Records! Quero um orçamento de mixagem/masterização.\nGênero:\nQuantidade de faixas:\nPrazo desejado:';
const SECOES = ['entrada', 'servicos', 'como-funciona', 'trabalhos', 'sessions', 'orcamento'];

async function run({ server, browser, lib, assert }) {
  const url = `${server.url}/index.html`;

  const { page, context, issues } = await lib.openPage(browser, url, { settle: 900 });
  const ids = await page.locator('main > section').evaluateAll((s) => s.map((e) => e.id));
  assert.ok(JSON.stringify(ids) === JSON.stringify(SECOES), 'seis seções na ordem: ' + ids.join(', '));

  assert.equal(await page.locator('h1').count(), 1, 'um único h1');
  const h1 = (await page.locator('h1').innerText()).replace(/\s+/g, ' ').toUpperCase();
  assert.ok(h1.includes('MIX') && h1.includes('MASTER'), `h1 contém MIX e MASTER ("${h1}")`);
  assert.equal(await page.locator('h1').getAttribute('aria-label'), null, 'h1 sem aria-label (texto real, lido por leitor de tela)');

  const hrefs = await page.locator('a[href^="https://wa.me/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  assert.ok(hrefs.length >= 3, `pelo menos 3 botões de orçamento (${hrefs.length})`);
  assert.equal(new Set(hrefs).size, 1, 'todos os botões de orçamento têm o mesmo href');
  const texto = new URL(hrefs[0]).searchParams.get('text');
  assert.equal(texto, MENSAGEM, 'mensagem do WhatsApp decodifica para o texto combinado');
  assert.equal(await page.locator('#entrada a[href^="https://wa.me/"]').count(), 1, 'botão de orçamento dentro da entrada');
  assert.equal(await page.locator('#orcamento a[href^="https://wa.me/"]').count(), 1, 'botão de orçamento dentro do fechamento');

  const slot = await page.evaluate(() => { const s = document.getElementById('slot-player'); return { existe: !!s, imgs: s ? [...s.querySelectorAll('ul.colagem img')].map((i) => i.alt.trim()) : [] }; });
  assert.ok(slot.existe, '#slot-player existe');
  assert.equal(slot.imgs.length, 4, 'colagem com 4 capas');
  assert.ok(slot.imgs.every((a) => a.length > 5), 'toda capa da colagem tem alt descritivo');

  const nav = await page.evaluate(() => [...document.querySelectorAll('a[href^="/#"]')].map((a) => a.getAttribute('href').slice(2)).filter((id) => !document.getElementById(id)));
  assert.ok(nav.length === 0, 'âncoras do menu (/#servicos, /#trabalhos) existem na página' + (nav.length ? ' — faltam: ' + nav.join(',') : ''));
  assert.ok(issues.length === 0, 'sem erros de console/CSP/rede' + (issues.length ? ' — ' + issues.slice(0, 2).join(' ; ') : ''));
  // numeração decorativa dos serviços: enfeite não é texto (contraste 1,18 reprovado no Lighthouse)
  assert.equal(await page.locator('.servico__n').count(), 0, 'numeração decorativa não existe como texto no DOM');
  const nums = await page.locator('.servico').evaluateAll((as) => as.map((a) => a.dataset.n));
  assert.ok(nums.join() === '01,02', 'os serviços carregam a numeração em data-n (desenhada por CSS): ' + nums.join());

  await context.close();

  // âncoras do menu: a seção não pode ficar escondida atrás do topo fixo
  for (const [vp, opts] of [['desktop', {}], ['mobile', { viewport: lib.VIEWPORTS.mobile, isMobile: true }]]) {
    for (const id of ['servicos', 'trabalhos']) {
      const a = await lib.openPage(browser, `${url}#${id}`, { ...opts, settle: 700 });
      const pos = await a.page.evaluate((alvo) => ({ secao: document.getElementById(alvo).getBoundingClientRect().top, topo: document.querySelector('.topo').getBoundingClientRect().bottom }), id);
      assert.ok(pos.secao >= pos.topo - 1, `âncora #${id} (${vp}): o início da seção aparece abaixo do topo fixo (seção em ${Math.round(pos.secao)}px, topo termina em ${Math.round(pos.topo)}px)`);
      await a.context.close();
    }
  }

  // 360 px: o título gigante cabe, nada estoura
  const tiny = await lib.openPage(browser, url, { viewport: lib.VIEWPORTS.tiny, isMobile: true, settle: 900 });
  const geo = await tiny.page.evaluate(() => {
    const h = document.querySelector('h1'); const r = h.getBoundingClientRect();
    const filhos = [...h.children].map((c) => c.getBoundingClientRect().right);
    return { direita: Math.max(r.right, ...filhos), largura: window.innerWidth, sobra: document.documentElement.scrollWidth - window.innerWidth, fonte: parseFloat(getComputedStyle(h).fontSize) };
  });
  assert.ok(geo.direita <= geo.largura + 0.5, `360px: título não passa da borda (${Math.round(geo.direita)} ≤ ${geo.largura})`);
  assert.ok(geo.sobra <= 0, '360px: sem rolagem horizontal');
  assert.ok(geo.fonte >= 40, `360px: título continua grande (${Math.round(geo.fonte)}px)`);
  await tiny.context.close();

  // sem JavaScript: todo o conteúdo das seções está no DOM e visível
  const sj = await lib.openPage(browser, url, { javaScriptEnabled: false, settle: 300 });
  const t = (await lib.visibleText(sj.page)).replace(/\s+/g, ' ');
  for (const frase of ['para quem toca pesado', 'Mixagem', 'Masterização', 'Como funciona', 'Quem já passou por aqui', 'Hate Live Sessions', 'Peça um orçamento']) {
    assert.ok(t.toLowerCase().includes(frase.toLowerCase()), `sem JavaScript: texto "${frase}" visível`);
  }
  await sj.context.close();
}
module.exports = { run };
