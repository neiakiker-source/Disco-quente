// Animações curtas com Web Animations. Quem prefere menos movimento recebe só o estado final.

const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
const mouse = window.matchMedia('(hover: hover) and (pointer: fine)');

export const SUAVE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const menosMovimento = () => reduzido.matches;
export const temMouse = () => mouse.matches;

export function animar(no, quadros, opcoes) {
  if (menosMovimento() || !no?.animate) return null;
  return no.animate(quadros, { easing: SUAVE, ...opcoes });
}

export function entrarTexto(no, distancia = 10, duracao = 200) {
  return animar(no, [{ transform: `translateY(${distancia}px)`, opacity: 0.15 }, { transform: 'none', opacity: 1 }], { duration: duracao });
}

export function rolarAte(alvo) {
  alvo.scrollIntoView({ behavior: menosMovimento() ? 'auto' : 'smooth', block: 'start' });
}

// Cópia decorativa da miniatura até a sacola. Só com mouse e em tela larga.
export function voarParaSacola(origem, destino) {
  if (menosMovimento() || !temMouse() || window.innerWidth < 900 || !origem || !destino) return;
  const de = origem.getBoundingClientRect();
  const ate = destino.getBoundingClientRect();
  if (ate.width === 0 || de.bottom < 0 || de.top > window.innerHeight) return;
  const copia = origem.cloneNode(true);
  copia.removeAttribute('id');
  copia.setAttribute('aria-hidden', 'true');
  copia.setAttribute('class', 'voo');
  const lado = 84;
  const x0 = de.left + de.width / 2 - lado / 2;
  const y0 = de.top + de.height / 2 - lado / 2;
  copia.style.left = `${x0}px`;
  copia.style.top = `${y0}px`;
  document.body.append(copia);
  const dx = ate.left + ate.width / 2 - lado / 2 - x0;
  const dy = ate.top + ate.height / 2 - lado / 2 - y0;
  const voo = copia.animate([
    { transform: 'translate(0, 0) scale(1) rotate(0)', opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 60}px) scale(.8) rotate(40deg)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.25) rotate(90deg)`, opacity: 0.2 },
  ], { duration: 430, easing: 'cubic-bezier(.4, 0, .5, 1)' });
  voo.onfinish = () => copia.remove();
  voo.oncancel = () => copia.remove();
}
