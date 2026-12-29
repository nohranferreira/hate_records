# Redesign do site da Hate Records e loja — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar o site redesenhado (início com player "original × mixado", Quem somos, Hate Live Sessions "em breve") e a vitrine da loja, com pedido de orçamento por WhatsApp.

**Architecture:** Site estático em HTML/CSS/JS simples na Vercel, sem framework nem build. CSS em camadas (`tokens` → `base` → `components` → página). JavaScript pequeno e sem dependências, um arquivo por responsabilidade. Testes de navegador com Playwright (pasta `tests/e2e`, `package.json` próprio) contra um servidor local que aplica os cabeçalhos do `vercel.json`; verificações estáticas em Python. O checkout da loja fica numa plataforma externa (Nuvemshop, a confirmar).

**Tech Stack:** HTML5, CSS (custom properties), JavaScript ES2020 sem módulos, Web Audio API (player), Playwright 1.x (testes), Python 3.12 (verificações estáticas), Vercel.

**Spec:** `docs/superpowers/specs/2026-12-27-redesign-e-loja-design.md`

## Global Constraints

- CSP existente do `vercel.json` não pode ser afrouxada: `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self' data:; img-src 'self' data:; media-src 'self'; frame-src https://open.spotify.com https://www.youtube-nocookie.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`. Sem `<script>` nem `style=` em linha.
- Únicos terceiros permitidos: Spotify e YouTube (`youtube-nocookie.com`), sempre **só depois de um clique**. `tests/check_terceiros.py` deve continuar passando.
- Cores: fundo `#0a0a0a`, ação `#e80404`, destaque do player `#ffb020`, texto `#ffffff`. Fonte de títulos Oswald (já em `fonts/`); letra gótica só em frases curtas, hospedada localmente (UnifrakturCook, OFL).
- Metas medidas em produção: Lighthouse desempenho ≥ 95, acessibilidade 100, boas práticas ≥ 90, SEO 100; nenhuma página acima de ~1,5 MB de arquivos próprios; nenhum cookie gravado ao abrir qualquer página.
- Sem coleta de dados nem formulário. Pedido de orçamento = link `https://wa.me/<número>?text=<mensagem>`. Produção **nunca** serve `api/`, `privacidade.html`, `scripts/inscricao.js` nem o formulário.
- Textos em português do Brasil. Marcações pendentes usam o padrão `[PREENCHER: ...]` e bloqueiam a publicação (Task 11).
- Loja: só estampas próprias ou autorizadas por escrito; a vitrine informa o prazo real de produção sob demanda.
- Logos sempre na proporção original (hoje estão esticados em Quem somos e na inscrição).

## Review Focus

1. **JavaScript desativado:** menu, links de orçamento e todo o texto continuam acessíveis (aprimoramento progressivo). Teste na Task 4.
2. **Tela de 360 px:** sem rolagem horizontal, o título gigante não é cortado. Teste na Task 4.
3. **Áudio do player ausente, corrompido ou bloqueado:** o bloco se esconde com mensagem, sem quebrar a página. Teste na Task 5.
4. **Loja sem produtos, ou produto sem imagem ou sem link:** estado vazio amigável; produto incompleto não aparece e bloqueia a publicação. Teste na Task 8.
5. **Movimento reduzido e teclado:** `prefers-reduced-motion` desliga animações; menu fecha com Esc e devolve o foco; todo controle é alcançável por Tab com foco visível. Testes nas Tasks 2 e 3.

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `styles/tokens.css` | variáveis (cores, fontes, espaços, raios, tempos) |
| `styles/base.css` | reset, tipografia, foco visível, `prefers-reduced-motion` |
| `styles/components.css` | botões, topo/menu, rodapé, faixas, cartões, colagem |
| `styles/home.css` | blocos da página inicial e o player |
| `styles/paginas.css` | Quem somos e Hate Live Sessions |
| `styles/loja.css` | vitrine da loja |
| `scripts/menu.js` | menu acessível (botão, `aria-expanded`, Esc) |
| `scripts/embeds.js` | Spotify e YouTube só após clique |
| `scripts/ab-player.js` | player original × mixado (Web Audio) |
| `scripts/loja.js` | lê `data/produtos.json`, filtra e desenha cartões |
| `data/produtos.json` | catálogo da vitrine |
| `tests/e2e/` | `package.json`, `serve.js`, `lib.js`, `run.js` e `*.spec.js` |
| `tests/check_conteudo.py` | placeholders, WhatsApp único, topo e rodapé idênticos |
| `tests/fixtures/` | áudios de teste gerados, JSONs da loja |

