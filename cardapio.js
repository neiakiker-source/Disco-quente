import { comNome, menorPreco } from '../nucleo/catalogo.js';
import { formatarPreco } from '../nucleo/moeda.js';
import { botaoDeAdicionar, prato, seletorDeTamanho } from './componentes.js';
import { el, icone, pegar } from './dom.js';
import { capaDoSabor, rotuloDoLado } from './ilustracoes.js';

function entrada(estado, produto, anunciar) {
  const { config } = estado;
  const pizza = prato(produto, { sizes: produto.lado === 'B' ? '(min-width: 900px) 420px, 74vw' : '(min-width: 900px) 240px, 40vw' });
  const tamanhos = seletorDeTamanho(estado, `tamanho-${produto.id}`);
  const botao = botaoDeAdicionar(estado, { anunciar, pegarPrato: () => pizza });
  const atualizar = (mover) => {
    tamanhos.atualizar(produto.id);
    botao.atualizar(produto.id, { mover });
  };
  atualizar(false);
  estado.ouvir((m) => { if (m.tipo === 'tamanho' && m.id === produto.id) atualizar(true); });
  return el('article', { class: 'sabor', id: `sabor-${produto.id}`, 'aria-labelledby': `nome-${produto.id}` },
    el('div', { class: 'sabor-foto' }, el('span', { class: 'sabor-capa' }, capaDoSabor(produto)), pizza),
    el('div', { class: 'sabor-texto' },
      el('h4', { id: `nome-${produto.id}`, class: 'sabor-nome' }, produto.nome),
      el('p', { class: 'sabor-descricao' }, produto.descricao),
      produto.alertaDeAlergenico && el('p', { class: 'sabor-alerta' }, icone('atencao'), produto.alertaDeAlergenico)),
    tamanhos.elemento,
    botao.elemento);
}

export function montarCardapio(estado, anunciar) {
  const { config } = estado;
  pegar('#cardapio-titulo').textContent = config.textos.tituloDoCardapio;
  pegar('#cardapio-introducao').textContent = comNome(config, config.textos.introducaoDoCardapio);
  pegar('#aviso-alergia-texto').textContent = comNome(config, config.textos.avisoDeAlergia);
  const minimos = config.catalogo.map((p) => menorPreco(config, p)).filter((p) => p !== null);
  if (minimos.length) pegar('#cardapio-minimo').textContent = `Os mesmos três preços para todos, a partir de ${formatarPreco(Math.min(...minimos))}.`;

  for (const letra of ['A', 'B']) {
    const lado = config.lados[letra];
    const produtos = config.catalogo.filter((p) => p.lado === letra);
    const secao = pegar(`#lado-${letra.toLowerCase()}`);
    pegar('.lado-titulo', secao).append(rotuloDoLado(letra), el('span', null, `${lado.nome} · ${lado.categoria}`));
    pegar('.sabores', secao).append(...produtos.map((p) => entrada(estado, p, anunciar)));
    pegar('#atalhos').append(el('a', { href: `#lado-${letra.toLowerCase()}` }, `${lado.nome} · ${lado.categoria}`));
  }

  // A linha se desenha uma vez ao aparecer. Sem o observador, ela já está desenhada.
  if ('IntersectionObserver' in window) {
    const vigia = new IntersectionObserver((itens) => {
      for (const item of itens) if (item.isIntersecting) { item.target.classList.remove('a-revelar'); vigia.unobserve(item.target); }
    }, { rootMargin: '0px 0px -12% 0px' });
    for (const no of document.querySelectorAll('.sabor')) {
      no.classList.add('a-revelar');
      vigia.observe(no);
    }
  }
}
