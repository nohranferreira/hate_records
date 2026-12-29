// Acessibilidade estrutural: proporção dos logos, nomes acessíveis, títulos, alt, botão do menu.
async function run({ server, browser, lib, assert }) {
  for (const nome of lib.PAGES) {
    const { page, context } = await lib.openPage(browser, `${server.url}/${nome}.html`);
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, 0); });

    const esticadas = await page.evaluate(() => [...document.images].filter((i) => {
      const r = i.getBoundingClientRect();
      if (!i.naturalWidth || !r.width || !r.height) return false;
      if (getComputedStyle(i).objectFit !== 'fill') return false; // object-fit: cover/contain corta, não estica
      return Math.abs((r.width / r.height) / (i.naturalWidth / i.naturalHeight) - 1) > 0.02;
    }).map((i) => (i.getAttribute('src') || '').split('/').pop()));
    assert.ok(esticadas.length === 0, `${nome}: imagens na proporção original` + (esticadas.length ? ' — esticadas: ' + esticadas.join(',') : ''));

    const semNome = await page.evaluate(() => [...document.querySelectorAll('a[href], button')].filter((el) => {
      const nome = (el.getAttribute('aria-label') || '').trim() || (el.innerText || '').trim()
        || [...el.querySelectorAll('img[alt]')].map((i) => i.alt.trim()).join('');
      return !nome;
    }).map((el) => el.outerHTML.slice(0, 70)));
    assert.ok(semNome.length === 0, `${nome}: todo link e botão tem nome acessível` + (semNome.length ? ` — ${semNome.length} sem nome, ex.: ${semNome[0]}` : ''));

    assert.equal(await page.locator('h1').count(), 1, `${nome}: um único h1`);
    const semAlt = await page.evaluate(() => [...document.images].filter((i) => !i.hasAttribute('alt')).length);
    assert.equal(semAlt, 0, `${nome}: toda imagem tem atributo alt`);
    assert.equal(await page.locator('button.menu-toggle').count(), 1, `${nome}: o menu é um <button class="menu-toggle">`);
    await context.close();
  }
}
module.exports = { run };