Arquivos antigos (`styles/body.css`, `header.css`, `footer.css`, `reset.css`, `scripts/loopVideo.js`, `scripts/menuHaburguer.js`, `vendor/swiper/`) são removidos na Task 9.

---

### Task 0: Branch do redesign e arquivos já prontos

**Files:**
- Create: branch `redesign/v2` a partir de `main`
- Modify: `.gitignore` (adicionar `__pycache__/`, `node_modules/`, `.superpowers/`)

**Interfaces:**
- Produces: árvore com `fonts/`, `vendor/`, `img/icones/`, `styles/fonts.css`, `vercel.json`, `.vercelignore`, `tests/check_terceiros.py`, `docs/` trazidos da branch `feature/formulario-supabase`. **Sem** `api/`, `supabase/`, `privacidade.html`, `scripts/inscricao.js`, `tests/test_inscricao.py`, `tests/check_publicacao.py` (continuam só naquela branch).

- [ ] **Step 1:** `git checkout main && git checkout -b redesign/v2`.
- [ ] **Step 2:** `git checkout feature/formulario-supabase -- fonts vendor img/icones styles/fonts.css vercel.json .vercelignore .gitignore tests/check_terceiros.py docs`.
- [ ] **Step 3:** Rodar `python tests/check_terceiros.py`. Expected: `OK: só Spotify e YouTube...`. Se falhar por páginas antigas de `main` ainda com Google Fonts, é esperado nesta etapa: as páginas antigas serão substituídas; registrar a falha e seguir.
- [ ] **Step 4:** Commit `chore: base do redesign (fontes, ícones, CSP e docs vindos da branch do formulário)`.

### Task 1: Harness de testes de navegador (com testes que falham hoje)

**Files:**
- Create: `tests/e2e/package.json` (devDependency `playwright` com versão fixa), `tests/e2e/serve.js`, `tests/e2e/lib.js`, `tests/e2e/run.js`, `tests/e2e/smoke.spec.js`, `tests/e2e/a11y.spec.js`

**Interfaces:**
- Produces (`serve.js`): `startServer(opts?: {root?: string, port?: number}) -> Promise<{url: string, close: () => Promise<void>}>`. Serve a raiz do projeto, aplica os cabeçalhos de `vercel.json` (sem `upgrade-insecure-requests`, porque é http local) e expõe `tests/fixtures` em `/__fixtures__/`.
- Produces (`lib.js`): `PAGES: string[]` = `['index','quemsomos','formularioInscricao','loja']`; `VIEWPORTS = {desktop:{width:1280,height:900}, mobile:{width:390,height:844}, tiny:{width:360,height:740}}`; `openPage(browser, url, {viewport, javaScriptEnabled?, reducedMotion?}) -> Promise<{page, issues: string[]}>` onde `issues` acumula erros de console, violações de CSP (`securitypolicyviolation`) e requisições falhas; `visibleText(page) -> Promise<string>`.
- Produces (`run.js`): `node tests/e2e/run.js [filtro]` executa cada `*.spec.js` (exporta `async function run({server, browser, lib, assert})`), imprime `OK`/`FALHA` por verificação e sai com código 1 se houver falha.

