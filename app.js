import { comNome } from './nucleo/catalogo.js';
import { validarConfiguracao } from './nucleo/configuracao.js';
import { usarFotosEmbutidas, resolverFoto } from './interface/componentes.js';
import { montarCardapio } from './interface/cardapio.js';
import { montarContato } from './interface/contato.js';
import { montarDestaque } from './interface/destaque.js';
import { montarDocumentos } from './interface/documentos.js';
import { el, icone, pegar } from './interface/dom.js';
import { criarEstado } from './interface/estado.js';
import { cenaDaHistoria, marca } from './interface/ilustracoes.js';
import { rolarAte } from './interface/movimento.js';
import { prepararPaineis } from './interface/painel.js';
import { montarSacola } from './interface/sacola-ui.js';

async function carregarDados() {
  const embutido = document.getElementById('dados-da-pizzaria');
  if (embutido) {
    usarFotosEmbutidas(JSON.parse(document.getElementById('fotos-embutidas')?.textContent || '{}'));
    return JSON.parse(embutido.textContent);
  }
  const resposta = await fetch('dados/restaurante.json', { cache: 'no-cache' });
  if (!resposta.ok) throw new Error(`Cardápio indisponível (${resposta.status})`);
  return resposta.json();
}

// Sem estas partes não há o que mostrar. O resto dos problemas não derruba o cardápio.
function daParaMostrar(config) {
  return Array.isArray(config?.catalogo) && config.catalogo.length > 0 && config.catalogo.every((p) => p?.id && p?.nome && Array.isArray(p.tamanhos) && p.tamanhos.length)
    && Array.isArray(config.tamanhos) && config.lados?.A && config.lados?.B && config.textos && config.historia?.paragrafos;
}

function escreverMarca(config) {
  document.documentElement.lang = config.idioma || 'pt-BR';
  document.title = `${config.nome} · ${config.categoria}`;
  pegar('meta[name="description"]').content = comNome(config, config.textos.descricaoDaPagina);
  document.querySelectorAll('[data-marca]').forEach((no) => {
    no.append(marca(), el('span', { class: 'marca-texto' }, el('span', { class: 'marca-nome' }, config.nome), el('span', { class: 'marca-categoria' }, config.categoria,
      config.modoDemonstracao && el('span', { class: 'demo-curto', 'aria-hidden': 'true' }, ' · Demonstração'))));
  });
  document.querySelectorAll('[data-icone]').forEach((no) => no.prepend(icone(no.dataset.icone)));
  document.querySelectorAll('[data-assinatura]').forEach((no) => { no.textContent = config.assinatura; });
  document.querySelectorAll('[data-demonstracao]').forEach((no) => { no.hidden = !config.modoDemonstracao; });
  pegar('#creditos').textContent = config.creditosDasImagens ?? '';
}

function montarHistoria(config) {
  pegar('#historia-titulo').textContent = config.historia.titulo;
  pegar('#historia-texto').append(...config.historia.paragrafos.map((p) => el('p', null, comNome(config, p))));
  const quadro = pegar('#historia-foto');
  const foto = config.historia.foto;
  quadro.append(cenaDaHistoria());
  if (foto?.grande) {
    const img = el('img', { alt: foto.textoAlternativo ?? '', width: 1400, height: 933, loading: 'lazy', decoding: 'async' });
    img.addEventListener('load', () => quadro.classList.add('com-foto'));
    img.addEventListener('error', () => img.remove());
    img.sizes = '(min-width: 900px) 58vw, 100vw';
    img.srcset = `${resolverFoto(foto.pequena)} 760w, ${resolverFoto(foto.grande)} 1400w`;
    img.src = resolverFoto(foto.grande);
    quadro.append(img);
  }
  // Os dois lados do encarte: a lista da primeira noite e o verso.
  const doLado = (letra) => config.catalogo.filter((p) => p.lado === letra);
  pegar('#encarte').append(
    el('div', { class: 'encarte-lado encarte-frente' }, el('span', { class: 'encarte-titulo' }, config.lados.A.nome), el('ul', null, doLado('A').map((p) => el('li', null, p.nome)))),
    el('div', { class: 'encarte-lado encarte-verso' }, el('span', { class: 'encarte-titulo' }, config.lados.B.nome), el('ul', null, doLado('B').map((p) => el('li', null, p.nome)))),
  );
}

