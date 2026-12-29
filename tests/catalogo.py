"""Validação do catálogo da loja (data/produtos.json). Usada por check_conteudo.py e pelos testes."""

CATEGORIAS = ("camisetas", "canecas", "acessorios")
OBRIGATORIOS = ("id", "nome", "categoria", "imagem", "alt", "url")


def validar(catalogo):
    """Devolve a lista de problemas (vazia = catálogo válido)."""
    if not isinstance(catalogo, list):
        return ["a raiz do catálogo precisa ser uma lista de produtos"]
    problemas, vistos = [], set()
    for i, p in enumerate(catalogo):
        nome = (p.get("id") if isinstance(p, dict) else None) or f"item {i + 1}"
        if not isinstance(p, dict):
            problemas.append(f"{nome}: precisa ser um objeto")
            continue
        for campo in OBRIGATORIOS:
            if not isinstance(p.get(campo), str) or not p[campo].strip():
                problemas.append(f"{nome}: campo '{campo}' ausente ou vazio")
        if p.get("categoria") and p["categoria"] not in CATEGORIAS:
            problemas.append(f"{nome}: categoria '{p['categoria']}' inválida (use {', '.join(CATEGORIAS)})")
        if isinstance(p.get("url"), str) and p["url"] and not p["url"].startswith("https://"):
            problemas.append(f"{nome}: url precisa começar com https://")
        if isinstance(p.get("imagem"), str) and p["imagem"] and not p["imagem"].startswith("/"):
            problemas.append(f"{nome}: imagem precisa ser um caminho do próprio site (começando com /)")
        if p.get("a_partir_de") is not None and not isinstance(p.get("a_partir_de"), str):
            problemas.append(f"{nome}: a_partir_de precisa ser texto ou null")
        if p.get("id") in vistos:
            problemas.append(f"{nome}: id repetido")
        vistos.add(p.get("id"))
    return problemas
