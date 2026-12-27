// SEO e consistência de metadados: títulos, descrições, canonical, Open Graph, JSON-LD, sitemap e links internos.
const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
const SITE = 'https://hate-records.vercel.app';
const catalogo = () => JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'produtos.json'), 'utf8'));

async function run({ server, browser, lib, assert }) {
  const dados = {};
  for (const nome of lib.PAGES) {
    const { page, context } = await lib.openPage(browser, `${server.url}/${nome}.html`);
    dados[nome] = await page.evaluate(() => {
      const m = (s, a = 'content') => (document.querySelector(s) || {}).getAttribute?.(a) ?? null;
      return {
        titulo: document.title, desc: m('meta[name=description]'), canonical: m('link[rel=canonical]', 'href'), robots: m('meta[name=robots]'),
        ogTitulo: m('meta[property="og:title"]'), ogDesc: m('meta[property="og:description"]'), ogUrl: m('meta[property="og:url"]'), ogImg: m('meta[property="og:image"]'),
        lang: document.documentElement.lang, viewport: !!document.querySelector('meta[name=viewport]'),
        jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent),
      };
    });
    await context.close();
  }

  const titulos = lib.PAGES.map((p) => dados[p].titulo), descs = lib.PAGES.map((p) => dados[p].desc);
  assert.equal(new Set(titulos).size, lib.PAGES.length, 'títulos únicos: ' + titulos.join(' | '));
  assert.ok(descs.every(Boolean) && new Set(descs).size === lib.PAGES.length, 'descrições únicas e presentes');
  assert.ok(descs.every((d) => d && d.length >= 50 && d.length <= 170), 'descrições entre 50 e 170 caracteres: ' + descs.map((d) => d && d.length).join(','));
  assert.ok(lib.PAGES.every((p) => dados[p].lang === 'pt-br' && dados[p].viewport), 'lang pt-br e viewport em todas as páginas');

  const lojaVazia = catalogo().length === 0;
  for (const nome of lib.PAGES) {
    const d = dados[nome]; const url = nome === 'index' ? `${SITE}/` : `${SITE}/${nome}.html`;
    const indexavel = !(nome === 'loja' && lojaVazia);
    if (indexavel) {
      assert.equal(d.canonical, url, `${nome}: canonical aponta para a própria URL de produção`);
      assert.ok(!/noindex/i.test(d.robots || ''), `${nome}: sem noindex`);
      assert.equal(d.ogUrl, url, `${nome}: og:url igual ao canonical`);
    } else {
      assert.ok(/noindex/i.test(d.robots || ''), `${nome}: noindex enquanto a loja não tem produtos`);
    }
    assert.ok(d.ogTitulo === d.titulo && d.ogDesc === d.desc, `${nome}: og:title e og:description iguais ao título e à descrição`);
    assert.ok(/^https:\/\/hate-records\.vercel\.app\/og-image\.jpg$/.test(d.ogImg || ''), `${nome}: og:image presente`);
  }

  // JSON-LD da página inicial
  const blocos = dados.index.jsonld.map((t) => JSON.parse(t));
  const itens = blocos.flatMap((b) => (b['@graph'] ? b['@graph'] : [b]));
  const org = itens.find((i) => i['@type'] === 'Organization');
  const servicos = itens.filter((i) => i['@type'] === 'Service');
  assert.ok(org && org.name === 'Hate Records' && org['@id'], 'JSON-LD: Organization "Hate Records" com @id');
  assert.ok(org && org.sameAs.length === 3 && org.sameAs.every((u) => u.startsWith('https://')), 'JSON-LD: Organization com 3 redes em sameAs');
  assert.ok(servicos.length === 2 && ['Mixagem', 'Masterização'].every((t) => servicos.some((s) => s.serviceType === t)), 'JSON-LD: dois Service (Mixagem e Masterização)');
  assert.ok(servicos.every((s) => s.provider && s.provider['@id'] === (org && org['@id']) && s.description && s.description.length > 20), 'JSON-LD: cada Service aponta para a Organization e tem descrição');
  assert.ok(lib.PAGES.filter((p) => p !== 'index').every((p) => dados[p].jsonld.length === 0), 'JSON-LD só na página inicial');

  // sitemap
  const xml = fs.readFileSync(path.join(RAIZ, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  const esperadas = lib.PAGES.filter((p) => !(p === 'loja' && lojaVazia)).map((p) => (p === 'index' ? `${SITE}/` : `${SITE}/${p}.html`)).sort();
  assert.ok(JSON.stringify(locs) === JSON.stringify(esperadas), 'sitemap lista exatamente as páginas indexáveis: ' + locs.join(' , '));
  const robots = fs.readFileSync(path.join(RAIZ, 'robots.txt'), 'utf8');
  assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`) && /Allow: \//.test(robots), 'robots.txt aponta para o sitemap');

  // links e arquivos internos existentes (HTML e CSS)
  const quebrados = [];
  const checar = async (ref, origem) => {
    if (!ref || /^(https?:|mailto:|tel:|data:|#|javascript:)/.test(ref)) return;
    const limpo = ref.split('#')[0].split('?')[0]; if (!limpo) return;
    const alvo = limpo.startsWith('/') ? limpo : path.posix.join(path.posix.dirname(origem), limpo);
    const r = await fetch(server.url + alvo, { method: 'HEAD' });
    if (r.status !== 200) quebrados.push(`${origem} → ${ref} (${r.status})`);
  };
  for (const nome of lib.PAGES) {
    const html = fs.readFileSync(path.join(RAIZ, `${nome}.html`), 'utf8');
    for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) await checar(m[1], `/${nome}.html`);
    for (const m of html.matchAll(/srcset="([^"]+)"/g)) for (const parte of m[1].split(',')) await checar(parte.trim().split(/\s+/)[0], `/${nome}.html`);
  }
  for (const css of fs.readdirSync(path.join(RAIZ, 'styles')).filter((f) => f.endsWith('.css'))) {
    const t = fs.readFileSync(path.join(RAIZ, 'styles', css), 'utf8');
    for (const m of t.matchAll(/url\(["']?([^"')]+)["']?\)/g)) await checar(m[1], `/styles/${css}`);
  }
  assert.ok(quebrados.length === 0, 'nenhum link ou arquivo interno quebrado' + (quebrados.length ? ' — ' + quebrados.slice(0, 3).join(' ; ') : ''));
}
module.exports = { run };
