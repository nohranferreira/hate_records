"""Testes do endpoint api/inscricao.py.  Rodar na raiz do projeto:  python -m unittest discover -s tests -v"""
import http.client
import json
import os
import sys
import threading
import unittest
import urllib.error
from http.server import ThreadingHTTPServer
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))
import inscricao  # noqa: E402

VALIDO = {
    "nome_banda": "Banda Teste", "email": "  Contato@Exemplo.COM ", "cidade": "Manaus",
    "qtd_integrantes": "4", "integrantes": "Ana, Bruno, Caio, Dani", "estilo": "Metalcore",
    "release_banda": "Banda formada em 2020.\nSegunda linha.", "consentimento": "on", "website": "",
}


class Validacao(unittest.TestCase):
    def test_valido_normaliza_email_e_numero(self):
        reg, erros = inscricao.validar(VALIDO)
        self.assertEqual(erros, {})
        self.assertEqual(reg["email"], "contato@exemplo.com")
        self.assertEqual(reg["qtd_integrantes"], 4)
        self.assertIn("\n", reg["release_banda"])  # release aceita quebra de linha

    def test_campos_vazios(self):
        _, erros = inscricao.validar({})
        self.assertEqual(set(erros), {"nome_banda", "cidade", "integrantes", "estilo", "release_banda", "email", "qtd_integrantes", "consentimento"})

    def test_sem_consentimento(self):
        _, erros = inscricao.validar({**VALIDO, "consentimento": ""})
        self.assertEqual(list(erros), ["consentimento"])

    def test_email_invalido(self):
        for ruim in ["sem-arroba", "a@b", "a b@c.com", "@x.com", "a@@x.com"]:
            _, erros = inscricao.validar({**VALIDO, "email": ruim})
            self.assertIn("email", erros, ruim)

    def test_limites(self):
        _, erros = inscricao.validar({**VALIDO, "nome_banda": "x" * 121, "qtd_integrantes": "31"})
        self.assertEqual(set(erros), {"nome_banda", "qtd_integrantes"})
        for ruim in ["0", "-1", "abc", "2.5", ""]:
            _, erros = inscricao.validar({**VALIDO, "qtd_integrantes": ruim})
            self.assertIn("qtd_integrantes", erros, ruim)

    def test_remove_caracteres_de_controle_e_quebras_em_linha_unica(self):
        reg, _ = inscricao.validar({**VALIDO, "nome_banda": "Ban\x00da\nX", "estilo": "a\r\nb"})
        self.assertEqual(reg["nome_banda"], "Banda X")
        self.assertEqual(reg["estilo"], "a b")


class Gravacao(unittest.TestCase):
    def _resp(self, status):
        m = mock.MagicMock()
        m.__enter__.return_value.status = status
        return m

    def test_envia_chave_e_corpo_certos(self):
        with mock.patch("urllib.request.urlopen", return_value=self._resp(201)) as uo:
            reg, _ = inscricao.validar(VALIDO)
            self.assertEqual(inscricao.gravar(reg, "https://x.supabase.co/", "sb_secret_abc"), "ok")
        req = uo.call_args[0][0]
        self.assertEqual(req.full_url, "https://x.supabase.co/rest/v1/inscricoes")
        self.assertEqual(req.get_header("Apikey"), "sb_secret_abc")
        self.assertEqual(req.get_header("Authorization"), "Bearer sb_secret_abc")
        corpo = json.loads(req.data)
        self.assertEqual(corpo["versao_aviso"], inscricao.VERSAO_AVISO)
        self.assertIn("consentimento_em", corpo)
        self.assertNotIn("website", corpo)

    def test_409_vira_duplicada_e_outros_erros_viram_erro(self):
        def erro(code):
            return urllib.error.HTTPError("u", code, "m", {}, None)
        reg, _ = inscricao.validar(VALIDO)
        with mock.patch("urllib.request.urlopen", side_effect=erro(409)):
            self.assertEqual(inscricao.gravar(reg, "https://x", "k"), "duplicada")
        with mock.patch("urllib.request.urlopen", side_effect=erro(500)):
            self.assertEqual(inscricao.gravar(reg, "https://x", "k"), "erro")
        with mock.patch("urllib.request.urlopen", side_effect=TimeoutError()):
            self.assertEqual(inscricao.gravar(reg, "https://x", "k"), "erro")


