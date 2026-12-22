import { menorPreco, nomeDoTamanho, precoDe, produtoPorId } from '../nucleo/catalogo.js';
import { formatarPreco } from '../nucleo/moeda.js';
import { botaoDeAdicionar, prato, seletorDeTamanho } from './componentes.js';
import { el, icone, pegar } from './dom.js';
import { capaDoSabor, vinil } from './ilustracoes.js';
import { animar, entrarTexto, menosMovimento, temMouse } from './movimento.js';

const TAMANHO_NA_TELA = '(min-width: 900px) 470px, 60vw';
const ESCALA = { P: 0.965, M: 0.985, G: 1 };

// Mede o nome com a letra de verdade, em "larguras de letra" (em), para ele caber sem quebrar palavra.
// Nomes curtos ficam em uma linha grande; nomes longos, em duas linhas menores.
const regua = document.createElement('canvas').getContext('2d');
function largura(trecho) {
  regua.font = `900 100px ${getComputedStyle(document.documentElement).getPropertyValue('--titulo')}`;
  return regua.measureText(trecho).width / 100 - trecho.length * 0.024;
}
function medirNome(nome) {
  if (nome.length <= 11) return { linhas: 1, largura: Math.max(largura(nome), 3.6) };
  const palavras = nome.split(/\s+/);
  let melhor = largura(nome);
  for (let i = 1; i < palavras.length; i += 1) {
    melhor = Math.min(melhor, Math.max(largura(palavras.slice(0, i).join(' ')), largura(palavras.slice(i).join(' '))));
  }
  return { linhas: 2, largura: Math.max(melhor, 4.6) };
}
function aplicarNome(no, nome) {
  const medida = medirNome(nome);
  no.textContent = nome;
  no.dataset.linhas = medida.linhas;
  no.style.setProperty('--largura', medida.largura.toFixed(3));
}

