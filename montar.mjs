// Gera os arquivos que abrem com dois cliques: previa/disco-quente.html e editor/editor.html.
// Também atualiza o cabeçalho de site/index.html e o arquivo site/_headers. Sem dependências.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atualizarCabecalho, jsonSeguro, montarArquivoUnico, montarCabecalhos } from '../editor/fonte/pagina.js';
import { validarConfiguracao } from '../site/js/nucleo/configuracao.js';
import { cabecalhos } from './cabecalhos.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const de = (caminho) => resolve(raiz, caminho);
const texto = (caminho) => readFile(de(caminho), 'utf8');
const base64 = async (caminho) => (await readFile(de(caminho))).toString('base64');

// Junta os módulos em um script só. Cada módulo vira uma função, então nomes iguais não colidem.
async function juntar(entrada) {
  const ordem = [];
  const vistos = new Map();
  async function visitar(arquivo) {
    if (vistos.has(arquivo)) return vistos.get(arquivo);
    const nome = `modulo${vistos.size}`;
    vistos.set(arquivo, nome);
    let codigo = await readFile(arquivo, 'utf8');
    const importacoes = [...codigo.matchAll(/^import\s+(?:\{([^}]*)\}|\*\s+as\s+(\w+))\s+from\s+'(\.[^']+)';$/gm)];
    for (const [linha, nomes, tudo, origem] of importacoes) {
      const modulo = await visitar(resolve(dirname(arquivo), origem));
      codigo = codigo.replace(linha, () => (tudo ? `const ${tudo} = ${modulo};` : `const {${nomes}} = ${modulo};`));
    }
    const saidas = [...codigo.matchAll(/^export (?:async function|function|const) (\w+)/gm)].map((m) => m[1]);
    codigo = codigo.replace(/^export (?=async function|function|const)/gm, '');
    if (/^\s*(import|export) /m.test(codigo)) throw new Error(`Forma de módulo não prevista em ${arquivo}`);
    ordem.push(`// ${arquivo.slice(raiz.length)}\nconst ${nome} = (() => {\n${codigo}\nreturn { ${saidas.join(', ')} };\n})();`);
    return nome;
  }
  await visitar(entrada);
  return ordem.join('\n\n').replace(/<\/script/gi, '<\\/script');
}

async function estiloComFontes(caminho) {
  let css = await texto(caminho);
  for (const fonte of ['fraunces-titulos', 'dm-sans']) {
    const dados = `data:font/woff2;base64,${await base64(`site/fontes/${fonte}.woff2`)}`;
    css = css.replace(new RegExp(`url\\("[^"]*${fonte}\\.woff2"\\)`), () => `url("${dados}")`);
  }
  return css;
}

const config = JSON.parse(await texto('site/dados/restaurante.json'));
const { erros } = validarConfiguracao(config);
if (erros.length) {
  console.error('A configuração tem erros:\n' + erros.map((e) => `- ${e.campo}: ${e.mensagem}`).join('\n'));
  process.exit(1);
}

const paginaInicial = atualizarCabecalho(await texto('site/index.html'), config);
await writeFile(de('site/index.html'), paginaInicial);

const fotos = {};
if (existsSync(de('site/imagens'))) {
  for (const arquivo of await readdir(de('site/imagens'))) {
    const tipo = { webp: 'webp', jpg: 'jpeg', png: 'png' }[arquivo.split('.').pop()];
    if (tipo) fotos[`imagens/${arquivo}`] = `data:image/${tipo};base64,${await base64(`site/imagens/${arquivo}`)}`;
  }
}

const css = await estiloComFontes('site/css/estilo.css');
const programa = await juntar(de('site/js/app.js'));
const modelo = paginaInicial
  .replace(/\n\s*<link rel="preload"[^>]*>/g, '')
  .replace(/<link rel="icon"[^>]*>/, () => '<!--ICONE-->')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/\n\s*<script type="module"[^>]*><\/script>/, '')
  .replace(/<meta charset="utf-8">/, (m) => `${m}\n  <!--POLITICA-->`)
  .replace('<!--ICONE-->', `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${await base64('site/imagens/favicon.svg')}">`)
  .replace('</body>', () => `<!--DADOS--><script type="module">${programa}</script>\n</body>`);

const resumo = (conteudo) => `'sha256-${createHash('sha256').update(conteudo).digest('base64')}'`;
const politica = `default-src 'none'; script-src ${resumo(programa)}; style-src ${resumo(css)}; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`;

await mkdir(de('previa'), { recursive: true });
await writeFile(de('previa/disco-quente.html'), montarArquivoUnico(modelo, config, fotos));

// Editor: fica fora de site/ e leva dentro dele o modelo da página, a configuração e as fotos.
const cssEditor = (await estiloComFontes('site/css/estilo.css')).match(/@font-face \{[^}]*data:font[^}]*\}/g).join('\n') + (await texto('editor/fonte/editor.css'));
const bloco = (id, valor) => `<script type="application/json" id="${id}">${jsonSeguro(valor)}</script>`;
const programaEditor = await juntar(de('editor/fonte/editor.js'));
const blocos = [bloco('configuracao', config), bloco('pagina-inicial', paginaInicial), bloco('modelo', { pagina: modelo, politica, cabecalhos }), bloco('fotos', fotos)].join('\n');
await writeFile(de('editor/editor.html'), (await texto('editor/fonte/editor.html'))
  .replace('<!--ESTILO-->', () => `<style>${cssEditor}</style>`)
  .replace('<!--DADOS-->', () => blocos)
  .replace('<!--PROGRAMA-->', () => `<script type="module">${programaEditor}</script>`));

await writeFile(de('site/_headers'), montarCabecalhos(cabecalhos, config));

for (const saida of ['previa/disco-quente.html', 'editor/editor.html']) console.log(`${saida}: ${Math.round((await readFile(de(saida))).length / 1024)} KB`);
