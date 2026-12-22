// Dinheiro sempre em centavos inteiros. Só a exibição vira texto em reais.

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function precoValido(centavos) {
  return Number.isSafeInteger(centavos) && centavos > 0;
}

export function formatarPreco(centavos) {
  if (!Number.isSafeInteger(centavos) || centavos < 0) return null;
  return formatador.format(centavos / 100);
}

// Mesmo valor, com espaço comum: vai para a mensagem e para a área de transferência.
export function formatarPrecoTexto(centavos) {
  const texto = formatarPreco(centavos);
  return texto === null ? null : texto.replace(/[\u00a0\u202f]/g, ' ');
}

// Lê "50,50", "R$ 50,50", "1.250,00" ou "50" sem passar por ponto flutuante.
export function lerPreco(entrada) {
  const texto = String(entrada ?? '').replace(/[\s\u00a0]/g, '').replace(/^R\$/i, '');
  if (!texto) return { ok: false, erro: 'Informe um preço, por exemplo 50,50.' };
  if (/^-/.test(texto)) return { ok: false, erro: 'O preço não pode ser negativo.' };
  if (/^\d+\.\d{1,2}$/.test(texto)) {
    return { ok: false, erro: 'Use vírgula para separar os centavos, por exemplo 50,50.' };
  }
  const partes = texto.match(/^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d+))?$/);
  if (!partes) return { ok: false, erro: 'Escreva só o valor em reais, por exemplo 50,50.' };
  const decimais = partes[2] ?? '';
  if (decimais.length > 2) return { ok: false, erro: 'Use no máximo duas casas depois da vírgula.' };
  const centavos = Number(partes[1].replace(/\./g, '')) * 100 + Number(decimais.padEnd(2, '0'));
  if (!precoValido(centavos)) return { ok: false, erro: 'O preço precisa ser maior que zero.' };
  return { ok: true, centavos };
}

export function precoParaCampo(centavos) {
  if (!Number.isSafeInteger(centavos) || centavos < 0) return '';
  return `${Math.floor(centavos / 100)},${String(centavos % 100).padStart(2, '0')}`;
}