- [ ] **Step 1:** Escrever `smoke.spec.js`: para cada página de `PAGES` e cada viewport, `status 200`; `issues` vazio; `scrollWidth <= innerWidth`; `context.cookies()` vazio após carregar e rolar; nenhuma requisição a hosts fora de `127.0.0.1` antes de qualquer clique.
- [ ] **Step 2:** Escrever `a11y.spec.js` com: `logos na proporção`: todo `img` com `naturalWidth>0` tem `|renderedRatio/naturalRatio - 1| <= 0.02`; `todo link e botão tem nome acessível` (texto, `aria-label` ou `alt` da imagem interna); `um único h1 por página`; `toda img tem atributo alt`; `botão de menu é <button>`.
- [ ] **Step 3:** Run: `cd tests/e2e && npm install && node run.js`. Expected: `smoke` passa (páginas antigas já são limpas) e `a11y` **falha** em: logos esticados (quemsomos, formularioInscricao), links de ícones sem nome, menu em `<div>`. Anotar as falhas: são o alvo das próximas tasks.
- [ ] **Step 4:** Commit `test: harness e2e e testes de acessibilidade (falhando de propósito)`.

### Task 2: Tokens, base e fontes

**Files:**
- Create: `styles/tokens.css`, `styles/base.css`, `fonts/unifraktur-cook-700-latin.woff2`, `fonts/OFL-UnifrakturCook.txt`, `tests/e2e/base.spec.js`
- Modify: `styles/fonts.css` (acrescentar `@font-face` "UnifrakturCook", peso 700, `font-display: swap`)

**Interfaces:**
- Produces (custom properties em `:root`): `--cor-fundo:#0a0a0a`, `--cor-superficie:#141414`, `--cor-acao:#e80404`, `--cor-destaque:#ffb020`, `--cor-texto:#ffffff`, `--cor-texto-suave:#c4c4c4`, `--fonte-titulo:"Oswald",Impact,sans-serif`, `--fonte-gotica:"UnifrakturCook","Old English Text MT",serif`, `--fonte-texto:system-ui,"Segoe UI",Roboto,Arial,sans-serif`, `--raio:6px`, `--largura-max:1200px`, `--espaco-1..6` (0.25, 0.5, 1, 1.5, 2.5, 4 rem).
- Produces (`base.css`): `:focus-visible { outline: 3px solid var(--cor-destaque); outline-offset: 2px }`; classe `.visualmente-oculto`; `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important } }`.

- [ ] **Step 1:** Escrever `base.spec.js` (carrega uma página de fixture `/__fixtures__/base.html` que importa os três CSS): `fontes: Oswald e UnifrakturCook carregam (document.fonts.check)`; `contraste: texto sobre fundo ≥ 4.5 e branco sobre --cor-acao ≥ 4.5` (calcular luminância relativa a partir dos valores computados); `foco visível: elemento focado por Tab tem outline-width 3px`; `movimento reduzido: com reducedMotion='reduce', getComputedStyle(el).animationName === 'none'` para um elemento animado da fixture.
- [ ] **Step 2:** Run `node run.js base`. Expected: FAIL (arquivos não existem).
- [ ] **Step 3:** Baixar a fonte gótica (latin) de `https://fonts.googleapis.com/css2?family=UnifrakturCook:wght@700` com User-Agent de Chrome moderno e a licença OFL de `google/fonts` (`ofl/unifrakturcook/OFL.txt`); criar `tokens.css`, `base.css` e a fixture `tests/fixtures/base.html`.
- [ ] **Step 4:** Run `node run.js base`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: tokens, base e fonte gótica hospedada`.

### Task 3: Topo, menu acessível e rodapé comuns

**Files:**
- Create: `scripts/menu.js`, `styles/components.css`, `tests/e2e/menu.spec.js`, `tests/check_conteudo.py`
- Modify: `index.html`, `quemsomos.html`, `formularioInscricao.html`, `loja.html` (topo e rodapé)

**Interfaces:**
- Produces (marcação, idêntica nas 4 páginas entre os comentários `<!-- cabecalho:inicio -->`/`<!-- cabecalho:fim -->` e `<!-- rodape:inicio -->`/`<!-- rodape:fim -->`, exceto `aria-current="page"` no link da página):
  `header.topo` > `a.topo__logo` (logo com `width`/`height` na proporção real) + `button.menu-toggle[type=button][aria-expanded=false][aria-controls=menu-principal]` + `nav#menu-principal` com links `Serviços (/#servicos)`, `Trabalhos (/#trabalhos)`, `Hate Live Sessions (/formularioInscricao.html)`, `Quem somos (/quemsomos.html)`, `Loja (/loja.html)` + `a.btn.btn--acao.topo__cta` "Peça um orçamento" (link do WhatsApp, ver Task 4).
  `footer.rodape` com links de Instagram, Spotify e YouTube cada um com `aria-label="<Rede> da Hate Records (abre em nova aba)"`, `target=_blank rel="noopener noreferrer"`, ícone por máscara `.icone.icone--<rede>`.
