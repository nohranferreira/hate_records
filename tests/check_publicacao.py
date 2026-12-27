"""Portão de publicação do Aviso de Privacidade.  Rodar ANTES de juntar na main:  python tests/check_publicacao.py
Falha enquanto houver marcações pendentes ([PREENCHER], [CONFIRMAR], [REVISAR]) no aviso, e confere que
o aviso, a API e as páginas estão coerentes. (Não começa com 'test', então o unittest não o executa sozinho.)"""
import pathlib, re, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
erros = []

aviso = (RAIZ / "privacidade.html").read_text(encoding="utf-8")
pendentes = re.findall(r"\[(PREENCHER|CONFIRMAR|REVISAR)[^\]]*\]", aviso)
if pendentes:
    erros.append(f"privacidade.html ainda tem {len(pendentes)} marcação(ões) pendente(s): " + ", ".join(sorted(set(pendentes))))

api = (RAIZ / "api" / "inscricao.py").read_text(encoding="utf-8")
versao_api = re.search(r'VERSAO_AVISO\s*=\s*"([^"]+)"', api).group(1)
versao_pagina = re.search(r"Versão\s+(\d{4}-\d{2}-\d{2})", aviso)
if not versao_pagina or versao_pagina.group(1) != versao_api:
    erros.append(f"versão do aviso na página ({versao_pagina and versao_pagina.group(1)}) difere de VERSAO_AVISO na API ({versao_api})")

for pagina in ["index", "quemsomos", "formularioInscricao", "loja"]:
    if 'href="/privacidade.html"' not in (RAIZ / f"{pagina}.html").read_text(encoding="utf-8"):
        erros.append(f"{pagina}.html sem link para o Aviso de Privacidade no rodapé")

form = (RAIZ / "formularioInscricao.html").read_text(encoding="utf-8")
if 'href="/privacidade.html"' not in form.split('id="form-inscricao"')[1]:
    erros.append("o formulário não linka o Aviso de Privacidade junto ao aceite")
if "privacidade.html" not in (RAIZ / "sitemap.xml").read_text(encoding="utf-8"):
    erros.append("sitemap.xml sem privacidade.html")

if erros:
    print("PUBLICAÇÃO BLOQUEADA:"); [print(" -", e) for e in erros]; sys.exit(1)
print("OK: aviso completo e coerente; pode publicar (após revisão jurídica)."); 
