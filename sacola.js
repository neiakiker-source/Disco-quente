import { TAMANHOS_PERMITIDOS, precoDe, produtoPorId } from './catalogo.js';

// A sacola é uma lista de linhas { produto, tamanho, quantidade }.
// Todas as funções devolvem uma lista nova e nunca mexem na recebida.

export const chaveDaLinha = (produto, tamanho) => `${produto}|${tamanho}`;

export function quantidadeValida(quantidade) {
  return Number.isSafeInteger(quantidade) && quantidade > 0;
}

export function lerQuantidade(texto) {
  const limpo = String(texto ?? '').trim();
  if (!/^\d+$/.test(limpo)) return null;
  const numero = Number(limpo);
  return quantidadeValida(numero) ? numero : null;
}

export function contarPizzas(linhas) {
  return linhas.reduce((soma, linha) => soma + linha.quantidade, 0);
}

export function valorDaLinha(config, linha) {
  const preco = precoDe(config, linha.tamanho);
  if (preco === null || !quantidadeValida(linha.quantidade)) return null;
  const total = preco * linha.quantidade;
  return Number.isSafeInteger(total) ? total : null;
}

export function subtotal(config, linhas) {
  let soma = 0;
  for (const linha of linhas) {
    const valor = valorDaLinha(config, linha);
    if (valor === null || !Number.isSafeInteger(soma + valor)) return null;
    soma += valor;
  }
  return soma;
}

function combinacaoExiste(config, produto, tamanho) {
  return TAMANHOS_PERMITIDOS.includes(tamanho)
    && Boolean(produtoPorId(config, produto)?.tamanhos.includes(tamanho))
    && precoDe(config, tamanho) !== null;
}

function concluir(config, anteriores, novas, extra = {}) {
  if (subtotal(config, novas) === null || !Number.isSafeInteger(contarPizzas(novas))) {
    return { ok: false, linhas: anteriores, erro: 'Essa quantidade é grande demais para calcular com segurança.' };
  }
  return { ok: true, linhas: novas, ...extra };
}

export function adicionar(config, linhas, produto, tamanho, quantidade = 1) {
  if (!combinacaoExiste(config, produto, tamanho)) {
    return { ok: false, linhas, erro: 'Esse sabor ou tamanho não está disponível agora.' };
  }
  if (!quantidadeValida(quantidade)) return { ok: false, linhas, erro: 'Informe uma quantidade inteira, a partir de 1.' };
  const existe = linhas.some((l) => l.produto === produto && l.tamanho === tamanho);
  const novas = existe
    ? linhas.map((l) => (l.produto === produto && l.tamanho === tamanho ? { ...l, quantidade: l.quantidade + quantidade } : l))
    : [...linhas, { produto, tamanho, quantidade }];
  return concluir(config, linhas, novas);
}

export function definirQuantidade(config, linhas, chave, quantidade) {
  if (!quantidadeValida(quantidade)) return { ok: false, linhas, erro: 'Informe uma quantidade inteira, a partir de 1.' };
  const novas = linhas.map((l) => (chaveDaLinha(l.produto, l.tamanho) === chave ? { ...l, quantidade } : l));
  return concluir(config, linhas, novas);
}

export function removerLinha(linhas, chave) {
  return linhas.filter((l) => chaveDaLinha(l.produto, l.tamanho) !== chave);
}

// Troca o tamanho da linha inteira. Se o destino já existir, junta as quantidades.
export function trocarTamanho(config, linhas, chave, novoTamanho) {
  const origem = linhas.find((l) => chaveDaLinha(l.produto, l.tamanho) === chave);
  if (!origem || !combinacaoExiste(config, origem.produto, novoTamanho)) {
    return { ok: false, linhas, erro: 'Esse tamanho não está disponível agora.' };
  }
  if (origem.tamanho === novoTamanho) return { ok: true, linhas, juntou: false };
  const destino = linhas.find((l) => l.produto === origem.produto && l.tamanho === novoTamanho);
  if (!destino) {
    return concluir(config, linhas, linhas.map((l) => (l === origem ? { ...l, tamanho: novoTamanho } : l)), { juntou: false });
  }
  const quantidade = destino.quantidade + origem.quantidade;
  const novas = linhas.filter((l) => l !== origem).map((l) => (l === destino ? { ...l, quantidade } : l));
  return concluir(config, linhas, novas, { juntou: true, quantidade });
}
