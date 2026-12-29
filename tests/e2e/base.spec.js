// Tokens, fontes, contraste, foco visível e movimento reduzido (styles/tokens.css, base.css, fonts.css).
const luminancia = ([r, g, b]) => {
  const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const razao = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rgb = (s) => (s.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);

async function run({ server, browser, lib, assert }) {
  const url = `${server.url}/__fixtures__/base.html`;
  const { page, context, issues } = await lib.openPage(browser, url, { settle: 1200 });

  assert.ok(issues.length === 0, 'fixture carrega sem erros' + (issues.length ? ' — ' + issues.join(' ; ') : ''));

  const tokens = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue(n).trim().toLowerCase();
    return { fundo: g('--cor-fundo'), acao: g('--cor-acao'), destaque: g('--cor-destaque'), texto: g('--cor-texto'), suave: g('--cor-texto-suave'), largura: g('--largura-max') };
  });
  assert.equal(tokens.fundo, '#0a0a0a', 'token --cor-fundo');
  assert.equal(tokens.acao, '#e80404', 'token --cor-acao');
  assert.equal(tokens.destaque, '#ffb020', 'token --cor-destaque');
  assert.equal(tokens.texto, '#ffffff', 'token --cor-texto');
  assert.equal(tokens.largura, '1200px', 'token --largura-max');

  const fontes = await page.evaluate(async () => {
    await document.fonts.load('700 20px Oswald', 'Oswald');
    await document.fonts.load('700 20px UnifrakturCook', 'para quem toca pesado');
    const ok = (fam) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === fam && f.status === 'loaded');
    return { oswald: ok('Oswald'), gotica: ok('UnifrakturCook') };
  });
  assert.ok(fontes.oswald, 'fonte Oswald carregada do próprio site');
  assert.ok(fontes.gotica, 'fonte UnifrakturCook carregada do próprio site');

  const cores = await page.evaluate(() => {
    const s = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop];
    return { fundo: s('body', 'backgroundColor'), texto: s('.t-texto', 'color'), suave: getComputedStyle(document.documentElement).getPropertyValue('--cor-texto-suave'), acaoFundo: s('.t-acao', 'backgroundColor'), acaoTexto: s('.t-acao', 'color') };
  });
  assert.ok(razao(rgb(cores.texto), rgb(cores.fundo)) >= 4.5, 'contraste do texto sobre o fundo ≥ 4.5');
  assert.ok(razao(rgb(cores.acaoTexto), rgb(cores.acaoFundo)) >= 4.5, 'contraste do texto branco sobre o botão de ação ≥ 4.5');
  const suave = tokens.suave.startsWith('#') ? [1, 3, 5].map((i) => parseInt(tokens.suave.slice(i, i + 2), 16)) : rgb(tokens.suave);
  assert.ok(razao(suave, rgb(cores.fundo)) >= 4.5, 'contraste do texto suave sobre o fundo ≥ 4.5');

  await page.keyboard.press('Tab');
  const foco = await page.evaluate(() => { const e = document.activeElement; return { tag: e.tagName, largura: getComputedStyle(e).outlineWidth, estilo: getComputedStyle(e).outlineStyle }; });
  assert.ok(foco.largura === '3px' && foco.estilo === 'solid', `foco visível por teclado (outline ${foco.largura} ${foco.estilo} em ${foco.tag})`);
  await context.close();

  const rm = await lib.openPage(browser, url, { reducedMotion: true, settle: 400 });
  const anim = await rm.page.evaluate(() => { const c = getComputedStyle(document.querySelector('.anima')); return { nome: c.animationName, trans: c.transitionDuration }; });
  assert.equal(anim.nome, 'none', 'prefers-reduced-motion: animação desligada');
  assert.ok(/^0s(, 0s)*$/.test(anim.trans) || parseFloat(anim.trans) < 0.01, `prefers-reduced-motion: transição desligada (${anim.trans})`);
  await rm.context.close();

  const sm = await lib.openPage(browser, url, { settle: 400 });
  const animNormal = await sm.page.evaluate(() => getComputedStyle(document.querySelector('.anima')).animationName);
  assert.equal(animNormal, 'gira', 'sem preferência de movimento reduzido, a animação roda');
  await sm.context.close();
}
module.exports = { run };
