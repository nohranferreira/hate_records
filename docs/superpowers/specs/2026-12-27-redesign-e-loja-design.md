# Redesign do site da Hate Records e nova loja — design

Data: 27/12/2026 · Estado: **aguardando aprovação do dono do site**
Site atual: https://hate-records.vercel.app (HTML/CSS/JS estático na Vercel, repositório `nohranferreira/hate_records`).

## 1. Intenção e por quê

A Hate Records é um home studio de mixagem e produção (metal moderno, metalcore, deathcore, djent, hardcore, punk e indie, com sete anos de experiência). Hoje o site funciona como **vitrine**: um carrossel de lançamentos de clientes e uma página "Quem somos". Não há nenhum caminho para uma banda pedir um serviço.

O dono quer que o site faça uma coisa: **bandas pedirem orçamento de mixagem e masterização**. O redesign existe para isso. Em segundo lugar, o site passa a ter uma **loja de camisetas, canecas e acessórios** de rock e música, com designs próprios e impressão sob demanda.

O visual escolhido junta duas das três direções mostradas: a identidade tipográfica do "Cartaz" (títulos gigantes, contorno vazado, letra gótica só em destaques, colagem de capas) e o **player "original × mixado"** do "Console de estúdio" como peça central da página inicial.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
1. Quem chega (banda) entende em segundos o que a Hate Records faz e tem um botão "Peça um orçamento" sempre à vista.
2. A prova de qualidade é ouvida, não só dita: o player compara faixa original e mixada.
3. A loja vende de verdade, com Pix, parcelamento e frete calculado, sem o dono manter estoque.
4. Corrigir o que apareceu nas auditorias: logos esticados, menu hambúrguer inacessível por teclado, cookies do Spotify gravados sem aviso prévio, imagens sem descrição.
5. Manter o que já foi conquistado: desempenho (Lighthouse ≥ 95), acessibilidade (100), SEO (100), CSP restritiva, só Spotify e YouTube como terceiros.

**Não-objetivos (nesta entrega)**
- Formulário de inscrição da Hate Live Sessions e Aviso de Privacidade: o dono adiou. A página de inscrição continua "em breve".
- Loja própria com pagamento próprio (opção C descartada).
- Blog, painel administrativo, multilíngue.

**Anti-objetivos** (seria fracasso mesmo funcionando)
- Site genérico, que poderia ser de qualquer estúdio.
- Peso e lentidão: voltar ao patamar dos 19 MB.
- Vender camiseta com logo de banda sem licença.
- Mostrar um player de mentira (sem áudio real) como se fosse prova.
- Coletar dados pessoais sem aviso de privacidade.

## 3. Restrições

- **Sem coleta de dados no site por enquanto.** Como o Aviso de Privacidade está adiado, o pedido de orçamento sai por link de **WhatsApp com mensagem pronta** (ou e-mail), que não grava nada nos nossos servidores. O formulário com Supabase, já pronto na branch `feature/formulario-supabase`, só entra quando o aviso estiver completo e revisado por advogado.
- **Produção nunca expõe** `api/inscricao.py` nem o formulário sem o aviso. A trava `tests/check_publicacao.py` continua valendo.
- A CSP atual (`script-src 'self'`, `style-src 'self'`, sem scripts ou estilos em linha) e `tests/check_terceiros.py` continuam valendo. Qualquer novo terceiro exige atualizar o aviso.
- Fontes novas precisam de licença livre e hospedagem própria (a letra gótica "UnifrakturCook" é OFL, a confirmar na hora da instalação).
- O site continua estático (HTML/CSS/JS sem framework) na Vercel.
- Imagens e vídeo seguem otimizados (AVIF/WebP, vídeo leve). Nenhuma página acima de ~1,5 MB de arquivos próprios.
- O dono domina JavaScript, Vue e Python e é leigo em segurança e LGPD: o código deve ser simples de manter.

## 4. Abordagens consideradas

**Visual da página inicial.** A "Estúdio escuro" (evolução do atual, a mais previsível), B "Cartaz" (a mais marcante), C "Console de estúdio" (player no centro). **Escolhido: B + C juntos**, por decisão do dono.

