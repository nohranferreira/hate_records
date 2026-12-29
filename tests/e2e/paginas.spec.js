// Quem somos e Hate Live Sessions no novo visual.
const fs = require('fs');
const path = require('path');

const norm = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();

async function run({ server, browser, lib, assert }) {
  // ---- Quem somos: nenhuma palavra do texto original se perde
  {
    const original = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'quemsomos-texto.txt'), 'utf8').split('\n').filter(Boolean);
    const { page, context } = await lib.openPage(browser, `${server.url}/quemsomos.html`);
    const texto = norm(await page.locator('main').innerText());
    const faltando = original.filter((bloco) => !texto.includes(norm(bloco)));
    assert.ok(faltando.length === 0, `quemsomos: os ${original.length} blocos de texto originais estão na página` + (faltando.length ? ` — faltam ${faltando.length}, ex.: "${faltando[0].slice(0, 50)}…"` : ''));
    assert.equal(await page.locator('h1').count(), 1, 'quemsomos: um único h1');
    assert.ok(/a hate records/i.test(await page.locator('h1').innerText()), 'quemsomos: h1 é "A Hate Records"');
    assert.ok(await page.locator('main a[href^="https://wa.me/"]').count() >= 1, 'quemsomos: tem chamada para pedir orçamento no fim do texto');
    const ratio = await page.evaluate(() => [...document.querySelectorAll('main img')].map((i) => { const r = i.getBoundingClientRect(); return Math.abs(r.width / r.height / (i.naturalWidth / i.naturalHeight) - 1); }));
    assert.ok(ratio.every((x) => x < 0.02), 'quemsomos: imagens do conteúdo na proporção original');
    await context.close();
  }

  // ---- Hate Live Sessions: vídeos, "em breve", e nada que colete dados
  {
    const { page, context } = await lib.openPage(browser, `${server.url}/formularioInscricao.html`);
    for (const [seletor, nome] of [['form', '<form>'], ['input', '<input>'], ['textarea', '<textarea>'], ['select', '<select>']]) {
      assert.equal(await page.locator(seletor).count(), 0, `sessions: nenhum ${nome} (a página não coleta dados)`);
    }
    assert.equal(await page.locator('a[href*="privacidade"]').count(), 0, 'sessions: nenhum link para o aviso de privacidade (não é publicado nesta etapa)');
    assert.equal(await page.locator('.embed[data-embed="youtube"]').count(), 5, 'sessions: 5 vídeos do YouTube sob clique');
    const aviso = await page.locator('p.em-breve').innerText();
    assert.ok(/inscri[cç][õo]es/i.test(aviso) && /em breve/i.test(aviso), `sessions: aviso "inscrições em breve" ("${aviso.trim()}")`);
    assert.equal(await page.locator('h1').count(), 1, 'sessions: um único h1');
    const logo = await page.evaluate(() => { const i = document.querySelector('main picture img'); const r = i.getBoundingClientRect(); return { alt: i.alt, desvio: Math.abs(r.width / r.height / (i.naturalWidth / i.naturalHeight) - 1) }; });
    assert.ok(logo.alt.length > 5 && logo.desvio < 0.02, `sessions: logo com alt e na proporção (desvio ${(logo.desvio * 100).toFixed(1)}%)`);
    await context.close();
  }
}
module.exports = { run };
