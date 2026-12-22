// Confere cada destino externo antes de virar link. Nada aqui abre janela nenhuma.

const DDDS = new Set(('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 '
  + '51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99').split(' '));

// Acima disso alguns aparelhos cortam o texto do link. O resumo completo segue disponível para copiar.
export const LIMITE_DO_LINK = 6000;

const vazio = { ok: false, vazio: true, erro: '' };
const falha = (erro) => ({ ok: false, vazio: false, erro });

function lerUrlSegura(texto) {
  let url;
  try {
    url = new URL(texto);
  } catch {
    return { erro: 'Cole o endereço completo, começando com https://' };
  }
  if (url.protocol !== 'https:') return { erro: 'O endereço precisa começar com https://' };
  if (url.username || url.password) return { erro: 'O endereço não pode ter usuário ou senha.' };
  if (url.port) return { erro: 'O endereço não pode ter número de porta.' };
  return { url };
}

function conferirNumero(digitos, internacional) {
  if (digitos.startsWith('55')) {
    const partes = digitos.match(/^55(\d{2})(9\d{8}|[2-5]\d{7})$/);
    if (!partes) return falha('Número incompleto. Use 55, o DDD e o número, por exemplo 55 11 9XXXX-XXXX.');
    if (!DDDS.has(partes[1])) return falha(`O DDD ${partes[1]} não existe.`);
    return { ok: true, numero: digitos };
  }
  if (internacional && /^[1-9]\d{9,14}$/.test(digitos)) return { ok: true, numero: digitos };
  return falha('Comece com 55 e o DDD. Se o número for de outro país, escreva o sinal + antes do código.');
}

export function validarWhatsApp(entrada) {
  const texto = String(entrada ?? '').trim();
  if (!texto) return vazio;
  if (texto.includes('/') || texto.includes(':')) {
    const { url, erro } = lerUrlSegura(texto);
    if (erro) return falha(erro);
    if (url.hostname !== 'wa.me') return falha('O link precisa ser do endereço wa.me, no formato https://wa.me/NUMERO.');
    const partes = url.pathname.match(/^\/(\d+)\/?$/);
    if (!partes) return falha('Esse link não mostra o número. Use https://wa.me/NUMERO ou digite o número com 55 e DDD.');
    return conferirNumero(partes[1], false);
  }
  if (!/^\+?[\d\s().-]+$/.test(texto)) return falha('Digite só o número, sem letras.');
  return conferirNumero(texto.replace(/[\s().+-]/g, ''), texto.startsWith('+'));
}

export function validarIFood(entrada) {
  const texto = String(entrada ?? '').trim();
  if (!texto) return vazio;
  const { url, erro } = lerUrlSegura(texto);
  if (erro) return falha(erro);
  if (!['www.ifood.com.br', 'ifood.com.br'].includes(url.hostname)) {
    return falha('Use o endereço final da loja em www.ifood.com.br. Links encurtados não são aceitos.');
  }
  if (!/^\/delivery\/[a-z0-9-]+\/[a-z0-9-]+(\/[0-9a-f-]{36})?\/?$/i.test(url.pathname)) {
    return falha('Esse endereço não é o de uma loja. Abra a página da sua loja no iFood e copie o endereço de lá.');
  }
  return { ok: true, url: `https://${url.hostname}${url.pathname}` };
}

const PARAMETROS_DO_MAPS = ['api', 'query', 'query_place_id', 'q', 'cid', 'll'];

export function validarMaps(entrada) {
  const texto = String(entrada ?? '').trim();
  if (!texto) return vazio;
  const { url, erro } = lerUrlSegura(texto);
  if (erro) return falha(erro);
  const semLocal = falha('Esse endereço abre o mapa, mas não aponta para um local. Abra a sua pizzaria no Maps e use Compartilhar.');
  if (url.hostname === 'maps.app.goo.gl') {
    if (!/^\/[A-Za-z0-9]{6,}$/.test(url.pathname)) return semLocal;
    return {
      ok: true,
      url: `https://maps.app.goo.gl${url.pathname}`,
      aviso: 'Link curto: abra e confirme que ele leva para a sua pizzaria antes de ativar.',
    };
  }
  const noGoogle = ['www.google.com', 'google.com', 'www.google.com.br'].includes(url.hostname) && /^\/maps(\/|$)/.test(url.pathname);
  if (!noGoogle && url.hostname !== 'maps.google.com') {
    return falha('Use um endereço do Google Maps, em www.google.com/maps, maps.google.com ou maps.app.goo.gl.');
  }
  const temLugar = /^\/maps\/place\/[^/]+/.test(url.pathname);
  const temBusca = ['query', 'q', 'cid', 'query_place_id'].some((nome) => (url.searchParams.get(nome) ?? '').trim());
  if (!temLugar && !temBusca) return semLocal;
  const limpa = new URL(`https://${url.hostname}${url.pathname}`);
  for (const nome of PARAMETROS_DO_MAPS) {
    const valor = url.searchParams.get(nome);
    if (valor) limpa.searchParams.set(nome, valor);
  }
  const resultado = { ok: true, url: limpa.href };
  if (!temLugar && !url.searchParams.get('query_place_id') && !url.searchParams.get('cid')) {
    resultado.aviso = 'Esse link faz uma busca. Abra e confirme que o primeiro resultado é a sua pizzaria.';
  }
  return resultado;
}

// O texto é codificado uma única vez. Espaço vira %20, que todos os aparelhos entendem.
export function linkDoWhatsApp(numero, mensagem) {
  const url = new URL(`https://wa.me/${numero}`);
  url.search = `?text=${encodeURIComponent(mensagem)}`;
  return { url: url.href, cabe: url.href.length <= LIMITE_DO_LINK };
}

// Estado de cada canal: 'demonstracao', 'ativo' ou 'ausente'.
export function canais(config) {
  const conferir = (validacao, revisado) => {
    if (config.modoDemonstracao) return { estado: 'demonstracao' };
    if (!validacao.ok || revisado !== true) return { estado: 'ausente' };
    return { ...validacao, estado: 'ativo' };
  };
  const revisados = config.canaisRevisados ?? {};
  const mapa = conferir(validarMaps(config.urlGoogleMaps), revisados.googleMaps);
  return {
    whatsapp: conferir(validarWhatsApp(config.whatsapp), revisados.whatsapp),
    ifood: conferir(validarIFood(config.urlIFood), revisados.ifood),
    googleMaps: config.mostrarLocalizacao === false ? { estado: 'oculto' } : mapa,
  };
}
