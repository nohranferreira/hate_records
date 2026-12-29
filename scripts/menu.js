// Menu do topo: botão com aria-expanded, Esc fecha e devolve o foco, clicar num link fecha.
// A classe "js" no <html> só existe quando este script roda: sem JavaScript o menu fica sempre à mostra.
document.documentElement.classList.add('js');

document.addEventListener('DOMContentLoaded', () => {
	const botao = document.querySelector('.menu-toggle');
	const menu = document.getElementById('menu-principal');
	if (!botao || !menu) return;

	const definir = (aberto) => {
		botao.setAttribute('aria-expanded', String(aberto));
		menu.classList.toggle('menu--aberto', aberto);
	};
	const estaAberto = () => botao.getAttribute('aria-expanded') === 'true';

	botao.addEventListener('click', () => definir(!estaAberto()));

	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && estaAberto()) {
			definir(false);
			botao.focus();
		}
	});

	menu.addEventListener('click', (e) => {
		if (e.target.closest('a')) definir(false);
	});

	window.matchMedia('(min-width: 769px)').addEventListener('change', (m) => {
		if (m.matches) definir(false);
	});
});