**Como o site é feito.** (a) HTML/CSS/JS estático simples, (b) Vue com Vite, (c) gerador estático (Astro/11ty). **Escolhido (a), por decisão minha:** o site é de conteúdo e SEO, entrega mais rápido, a CSP já está pronta para ele, e o único JavaScript interativo relevante (player, menu, filtro da loja) é pequeno. Vue seria útil se a loja fosse própria, o que não é o caso.

**Como a loja funciona.** (A) vitrine com pedido por WhatsApp, (B) plataforma pronta com o visual da Hate Records, (C) loja própria. **Escolhido: B, pelo dono**, com designs próprios e impressão sob demanda. Detalhes na seção 6.

## 5. Decisões de design (o que o dono aprovou)

**Páginas**
| Página | Conteúdo |
|---|---|
| Início | 6 blocos: (1) entrada com "MIX & MASTER" gigante + player; (2) "O que fazemos": Mixagem e Masterização; (3) "Como funciona" em 3 passos; (4) "Trabalhos": colagem das capas dos clientes + botão do Spotify; (5) Hate Live Sessions; (6) fechamento com botão de orçamento |
| Quem somos | Refeita no novo visual; texto atual mantido e revisado pelo dono |
| Hate Live Sessions | Vídeos das sessões; inscrições "em breve" (sem formulário) |
| Loja | Nova (seção 6) |
| Aviso de Privacidade | Mantida como está na branch; só o visual é adaptado quando for publicada |

**Navegação:** logo, Serviços, Trabalhos, Hate Live Sessions, Quem somos, Loja e o botão **"Peça um orçamento"** em destaque, fixo no topo.

**Identidade:** fundo quase preto com textura sutil de pontos, vermelho `#e80404` como cor de ação, âmbar `#ffb020` só no player e indicadores, branco para texto. Títulos em Oswald (já hospedada), contorno vazado nos destaques e letra gótica só em frases curtas. Logos sempre na proporção correta (hoje estão esticados em "Quem somos" e na página da inscrição).

**Player "original × mixado"**
- Dois áudios sincronizados; trocar de um para o outro mantém o ponto da música, sem pausar.
- Visual de equipamento (ondas, indicadores). Controles por teclado, rótulos acessíveis, sem tocar sozinho.
- **Depende de áudios reais, antes e depois, de bandas que autorizem.** Se não estiverem prontos no lançamento, o bloco do player não é publicado: a entrada mostra a colagem de capas no lugar, e o player entra quando os áudios chegarem. Nunca um player de mentira.

**Pedido de orçamento (por enquanto):** botão que abre o WhatsApp com mensagem pronta ("Olá, quero um orçamento de mix/master…"). A mensagem pede o que o estúdio precisa (gênero, quantidade de faixas, prazo).

**Cookies e terceiros:** os players do Spotify passam a carregar **só depois de um clique** ("Ouvir no Spotify"), o que elimina os cookies gravados na abertura da página e dispensa banner. YouTube segue em modo `nocookie`, também sob clique.

**Acessibilidade:** menu em `<button>` com `aria-expanded`, foco visível, contraste conferido, `prefers-reduced-motion` respeitado, texto alternativo descritivo em todas as imagens de conteúdo.

**SEO:** títulos e descrições únicos, dados estruturados `Organization` e `Service` (Mixagem, Masterização) na página inicial, sitemap atualizado.

## 6. A loja

**Decisões do dono:** plataforma pronta (B), designs próprios da Hate Records (e de bandas que autorizarem por escrito), impressão sob demanda, produtos: camisetas, canecas e acessórios de rock e música.

**Escolha da plataforma (minha, a confirmar):** Nuvemshop, por ser brasileira (Pix, parcelamento e frete integrados) e ter integração com impressão sob demanda. **Antes de assinar**, confirmar plano, taxas e o fornecedor de impressão (Printful e Montink aparecem como opções; não comparei preços e prazos). Shopify fica como alternativa.

