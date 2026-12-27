// Fumaça: cada página abre limpa em todos os tamanhos de tela.
async function run({ server, browser, lib, assert }) {
  for (const nome of lib.PAGES) {
    for (const [vpNome, viewport] of Object.entries(lib.VIEWPORTS)) {
      const rotulo = `${nome} @${vpNome}`;
      const { page, context, issues, externalHosts, status } = await lib.openPage(browser, `${server.url}/${nome}.html`, {
        viewport, isMobile: vpNome !== 'desktop',
      });
      assert.equal(status, 200, `${rotulo}: responde 200`);
      assert.ok(issues.length === 0, `${rotulo}: sem erros de console, CSP, rede` + (issues.length ? ' — ' + issues.slice(0, 3).join(' ; ') : ''));
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(sobra <= 0, `${rotulo}: sem rolagem horizontal (sobra ${sobra}px)`);
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
      const cookies = await context.cookies();
      assert.ok(cookies.length === 0, `${rotulo}: nenhum cookie gravado` + (cookies.length ? ' — ' + cookies.map((c) => c.name).join(',') : ''));
      assert.ok(externalHosts.size === 0, `${rotulo}: nenhuma requisição externa antes de qualquer clique` + (externalHosts.size ? ' — ' + [...externalHosts].join(',') : ''));
      await context.close();
    }
  }
}
module.exports = { run };