- Produces (`menu.js`): sem exports; comportamento: clicar no botão alterna `aria-expanded` e a classe `menu--aberto`; `Escape` fecha e devolve o foco ao botão; clicar num link fecha. Sem JavaScript o menu aparece aberto (a classe `.js` no `<html>` só é adicionada pelo script).
- Produces (`check_conteudo.py`): `python tests/check_conteudo.py [--release]`; reprova se topo/rodapé divergem entre páginas; se existirem links `wa.me` diferentes entre si; e, com `--release`, se houver qualquer `[PREENCHER` em `*.html` ou `data/*.json`.

- [ ] **Step 1:** Escrever `menu.spec.js`: `menu fechado no celular e aberto no desktop`; `botão alterna aria-expanded`; `Esc fecha e devolve o foco ao botão`; `Tab alcança todos os links do menu na ordem`; `sem JavaScript o menu e o botão de orçamento estão visíveis` (`javaScriptEnabled:false`); `logo na proporção` (reusa a regra do a11y.spec).
- [ ] **Step 2:** Escrever `check_conteudo.py` com os três testes de consistência (função `blocos(html, nome)` que extrai o trecho entre comentários).
- [ ] **Step 3:** Run `node run.js menu` e `python tests/check_conteudo.py`. Expected: FAIL.
- [ ] **Step 4:** Implementar topo, menu e rodapé em `components.css`, `menu.js` e nas 4 páginas (substituindo o cabeçalho e o rodapé antigos; o vídeo de fundo antigo sai).
- [ ] **Step 5:** Run os dois comandos e `node run.js a11y`. Expected: PASS em `menu`, em `check_conteudo` e nos itens de `a11y` sobre menu, nome acessível e botão.
- [ ] **Step 6:** Commit `feat: topo, menu acessível e rodapé comuns`.

### Task 4: Página inicial (blocos 1 a 6)

**Files:**
- Create: `styles/home.css`, `tests/e2e/home.spec.js`
- Modify: `index.html`, `tests/check_conteudo.py` (constante da mensagem do WhatsApp)

**Interfaces:**
- Consumes: Task 2 (tokens, fontes), Task 3 (topo/rodapé).
- Produces (marcação): `main` com `section#entrada`, `#servicos`, `#como-funciona`, `#trabalhos`, `#sessions`, `#orcamento`, nessa ordem. `#entrada` contém `h1` com "MIX" (`.titulo-contorno`) e "& MASTER" (`.titulo-cheio`), frase em `.gotico` ("para quem toca pesado"), e o slot `div#slot-player`. Sem áudio publicado, `#slot-player` contém a colagem `ul.colagem` de 4 capas (`img` com `alt` descritivo, formatos AVIF/WebP existentes em `img/otimizadas/`).
- Produces (CTA): todo botão "Peça um orçamento" (topo, entrada, fechamento) usa o **mesmo** `href`: `https://wa.me/[PREENCHER: número com DDI]?text=` seguido da mensagem codificada que decodifica para: `Olá, Hate Records! Quero um orçamento de mixagem/masterização.\nGênero:\nQuantidade de faixas:\nPrazo desejado:`.

