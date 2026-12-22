import { canais } from '../nucleo/destinos.js';
import { comNome } from '../nucleo/catalogo.js';
import { el, pegar } from './dom.js';
import { abrirPainel } from './painel.js';

// Os textos descrevem o que esta página faz de verdade. Se o site mudar, eles precisam mudar junto.

const preenchido = (config, campo) => config[campo]?.trim() || '';

function contatoDaCasa(config) {
  const partes = [];
  if (canais(config).whatsapp.estado === 'ativo') partes.push('pelo WhatsApp informado nesta página');
  const email = preenchido(config, 'emailAtendimento');
  if (email) partes.push(`pelo e-mail ${email}`);
  if (partes.length) return `Fale com a ${config.nome} ${partes.join(' ou ')}.`;
  return config.modoDemonstracao
    ? 'Os contatos reais ainda não foram cadastrados, porque esta é uma pizzaria fictícia.'
    : 'O contato de atendimento está sendo atualizado nesta página.';
}

function identificacao(config) {
  const empresa = preenchido(config, 'nomeEmpresarial');
  const fiscal = preenchido(config, 'identificacaoFiscalPublica');
  const endereco = config.mostrarLocalizacao === false ? '' : preenchido(config, 'endereco');
  if (!empresa && !fiscal) {
    return config.modoDemonstracao
      ? 'Os dados da empresa responsável ainda não foram cadastrados, porque esta é uma pizzaria fictícia.'
      : `A ${config.nome} é a responsável por este cardápio. Os dados completos da empresa estão sendo atualizados.`;
  }
  return `A ${config.nome} é operada por ${[empresa, fiscal && `CNPJ ${fiscal}`, endereco].filter(Boolean).join(', ')}.`;
}