class Endpoint(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), inscricao.handler)
        cls.porta = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def post(self, corpo, tipo="application/json", origem=True, extra=None):
        host = f"127.0.0.1:{self.porta}"
        h = {"Content-Type": tipo, "Accept": "application/json", **(extra or {})}
        if origem is True:
            h["Origin"] = f"http://{host}"
        elif origem:
            h["Origin"] = origem
        c = http.client.HTTPConnection("127.0.0.1", self.porta)
        c.request("POST", "/", body=corpo if isinstance(corpo, bytes) else json.dumps(corpo).encode(), headers=h)
        r = c.getresponse()
        return r.status, dict(r.getheaders()), json.loads(r.read() or b"{}")

    def setUp(self):
        self.env = mock.patch.dict(os.environ, {"SUPABASE_URL": "https://x.supabase.co", "SUPABASE_SECRET_KEY": "k"})
        self.env.start()

    def tearDown(self):
        self.env.stop()

    def test_sucesso(self):
        with mock.patch.object(inscricao, "gravar", return_value="ok") as g:
            status, h, js = self.post(VALIDO)
        self.assertEqual((status, js), (201, {"ok": True}))
        self.assertEqual(h["Cache-Control"], "no-store")
        self.assertEqual(g.call_args[0][0]["email"], "contato@exemplo.com")

    def test_invalido_422_com_erros_por_campo(self):
        status, _, js = self.post({**VALIDO, "email": "x"})
        self.assertEqual(status, 422)
        self.assertIn("email", js["erros"])

    def test_robo_honeypot_finge_sucesso_sem_gravar(self):
        with mock.patch.object(inscricao, "gravar") as g:
            status, _, js = self.post({**VALIDO, "website": "http://spam"})
        self.assertEqual((status, js["ok"]), (200, True))
        g.assert_not_called()

    def test_origem_de_outro_site_e_sem_origem_sao_bloqueadas(self):
        with mock.patch.object(inscricao, "gravar") as g:
            self.assertEqual(self.post(VALIDO, origem="https://malicioso.example")[0], 403)
            self.assertEqual(self.post(VALIDO, origem=False)[0], 403)
        g.assert_not_called()

    def test_duplicada_409(self):
        with mock.patch.object(inscricao, "gravar", return_value="duplicada"):
            status, _, js = self.post(VALIDO)
        self.assertEqual(status, 409)
        self.assertIn("e-mail", js["erro"])

    def test_falha_do_supabase_502_sem_vazar_detalhes(self):
        with mock.patch.object(inscricao, "gravar", return_value="erro"):
            status, _, js = self.post(VALIDO)
        self.assertEqual(status, 502)
        self.assertNotIn("supabase", json.dumps(js).lower())

    def test_sem_configuracao_500(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual(self.post(VALIDO)[0], 500)

    def test_corpo_grande_formato_errado_e_json_quebrado(self):
        self.assertEqual(self.post(b"x" * 20000)[0], 413)
        self.assertEqual(self.post(b"<xml/>", tipo="text/xml")[0], 415)
        self.assertEqual(self.post(b"{quebrado", tipo="application/json")[0], 400)
        self.assertEqual(self.post(b"[1,2]", tipo="application/json")[0], 400)

    def test_form_html_sem_js_redireciona(self):
        from urllib.parse import urlencode
        corpo = urlencode(VALIDO).encode()
        host = f"127.0.0.1:{self.porta}"
        c = http.client.HTTPConnection("127.0.0.1", self.porta)
        with mock.patch.object(inscricao, "gravar", return_value="ok"):
            c.request("POST", "/", body=corpo, headers={"Content-Type": "application/x-www-form-urlencoded", "Origin": f"http://{host}", "Accept": "text/html"})
            r = c.getresponse()
        self.assertEqual((r.status, r.getheader("Location")), (303, "/formularioInscricao.html?status=ok"))

    def test_get_nao_permitido(self):
        c = http.client.HTTPConnection("127.0.0.1", self.porta)
        c.request("GET", "/")
        self.assertEqual(c.getresponse().status, 405)


if __name__ == "__main__":
    unittest.main()
