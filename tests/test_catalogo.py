"""Validação do catálogo da loja (data/produtos.json).  Rodar:  python -m unittest discover -s tests -v"""
import copy
import unittest

from catalogo import validar

OK = {
    "id": "camiseta-hate-preta", "nome": "Camiseta Hate Preta", "categoria": "camisetas",
    "imagem": "/img/loja/camiseta-520.webp", "alt": "Camiseta preta com a logo da Hate Records",
    "a_partir_de": "R$ 89,90", "url": "https://loja.exemplo.com/camiseta-hate-preta",
}


def com(**mudancas):
    p = copy.deepcopy(OK)
    p.update(mudancas)
    return p


class Catalogo(unittest.TestCase):
    def test_catalogo_valido_e_lista_vazia(self):
        self.assertEqual(validar([OK]), [])
        self.assertEqual(validar([]), [])

    def test_preco_pode_ser_nulo(self):
        self.assertEqual(validar([com(a_partir_de=None)]), [])

    def test_raiz_precisa_ser_lista(self):
        self.assertTrue(validar({"id": "x"}))

    def test_campos_obrigatorios_vazios_ou_ausentes(self):
        for campo in ("id", "nome", "categoria", "imagem", "alt", "url"):
            self.assertTrue(validar([com(**{campo: ""})]), campo)
            p = copy.deepcopy(OK); del p[campo]
            self.assertTrue(validar([p]), campo + " ausente")

    def test_regras_de_valor(self):
        self.assertTrue(validar([com(categoria="moletons")]))
        self.assertTrue(validar([com(url="http://loja.exemplo.com/x")]))
        self.assertTrue(validar([com(imagem="https://outro.site/x.png")]))
        self.assertTrue(validar([com(imagem="img/relativa.webp")]))

    def test_ids_repetidos(self):
        self.assertTrue(validar([OK, com(nome="Outra")]))

    def test_mensagem_aponta_o_produto(self):
        self.assertIn("camiseta-hate-preta", " ".join(validar([com(url="")])))


if __name__ == "__main__":
    unittest.main()