- [ ] **Step 1:** Escrever `home.spec.js`: `seis seções na ordem`; `um único h1 contendo "MIX" e "MASTER"`; `no mínimo 3 botões de orçamento, todos com o mesmo href`; `href decodifica para a mensagem exata` ; `título da entrada não é cortado em 360px` (`scrollWidth` do h1 ≤ largura do contêiner e `getBoundingClientRect().right ≤ innerWidth`); `sem JavaScript todo o texto das 6 seções está no DOM visível`; `colagem tem 4 imagens com alt não vazio`.
- [ ] **Step 2:** Run `node run.js home`. Expected: FAIL.
- [ ] **Step 3:** Implementar `index.html` e `home.css` conforme o mockup aprovado (`.superpowers/brainstorm/.../home-combinada-v2.html`, fora do repositório): título gigante com contorno vazado, vermelho `--cor-acao`, `.gotico` com `--fonte-gotica`, "Serviços", "Como funciona" (3 passos), colagem de capas com leve rotação (desligada com movimento reduzido), bloco Sessions, fechamento. Textos dos blocos 2, 3 e 6 são os do design doc, marcados `[PREENCHER: confirmar texto]` até o dono aprovar.
- [ ] **Step 4:** Run `node run.js home` e `node run.js smoke`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: página inicial do redesign`.

### Task 5: Player original × mixado

**Files:**
- Create: `scripts/ab-player.js`, `tests/fixtures/make_tones.js`, `tests/fixtures/player.html`, `tests/e2e/player.spec.js`
- Modify: `styles/home.css` (visual do rack: onda, indicadores, botões), `tests/e2e/serve.js` (servir `tests/fixtures/audio/` gerado)

**Interfaces:**
- Produces (marcação): `section.ab[data-ab][data-original="<url>"][data-mixado="<url>"][data-titulo="<texto>"]` com `button[data-ab-modo="original"|"mixado"][aria-pressed]`, `button[data-ab-play]`, `input[type=range][data-ab-seek]`, `output[data-ab-tempo]`, `p[data-ab-erro][hidden]`.
- Produces (`ab-player.js`): `window.HateAB.init(root: HTMLElement) -> {play(): Promise<void>, pause(): void, setMode(m: 'original'|'mixado'): void, position(): number, mode: 'original'|'mixado'}`; inicializa sozinho todo `[data-ab]` no `DOMContentLoaded`. Ambas as faixas são decodificadas com `AudioContext.decodeAudioData` e tocam sincronizadas em dois `GainNode`; trocar de modo só muda os ganhos (sem pausar nem perder o ponto). Não toca sozinho. Em qualquer falha (404, decodificação, `AudioContext` indisponível) esconde a seção (`root.hidden = true`) e dispara o evento `ab:erro` no `root`.
- Produces (`make_tones.js`): `node tests/fixtures/make_tones.js` grava `tests/fixtures/audio/original.wav` e `mixado.wav` (4 s, 44,1 kHz, mono, tons de 220 Hz e 440 Hz).

- [ ] **Step 1:** Escrever `player.spec.js` sobre `/__fixtures__/player.html`: `não toca sozinho`; `play inicia e position() avança`; `trocar de modo mantém o ponto` (posição antes e depois da troca difere < 0.15 s e o áudio não pausa); `aria-pressed reflete o modo`; `teclado: Tab chega a modo, play e seek; Enter/Espaço ativam`; `seek muda position()`; `áudio 404 esconde o bloco e dispara ab:erro, sem erro não tratado no console`; `arquivo corrompido (bytes aleatórios) idem`; `sem AudioContext (removido por script de init) idem`.
- [ ] **Step 2:** Run `node run.js player`. Expected: FAIL.
- [ ] **Step 3:** Implementar `ab-player.js` (decodificar, dois `AudioBufferSourceNode` iniciados juntos, controle de ganho; reiniciar as fontes no `seek`/retomada, registrando `offset` com `AudioContext.currentTime`) e o CSS do rack.
- [ ] **Step 4:** Run `node run.js player` e `node run.js smoke`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: player original x mixado com tratamento de falhas`.
- Nota de publicação: o player **não** entra em `index.html` até existirem áudios reais autorizados (`audio/`, fora de `tests/`). A ativação é a troca do conteúdo de `#slot-player` e fica registrada na Task 11.

