import { nomeDoTamanho, precoDe, produtoPorId } from './catalogo.js';
import { formatarPrecoTexto } from './moeda.js';
import { subtotal, valorDaLinha } from './sacola.js';

export function mensagemDoPedido(config, linhas) {
  if (!linhas.length || subtotal(config, linhas) === null) return '';
  const itens = linhas.map((linha) => {
    const produto = produtoPorId(config, linha.produto);
    const cada = formatarPrecoTexto(precoDe(config, linha.tamanho));
    const total = formatarPrecoTexto(valorDaLinha(config, linha));
    return `${linha.quantidade} × ${produto.nome} — ${nomeDoTamanho(config, linha.tamanho)}\n${cada} cada · ${total}`;
  });
  return [
    `Olá, ${config.nome}! Gostaria de fazer este pedido.`,
    ...itens,
    `Subtotal das pizzas — ${formatarPrecoTexto(subtotal(config, linhas))}`,
    'Podem confirmar a disponibilidade, as opções de entrega ou retirada, o prazo e o valor final?',
  ].join('\n\n');
}

export function mensagemDeSaudacao(config) {
  return `Olá, ${config.nome}! Vi o cardápio pelo site e queria tirar uma dúvida.`;
}
