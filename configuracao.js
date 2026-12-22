import { TAMANHOS_PERMITIDOS } from './catalogo.js';
import { precoValido } from './moeda.js';
import { validarIFood, validarMaps, validarWhatsApp } from './destinos.js';

export const IDS_DO_CATALOGO = ['frango-requeijao', 'calabresa', 'carne-seca', 'camarao', 'chocolate-morango'];

export const CAMPOS_DE_ATENDIMENTO = [
  'endereco', 'horarios', 'areaDeEntrega', 'condicoesDeEntrega', 'condicoesDeRetirada', 'formasDePagamento',
  'nomeEmpresarial', 'identificacaoFiscalPublica', 'emailAtendimento', 'contatoPrivacidade', 'dataDeRevisaoDosTextos',
];

const ehTexto = (valor) => typeof valor === 'string';
const ehObjeto = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);

// Foto só pode vir da pasta do próprio site ou embutida como imagem. Nunca de outro endereço.
export function caminhoDeFotoValido(caminho) {
  if (!ehTexto(caminho)) return false;
  return /^imagens\/[A-Za-z0-9][A-Za-z0-9._-]*\.(webp|avif|jpe?g|png)$/.test(caminho)
    || /^data:image\/(webp|avif|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(caminho);
}

// Devolve { erros, avisos }. Cada item traz o campo e uma explicação para o proprietário.
export function validarConfiguracao(config) {
  const erros = [];
  const avisos = [];
  const erro = (campo, mensagem) => erros.push({ campo, mensagem });
  const aviso = (campo, mensagem) => avisos.push({ campo, mensagem });

  if (!ehObjeto(config)) {
    erro('', 'O arquivo não contém os dados de uma pizzaria.');
    return { erros, avisos };
  }
  if (typeof config.modoDemonstracao !== 'boolean') erro('modoDemonstracao', 'Escolha se o modo de demonstração fica ligado ou desligado.');
  if (!ehTexto(config.nome) || !config.nome.trim()) erro('nome', 'Escreva o nome da pizzaria.');
  if (!ehTexto(config.categoria) || !config.categoria.trim()) erro('categoria', 'Escreva a categoria, por exemplo Pizzaria.');
  if (!ehTexto(config.assinatura)) erro('assinatura', 'A assinatura precisa ser um texto.');
  if (config.moeda !== 'BRL') erro('moeda', 'O site calcula apenas em reais (BRL).');

  if (!ehObjeto(config.precosEmCentavos)) erro('precosEmCentavos', 'Faltam os preços dos tamanhos.');
  for (const sigla of TAMANHOS_PERMITIDOS) {
    if (!precoValido(config.precosEmCentavos?.[sigla])) {
      erro(`precosEmCentavos.${sigla}`, `O preço do tamanho ${sigla} precisa ser um valor em reais maior que zero.`);
    }
  }
  const siglas = Array.isArray(config.tamanhos) ? config.tamanhos.map((t) => t?.sigla) : [];
  if (siglas.join() !== TAMANHOS_PERMITIDOS.join()) erro('tamanhos', 'Os tamanhos precisam ser P, M e G, nessa ordem.');
  else config.tamanhos.forEach((t, i) => { if (!ehTexto(t.nome) || !t.nome.trim()) erro(`tamanhos.${i}.nome`, 'Escreva o nome do tamanho.'); });

  if (!Array.isArray(config.catalogo)) erro('catalogo', 'Falta a lista de sabores.');
  else {
    const ids = config.catalogo.map((p) => p?.id);
    if (ids.length !== IDS_DO_CATALOGO.length || new Set(ids).size !== ids.length || !IDS_DO_CATALOGO.every((id) => ids.includes(id))) {
      erro('catalogo', `O cardápio precisa ter exatamente estes cinco sabores, sem repetir: ${IDS_DO_CATALOGO.join(', ')}.`);
    }
    config.catalogo.forEach((produto, i) => {
      const base = `catalogo.${i}`;
      if (!ehObjeto(produto)) return erro(base, 'Sabor inválido.');
      if (!ehTexto(produto.nome) || !produto.nome.trim()) erro(`${base}.nome`, 'Escreva o nome do sabor.');
      if (!ehTexto(produto.descricao) || !produto.descricao.trim()) erro(`${base}.descricao`, 'Escreva a descrição do sabor.');
      if (!['A', 'B'].includes(produto.lado)) erro(`${base}.lado`, 'O sabor precisa estar no lado A ou no lado B.');
      if (!ehTexto(produto.codigo)) erro(`${base}.codigo`, 'Falta o código da faixa, por exemplo A1.');
      if (!Array.isArray(produto.ingredientes) || !produto.ingredientes.every(ehTexto)) erro(`${base}.ingredientes`, 'Escreva os ingredientes separados por vírgula.');
      if (!Array.isArray(produto.tamanhos) || !produto.tamanhos.length || !produto.tamanhos.every((t) => TAMANHOS_PERMITIDOS.includes(t))) {
        erro(`${base}.tamanhos`, 'Os tamanhos do sabor precisam ser P, M ou G.');
      }
      if (!ehObjeto(produto.foto) || !['pequena', 'media', 'grande'].every((t) => caminhoDeFotoValido(produto.foto[t]))) {
        erro(`${base}.foto`, 'A foto precisa estar na pasta imagens do site.');
      } else if (!ehTexto(produto.foto.textoAlternativo) || !produto.foto.textoAlternativo.trim()) {
        erro(`${base}.foto.textoAlternativo`, 'Descreva a foto para quem usa leitor de tela.');
      }
      return undefined;
    });
    if (!ids.includes(config.saborInicial)) erro('saborInicial', 'O sabor de abertura precisa existir no cardápio.');
  }
  if (!TAMANHOS_PERMITIDOS.includes(config.tamanhoInicial)) erro('tamanhoInicial', 'O tamanho inicial precisa ser P, M ou G.');
  if (!ehObjeto(config.lados) || !['A', 'B'].every((l) => ehTexto(config.lados[l]?.nome) && ehTexto(config.lados[l]?.categoria))) erro('lados', 'Faltam os nomes dos lados A e B.');
  if (!ehObjeto(config.textos)) erro('textos', 'Faltam os textos da página.');
  if (!ehObjeto(config.historia) || !Array.isArray(config.historia.paragrafos) || !config.historia.paragrafos.every(ehTexto)) erro('historia', 'A história precisa ter um ou mais parágrafos de texto.');

  for (const campo of CAMPOS_DE_ATENDIMENTO) {
    if (config[campo] !== undefined && !ehTexto(config[campo])) erro(campo, 'Este campo precisa ser um texto.');
  }
  if (ehTexto(config.emailAtendimento) && config.emailAtendimento.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.emailAtendimento.trim())) {
    erro('emailAtendimento', 'Confira o e-mail: ele precisa ter o formato nome@dominio.');
  }

  // Problema de link nunca impede a escolha da pizza: vira aviso, e o canal fica desligado.
  const destinos = [
    ['whatsapp', 'whatsapp', validarWhatsApp(config.whatsapp)],
    ['urlIFood', 'ifood', validarIFood(config.urlIFood)],
    ['urlGoogleMaps', 'googleMaps', validarMaps(config.urlGoogleMaps)],
  ];
  for (const [campo, canal, resultado] of destinos) {
    if (!resultado.ok && !resultado.vazio) aviso(campo, resultado.erro);
    else if (resultado.ok && config.canaisRevisados?.[canal] !== true) aviso(campo, 'Preenchido, mas desligado: marque que você abriu e conferiu o destino.');
    if (resultado.aviso) aviso(campo, resultado.aviso);
  }
  return { erros, avisos };
}

// O que ainda falta para atender clientes de verdade.
export function pendencias(config) {
  const lista = [];
  const falta = (campo, texto) => { if (!String(config[campo] ?? '').trim()) lista.push(texto); };
  falta('whatsapp', 'Número do WhatsApp');
  falta('urlIFood', 'Endereço da loja no iFood');
  if (config.mostrarLocalizacao !== false) {
    falta('urlGoogleMaps', 'Link do Google Maps');
    falta('endereco', 'Endereço');
  }
  falta('horarios', 'Horários de funcionamento');
  falta('areaDeEntrega', 'Área de entrega');
  falta('condicoesDeEntrega', 'Condições e custo de entrega');
  falta('condicoesDeRetirada', 'Condições de retirada');
  falta('formasDePagamento', 'Formas de pagamento');
  falta('nomeEmpresarial', 'Nome empresarial');
  falta('identificacaoFiscalPublica', 'CNPJ ou identificação fiscal');
  falta('emailAtendimento', 'E-mail de atendimento');
  falta('contatoPrivacidade', 'Contato para assuntos de privacidade');
  falta('dataDeRevisaoDosTextos', 'Data de revisão da política e dos termos');
  return lista;
}
