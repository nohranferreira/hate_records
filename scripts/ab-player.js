// Player "original × mixado": duas faixas tocam juntas e a troca só muda qual delas se escuta,
// então o ponto da música não se perde. Nada toca sozinho e o áudio só é baixado quando o visitante
// demonstra interesse (passa o mouse, foca ou clica). Qualquer falha esconde o bloco inteiro.
//
//   HateAB.init(root)  -> controlador { play(), pause(), setMode('original'|'mixado'), seek(segundos),
//                         position(), mode, playing, duration }
//   HateAB.get(root)   -> o controlador de um bloco já iniciado
(() => {
	'use strict';

	const Contexto = window.AudioContext || window.webkitAudioContext;
	const controladores = new WeakMap();
	const MODOS = ['original', 'mixado'];

	const tempo = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

	function init(root) {
		if (controladores.has(root)) return controladores.get(root);

		const el = {
			play: root.querySelector('[data-ab-play]'),
			modos: [...root.querySelectorAll('[data-ab-modo]')],
			seek: root.querySelector('[data-ab-seek]'),
			tempo: root.querySelector('[data-ab-tempo]'),
			erro: root.querySelector('[data-ab-erro]'),
		};

		let ctx = null;
		let buffers = null;
		let ganhos = null;
		let fontes = [];
		let carregamento = null;
		let falhou = false;
		let tocando = false;
		let modo = 'original';
		let duracao = 0;
		let inicio = 0; // currentTime do contexto correspondente ao ponto 0 da faixa
		let parado = 0; // posição (s) enquanto pausado
		let quadro = 0;
		let iniciando = false; // evita dois play() em paralelo (o segundo clique chega antes do primeiro terminar)

		function falhar(motivo) {
			if (falhou) return;
			falhou = true;
			tocando = false;
			pararFontes();
			cancelAnimationFrame(quadro);
			if (el.erro) el.erro.hidden = false;
			root.hidden = true;
			root.dispatchEvent(new CustomEvent('ab:erro', { detail: { motivo } }));
		}

		function pararFontes() {
			for (const f of fontes) {
				f.onended = null;
				try { f.stop(); } catch (e) { /* já parada */ }
			}
			fontes = [];
		}

		const posicao = () => (tocando ? Math.max(0, Math.min(duracao, ctx.currentTime - inicio)) : parado);

		function atualizarGanhos(imediato) {
			if (!ganhos) return;
			ganhos.forEach((g, i) => {
				const alvo = MODOS[i] === modo ? 1 : 0;
				if (imediato) g.gain.value = alvo;
				else g.gain.setTargetAtTime(alvo, ctx.currentTime, 0.01);
			});
		}

		function atualizarTela() {
			const pos = posicao();
			el.modos.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.abModo === modo)));
			if (el.play) el.play.textContent = tocando ? 'Pausar' : 'Tocar';
			if (el.seek && document.activeElement !== el.seek) el.seek.value = duracao ? String(Math.round((pos / duracao) * 1000)) : '0';
			if (el.tempo) el.tempo.textContent = `${tempo(pos)} / ${tempo(duracao)}`;
			root.style.setProperty('--progresso', duracao ? String((pos / duracao) * 100) : '0');
		}

		function carregar() {
			if (carregamento) return carregamento;
			carregamento = (async () => {
				ctx = new Contexto();
				const baixar = async (url) => {
					const r = await fetch(url);
					if (!r.ok) throw new Error('http ' + r.status);
					return ctx.decodeAudioData(await r.arrayBuffer());
				};
				buffers = await Promise.all([baixar(root.dataset.original), baixar(root.dataset.mixado)]);
				duracao = Math.min(buffers[0].duration, buffers[1].duration);
				ganhos = buffers.map(() => { const g = ctx.createGain(); g.connect(ctx.destination); return g; });
				atualizarGanhos(true);
				atualizarTela();
			})().catch((e) => { falhar(String((e && e.message) || e)); throw e; });
			return carregamento;
		}

		function iniciarFontes(desde) {
			const quando = ctx.currentTime + 0.02;
			fontes = buffers.map((b, i) => {
				const s = ctx.createBufferSource();
				s.buffer = b;
				s.connect(ganhos[i]);
				s.start(quando, desde);
				return s;
			});
			inicio = quando - desde;
			fontes[0].onended = () => { if (tocando && posicao() >= duracao - 0.1) terminou(); };
		}

		function terminou() {
			pararFontes();
			tocando = false;
			parado = 0;
			cancelAnimationFrame(quadro);
			atualizarTela();
		}

		function passo() {
			atualizarTela();
			if (tocando) quadro = requestAnimationFrame(passo);
		}

		async function play() {
			if (iniciando || tocando) return;
			iniciando = true;
			try {
				try { await carregar(); } catch (e) { return; }
				if (falhou) return;
				if (ctx.state === 'suspended') await ctx.resume();
				if (parado >= duracao - 0.05) parado = 0;
				iniciarFontes(parado);
				tocando = true;
				quadro = requestAnimationFrame(passo);
				atualizarTela();
			} finally {
				iniciando = false;
			}
		}

		function pause() {
			if (!tocando) return;
			parado = posicao();
			pararFontes();
			tocando = false;
			cancelAnimationFrame(quadro);
			atualizarTela();
		}

		function setMode(novo) {
			if (!MODOS.includes(novo)) return;
			modo = novo;
			atualizarGanhos(false);
			atualizarTela();
			carregar().catch(() => {});
		}

		async function seek(segundos) {
			try { await carregar(); } catch (e) { return; }
			const alvo = Math.max(0, Math.min(duracao, segundos));
			if (tocando) { pararFontes(); iniciarFontes(alvo); } else { parado = alvo; }
			atualizarTela();
		}

		const controlador = {
			play, pause, setMode, seek,
			position: () => (ctx ? posicao() : 0),
			get mode() { return modo; },
			get playing() { return tocando; },
			get duration() { return duracao; },
		};
		controladores.set(root, controlador);

		if (!Contexto) { falhar('sem-webaudio'); return controlador; }

		el.play && el.play.addEventListener('click', () => (tocando ? pause() : play()));
		el.modos.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.abModo)));
		el.seek && el.seek.addEventListener('input', () => carregar().then(() => seek((el.seek.value / 1000) * duracao)).catch(() => {}));
		const antecipar = () => carregar().catch(() => {});
		root.addEventListener('pointerenter', antecipar, { once: true });
		root.addEventListener('focusin', antecipar, { once: true });
		atualizarTela();
		return controlador;
	}

	window.HateAB = { init, get: (root) => controladores.get(root) };

	const iniciarTodos = () => document.querySelectorAll('[data-ab]').forEach(init);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciarTodos);
	else iniciarTodos();
})();
