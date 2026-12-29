// Spotify e YouTube só carregam depois de um clique: ao abrir a página nenhum cookie é gravado
// e nenhum servidor desses serviços é contatado. Só estes dois endereços (em https) são aceitos.
(() => {
	'use strict';

	const PERMISSOES = {
		'open.spotify.com': 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',
		'www.youtube-nocookie.com': 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
	};

	function ativar(caixa) {
		let url;
		try { url = new URL(caixa.dataset.src); } catch (e) { return; }
		if (url.protocol !== 'https:' || !(url.hostname in PERMISSOES)) return;

		const quadro = document.createElement('iframe');
		quadro.className = 'embed__quadro';
		quadro.src = url.href;
		quadro.title = caixa.dataset.titulo || 'Conteúdo incorporado';
		quadro.allow = PERMISSOES[url.hostname];
		quadro.allowFullscreen = true;
		quadro.loading = 'lazy';
		quadro.referrerPolicy = 'strict-origin-when-cross-origin';

		caixa.replaceChildren(quadro);
		caixa.classList.add('embed--ativo');
		quadro.focus();
	}

	document.addEventListener('click', (e) => {
		const botao = e.target.closest('.embed__botao');
		const caixa = botao && botao.closest('.embed');
		if (caixa) ativar(caixa);
	});
})();