const DOCUMENTOS = {
  privacidade: {
    titulo: 'Política de Privacidade',
    secoes: (config) => [
      ['Quem responde pelos dados', [
        identificacao(config),
        `É a ${config.nome} que decide como usar os dados do atendimento. Outras empresas também participam, cada uma com as próprias regras: a que hospeda este site, o WhatsApp, o iFood e o Google.`,
        preenchido(config, 'contatoPrivacidade') ? `Para assuntos de privacidade: ${preenchido(config, 'contatoPrivacidade')}.` : contatoDaCasa(config),
      ]],
      ['Quando você abre o cardápio', [
        'Para entregar qualquer página, o servidor de hospedagem recebe dados técnicos da conexão, como o endereço IP, a data e a hora, o arquivo pedido e o tipo de navegador. A empresa de hospedagem pode guardar esses registros por segurança.',
        'Nós não acrescentamos medição de audiência, anúncios, pixels nem identificação de visitantes. A página também não pede sua localização, câmera, microfone ou permissão para enviar notificações.',
      ]],
      ['Enquanto você monta a sacola', [
        'A página mantém os sabores, os tamanhos e as quantidades na memória desta visita, só para montar o resumo e calcular o subtotal. Você pode remover os itens quando quiser.',
        'Esses dados não são enviados a um servidor da pizzaria. Eles somem quando você recarrega ou fecha a página. O site não pede nome, endereço, telefone nem dados de pagamento.',
      ]],
      ['Quando você continua em outro canal', [{ lista: [
        'Copiar resumo: o texto do pedido vai para a área de transferência do seu aparelho e fica lá até você copiar outra coisa.',
        'WhatsApp: ao abrir a conversa com o resumo, o texto do pedido é incluído no link e chega ao WhatsApp. A equipe só recebe a mensagem se você tocar em enviar. Confira o texto antes.',
        'iFood: abrimos a página da loja, sem os itens da sua sacola. O pedido e os dados que você informar lá seguem as regras do iFood.',
        'Google Maps: abrimos o local da pizzaria. Se você usar sua localização para traçar a rota, isso acontece dentro do Google.',
      ] }]],
      ['Para que os dados servem e com qual base', [
        'A Lei Geral de Proteção de Dados (Lei 13.709/2018, a LGPD) pede um motivo para cada uso. Os deste cardápio são:', { lista: [
          'Manter o site no ar e protegido, com os registros técnicos da hospedagem: legítimo interesse.',
          'Responder a sua mensagem e preparar o pedido que você enviou: providências pedidas por você antes de um contrato e a execução dele.',
          'Guardar documentos fiscais de vendas concluídas: cumprimento de obrigação legal.',
        ] },
        'Não usamos seus dados para marketing e não pedimos essa autorização em troca do cardápio.',
      ]],
      ['Com quem os dados são compartilhados', [
        'Com a hospedagem do site e, quando você escolhe continuar neles, com o WhatsApp, o iFood ou o Google. Autoridades públicas podem receber informações nos casos previstos em lei. Nós não vendemos dados.',
        'Essas empresas podem usar servidores fora do Brasil. As condições dessa transferência estão nas políticas de cada uma.',
      ]],
      ['Por quanto tempo ficam guardados', [
        'A sacola dura só a visita. As mensagens que você enviar ficam no aplicativo da pizzaria pelo tempo necessário para atender, resolver problemas com o pedido e cumprir obrigações legais. Depois disso, devem ser apagadas. Os registros técnicos seguem o prazo da hospedagem.',
      ]],
      ['Como cuidamos disso', [
        'A proteção mais simples é pedir pouco: este site não tem cadastro, não recebe pagamento e não guarda pedidos em banco de dados. Nenhum sistema é livre de risco, por isso evite mandar pela conversa dados que o pedido não exige, como senhas e número de cartão.',
      ]],
      ['Seus direitos', [
        'Você pode pedir para:', { lista: [
          'confirmar se a pizzaria trata dados seus e receber uma cópia;',
          'corrigir dados incompletos ou errados;',
          'saber como eles são usados e com quem foram compartilhados;',
          'bloquear ou apagar o que for desnecessário ou estiver fora da lei;',
          'levar seus dados para outro serviço, conforme a regulamentação;',
          'retirar um consentimento que tenha dado e se opor a usos irregulares.',
        ] },
        'Alguns registros precisam ser mantidos por obrigação legal, como os fiscais, e não podem ser apagados na hora. Nesse caso a equipe explica o motivo. Podemos pedir uma confirmação simples de que os dados são seus. Se a resposta não resolver, você pode procurar a Autoridade Nacional de Proteção de Dados (ANPD).',
      ]],
      ['Mudanças e dúvidas', [
        `Quando esta política mudar, a versão nova é publicada aqui. ${contatoDaCasa(config)}`,
        comNome(config, config.textos.complementoDaPrivacidade),
      ]],
    ],
  },
  termos: {
    titulo: 'Termos de Uso',
    secoes: (config) => [
      ['Para que serve este cardápio', [
        `Aqui você conhece as pizzas da ${config.nome}, compara tamanhos e preços e monta um resumo do que quer pedir. O site não recebe pagamento e não registra pedidos.`,
        identificacao(config),
      ]],
      ['Montar a sacola não é concluir o pedido', [
        'A sacola é um rascunho. O pedido só existe quando a equipe responde e confirma com você os itens, a disponibilidade, a entrega ou retirada, o prazo e o valor final.',
        'Antes de enviar, você pode trocar tamanhos, mudar quantidades e remover pizzas. Se notar um erro depois, escreva na mesma conversa o quanto antes.',
      ]],
      ['Preços', [
        'Os preços são por pizza, em reais, e variam só com o tamanho. O subtotal soma as pizzas da sacola. Ele não inclui entrega nem outro valor adicional: se houver, a equipe precisa informar antes de você confirmar.',
        'O resumo é um texto e pode ser editado por quem envia. Por isso a equipe confere itens e valores ao responder.',
      ]],
      ['Entrega, retirada e pagamento', [
        ['areaDeEntrega', 'condicoesDeEntrega', 'condicoesDeRetirada', 'formasDePagamento', 'horarios'].some((c) => preenchido(config, c))
          ? { lista: [['Horários', 'horarios'], ['Área de entrega', 'areaDeEntrega'], ['Entrega', 'condicoesDeEntrega'], ['Retirada', 'condicoesDeRetirada'], ['Pagamento', 'formasDePagamento']].filter(([, c]) => preenchido(config, c)).map(([t, c]) => `${t}: ${preenchido(config, c)}`) }
          : 'A área atendida, o prazo, o custo de entrega e as formas de pagamento ainda não estão publicados aqui. Combine esses pontos com a equipe antes de confirmar.',
      ]],
      ['O que cabe a cada canal', [{ lista: [
        'WhatsApp: o pedido é combinado diretamente com a pizzaria.',
        'iFood: a compra acontece dentro da plataforma, com preços, taxas, pagamento e atendimento de lá. Os itens deste site não são enviados para o iFood.',
        'Google Maps: serve para encontrar o endereço. Confira os horários com a pizzaria.',
      ] }]],
      ['Ingredientes e alergias', [
        'As descrições mostram os ingredientes principais. Elas não são uma ficha completa de alergênicos. A pizza de camarão contém crustáceo.',
        'As pizzas podem ser preparadas no mesmo espaço e com os mesmos utensílios. Se você tem alergia ou restrição alimentar, confirme ingredientes e preparo com a equipe antes de pedir.',
      ]],
      ['Fotografias', [
        'As imagens são ilustrativas. Uma pizza feita à mão varia no formato, na cor e na distribuição da cobertura.',
      ]],
      ['Correção, cancelamento e problemas', [
        'Precisa corrigir, cancelar ou resolver um problema? Fale pelo mesmo canal em que fez o pedido, com o nome usado e o que aconteceu. No iFood, use também a ajuda da plataforma.',
        'Os seus direitos previstos no Código de Defesa do Consumidor continuam valendo, incluindo os das compras feitas à distância. Nada nestes termos reduz esses direitos.',
      ]],
      ['Uso do conteúdo e links', [
        `O nome, os textos, os desenhos e a identidade visual deste site pertencem à ${config.nome} ou são usados com autorização. Você pode compartilhar o cardápio à vontade; só não o use para se passar pela pizzaria.`,
        'As fontes tipográficas Fraunces e DM Sans têm licença livre própria (SIL Open Font License) e as imagens seguem a licença indicada nos créditos. Links para outros serviços abrem sites que a pizzaria não controla.',
      ]],
      ['Mudanças e atendimento', [
        `Sabores, preços e estes termos podem mudar. Vale o que estiver publicado quando a equipe confirmar o seu pedido. ${contatoDaCasa(config)}`,
        comNome(config, config.textos.complementoDosTermos),
      ]],
    ],
  },
  armazenamento: {
    titulo: 'Cookies e armazenamento',
    secoes: () => [
      ['Este site não usa cookies próprios', [
        'O cardápio funciona sem cookies, sem publicidade, sem pixels, sem medição de audiência e sem login. Por isso você não vê um aviso pedindo para aceitar: não há nada opcional para autorizar.',
      ]],
      ['O que existe, de verdade', [{ lista: [
        'Memória temporária da página: guarda os sabores em destaque, os tamanhos escolhidos e a sua sacola. Some quando você recarrega ou fecha a página.',
        'Armazenamento persistente do navegador (localStorage e parecidos): não usamos.',
        'Cache do navegador: seu aparelho pode guardar cópias das imagens, das fontes e dos arquivos do site para abrir mais rápido na próxima vez. Você pode limpar isso nas configurações do navegador.',
      ] }]],
      ['Hospedagem e outros serviços', [
        'A empresa que hospeda o site pode usar recursos técnicos de segurança próprios, e o endereço em que você abriu a página pode ter regras adicionais. O WhatsApp, o iFood e o Google têm cookies e políticas deles, que passam a valer quando você abre esses serviços.',
      ]],
      ['Se isso mudar', [
        'Se um dia o site usar algo que dependa da sua autorização, a escolha virá antes, com opções iguais para aceitar e recusar. Recusar não vai impedir você de ver o cardápio.',
      ]],
    ],
  },
};

