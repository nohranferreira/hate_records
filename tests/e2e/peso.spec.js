// Orçamento de peso (arquivos do próprio site, sem Spotify/YouTube) e ausência de arquivos legados.
const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
const LIMITE = 1.5 * 1024 * 1024;
const LEGADO = ['styles/body.css', 'styles/header.css', 'styles/footer.css', 'styles/reset.css', 'scripts/loopVideo.js', 'scripts/menuHaburguer.js', 'vendor/swiper', 'img/otimizadas/video_2.mp4', 'img/otimizadas/video_2_poster.webp'];

async function run({ server, browser, lib, assert }) {
  for (const nome of lib.PAGES) {
    const { page, context } = await lib.openPage(browser, `${server.url}/${nome}.html`, { viewport: lib.VIEWPORTS.mobile, isMobile: true, settle: 200 });
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } });
    await page.waitForTimeout(500);
    const bytes = await page.evaluate(() => {
      const itens = [...performance.getEntriesByType('resource'), ...performance.getEntriesByType('navigation')];
      return itens.filter((x) => x.name.startsWith(location.origin)).reduce((s, x) => s + (x.decodedBodySize || 0), 0);
    });
    assert.ok(bytes > 20 * 1024, `${nome}: a medição leu bytes de verdade (${(bytes / 1024).toFixed(0)} KB)`);
    assert.ok(bytes <= LIMITE, `${nome}: ${(bytes / 1024).toFixed(0)} KB de arquivos próprios (limite ${LIMITE / 1024} KB)`);
    await context.close();
  }
  const presentes = LEGADO.filter((p) => fs.existsSync(path.join(RAIZ, p)));
  assert.ok(presentes.length === 0, 'arquivos legados removidos' + (presentes.length ? ' — ainda existem: ' + presentes.join(', ') : ''));
}
module.exports = { run };
