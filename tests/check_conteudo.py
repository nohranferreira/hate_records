"""Consistência de conteúdo entre as páginas.  Rodar:  python tests/check_conteudo.py [--release]

Sempre confere: topo e rodapé idênticos em todas as páginas, link de orçamento (WhatsApp) único e com a
mensagem combinada. Com --release, falha também se restar qualquer marcação PREENCHER (conteúdo pendente)."""
import json
import pathlib
import re
import sys
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from catalogo import validar  # noqa: E402

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PAGINAS = ["index", "quemsomos", "formularioInscricao", "loja"]
MENSAGEM = (
    "Olá, Hate Records! Quero um orçamento de mixagem/masterização.\n"
    "Gênero:\nQuantidade de faixas:\nPrazo desejado:"
)

erros = []


def ler(nome):
    return (RAIZ / f"{nome}.html").read_text(encoding="utf-8")


def bloco(html, nome):
    m = re.search(rf"<!-- {nome}:inicio -->(.*?)<!-- {nome}:fim -->", html, re.S)
    return m.group(1) if m else None


def normaliza(trecho):
    trecho = re.sub(r'\s*aria-current="page"', "", trecho)
    return re.sub(r"\s+", " ", trecho).strip()


# 1) topo e rodapé idênticos
for nome_bloco in ("cabecalho", "rodape"):
    versoes = {}
    for p in PAGINAS:
        b = bloco(ler(p), nome_bloco)
        if b is None:
            erros.append(f"{p}.html: sem o bloco <!-- {nome_bloco}:inicio --> ... <!-- {nome_bloco}:fim -->")
        else:
            versoes.setdefault(normaliza(b), []).append(p)
    if len(versoes) > 1:
        erros.append(f"bloco '{nome_bloco}' difere entre páginas: " + " | ".join(",".join(v) for v in versoes.values()))

# 2) link do WhatsApp: um só, com a mensagem combinada
links = set()
for p in PAGINAS:
    links |= set(re.findall(r'href="(https://wa\.me/[^"]*)"', ler(p)))
if not links:
    erros.append("nenhum link https://wa.me/ encontrado nas páginas")
if len(links) > 1:
    erros.append("links do WhatsApp diferentes entre si: " + " ; ".join(sorted(links)))
for link in links:
    texto = urllib.parse.parse_qs(urllib.parse.urlsplit(link).query).get("text", [""])[0]
    if texto != MENSAGEM:
        erros.append(f"mensagem do WhatsApp diferente da combinada: {texto!r}")

# 3) catálogo da loja
try:
    catalogo = json.loads((RAIZ / "data" / "produtos.json").read_text(encoding="utf-8"))
    erros.extend("data/produtos.json: " + p for p in validar(catalogo))
except (OSError, ValueError) as e:
    erros.append(f"data/produtos.json ilegível: {e}")

# 4) pendências (só em --release)
if "--release" in sys.argv:
    arquivos = list(RAIZ.glob("*.html")) + list((RAIZ / "data").glob("*.json"))
    for arq in arquivos:
        n = len(re.findall(r"PREENCHER", arq.read_text(encoding="utf-8")))
        if n:
            erros.append(f"{arq.relative_to(RAIZ)}: {n} marcação(ões) PREENCHER pendente(s)")

if erros:
    print("CONTEÚDO COM PROBLEMAS:")
    for e in erros:
        print(" -", e)
    sys.exit(1)
print("OK: topo e rodapé idênticos, WhatsApp único e com a mensagem combinada" + ("; sem pendências" if "--release" in sys.argv else ""))
