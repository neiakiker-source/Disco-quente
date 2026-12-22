// Servidor local, sem dependências. Site em 4173; editor em 4174, fora da pasta pública.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cabecalhos } from './cabecalhos.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };

export function servir(pasta, porta, { extras = {}, inicio = 'index.html' } = {}) {
  const base = join(raiz, pasta) + sep;
  const servidor = createServer(async (pedido, resposta) => {
    try {
      const caminho = decodeURIComponent(new URL(pedido.url, 'http://local').pathname);
      const arquivo = normalize(join(base, caminho.endsWith('/') ? `${caminho}${inicio}` : caminho));
      if (!arquivo.startsWith(base) || !TIPOS[extname(arquivo)]) throw new Error('fora da pasta');
      const corpo = await readFile(arquivo);
      resposta.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)], 'Cache-Control': 'no-cache', ...extras });
      resposta.end(corpo);
    } catch {
      resposta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      resposta.end('Arquivo não encontrado');
    }
  });
  // Só este computador acessa: o endereço é local.
  return new Promise((pronto, erro) => servidor.once('error', erro).listen(porta, '127.0.0.1', () => pronto(servidor)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await servir('site', 4173, { extras: cabecalhos });
  await servir('editor', 4174, { inicio: 'editor.html' });
  console.log('Site:   http://localhost:4173/\nEditor: http://localhost:4174/\nPara encerrar, use Ctrl+C.');
}