### Task 6: Spotify e YouTube só depois do clique

**Files:**
- Create: `scripts/embeds.js`, `tests/e2e/embeds.spec.js`
- Modify: `index.html` (bloco Trabalhos), `formularioInscricao.html`, `styles/components.css`

**Interfaces:**
- Produces (marcação): `div.embed[data-embed="spotify"|"youtube"][data-src="<url>"][data-titulo="<texto>"]` contendo `button.embed__botao[type=button]` ("Ouvir no Spotify" / "Assistir no YouTube").
- Produces (`embeds.js`): ao clicar, troca o botão por `iframe[src=data-src][title=data-titulo][loading=lazy]` e move o foco para o iframe. Só aceita `data-src` cujo host seja `open.spotify.com` ou `www.youtube-nocookie.com`; qualquer outro é ignorado (o botão não faz nada).

- [ ] **Step 1:** Escrever `embeds.spec.js`: `ao abrir a página não há requisição a spotify.com nem a google.com/youtube`; `nenhum cookie antes do clique`; `clique cria iframe com title e o foco vai para ele`; `Enter e Espaço no botão também ativam`; `data-src de host não permitido (fixture) não cria iframe`.
- [ ] **Step 2:** Run `node run.js embeds`. Expected: FAIL.
- [ ] **Step 3:** Implementar `embeds.js` e trocar os iframes das páginas por `div.embed`. IDs dos players do Spotify e vídeos do YouTube são os atuais de `index.html` e `formularioInscricao.html`.
- [ ] **Step 4:** Run `node run.js embeds` e `node run.js smoke`. Expected: PASS (`smoke` agora exige zero requisições externas sem clique).
- [ ] **Step 5:** Commit `feat: embeds só após clique (sem cookies na abertura)`.

### Task 7: Quem somos e Hate Live Sessions

**Files:**
- Create: `styles/paginas.css`, `tests/e2e/paginas.spec.js`
- Modify: `quemsomos.html`, `formularioInscricao.html`

**Interfaces:**
- Consumes: Tasks 2, 3, 6.
- Produces: `quemsomos.html` com `h1`, texto atual preservado (revisado depois pelo dono), logo na proporção real (sem CSS que force largura e altura). `formularioInscricao.html` mostra os 5 vídeos (via `div.embed`) e um bloco `p.em-breve` "Inscrições em breve", **sem** `<form>`, sem campo e sem link para `privacidade.html`.

- [ ] **Step 1:** Escrever `paginas.spec.js`: `quemsomos preserva os parágrafos originais` (comparar com os 5 primeiros parágrafos extraídos do HTML de `main` antes da mudança, salvos em `tests/fixtures/quemsomos-texto.txt`); `formulário de inscrição não tem <form>, input, textarea nem link para privacidade`; `logos na proporção` (a11y); `5 embeds de YouTube`.
- [ ] **Step 2:** Run `node run.js paginas`. Expected: FAIL.
- [ ] **Step 3:** Implementar as duas páginas e `paginas.css`; copiar o texto de Quem somos de `main` para a fixture antes de editar.
- [ ] **Step 4:** Run `node run.js` (tudo). Expected: PASS em `paginas`, `a11y`, `smoke`.
- [ ] **Step 5:** Commit `feat: quem somos e sessions no novo visual`.

### Task 8: Vitrine da loja

**Files:**
- Create: `data/produtos.json` (começa `[]`), `scripts/loja.js`, `styles/loja.css`, `tests/e2e/loja.spec.js`, `tests/fixtures/produtos-3.json`, `tests/fixtures/produtos-invalidos.json`
- Modify: `loja.html`, `tests/check_conteudo.py` (validação do catálogo)

