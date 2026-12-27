"""Trava contra terceiros novos.  Rodar:  python tests/check_terceiros.py
Falha se algum HTML/CSS/JS do site referenciar um endereço externo fora da lista abaixo. O Aviso de Privacidade
descreve exatamente estes terceiros; incluir um novo exige atualizar o aviso (e VERSAO_AVISO) antes."""
import pathlib, re, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
# Carregados pelo navegador (precisam estar no aviso): Spotify e YouTube (players).
CARREGADOS = {"open.spotify.com", "www.youtube-nocookie.com"}
# Apenas links que a pessoa clica (não carregam nada sozinhos) ou identificadores de esquema.
APENAS_LINKS = {"www.instagram.com", "www.youtube.com", "www.gov.br", "schema.org", "hate-records.vercel.app", "www.sitemaps.org", "wa.me"}
PERMITIDOS = CARREGADOS | APENAS_LINKS

erros = []
for arq in list(RAIZ.glob("*.html")) + list((RAIZ / "styles").glob("*.css")) + list((RAIZ / "scripts").glob("*.js")) + [RAIZ / "sitemap.xml", RAIZ / "robots.txt"]:
    for m in re.finditer(r"https?://([a-zA-Z0-9.-]+)", arq.read_text(encoding="utf-8")):
        if m.group(1) not in PERMITIDOS:
            erros.append(f"{arq.relative_to(RAIZ)}: {m.group(0)}")

vj = (RAIZ / "vercel.json").read_text(encoding="utf-8")
for ruim in ("cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com", "flaticon.com"):
    if ruim in vj:
        erros.append(f"vercel.json (CSP) ainda libera {ruim}")

if erros:
    print("TERCEIRO NÃO AUTORIZADO:"); [print(" -", e) for e in sorted(set(erros))]; sys.exit(1)
print("OK: só Spotify e YouTube são carregados de terceiros; CSP sem CDNs.")
