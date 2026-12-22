import { animar } from './movimento.js';

// Painéis modais sobre <dialog>: foco preso, Esc, toque fora e botão Voltar do aparelho.

const pilha = [];
let ignorarVoltas = 0;

export const haPainelAberto = () => pilha.length > 0;

function visivel(no) {
  return Boolean(no?.isConnected && no.getClientRects().length && !no.closest('[inert]'));
}

export function abrirPainel(dialogo, { hash = '', aoFechar, focoReserva } = {}) {
  if (dialogo.open) return;
  const item = { dialogo, aoFechar, focoReserva, origem: document.activeElement, noHistorico: false };
  try {
    history.pushState({ painel: pilha.length + 1 }, '', hash || undefined);
    item.noHistorico = true;
  } catch { /* prévia sem histórico: fechar continua funcionando pelos botões */ }
  pilha.push(item);
  document.documentElement.classList.add('painel-aberto');
  dialogo.showModal();
  const dentro = dialogo.querySelector('.painel-dentro');
  const deLado = window.matchMedia('(min-width: 700px)').matches && dialogo.classList.contains('painel-lateral');
  animar(dentro, [deLado ? { transform: 'translateX(100%)' } : { transform: 'translateY(48px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: deLado ? 300 : 260 });
}

function encerrar(item) {
  if (item.encerrado) return;
  item.encerrado = true;
  const i = pilha.indexOf(item);
  if (i >= 0) pilha.splice(i, 1);
  if (!pilha.length) document.documentElement.classList.remove('painel-aberto');
  const terminar = () => {
    if (item.dialogo.open) item.dialogo.close();
    item.dialogo.classList.remove('fechando');
    item.aoFechar?.();
    const alvo = item.destino ?? (visivel(item.origem) && item.origem !== document.body ? item.origem : item.focoReserva?.());
    if (visivel(alvo)) alvo.focus({ preventScroll: true });
    item.depois?.();
  };
  if (!item.dialogo.open) return terminar();
  item.dialogo.classList.add('fechando');
  const deLado = window.matchMedia('(min-width: 700px)').matches && item.dialogo.classList.contains('painel-lateral');
  const saida = animar(item.dialogo.querySelector('.painel-dentro'), [{ transform: 'none', opacity: 1 }, deLado ? { transform: 'translateX(100%)' } : { transform: 'translateY(40px)', opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
  if (!saida) return terminar();
  saida.onfinish = () => { terminar(); saida.cancel(); };
  return undefined;
}

export function fecharPainel(dialogo, { destino, depois } = {}) {
  const item = pilha.find((p) => p.dialogo === dialogo);
  if (!item) return;
  item.destino = destino;
  item.depois = depois;
  encerrar(item);
  if (item.noHistorico) {
    ignorarVoltas += 1;
    history.back();
  }
}

export function prepararPaineis() {
  try { history.scrollRestoration = 'manual'; } catch { /* sem suporte */ }
  window.addEventListener('popstate', (evento) => {
    if (ignorarVoltas > 0) { ignorarVoltas -= 1; return; }
    const profundidade = evento.state?.painel ?? 0;
    while (pilha.length > profundidade) encerrar(pilha.at(-1));
  });
  for (const dialogo of document.querySelectorAll('dialog')) {
    dialogo.addEventListener('cancel', (e) => { e.preventDefault(); fecharPainel(dialogo); });
    dialogo.addEventListener('close', () => { if (pilha.some((p) => p.dialogo === dialogo)) fecharPainel(dialogo); });
    dialogo.addEventListener('click', (e) => { if (e.target === dialogo || e.target.closest('[data-fechar]')) fecharPainel(dialogo); });
  }
}
