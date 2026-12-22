import { produtoPorId } from '../nucleo/catalogo.js';
import * as sacola from '../nucleo/sacola.js';

// Estado da visita. Vive só na memória da página: recarregar começa uma sacola vazia.
export function criarEstado(config) {
  const ouvintes = new Set();
  const avisar = (mudanca) => ouvintes.forEach((ouvinte) => ouvinte(mudanca));
  const estado = {
    config,
    ativo: config.saborInicial,
    escolhas: Object.fromEntries(config.catalogo.map((p) => [p.id, p.tamanhos.includes(config.tamanhoInicial) ? config.tamanhoInicial : p.tamanhos[0]])),
    linhas: [],

    ouvir(ouvinte) { ouvintes.add(ouvinte); },

    ativar(id, sentido = 1) {
      if (id === estado.ativo || !produtoPorId(config, id)) return;
      estado.ativo = id;
      avisar({ tipo: 'sabor', id, sentido });
    },

    vizinho(passo) {
      const i = config.catalogo.findIndex((p) => p.id === estado.ativo);
      return config.catalogo[(i + passo + config.catalogo.length) % config.catalogo.length].id;
    },

    escolherTamanho(id, tamanho) {
      if (estado.escolhas[id] === tamanho) return;
      estado.escolhas[id] = tamanho;
      avisar({ tipo: 'tamanho', id });
    },

    adicionar(id) {
      const tamanho = estado.escolhas[id];
      const resultado = sacola.adicionar(config, estado.linhas, id, tamanho);
      if (resultado.ok) guardar(resultado.linhas, { acao: 'adicionar', id, tamanho });
      return resultado;
    },

    definirQuantidade(chave, quantidade) {
      const resultado = sacola.definirQuantidade(config, estado.linhas, chave, quantidade);
      if (resultado.ok) guardar(resultado.linhas, { acao: 'quantidade', chave });
      return resultado;
    },

    trocarTamanho(chave, tamanho) {
      const resultado = sacola.trocarTamanho(config, estado.linhas, chave, tamanho);
      if (resultado.ok) guardar(resultado.linhas, { acao: 'tamanho', chave });
      return resultado;
    },

    remover(chave) { guardar(sacola.removerLinha(estado.linhas, chave), { acao: 'remover', chave }); },
    esvaziar() { guardar([], { acao: 'esvaziar' }); },
    restaurar(linhas) { guardar(linhas, { acao: 'restaurar' }); },
  };
  function guardar(linhas, detalhe) {
    estado.linhas = linhas;
    avisar({ tipo: 'sacola', ...detalhe });
  }
  return estado;
}