function montarMenu() {
  const botao = pegar('#abrir-menu');
  const menu = pegar('#navegacao');
  const aberto = () => botao.getAttribute('aria-expanded') === 'true';
  const alternar = (abrir, devolverFoco) => {
    botao.setAttribute('aria-expanded', String(abrir));
    botao.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
    botao.replaceChildren(icone(abrir ? 'fechar' : 'menu'));
    menu.classList.toggle('aberto', abrir);
    if (devolverFoco) botao.focus();
  };
  botao.addEventListener('click', () => alternar(!aberto()));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) alternar(false); });
  document.addEventListener('pointerdown', (e) => { if (aberto() && !e.target.closest('#navegacao, #abrir-menu')) alternar(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto()) alternar(false, true); });
  menu.addEventListener('focusout', (e) => { if (aberto() && e.relatedTarget && !e.relatedTarget.closest('#navegacao, #abrir-menu')) alternar(false); });
}

function montarLinksInternos() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href^="#"]:not([data-documento])');
    if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const alvo = document.getElementById(link.hash.slice(1));
    if (!alvo) return;
    e.preventDefault();
    rolarAte(alvo);
    const titulo = alvo.id === 'inicio' ? pegar('.topo-marca a') : (alvo.querySelector('.titulo, .lado-titulo') ?? alvo);
    if (!titulo.matches('a, [tabindex]')) titulo.tabIndex = -1;
    titulo.focus({ preventScroll: true });
    try { history.replaceState(history.state, '', link.hash); } catch { /* prévia sem histórico */ }
  });
}

function mostrarFalha(motivo) {
  console.error('[cardápio]', motivo);
  document.body.classList.add('falhou');
  pegar('#falha').hidden = false;
  pegar('#tentar-de-novo').addEventListener('click', () => location.reload());
}

async function iniciar() {
  let config;
  try {
    config = await carregarDados();
  } catch (erro) {
    return mostrarFalha(erro);
  }
  const { erros, avisos } = validarConfiguracao(config);
  for (const { campo, mensagem } of [...erros, ...avisos]) console.warn(`[configuração] ${campo}: ${mensagem}`);
  if (!daParaMostrar(config)) return mostrarFalha('A configuração não tem o mínimo para mostrar o cardápio. Abra o editor para ver o que corrigir.');
  if (!config.catalogo.some((p) => p.id === config.saborInicial)) config.saborInicial = config.catalogo[0].id;

  let limpar = 0;
  const voz = pegar('#voz');
  const anunciar = (texto) => {
    voz.textContent = '';
    clearTimeout(limpar);
    limpar = setTimeout(() => { voz.textContent = texto; }, 60);
  };
  const estado = criarEstado(config);
  escreverMarca(config);
  prepararPaineis();
  montarMenu();
  montarLinksInternos();
  montarDestaque(estado, anunciar);
  montarCardapio(estado, anunciar);
  montarHistoria(config);
  montarSacola(estado, anunciar);
  montarContato(estado);
  montarDocumentos(config);
  document.body.classList.add('pronto');
  // Quem chega por um link direto, como #historia, vai para a seção depois que ela existe.
  const secao = /^#[a-z-]+$/.test(location.hash) ? document.querySelector(`main ${location.hash}`) : null;
  if (secao && window.scrollY < 40) document.fonts.ready.then(() => secao.scrollIntoView({ behavior: 'instant' }));
  return undefined;
}

iniciar();
