import { nomeDoTamanho, precoDe, produtoPorId } from '../nucleo/catalogo.js';
import { canais, linkDoWhatsApp } from '../nucleo/destinos.js';
import { mensagemDoPedido } from '../nucleo/mensagem.js';
import { formatarPreco } from '../nucleo/moeda.js';
import { chaveDaLinha, contarPizzas, lerQuantidade, subtotal, valorDaLinha } from '../nucleo/sacola.js';
import { prato } from './componentes.js';
import { copiarTexto } from './copiar.js';
import { el, icone, pegar } from './dom.js';
import { animar, entrarTexto, rolarAte } from './movimento.js';
import { abrirPainel, fecharPainel } from './painel.js';

const pizzas = (n) => `${n} ${n === 1 ? 'pizza' : 'pizzas'}`;

export function montarSacola(estado, anunciar) {
  const { config } = estado;
  const situacao = canais(config);
  const dialogo = pegar('#sacola');
  const lista = pegar('#sacola-itens');
  const recado = pegar('#sacola-recado');
  const desfazer = pegar('#sacola-desfazer');
  const abrir = pegar('#abrir-sacola');
  const barra = pegar('#barra-sacola');
  const vistaLista = pegar('#vista-lista');
  const vistaRevisao = pegar('#vista-revisao');
  const linhasNaTela = new Map();
  let guardadas = null;

  const nomeCompleto = (l) => `${produtoPorId(config, l.produto).nome} ${nomeDoTamanho(config, l.tamanho).toLocaleLowerCase('pt-BR')}`;

  function avisar(texto, anteriores = null) {
    recado.textContent = texto;
    guardadas = anteriores;
    desfazer.hidden = !anteriores;
    pegar('#sacola-aviso').hidden = !texto;
  }

  function criarLinha(chave) {
    const [id] = chave.split('|');
    const produto = produtoPorId(config, id);
    const atual = () => estado.linhas.find((l) => chaveDaLinha(l.produto, l.tamanho) === no.dataset.chave);
    const quantidade = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', class: 'quantidade-campo' });
    const menos = el('button', { type: 'button', class: 'botao-icone' }, icone('menos'));
    const mais = el('button', { type: 'button', class: 'botao-icone' }, icone('mais'));
    const remover = el('button', { type: 'button', class: 'botao-remover' }, icone('lixeira'), el('span', null, 'Remover'));
    const escolha = el('select', { class: 'item-tamanho' }, produto.tamanhos.filter((t) => precoDe(config, t) !== null)
      .map((t) => el('option', { value: t }, nomeDoTamanho(config, t))));
    const unitario = el('span', { class: 'item-unitario' });
    const total = el('strong', { class: 'item-total' });
    const no = el('li', { class: 'item', 'data-chave': chave },
      el('div', { class: 'item-foto' }, prato(produto, { decorativo: true })),
      el('div', { class: 'item-dados' }, el('h3', { class: 'item-nome' }, produto.nome), el('div', { class: 'item-escolha' }, escolha, unitario)),
      total,
      el('div', { class: 'item-acoes' }, el('div', { class: 'quantidade', role: 'group' }, menos, quantidade, mais), remover));

    const mudar = (valor) => {
      const resultado = estado.definirQuantidade(no.dataset.chave, valor);
      if (!resultado.ok) { avisar(resultado.erro); atualizarLinha(no, atual()); return; }
      avisar('');
      anunciarTotal(`${nomeCompleto(atual())}: ${atual().quantidade}.`);
    };
    menos.addEventListener('click', () => mudar(atual().quantidade - 1));
    mais.addEventListener('click', () => mudar(atual().quantidade + 1));
    quantidade.addEventListener('focus', () => quantidade.select());
    quantidade.addEventListener('keydown', (e) => { if (e.key === 'Enter') quantidade.blur(); });
    quantidade.addEventListener('change', () => mudar(lerQuantidade(quantidade.value) ?? NaN));
    escolha.addEventListener('change', () => {
      const novo = escolha.value;
      const { produto: idProduto } = atual();
      const resultado = estado.trocarTamanho(no.dataset.chave, novo);
      if (!resultado.ok) { avisar(resultado.erro); atualizarLinha(no, atual()); return; }
      const nome = nomeCompleto({ produto: idProduto, tamanho: novo });
      if (resultado.juntou) {
        avisar(`Você já tinha ${nome} na sacola. Juntamos as duas linhas: agora são ${resultado.quantidade}.`);
        linhasNaTela.get(chaveDaLinha(idProduto, novo))?.querySelector('select')?.focus();
      } else {
        avisar('');
        anunciarTotal(`Tamanho trocado para ${nome}.`);
      }
    });
    remover.addEventListener('click', () => {
      const antes = estado.linhas;
      const linha = atual();
      const proxima = no.nextElementSibling ?? no.previousElementSibling;
      estado.remover(no.dataset.chave);
      avisar(`${nomeCompleto(linha)} saiu da sacola.`, antes);
      (proxima?.querySelector('.botao-remover') ?? pegar('#sacola-escolher')).focus();
    });
    no.partes = { quantidade, menos, mais, remover, escolha, unitario, total };
    return no;
  }

  function atualizarLinha(no, linha) {
    const { quantidade, menos, mais, remover, escolha, unitario, total } = no.partes;
    const nome = nomeCompleto(linha);
    no.dataset.chave = chaveDaLinha(linha.produto, linha.tamanho);
    quantidade.value = linha.quantidade;
    quantidade.style.width = `${Math.max(2, String(linha.quantidade).length) + 1.4}ch`;
    quantidade.setAttribute('aria-label', `Quantidade de ${nome}`);
    menos.disabled = linha.quantidade <= 1;
    menos.setAttribute('aria-label', `Diminuir quantidade de ${nome}`);
    mais.setAttribute('aria-label', `Aumentar quantidade de ${nome}`);
    remover.setAttribute('aria-label', `Remover ${nome}`);
    escolha.value = linha.tamanho;
    escolha.setAttribute('aria-label', `Tamanho de ${nome}`);
    unitario.textContent = `${formatarPreco(precoDe(config, linha.tamanho))} cada`;
    const valor = formatarPreco(valorDaLinha(config, linha));
    if (total.textContent && total.textContent !== valor) entrarTexto(total, 4, 180);
    total.textContent = valor;
  }

  const anunciarTotal = (inicio) => { pegar('#sacola-voz').textContent = `${inicio} Subtotal ${formatarPreco(subtotal(config, estado.linhas))}.`; };

  function desenhar() {
    const { linhas } = estado;
    const chaves = linhas.map((l) => chaveDaLinha(l.produto, l.tamanho));
    // Troca de tamanho sem junção: reaproveita a mesma linha para o foco não se perder.
    const orfas = [...linhasNaTela.keys()].filter((c) => !chaves.includes(c));
    const novas = chaves.filter((c) => !linhasNaTela.has(c));
    if (orfas.length === 1 && novas.length === 1 && orfas[0].split('|')[0] === novas[0].split('|')[0]) {
      linhasNaTela.set(novas[0], linhasNaTela.get(orfas[0]));
      linhasNaTela.delete(orfas[0]);
    }
    for (const [chave, no] of linhasNaTela) if (!chaves.includes(chave)) { no.remove(); linhasNaTela.delete(chave); }
    linhas.forEach((linha, i) => {
      if (!linhasNaTela.has(chaves[i])) linhasNaTela.set(chaves[i], criarLinha(chaves[i]));
      const no = linhasNaTela.get(chaves[i]);
      atualizarLinha(no, linha);
      if (lista.children[i] !== no) lista.insertBefore(no, lista.children[i] ?? null);
    });

    const quantas = contarPizzas(linhas);
    const total = subtotal(config, linhas);
    const vazia = !linhas.length;
    pegar('#sacola-vazia').hidden = !vazia;
    pegar('#sacola-cheia').hidden = vazia;
    pegar('#sacola-rodape').hidden = vazia;
    pegar('#sacola-subtotal').textContent = formatarPreco(total);
    pegar('#sacola-contador').textContent = quantas;
    pegar('#sacola-contador').hidden = vazia;
    abrir.setAttribute('aria-label', vazia ? 'Sacola vazia. Abrir sacola' : `Sacola com ${pizzas(quantas)}, subtotal ${formatarPreco(total)}. Abrir sacola`);
    barra.hidden = vazia;
    document.body.classList.toggle('com-barra', !vazia);
    pegar('#barra-quantas').textContent = pizzas(quantas);
    pegar('#barra-total').textContent = formatarPreco(total);
    if (!vistaRevisao.hidden) {
      if (vazia) mostrar('lista');
      else escreverMensagem();
    }
  }

  // Revisão da mensagem
  const copia = pegar('#copia-manual');
  const abrirConversa = pegar('#abrir-conversa');
  function escreverMensagem() {
    const texto = mensagemDoPedido(config, estado.linhas);
    pegar('#mensagem-pronta').textContent = texto;
    copia.hidden = true;
    pegar('#copiado').textContent = '';
    if (situacao.whatsapp.estado !== 'ativo') return;
    const link = linkDoWhatsApp(situacao.whatsapp.numero, texto);
    const direto = linkDoWhatsApp(situacao.whatsapp.numero, '').url.split('?')[0];
    abrirConversa.href = link.cabe ? link.url : direto;
    pegar('#mensagem-longa').hidden = link.cabe;
  }
  function mostrar(vista) {
    vistaLista.hidden = vista !== 'lista';
    vistaRevisao.hidden = vista !== 'revisao';
    if (vista === 'revisao') escreverMensagem();
    const titulo = pegar(vista === 'lista' ? '#sacola-titulo' : '#revisao-titulo');
    dialogo.setAttribute('aria-labelledby', titulo.id);
    dialogo.querySelector('.painel-dentro').scrollTop = 0;
    titulo.focus({ preventScroll: true });
  }

  const temWhats = situacao.whatsapp.estado !== 'ausente';
  pegar('#ir-para-revisao').firstChild.textContent = temWhats ? 'Continuar no WhatsApp' : 'Revisar e copiar o resumo';
  pegar('#revisao-explica').textContent = temWhats
    ? 'É este texto que a equipe recebe. Depois de abrir a conversa, você ainda precisa tocar em enviar. Abrir o WhatsApp não confirma o pedido.'
    : 'Copie este resumo e mande para a equipe pelo canal de atendimento que preferir. Copiar não confirma o pedido.';
  pegar('#revisao-demo').hidden = situacao.whatsapp.estado !== 'demonstracao';
  abrirConversa.hidden = situacao.whatsapp.estado !== 'ativo';
  if (situacao.whatsapp.estado !== 'ativo') pegar('#copiar-resumo').classList.replace('botao-contorno', 'botao-principal');

  pegar('#ir-para-revisao').addEventListener('click', () => { if (estado.linhas.length) mostrar('revisao'); });
  pegar('#voltar-para-lista').addEventListener('click', () => { mostrar('lista'); pegar('#ir-para-revisao').focus(); });
  pegar('#copiar-resumo').addEventListener('click', async () => {
    const texto = mensagemDoPedido(config, estado.linhas);
    const certo = await copiarTexto(texto);
    pegar('#copiado').textContent = certo ? 'Resumo copiado' : 'Seu navegador não deixou copiar sozinho. Segure o dedo no texto abaixo, ou use Ctrl+C, para copiar.';
    copia.hidden = certo;
    if (!certo) {
      const campo = pegar('textarea', copia);
      campo.value = texto;
      campo.focus();
      campo.select();
    }
  });

  // Condições preenchidas pelo proprietário aparecem no momento da decisão.
  const condicoes = [['Entrega', config.condicoesDeEntrega], ['Área de entrega', config.areaDeEntrega], ['Retirada', config.condicoesDeRetirada], ['Pagamento', config.formasDePagamento], ['Horários', config.horarios]].filter(([, v]) => v?.trim());
  if (condicoes.length) pegar('#sacola-condicoes').append(...condicoes.flatMap(([t, v]) => [el('dt', null, t), el('dd', null, v)]));
  else pegar('#sacola-condicoes').remove();
  if (situacao.ifood.estado === 'ativo') {
    pegar('#sacola-ifood').append('Prefere o iFood? ', el('a', { href: situacao.ifood.url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir a loja no iFood', el('span', { class: 'so-leitor' }, ' (abre em nova aba)')), '. Lá as opções e os preços podem ser outros, e você monta o pedido de novo.');
    pegar('#sacola-ifood').hidden = false;
  }

  pegar('#sacola-esvaziar').addEventListener('click', () => {
    const antes = estado.linhas;
    estado.esvaziar();
    avisar('Sacola esvaziada.', antes);
    desfazer.focus();
  });
  desfazer.addEventListener('click', () => {
    if (!guardadas) return;
    const antes = guardadas;
    estado.restaurar(antes);
    avisar('Pronto, está tudo de volta.');
    pegar('#sacola-titulo').focus();
  });
  pegar('#sacola-escolher').addEventListener('click', () => {
    const titulo = pegar('#cardapio-titulo');
    fecharPainel(dialogo, { destino: titulo, depois: () => rolarAte(pegar('#cardapio')) });
  });

  const abrirSacola = () => {
    avisar('');
    abrirPainel(dialogo, { hash: '#sacola', focoReserva: () => abrir });
    mostrar('lista');
  };
  abrir.addEventListener('click', abrirSacola);
  barra.addEventListener('click', abrirSacola);

  estado.ouvir((m) => {
    if (m.tipo !== 'sacola') return;
    desenhar();
    if (m.acao === 'adicionar') {
      anunciar(`${nomeCompleto({ produto: m.id, tamanho: m.tamanho })} adicionada. Sacola com ${pizzas(contarPizzas(estado.linhas))}, subtotal ${formatarPreco(subtotal(config, estado.linhas))}.`);
      animar(pegar('#sacola-contador'), [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300 });
      animar(pegar('#barra-quantas'), [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300 });
    }
  });
  desenhar();
}