**Interfaces:**
- Produces (`data/produtos.json`): `Produto[]` onde `Produto = {id: string, nome: string, categoria: "camisetas"|"canecas"|"acessorios", imagem: string, alt: string, a_partir_de: string|null, url: string}`.
- Produces (`loja.js`): lê `/data/produtos.json` (mesma origem), descarta produto que não tenha todos os campos obrigatórios (`id`, `nome`, `categoria` válida, `imagem`, `alt`, `url` começando com `https://`), desenha cartões em `#grade-produtos` (cada um um `a[target=_blank][rel="noopener noreferrer"]` com nome, imagem, "a partir de" quando houver e "Comprar"), e liga os filtros `button[data-filtro="todos"|"camisetas"|"canecas"|"acessorios"][aria-pressed]`. Lista vazia → mostra `#loja-vazia` ("Coleção em preparação") e esconde filtros. Falha de rede → mesma mensagem, sem erro no console.
- Produces (`check_conteudo.py`): valida `data/produtos.json`; com `--release`, falha se algum `url` ainda tiver `[PREENCHER` ou se houver produto inválido.
- Produz na página: faixa de informações (prazo de produção sob demanda, Pix e parcelamento — textos `[PREENCHER: confirmar após configurar a plataforma]`), link para tabela de medidas, nota "Estampas próprias da Hate Records".

- [ ] **Step 1:** Escrever `loja.spec.js` (usa `page.route('**/data/produtos.json', ...)` com as fixtures): `3 produtos → 3 cartões e links abrem em nova aba com rel`; `filtro "canecas" mostra só canecas e aria-pressed muda`; `Tab alcança filtros e cartões`; `lista vazia → #loja-vazia visível, filtros ocultos`; `produto sem imagem ou sem url é descartado (invalidos.json)`; `JSON 500 → mensagem de vazio, sem erro no console`; `sem JavaScript a página mostra a mensagem de coleção em preparação (noscript)`.
- [ ] **Step 2:** Run `node run.js loja`. Expected: FAIL.
- [ ] **Step 3:** Implementar `loja.html`, `loja.js` e `loja.css` (moldura escura, **fotos em placas claras**, cartão com nome, categoria e "Comprar"; categorias e filtros como no design doc).
- [ ] **Step 4:** Run `node run.js loja` e `python tests/check_conteudo.py`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: vitrine da loja`.

### Task 9: SEO, remoção do legado e orçamento de desempenho

**Files:**
- Create: `tests/e2e/seo.spec.js`, `tests/e2e/peso.spec.js`
- Modify: as 4 páginas (`<head>`), `sitemap.xml`, `robots.txt`
- Delete: `styles/body.css`, `styles/header.css`, `styles/footer.css`, `styles/reset.css`, `scripts/loopVideo.js`, `scripts/menuHaburguer.js`, `vendor/swiper/`, `img/otimizadas/video_2*` **somente se** nenhuma página os usar mais

**Interfaces:**
- Produces: cada página com `title` e `meta description` únicos, `link rel=canonical`, Open Graph e Twitter Card; `index.html` com JSON-LD `Organization` e `Service` (Mixagem e Masterização) válidos; `loja.html` sem `noindex` somente quando houver produtos (enquanto vazio, mantém `noindex`).

- [ ] **Step 1:** Escrever `seo.spec.js`: `títulos e descrições únicos`; `canonical aponta para a própria URL de produção`; `JSON-LD de index faz JSON.parse e tem @type Organization e Service`; `sitemap.xml lista todas as páginas indexáveis e nenhuma outra`; `nenhuma página referencia arquivo inexistente` (varrer `href/src` internos e fazer HEAD no servidor local). Escrever `peso.spec.js`: soma dos bytes próprios carregados por página (sem Spotify/YouTube) `<= 1.5 MB`.
- [ ] **Step 2:** Run `node run.js seo` e `node run.js peso`. Expected: FAIL.
- [ ] **Step 3:** Ajustar `<head>`, sitemap, robots; remover o legado e rodar `python tests/check_terceiros.py`.
- [ ] **Step 4:** Run `node run.js` (tudo), `python tests/check_terceiros.py`, `python tests/check_conteudo.py`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: SEO, limpeza do legado e orçamento de peso`.

### Task 10: Revisão visual com o dono (portão)

**Files:** nenhum código novo.