export function montarDocumentos(config) {
  const dialogo = pegar('#documento');
  const navegacao = pegar('#documento-navegacao');
  const corpo = pegar('#documento-corpo');
  const abas = Object.entries(DOCUMENTOS).map(([id, doc]) => {
    const botao = el('button', { type: 'button', onclick: () => mostrar(id) }, doc.titulo);
    navegacao.append(botao);
    return [id, botao];
  });

  function mostrar(id) {
    const doc = DOCUMENTOS[id];
    pegar('#documento-titulo').textContent = doc.titulo;
    const data = preenchido(config, 'dataDeRevisaoDosTextos');
    const blocos = [
      config.modoDemonstracao && el('p', { class: 'documento-modelo' }, 'Este texto é um modelo para uma pizzaria fictícia. Ele precisa ser revisado antes do uso comercial.'),
      data && el('p', { class: 'documento-data' }, `Última revisão: ${data}`),
      ...doc.secoes(config).map(([titulo, itens]) => el('section', null, el('h3', null, titulo),
        itens.filter(Boolean).map((item) => (item.lista ? el('ul', null, item.lista.map((t) => el('li', null, t))) : el('p', null, item))))),
    ].filter(Boolean);
    corpo.replaceChildren(...blocos);
    for (const [outro, botao] of abas) {
      if (outro === id) botao.setAttribute('aria-current', 'true');
      else botao.removeAttribute('aria-current');
    }
    dialogo.querySelector('.painel-dentro').scrollTop = 0;
    pegar('#documento-titulo').focus({ preventScroll: true });
  }

  const abrir = (id) => {
    abrirPainel(dialogo, { hash: `#${id}` });
    mostrar(id);
  };
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[data-documento]');
    if (!link) return;
    e.preventDefault();
    abrir(link.dataset.documento);
  });
  const inicial = location.hash.slice(1);
  if (DOCUMENTOS[inicial]) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* prévia sem histórico */ }
    abrir(inicial);
  }
}
