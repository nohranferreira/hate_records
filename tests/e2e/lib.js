// Utilidades comuns dos testes de navegador.
const PAGES = ['index', 'quemsomos', 'formularioInscricao', 'loja'];
const VIEWPORTS = {
  desktop: { width: 1280, height: 900 },
  mobile: { width: 390, height: 844 },
  tiny: { width: 360, height: 740 },
};

// Abre uma página e acumula tudo que seria um problema para quem visita:
// erros de console, violações de CSP, exceções e requisições que falharam.
async function openPage(browser, url, opts = {}) {
  const { viewport = VIEWPORTS.desktop, javaScriptEnabled = true, reducedMotion = false, isMobile = false } = opts;
  const context = await browser.newContext({
    viewport,
    javaScriptEnabled,
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
    isMobile,
    hasTouch: isMobile,
    locale: 'pt-BR',
  });
  const page = await context.newPage();
  const issues = [];
  const externalHosts = new Set();
  const base = new URL(url).host;

  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error('CSP-VIOLATION ' + e.violatedDirective + ' ' + e.blockedURI));
  });
  page.on('console', (m) => { if (m.type() === 'error') issues.push('console: ' + m.text().slice(0, 160)); });
  page.on('pageerror', (e) => issues.push('exceção: ' + String(e.message).slice(0, 160)));
  page.on('requestfailed', (r) => issues.push('requisição falhou: ' + r.url().slice(0, 100)));
  page.on('response', (r) => { if (r.status() >= 400 && !opts.ignore404) issues.push(`HTTP ${r.status()}: ${r.url().slice(0, 100)}`); });
  page.on('request', (r) => {
    try { const u = new URL(r.url()); if (u.host && u.host !== base && /^https?:$/.test(u.protocol)) externalHosts.add(u.host); } catch { /* data:, blob: */ }
  });

  if (opts.beforeGoto) await opts.beforeGoto({ page, context });
  const response = await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(opts.settle ?? 600);
  return { page, context, issues, externalHosts, status: response && response.status() };
}

async function visibleText(page) {
  return page.evaluate(() => document.body.innerText);
}

module.exports = { PAGES, VIEWPORTS, openPage, visibleText };
