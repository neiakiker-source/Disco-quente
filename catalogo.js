import { precoValido } from './moeda.js';

export const TAMANHOS_PERMITIDOS = ['P', 'M', 'G'];

export function produtoPorId(config, id) {
  return config.catalogo.find((produto) => produto.id === id) ?? null;
}

// Único lugar que resolve preço. O preço depende só do tamanho, nunca do sabor.
export function precoDe(config, sigla) {
  const valor = TAMANHOS_PERMITIDOS.includes(sigla) ? config.precosEmCentavos?.[sigla] : null;
  return precoValido(valor) ? valor : null;
}

export function menorPreco(config, produto) {
  const precos = produto.tamanhos.map((sigla) => precoDe(config, sigla)).filter((p) => p !== null);
  return precos.length ? Math.min(...precos) : null;
}

export function nomeDoTamanho(config, sigla) {
  return config.tamanhos.find((t) => t.sigla === sigla)?.nome ?? sigla;
}

export function detalheDoTamanho(config, sigla) {
  return config.tamanhos.find((t) => t.sigla === sigla)?.detalhe?.trim() ?? '';
}

export function comNome(config, texto) {
  return String(texto ?? '').replaceAll('{nome}', config.nome);
}