export function montarDestaque(estado, anunciar) {
  const { config } = estado;
  const palco = pegar('#palco');
  const texto = pegar('#destaque-texto');
  const lista = pegar('#faixas');

  // Palco: capa atrás, vinil no meio, pizza na frente.
  const capas = el('div', { class: 'palco-capa' });
  const disco = el('div', { class: 'palco-vinil' }, vinil());
  const pratos = el('div', { class: 'palco-pratos' });
  palco.append(capas, el('div', { class: 'palco-disco' }, disco, pratos));

  const guardados = new Map();
  function pratoDe(id) {
    if (!guardados.has(id)) guardados.set(id, prato(produtoPorId(config, id), { sizes: TAMANHO_NA_TELA, prioridade: true }));
    return guardados.get(id);
  }

  const etiqueta = el('span', { class: 'etiqueta' });
  const contador = el('span', { class: 'pager-conta' });
  const passo = (n, rotulo, desenho) => el('button', { type: 'button', class: 'botao-icone', 'aria-label': rotulo, onclick: () => estado.ativar(estado.vizinho(n), n) }, icone(desenho));
  const nome = el('h2', { id: 'destaque-nome', class: 'destaque-nome' });
  const descricao = el('p', { class: 'destaque-descricao' });
  const alerta = el('p', { class: 'destaque-alerta' });
  const tamanhos = seletorDeTamanho(estado, 'destaque');
  const botao = botaoDeAdicionar(estado, { anunciar, pegarPrato: () => pratoDe(estado.ativo) });

  texto.append(
    el('div', { class: 'destaque-topo' }, etiqueta,
      el('div', { class: 'pager', role: 'group', 'aria-label': 'Trocar o sabor em destaque' }, passo(-1, 'Sabor anterior', 'anterior'), contador, passo(1, 'Próximo sabor', 'proximo'))),
    el('div', { class: 'destaque-titulo' }, nome),
    el('div', { class: 'destaque-sobre' }, descricao, alerta), tamanhos.elemento,
    el('div', { class: 'destaque-acoes' }, botao.elemento, el('a', { class: 'link-seta', href: '#cardapio' }, `Ver os ${config.catalogo.length} sabores`, icone('baixo'))),
  );

  const faixas = config.catalogo.map((produto) => {
    const minimo = menorPreco(config, produto);
    const botaoFaixa = el('button', { type: 'button', class: 'faixa', onclick: () => estado.ativar(produto.id, indice(produto.id) >= indice(estado.ativo) ? 1 : -1) },
      prato(produto, { decorativo: true }),
      el('span', { class: 'faixa-texto' }, el('span', { class: 'faixa-nome' }, el('span', { class: 'faixa-codigo' }, `${produto.codigo} `), produto.nome),
        minimo !== null && el('span', { class: 'faixa-preco' }, `A partir de ${formatarPreco(minimo)}`)));
    lista.append(el('li', null, botaoFaixa));
    return { id: produto.id, botao: botaoFaixa };
  });
  const indice = (id) => config.catalogo.findIndex((p) => p.id === id);

  function escrever() {
    const produto = produtoPorId(config, estado.ativo);
    const lado = config.lados[produto.lado];
    etiqueta.textContent = `${lado.nome} · ${lado.singular ?? lado.categoria}`;
    contador.textContent = `${indice(produto.id) + 1} de ${config.catalogo.length}`;
    aplicarNome(nome, produto.nome);
    descricao.textContent = produto.descricao;
    alerta.textContent = produto.alertaDeAlergenico ?? '';
    alerta.hidden = !produto.alertaDeAlergenico;
    for (const faixa of faixas) {
      if (faixa.id === produto.id) faixa.botao.setAttribute('aria-current', 'true');
      else faixa.botao.removeAttribute('aria-current');
    }
  }

  function atualizarTamanho(mover) {
    tamanhos.atualizar(estado.ativo);
    botao.atualizar(estado.ativo, { mover });
    pratos.style.setProperty('--escala', ESCALA[estado.escolhas[estado.ativo]] ?? 1);
  }

  // Cada troca cancela a anterior. O estado final é sempre o da última escolha.
  let emCurso = [];
  let ladoAtual = null;
  function trocar(sentido) {
    emCurso.forEach((a) => a.cancel());
    emCurso = [];
    const saindo = pratos.querySelector('.prato:not(.saindo)');
    const capaVelha = capas.querySelector('.capa:not(.saindo)');
    pratos.querySelectorAll('.saindo').forEach((no) => { no.remove(); no.classList.remove('saindo'); });
    capas.querySelectorAll('.saindo').forEach((no) => no.remove());

    const produto = produtoPorId(config, estado.ativo);
    const entrando = pratoDe(produto.id);
    if (saindo === entrando) return;
    entrando.removeAttribute('aria-hidden');
    pratos.append(entrando);
    const capaNova = capaDoSabor(produto);
    capas.append(capaNova);

    const guardar = (animacao, aoFim) => {
      if (!animacao) { aoFim?.(); return; }
      emCurso.push(animacao);
      if (aoFim) animacao.onfinish = aoFim;
    };
    if (saindo) {
      saindo.classList.add('saindo');
      saindo.setAttribute('aria-hidden', 'true');
      pratos.prepend(saindo);
      const sair = () => { saindo.remove(); saindo.classList.remove('saindo'); };
      guardar(animar(saindo, [
        { transform: 'none', opacity: 1 },
        { transform: `translateX(${-5 * sentido}%) rotate(${-8 * sentido}deg) scale(.95)`, opacity: 0.55, offset: 0.55 },
        { transform: `translateX(${-9 * sentido}%) rotate(${-12 * sentido}deg) scale(.93)`, opacity: 0 },
      ], { duration: 250, easing: 'ease-out' }), sair);
      guardar(animar(entrando, [
        { transform: `translateX(${24 * sentido}%) rotate(${30 * sentido}deg) scale(.97)`, opacity: 0, clipPath: sentido > 0 ? 'inset(-6% -6% -6% 34%)' : 'inset(-6% 34% -6% -6%)' },
        { opacity: 1, offset: 0.35 },
        { transform: 'none', opacity: 1, clipPath: 'inset(-6% -6% -6% -6%)' },
      ], { duration: 330, delay: 90, fill: 'backwards' }));
      guardar(animar(disco, [{ transform: `rotate(${16 * sentido}deg)` }, { transform: 'none' }], { duration: 470 }));
      if (capaVelha) {
        capaVelha.classList.add('saindo');
        guardar(animar(capaVelha, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }), () => capaVelha.remove());
      }
      guardar(animar(capaNova, [{ transform: `translateX(${-7 * sentido}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 40, fill: 'backwards' }));
      guardar(entrarTexto(nome, 10, 200));
      guardar(entrarTexto(descricao, 8, 200));
      if (ladoAtual !== produto.lado) {
        guardar(animar(etiqueta, [{ transform: 'perspective(300px) rotateX(-90deg)' }, { transform: 'perspective(300px) rotateX(0)' }], { duration: 260 }));
      }
    }
    ladoAtual = produto.lado;
  }

  // Reserva a altura do maior texto entre os sabores, para o botão não mudar de lugar na troca.
  const bloco = pegar('.destaque-titulo', texto);
  function reservarAltura() {
    const provaNome = el('p', { class: 'destaque-nome' });
    const provaTexto = el('p', { class: 'destaque-descricao' });
    const provaAlerta = el('p', { class: 'destaque-alerta' });
    const prova = el('div', { class: 'destaque-prova', 'aria-hidden': 'true' }, el('div', { class: 'destaque-titulo' }, provaNome), el('div', null, provaTexto, provaAlerta));
    texto.append(prova);
    let [maiorNome, maiorTexto] = [0, 0];
    for (const produto of config.catalogo) {
      aplicarNome(provaNome, produto.nome);
      provaTexto.textContent = produto.descricao;
      provaAlerta.textContent = produto.alertaDeAlergenico ?? '';
      maiorNome = Math.max(maiorNome, provaNome.offsetHeight);
      maiorTexto = Math.max(maiorTexto, provaTexto.offsetHeight + provaAlerta.offsetHeight);
    }
    prova.remove();
    bloco.style.minHeight = `${maiorNome}px`;
    pegar('.destaque-sobre', texto).style.minHeight = `${maiorTexto}px`;
  }

  escrever();
  atualizarTamanho(false);
  trocar(1);
  reservarAltura();
  let larguraMedida = texto.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(texto.clientWidth - larguraMedida) < 1) return;
    larguraMedida = texto.clientWidth;
    reservarAltura();
  }).observe(texto);
  document.fonts?.ready.then(() => { aplicarNome(nome, produtoPorId(config, estado.ativo).nome); reservarAltura(); });

  // Entrada, uma vez por carregamento. Tudo já está clicável antes dela.
  const inicial = pratoDe(estado.ativo);
  const entrada = () => {
    if (emCurso.length || !inicial.isConnected || inicial.classList.contains('saindo')) return;
    emCurso = [
      animar(inicial, [{ transform: 'rotate(7deg) scale(.97)' }, { transform: 'none' }], { duration: 620 }),
      animar(capas.firstElementChild, [{ transform: 'translateX(5%)' }, { transform: 'none' }], { duration: 620 }),
    ].filter(Boolean);
    emCurso[0]?.finished.then(() => { emCurso = []; }, () => {});
  };
  const imagem = inicial.querySelector('img');
  if (imagem?.decode) imagem.decode().then(entrada, () => {});

  // Adianta a foto vizinha quando a página está parada, sem baixar as cinco.
  const adiantar = () => { if (!navigator.connection?.saveData) pratoDe(estado.vizinho(1)); };
  const quandoParar = window.requestIdleCallback ?? ((f) => setTimeout(f, 800));
  window.addEventListener('load', () => quandoParar(adiantar), { once: true });

  // Arrastar para o lado é só um atalho; a rolagem vertical continua com o navegador.
  let toque = null;
  palco.addEventListener('pointerdown', (e) => { toque = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; });
  palco.addEventListener('pointerup', (e) => {
    if (!toque) return;
    const dx = e.clientX - toque.x;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(e.clientY - toque.y) * 1.4) estado.ativar(estado.vizinho(dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    toque = null;
  });
  palco.addEventListener('pointercancel', () => { toque = null; });
  palco.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !temMouse() || menosMovimento()) return;
    const caixa = palco.getBoundingClientRect();
    capas.style.setProperty('--inclina-x', ((e.clientY - caixa.top) / caixa.height - 0.5) * -5);
    capas.style.setProperty('--inclina-y', ((e.clientX - caixa.left) / caixa.width - 0.5) * 5);
  });
  palco.addEventListener('pointerleave', () => { capas.style.removeProperty('--inclina-x'); capas.style.removeProperty('--inclina-y'); });

  estado.ouvir((mudanca) => {
    if (mudanca.tipo === 'sabor') {
      escrever();
      atualizarTamanho(false);
      trocar(mudanca.sentido);
      const produto = produtoPorId(config, estado.ativo);
      const tamanho = estado.escolhas[estado.ativo];
      const valor = precoDe(config, tamanho);
      anunciar(`${produto.nome} em destaque. ${nomeDoTamanho(config, tamanho)}${valor === null ? '' : `, ${formatarPreco(valor)}`}.`);
      quandoParar(adiantar);
    }
    if (mudanca.tipo === 'tamanho' && mudanca.id === estado.ativo) atualizarTamanho(true);
  });
}
