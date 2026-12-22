import { canais, linkDoWhatsApp } from '../nucleo/destinos.js';
import { mensagemDeSaudacao } from '../nucleo/mensagem.js';
import { copiarTexto } from './copiar.js';
import { el, icone, pegar } from './dom.js';
import { abrirPainel } from './painel.js';

const externo = (href, texto, classe = 'botao botao-contorno') => el('a', { class: classe, href, target: '_blank', rel: 'noopener noreferrer' },
  texto, icone('sair'), el('span', { class: 'so-leitor' }, ' (abre em nova aba)'));

const linhaDoCanal = (desenho, titulo, texto, acao) => el('li', { class: 'canal' }, icone(desenho),
  el('div', { class: 'canal-texto' }, el('h3', null, titulo), el('p', null, texto)), acao);

export function montarContato(estado) {
  const { config } = estado;
  const situacao = canais(config);
  const lista = pegar('#canais');
  const demo = config.modoDemonstracao;

  // Explicações da demonstração: ficam na página, nada é aberto do lado de fora.
  const dialogo = pegar('#canal');
  function explicar(titulo, paragrafos, mensagem) {
    pegar('#canal-titulo').textContent = titulo;
    pegar('#canal-corpo').replaceChildren(...paragrafos.map((p) => el('p', null, p)), ...(mensagem ? [el('p', { class: 'comanda' }, mensagem)] : []));
    abrirPainel(dialogo);
    pegar('#canal-titulo').focus({ preventScroll: true });
  }
  const botaoDemo = (texto, ...explicacao) => el('button', { type: 'button', class: 'botao botao-contorno', onclick: () => explicar(...explicacao) }, texto);

  if (demo) {
    lista.append(
      linhaDoCanal('conversa', 'WhatsApp', 'Para tirar uma dúvida antes de pedir. Quem já montou a sacola continua por ela.',
        botaoDemo('Falar com a pizzaria', 'O WhatsApp ainda não foi conectado', ['Esta é uma demonstração, então nenhuma conversa é aberta. No site em funcionamento, este botão abriria o WhatsApp com uma saudação como esta:'], mensagemDeSaudacao(config))),
      linhaDoCanal('entrega', 'iFood', 'Você escolhe e conclui o pedido dentro da loja. As opções e os preços de lá podem ser outros.',
        botaoDemo('Pedir pelo iFood', 'A loja do iFood ainda não foi conectada', ['Quando a loja for cadastrada, este botão vai abrir a página dela no iFood. O pedido é montado de novo por lá: os itens da sacola deste site não passam para a plataforma.'])),
      linhaDoCanal('local', 'Localização', 'O endereço da pizzaria ainda não foi cadastrado.',
        botaoDemo('Abrir no Google Maps', 'O endereço da pizzaria ainda não foi cadastrado', ['Assim que houver um endereço, ele aparece aqui por escrito, com um botão para abrir a rota no Google Maps.'])),
    );
  } else {
    if (situacao.whatsapp.estado === 'ativo') {
      lista.append(linhaDoCanal('conversa', 'WhatsApp', 'Para tirar uma dúvida antes de pedir. Quem já montou a sacola continua por ela.',
        externo(linkDoWhatsApp(situacao.whatsapp.numero, mensagemDeSaudacao(config)).url, 'Falar com a pizzaria')));
    }
    if (situacao.ifood.estado === 'ativo') {
      lista.append(linhaDoCanal('entrega', 'iFood', 'Você monta e conclui o pedido dentro da loja. As opções e os preços de lá podem ser outros.', externo(situacao.ifood.url, 'Pedir pelo iFood')));
    }
    const endereco = config.endereco?.trim();
    if (config.mostrarLocalizacao !== false && (endereco || situacao.googleMaps.estado === 'ativo')) {
      const copiar = endereco && el('button', { type: 'button', class: 'botao botao-contorno' }, icone('copiar'), el('span', null, 'Copiar endereço'));
      copiar?.addEventListener('click', async () => {
        copiar.lastChild.textContent = (await copiarTexto(endereco)) ? 'Endereço copiado' : 'Selecione o endereço para copiar';
      });
      lista.append(linhaDoCanal('local', 'Localização', endereco || 'Veja no mapa onde fica a pizzaria.',
        el('div', { class: 'canal-acoes' }, copiar, situacao.googleMaps.estado === 'ativo' && externo(situacao.googleMaps.url, 'Abrir no Google Maps'))));
    }
    if (!lista.children.length) lista.append(el('li', { class: 'canal canal-vazio' }, el('p', null, 'Os canais de atendimento estão sendo atualizados. Você pode montar a sacola e copiar o resumo do pedido.')));
  }

  const dados = [
    ['Horários', config.horarios], ['Área de entrega', config.areaDeEntrega], ['Entrega', config.condicoesDeEntrega], ['Retirada', config.condicoesDeRetirada],
    ['Formas de pagamento', config.formasDePagamento], ['E-mail', config.emailAtendimento], ['Empresa', config.nomeEmpresarial], ['CNPJ', config.identificacaoFiscalPublica],
  ].filter(([, valor]) => valor?.trim());
  const quadro = pegar('#dados-da-casa');
  if (dados.length) quadro.append(...dados.map(([t, v]) => el('div', null, el('dt', null, t), el('dd', null, v))));
  else quadro.remove();
  pegar('#caminho-ifood').hidden = !demo && situacao.ifood.estado !== 'ativo';
}