**Divisão de trabalho**
- **Plataforma (fora do nosso código):** cadastro de produtos, estoque (não há, é sob demanda), pagamento (Pix, cartão, parcelamento), cálculo de frete por CEP, pedidos, e-mails e a parte fiscal e de LGPD das compras.
- **Nosso site, `loja.html`:** vitrine no visual novo, com os produtos listados em um arquivo de dados simples (nome, imagem, "a partir de" opcional, link do produto na plataforma). O botão "Comprar" leva à página do produto na plataforma, onde acontece o checkout.

**Padrões que as lojas reais de rock e metal usam e que vamos seguir** (observados em Consulado do Rock, Impericon, Hot Topic e Rockabilia; guias da Baymard e da DHL)
1. Faixa de promessas visível (frete, Pix/parcelamento, troca) — **só promessas que a plataforma realmente cumprir.**
2. Busca e categorias claras (Camisetas, Canecas, Acessórios, Novidades).
3. Na página do produto: botão de comprar na primeira tela, tamanhos em botões com esgotados riscados, link da tabela de medidas ao lado do rótulo "Tamanho", e uma indicação de medidas do modelo na foto.
4. Parcelamento e Pix perto do preço; frete por CEP antes do checkout (evita o custo surpresa, a maior causa de abandono).
5. Moldura escura, mas **fotos de produto em placas claras**, para a estampa aparecer bem.

**Honestidade com o cliente:** impressão sob demanda tem produção antes do envio; a vitrine e a plataforma devem informar o prazo real.

**Licença:** a loja só vende estampas próprias ou autorizadas por escrito. Nada de logo de banda sem licença.

## 7. O que fica com quem constrói

- Escala de espaçamentos, tamanhos de fonte, grade, estados de foco e animações (leves, com respeito a `prefers-reduced-motion`).
- Estrutura de arquivos, nomes de classes e o script do player.
- Textos finais dos blocos 2, 3 e 6 e dos botões (os atuais são exemplos), revisados com o dono.
- Mockup das páginas Quem somos, Sessions e Loja no novo visual, para aprovação antes de codificar cada uma.
- Como separar a branch do redesign da branch do formulário (requisito: produção não expõe formulário nem API sem o aviso).

## 8. O que só o dono pode fornecer

1. **WhatsApp (e/ou e-mail)** que receberá os pedidos de orçamento, e uma mensagem-padrão aprovada.
2. **Áudios antes e depois** (pelo menos 1, de preferência 3) de bandas que autorizem o uso, para o player.
3. **Os designs da loja:** artes das estampas e fotos ou mockups dos produtos. Quantos produtos no lançamento (sugestão: 4 ou 5).
4. **Conta na plataforma** e dados para vender (CNPJ ou MEI, se exigido para a nota fiscal e a conta de recebimento): fora do escopo técnico, a conferir com contador.
5. **Fotos reais do estúdio** (a entrada da página melhora muito com uma boa foto da mesa, dos monitores ou do ambiente).
6. Confirmar textos de "Quem somos" e do que o estúdio oferece (prazos, o que está incluso).

## 9. Como saberemos que deu certo

- Lighthouse nas páginas principais: desempenho ≥ 95, acessibilidade 100, boas práticas ≥ 90, SEO 100 (medido em produção).
- Nenhuma violação de CSP; `tests/check_terceiros.py` passando; nenhum cookie gravado ao abrir qualquer página.
- Logos na proporção correta; menu operável por teclado; leitor de tela anuncia o estado do menu e os links de ícones.
- Teste no navegador, desktop e celular: o botão de orçamento abre o WhatsApp com a mensagem; o player alterna os áudios sem perder o ponto; os filtros da loja funcionam.
- Comparação visual com os mockups aprovados.
- Um pedido de teste completo na plataforma (Pix e cartão) com frete calculado, antes de divulgar a loja.

## 10. Riscos

- Áudios autorizados podem demorar: por isso o player é opcional no lançamento.
- Impressão sob demanda tem prazo e qualidade variáveis: pedir amostra antes de vender.
- Mensalidade e taxas da plataforma: conferir antes de assinar.
- A letra gótica e a tipografia gigante pedem cuidado de legibilidade no celular: testar em telas de 360 a 430 px.
