// Formulário de inscrição da Hate Live Sessions.
// Envia os dados para /api/inscricao (mesma origem) e mostra o resultado na página.
(() => {
	const form = document.getElementById("form-inscricao");
	if (!form) return;

	const statusEl = document.getElementById("status-form");
	const botao = form.querySelector('button[type="submit"]');
	const textoBotao = botao.textContent;

	const MENSAGENS = {
		ok: "Inscrição enviada! Entraremos em contato pelo e-mail informado.",
		duplicada: "Já recebemos uma inscrição com este e-mail.",
		invalido: "Confira os campos destacados e tente de novo.",
		erro: "Não foi possível enviar agora. Tente novamente em instantes.",
	};

	function mostrar(tipo, texto) {
		statusEl.textContent = texto;
		statusEl.className = "status-form status-form--" + tipo;
	}

	function limparErros() {
		form.querySelectorAll("[aria-invalid]").forEach((el) => {
			el.removeAttribute("aria-invalid");
			el.removeAttribute("aria-describedby");
		});
		form.querySelectorAll(".erro-campo").forEach((el) => el.remove());
	}

	function marcarErros(erros) {
		let primeiro = null;
		for (const [campo, msg] of Object.entries(erros)) {
			const el = form.elements[campo];
			if (!el) continue;
			const id = "erro-" + campo;
			const p = document.createElement("p");
			p.id = id;
			p.className = "erro-campo";
			p.textContent = msg;
			el.closest(".formHLS__itens-item").appendChild(p);
			el.setAttribute("aria-invalid", "true");
			el.setAttribute("aria-describedby", id);
			primeiro = primeiro || el;
		}
		if (primeiro) primeiro.focus();
	}

	// Resultado de um envio feito sem JavaScript (a função redireciona com ?status=...).
	const retorno = new URLSearchParams(location.search).get("status");
	if (retorno && MENSAGENS[retorno]) {
		mostrar(retorno === "ok" ? "ok" : "erro", MENSAGENS[retorno]);
		statusEl.setAttribute("tabindex", "-1");
		statusEl.focus();
	}

	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		limparErros();
		if (!form.reportValidity()) return;

		const dados = Object.fromEntries(new FormData(form).entries());
		dados.consentimento = form.elements.consentimento.checked ? "on" : "";

		botao.disabled = true;
		botao.textContent = "Enviando…";
		mostrar("info", "Enviando sua inscrição…");

		try {
			const resp = await fetch(form.action, {
				method: "POST",
				headers: { "Content-Type": "application/json", Accept: "application/json" },
				body: JSON.stringify(dados),
			});
			const json = await resp.json().catch(() => ({}));

			if (resp.ok && json.ok) {
				form.reset();
				mostrar("ok", MENSAGENS.ok);
			} else if (resp.status === 422 && json.erros) {
				mostrar("erro", MENSAGENS.invalido);
				marcarErros(json.erros);
			} else if (resp.status === 409) {
				mostrar("erro", MENSAGENS.duplicada);
			} else {
				mostrar("erro", json.erro || MENSAGENS.erro);
			}
		} catch {
			mostrar("erro", MENSAGENS.erro);
		} finally {
			botao.disabled = false;
			botao.textContent = textoBotao;
		}
	});
})();
