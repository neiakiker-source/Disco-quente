import { TAMANHOS_PERMITIDOS, detalheDoTamanho, nomeDoTamanho, precoDe, produtoPorId } from '../nucleo/catalogo.js';
import { formatarPreco } from '../nucleo/moeda.js';
import { el, icone } from './dom.js';
import { pizzaIlustrada } from './ilustracoes.js';
import { entrarTexto, voarParaSacola } from './movimento.js';

// Na versão em arquivo único as fotos vêm dentro da página; no site, da pasta imagens.
let embutidas = {};
export function usarFotosEmbutidas(mapa) { embutidas = mapa ?? {}; }
export const resolverFoto = (caminho) => embutidas[caminho] ?? caminho;

// Prato = foto redonda com a pizza ilustrada por baixo. Cada sabor tem o próprio elemento,
// então uma imagem que chega atrasada nunca aparece no lugar de outra.
export function prato(produto, { sizes, prioridade = false, decorativo = false } = {}) {
  const desenho = pizzaIlustrada(produto.id);
  const giro = el('span', { class: 'giro' }, desenho);
  const caixa = el('span', { class: 'prato', 'data-sabor': produto.id }, giro);
  const foto = produto.foto;
  const semFoto = () => {
    caixa.classList.add('sem-foto');
    if (!decorativo) {
      desenho.removeAttribute('aria-hidden');
      desenho.setAttribute('role', 'img');
      desenho.setAttribute('aria-label', `Ilustração: ${foto?.textoAlternativo ?? produto.nome}`);
    }
  };
  if (!foto?.media) {
    semFoto();
    return caixa;
  }
  const img = el('img', {
    alt: decorativo ? '' : foto.textoAlternativo,
    width: 640, height: 640, decoding: 'async', draggable: 'false',
    loading: prioridade ? 'eager' : 'lazy',
    fetchpriority: prioridade ? 'high' : null,
  });
  img.addEventListener('load', () => caixa.classList.add('com-foto'));
  img.addEventListener('error', () => { img.remove(); semFoto(); });
  if (sizes) {
    img.sizes = sizes;
    img.srcset = `${resolverFoto(foto.pequena)} 320w, ${resolverFoto(foto.media)} 640w, ${resolverFoto(foto.grande)} 1080w`;
  }
  img.src = resolverFoto(sizes ? foto.media : foto.pequena);
  if (img.complete && img.naturalWidth) caixa.classList.add('com-foto');
  giro.append(img);
  return caixa;
}

// Grupo de escolha única P, M, G com botões de rádio nativos.
export function seletorDeTamanho(estado, nomeDoGrupo) {
  const { config } = estado;
  let idAtual = null;
  const legenda = el('legend', { class: 'so-leitor' });
  const marcador = el('span', { class: 'tamanhos-marcador', 'aria-hidden': 'true' }, el('span', { class: 'tamanhos-certo' }, icone('certo')));
  const opcoes = TAMANHOS_PERMITIDOS.map((sigla) => {
    const detalhe = detalheDoTamanho(config, sigla);
    const preco = precoDe(config, sigla);
    const radio = el('input', { type: 'radio', name: nomeDoGrupo, value: sigla, id: `${nomeDoGrupo}-${sigla}`, disabled: preco === null });
    const opcao = el('label', { class: 'tamanho', for: radio.id }, radio,
      el('span', { class: 'tamanho-nome' }, el('b', null, sigla), el('span', { class: 'tamanho-extenso' }, ` · ${nomeDoTamanho(config, sigla)}`)),
      el('span', { class: 'tamanho-preco' }, preco === null ? 'A confirmar' : formatarPreco(preco)),
      detalhe && el('span', { class: 'tamanho-detalhe' }, detalhe));
    radio.addEventListener('change', () => { if (radio.checked) estado.escolherTamanho(idAtual, sigla); });
    return { sigla, radio, opcao };
  });
  const elemento = el('fieldset', { class: 'tamanhos' }, legenda, el('div', { class: 'tamanhos-trilho' }, marcador, opcoes.map((o) => o.opcao)));
  return {
    elemento,
    atualizar(id) {
      idAtual = id;
      const produto = produtoPorId(config, id);
      legenda.textContent = `Tamanho da pizza de ${produto.nome.toLocaleLowerCase('pt-BR')}`;
      const visiveis = opcoes.filter((o) => produto.tamanhos.includes(o.sigla));
      for (const o of opcoes) {
        o.opcao.hidden = !visiveis.includes(o);
        o.radio.checked = o.sigla === estado.escolhas[id];
        o.opcao.classList.toggle('escolhido', o.radio.checked);
      }
      elemento.style.setProperty('--quantos', visiveis.length);
      elemento.style.setProperty('--indice', Math.max(0, visiveis.findIndex((o) => o.radio.checked)));
    },
  };
}

// Um clique, uma pizza. A confirmação aparece no próprio botão.
export function botaoDeAdicionar(estado, { anunciar, pegarPrato }) {
  const { config } = estado;
  let idAtual = null;
  let relogio = 0;
  const preco = el('span', { class: 'adicionar-preco' });
  const contexto = el('span', { class: 'so-leitor' });
  const feitoTexto = el('span');
  const elemento = el('button', { type: 'button', class: 'botao botao-principal adicionar' },
    el('span', { class: 'adicionar-texto' }, 'Adicionar à sacola', el('span', { class: 'adicionar-ponto' }, ' · '), preco, contexto),
    el('span', { class: 'adicionar-feito', 'aria-hidden': 'true' }, icone('certo'), feitoTexto));

  elemento.addEventListener('click', () => {
    const tamanho = estado.escolhas[idAtual];
    const resultado = estado.adicionar(idAtual);
    if (!resultado.ok) return anunciar(resultado.erro);
    feitoTexto.textContent = `${nomeDoTamanho(config, tamanho)} adicionada`;
    elemento.classList.add('feito');
    clearTimeout(relogio);
    relogio = setTimeout(() => elemento.classList.remove('feito'), 1100);
    voarParaSacola(pegarPrato?.()?.querySelector('img, svg'), document.querySelector('#abrir-sacola'));
    return undefined;
  });

  return {
    elemento,
    atualizar(id, { mover = false } = {}) {
      if (id !== idAtual) elemento.classList.remove('feito');
      idAtual = id;
      const tamanho = estado.escolhas[id];
      const valor = precoDe(config, tamanho);
      elemento.disabled = valor === null;
      const texto = valor === null ? 'preço a confirmar' : formatarPreco(valor);
      const mudou = preco.textContent !== texto;
      preco.textContent = texto;
      contexto.textContent = `, ${produtoPorId(config, id).nome} ${nomeDoTamanho(config, tamanho).toLocaleLowerCase('pt-BR')}`;
      if (mudou && mover) entrarTexto(preco, 4, 180);
    },
  };
}
