// Captura de tela para conferência visual.  Uso: node shot.js <pagina> <desktop|mobile|tiny> <arquivo.png> [fullpage]
const { chromium } = require('playwright');
const { startServer } = require('./serve');
const { VIEWPORTS } = require('./lib');
(async () => {
  const [pagina = 'index', vp = 'desktop', saida = 'shot.png', full] = process.argv.slice(2);
  const server = await startServer(); const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: VIEWPORTS[vp], isMobile: vp !== 'desktop', deviceScaleFactor: 1 });
  const page = await ctx.newPage(); await page.goto(`${server.url}/${pagina}.html`, { waitUntil: 'load' });
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(700); await page.screenshot({ path: saida, fullPage: !!full, type: 'jpeg', quality: 70 });
  await browser.close(); await server.close(); console.log('ok', saida);
})();