- [ ] **Step 1:** Subir o preview (`git push -u origin redesign/v2`) e obter a URL com `vercel ls`.
- [ ] **Step 2:** Capturar telas de todas as páginas em 1280, 390 e 360 px com Playwright e mostrar ao dono; comparar com os mockups aprovados.
- [ ] **Step 3:** Registrar ajustes pedidos e implementá-los como commits pequenos, rodando `node run.js` a cada um. Só seguir com aprovação explícita.

### Task 11: Conteúdo pendente e publicação

**Files:**
- Modify: `index.html`, `loja.html`, `data/produtos.json`, páginas com `[PREENCHER ...]`

- [ ] **Step 1:** Com o dono, preencher: número do WhatsApp (todos os links iguais), textos dos blocos 2, 3 e 6, foto do estúdio (otimizada com o mesmo processo do repositório: AVIF/WebP em 2 tamanhos), áudios autorizados (ativar o player trocando `#slot-player` e rodando `player.spec.js` com os áudios reais) e, quando houver, produtos e URLs da plataforma.
- [ ] **Step 2:** `python tests/check_conteudo.py --release`. Expected: PASS (nenhum `[PREENCHER`).
- [ ] **Step 3:** Pedido de teste completo na plataforma (Pix e cartão, com frete por CEP) antes de divulgar a loja; confirmar com o dono as promessas da faixa (frete, parcelamento, troca).
- [ ] **Step 4:** Com aprovação do dono, `git checkout main && git merge --no-ff redesign/v2 && git push`.
- [ ] **Step 5:** Em produção: Lighthouse (início, quem somos, loja) com as metas das Global Constraints; `curl` dos cabeçalhos; conferir ausência de cookies e que `/api/inscricao`, `/privacidade.html` e `/supabase/` respondem 404. Registrar o resultado.

### Task 12: Plataforma da loja (com o dono)

**Files:** nenhum no repositório além de `data/produtos.json`.

- [ ] **Step 1:** Comparar Nuvemshop e Shopify por plano, taxas, Pix, frete, integração com impressão sob demanda e fornecedores disponíveis no Brasil (verificar nas páginas oficiais; os números do design doc não foram verificados). Recomendar e obter decisão do dono.
- [ ] **Step 2:** Orientar a criação da conta, a configuração de pagamentos, frete e política de troca, e a escolha do fornecedor de impressão; pedir amostra de cada produto antes de vender.
- [ ] **Step 3:** Cadastrar 4 ou 5 produtos; copiar nome, imagem otimizada, texto alternativo e URL para `data/produtos.json`; rodar `node run.js loja` e `python tests/check_conteudo.py --release`.
- [ ] **Step 4:** Publicar (Task 11, Steps 4 e 5) e remover o `noindex` de `loja.html`.

---

## Self-review (feito)

- **Cobertura do design doc:** páginas e blocos (Tasks 3, 4, 7), identidade e logos (2, 3), player opcional e com falhas (5), orçamento por WhatsApp (3, 4), Spotify/YouTube sob clique (6), acessibilidade e teclado (1, 3), SEO e JSON-LD (9), loja e plataforma (8, 12), restrições de publicação e CSP (0, 9, 11), critérios de sucesso (9, 11). Fora de escopo mantido: formulário e aviso ficam na outra branch.
- **Consistência de nomes:** `data/produtos.json` (Task 8) é o mesmo usado em 9, 11 e 12; `#slot-player` (4) é o que a Task 5 e a 11 alteram; o `href` único do WhatsApp é validado por `check_conteudo.py` (3, 4, 11); `PAGES` e `VIEWPORTS` de `lib.js` são usados em todos os specs.
- **Proporção:** o plano usa assinaturas, contratos de marcação e asserções; o código fica para quem implementa.

## Pendências da loja (removidas dos comentários de loja.html em 29/12/2026, para a home poder ir ao ar)
- Em loja.html, na lista `loja__info`: confirmar com a plataforma e acrescentar Pix, parcelamento, frete por CEP e política de troca.
- Em loja.html, junto aos filtros: link da tabela de medidas, quando o fornecedor de impressão estiver definido.
