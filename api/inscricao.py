"""Endpoint de inscrição na Hate Live Sessions (função Python da Vercel).

Recebe o formulário, valida no servidor e grava no Supabase (tabela `inscricoes`)
usando a chave SECRETA, que fica só nas variáveis de ambiente da Vercel e nunca vai
para o navegador. Sem dependências externas: só a biblioteca padrão do Python.

Variáveis de ambiente necessárias:
  SUPABASE_URL         ex.: https://abcdefgh.supabase.co
  SUPABASE_SECRET_KEY  chave secreta (sb_secret_...) ou service_role do projeto
"""

import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler

VERSAO_AVISO = "2026-12-27"  # versão do Aviso de Privacidade que a pessoa aceitou
MAX_BODY = 16 * 1024

EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")
CONTROLE_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

# campo -> (rótulo, tamanho máximo, aceita quebra de linha)
CAMPOS_TEXTO = {
    "nome_banda": ("Nome da banda", 120, False),
    "cidade": ("Cidade", 120, False),
    "integrantes": ("Nome dos integrantes", 1000, False),
    "estilo": ("Estilo", 120, False),
    "release_banda": ("Release", 3000, True),
}


def _limpar(valor, multilinha):
    texto = str(valor if valor is not None else "")
    texto = CONTROLE_RE.sub("", texto).replace("\r\n", "\n").replace("\r", "\n")
    if not multilinha:
        texto = texto.replace("\n", " ")
    return texto.strip()


def validar(dados):
    """Devolve (registro_limpo, erros). `erros` é {campo: mensagem}."""
    erros, registro = {}, {}

    for campo, (rotulo, maximo, multilinha) in CAMPOS_TEXTO.items():
        valor = _limpar(dados.get(campo), multilinha)
        if not valor:
            erros[campo] = f"Preencha o campo “{rotulo}”."
        elif len(valor) > maximo:
            erros[campo] = f"“{rotulo}” aceita no máximo {maximo} caracteres."
        else:
            registro[campo] = valor

    email = _limpar(dados.get("email"), False).lower()
    if not email or len(email) > 254 or not EMAIL_RE.match(email):
        erros["email"] = "Informe um e-mail válido."
    else:
        registro["email"] = email

    try:
        qtd = int(str(dados.get("qtd_integrantes", "")).strip())
        if not 1 <= qtd <= 30:
            raise ValueError
        registro["qtd_integrantes"] = qtd
    except ValueError:
        erros["qtd_integrantes"] = "Informe a quantidade de integrantes (de 1 a 30)."

    aceite = str(dados.get("consentimento", "")).strip().lower()
    if aceite not in ("on", "true", "1", "sim"):
        erros["consentimento"] = "É preciso concordar com o Aviso de Privacidade para enviar."

    return registro, erros


def gravar(registro, url_base, chave, agora=None):
    """Insere no Supabase. Devolve 'ok', 'duplicada' ou 'erro'."""
    corpo = dict(registro)
    corpo["consentimento_em"] = (agora or datetime.now(timezone.utc)).isoformat()
    corpo["versao_aviso"] = VERSAO_AVISO

    req = urllib.request.Request(
        url_base.rstrip("/") + "/rest/v1/inscricoes",
        data=json.dumps(corpo).encode("utf-8"),
        method="POST",
        headers={
            "apikey": chave,
            "Authorization": "Bearer " + chave,
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return "ok" if resp.status in (200, 201, 204) else "erro"
    except urllib.error.HTTPError as e:
        if e.code == 409:  # violação de índice único (mesmo e-mail)
            return "duplicada"
        print(f"supabase_http_{e.code}")  # sem dados pessoais nos logs
        return "erro"
    except Exception as e:  # rede, timeout...
        print(f"supabase_falha_{type(e).__name__}")
        return "erro"


class handler(BaseHTTPRequestHandler):
    def _responder(self, status, payload, location=None):
        corpo = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        if location:
            self.send_header("Location", location)
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def _mesma_origem(self):
        origem = self.headers.get("Origin", "")
        host = self.headers.get("Host", "")
        return bool(origem) and bool(host) and urllib.parse.urlsplit(origem).netloc == host

    def do_OPTIONS(self):  # sem CORS: só aceitamos o próprio site
        self._responder(405, {"ok": False, "erro": "Método não permitido."})

    def do_GET(self):
        self._responder(405, {"ok": False, "erro": "Método não permitido."})

    def do_POST(self):
        tipo = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
        quer_json = "application/json" in self.headers.get("Accept", "") or tipo == "application/json"

        def saida(status, payload, destino=None):
            if quer_json or not destino:
                return self._responder(status, payload)
            return self._responder(303, payload, location=destino)

        if not self._mesma_origem():
            return self._responder(403, {"ok": False, "erro": "Origem não permitida."})

        try:
            tamanho = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            tamanho = -1
        if tamanho <= 0 or tamanho > MAX_BODY:
            return self._responder(413, {"ok": False, "erro": "Requisição inválida."})

        bruto = self.rfile.read(tamanho)
        try:
            if tipo == "application/json":
                dados = json.loads(bruto.decode("utf-8"))
                if not isinstance(dados, dict):
                    raise ValueError
            elif tipo == "application/x-www-form-urlencoded":
                dados = {k: v[0] for k, v in urllib.parse.parse_qs(bruto.decode("utf-8")).items()}
            else:
                return self._responder(415, {"ok": False, "erro": "Formato não suportado."})
        except (ValueError, UnicodeDecodeError):
            return self._responder(400, {"ok": False, "erro": "Requisição inválida."})

        # Armadilha para robôs: campo escondido que pessoas não preenchem.
        if str(dados.get("website", "")).strip():
            return saida(200, {"ok": True}, "/formularioInscricao.html?status=ok")

        registro, erros = validar(dados)
        if erros:
            return saida(422, {"ok": False, "erros": erros}, "/formularioInscricao.html?status=invalido")

        url, chave = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SECRET_KEY")
        if not url or not chave:
            print("config_ausente")
            return saida(500, {"ok": False, "erro": "Serviço indisponível no momento."}, "/formularioInscricao.html?status=erro")

        resultado = gravar(registro, url, chave)
        if resultado == "ok":
            return saida(201, {"ok": True}, "/formularioInscricao.html?status=ok")
        if resultado == "duplicada":
            return saida(409, {"ok": False, "erro": "Já recebemos uma inscrição com este e-mail."}, "/formularioInscricao.html?status=duplicada")
        return saida(502, {"ok": False, "erro": "Não foi possível enviar agora. Tente novamente em instantes."}, "/formularioInscricao.html?status=erro")
