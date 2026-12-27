// Vitrine da loja: lê /data/produtos.json, descarta produto incompleto, desenha os cartões e liga os filtros.
// O texto dos produtos entra sempre como texto (textContent), nunca como HTML.
(() => {
	'use strict';

	const CATEGORIAS = ['camisetas', 'canecas', 'acessorios'];
	const texto = (v) => typeof v === 'string' && v.trim() !== '';

	function valido(p) {
		return !!p && typeof p === 'object'
			&& texto(p.id) && texto(p.nome) && texto(p.alt) && texto(p.imagem) && texto(p.url)
			&& CATEGORIAS.includes(p.categoria)
			&& p.imagem.startsWith('/') && !p.imagem.startsWith('//')
			&& p.url.startsWith('https://');
	}

	function cartao(p) {
		const li = document.createElement('li');
		li.className = 'produto';
		li.dataset.categoria = p.categoria;

		const a = document.createElement('a');
		a.className = 'produto__link';
		a.href = p.url;
		a.target = '_blank';
		a.rel = 'noopener noreferrer';

		const foto = document.createElement('div');
		foto.className = 'produto__foto';
		const img = document.createElement('img');
		img.src = p.imagem;
		img.alt = p.alt;
		img.width = 400;
		img.height = 400;
		img.loading = 'lazy';
		img.decoding = 'async';
		foto.appendChild(img);

		const nome = document.createElement('span');
		nome.className = 'produto__nome';
		nome.textContent = p.nome;

		a.append(foto, nome);
		if (texto(p.a_partir_de)) {
			const preco = document.createElement('span');
			preco.className = 'produto__preco';
			preco.textContent = 'A partir de ' + p.a_partir_de;
			a.appendChild(preco);
		}
		const comprar = document.createElement('span');
		comprar.className = 'produto__comprar';
		comprar.textContent = 'Comprar';
		const aviso = document.createElement('span');
		aviso.className = 'visualmente-oculto';
		aviso.textContent = ' (abre em nova aba)';
		a.append(comprar, aviso);

		li.appendChild(a);
		return li;
	}

	async function carregar() {
		try {
			const r = await fetch('/data/produtos.json', { headers: { Accept: 'application/json' } });
			if (!r.ok) return [];
			const dados = await r.json();
			return Array.isArray(dados) ? dados.filter(valido) : [];
		} catch (e) {
			return [];
		}
	}

	document.addEventListener('DOMContentLoaded', async () => {
		const grade = document.getElementById('grade-produtos');
		const vazia = document.getElementById('loja-vazia');
		const filtros = document.querySelector('.loja__filtros');
		const semCategoria = document.getElementById('loja-filtro-vazio');
		if (!grade || !vazia || !filtros) return;

		const produtos = await carregar();
		if (produtos.length === 0) return; // a página já nasce no estado "coleção em preparação"

		produtos.forEach((p) => grade.appendChild(cartao(p)));
		vazia.hidden = true;
		filtros.hidden = false;

		const botoes = [...filtros.querySelectorAll('[data-filtro]')];
		function filtrar(categoria) {
			let visiveis = 0;
			grade.querySelectorAll('li').forEach((li) => {
				const mostra = categoria === 'todos' || li.dataset.categoria === categoria;
				li.hidden = !mostra;
				if (mostra) visiveis++;
			});
			botoes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filtro === categoria)));
			if (semCategoria) semCategoria.hidden = visiveis !== 0;
		}
		botoes.forEach((b) => b.addEventListener('click', () => filtrar(b.dataset.filtro)));
		filtrar('todos');
	});
})();
