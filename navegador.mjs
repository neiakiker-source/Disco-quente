// Usa o site como cliente e como proprietário. Precisa do Playwright: npm i -D playwright && npx playwright install chromium
// Rodar tudo: node testes/navegador.mjs     Só alguns: node testes/navegador.mjs 1 7a cliente
// Abre os próprios servidores locais. Sem filtro, divide os roteiros em três processos ao mesmo tempo.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { servir } from '../ferramentas/servidor.mjs';
import { cabecalhos } from '../ferramentas/cabecalhos.mjs';

const escolhidos = process.argv.slice(2);
if (!escolhidos.length) {
  const grupos = [['1.', '2.', '5b', '7a', '9.'], ['3.', '5.', '6.', '7.', 'cliente'], ['4.', '6b', '6c', '7b', '7c', '8.', '9b', 'nada']];
  const saidas = await Promise.all(grupos.map((grupo) => new Promise((pronto) => {
    const filho = spawn(process.execPath, [fileURLToPath(import.meta.url), ...grupo]);
    let texto = '';
    filho.stdout.on('data', (d) => { texto += d; });
    filho.stderr.on('data', (d) => { texto += d; });
    filho.on('close', (codigo) => pronto({ codigo, texto }));
  })));
  const linhas = saidas.map((s) => s.texto).join('');
  console.log(linhas.replace(/^\n.*roteiros passaram\.\n/gm, ''));
  const certos = (linhas.match(/^ok /gm) ?? []).length;
  const errados = (linhas.match(/^FALHOU/gm) ?? []).length;
  console.log(`${certos} de ${certos + errados} roteiros passaram.`);
  process.exit(errados || saidas.some((s) => s.codigo) ? 1 : 0);
}

const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url);
const original = JSON.parse(await readFile(new URL('site/dados/restaurante.json', raiz), 'utf8'));
const site = await servir('site', 0, { extras: { ...cabecalhos, 'Content-Security-Policy': cabecalhos['Content-Security-Policy'].replace('; upgrade-insecure-requests', '') } });
const base = `http://127.0.0.1:${site.address().port}/`;
const navegador = await chromium.launch();
const limpo = (t) => t.replace(/[\u00a0\u202f]/g, ' ').trim();
const resultados = [];

async function abrir({ largura = 1440, altura = 900, config, reduzido = false, toque = false, antes, url = base } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, reducedMotion: reduzido ? 'reduce' : 'no-preference', hasTouch: toque, isMobile: toque });
  const pagina = await contexto.newPage();
  pagina.erros = [];
  pagina.externos = [];
  pagina.on('pageerror', (e) => pagina.erros.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error' && !/404|ERR_FAILED/.test(m.text())) pagina.erros.push(m.text()); });
  contexto.on('request', (r) => { if (!r.url().startsWith(base) && !/^(data|blob|file|about):/.test(r.url())) pagina.externos.push(r.url()); });
  if (config) await pagina.route('**/dados/restaurante.json', (rota) => rota.fulfill({ json: config }));
  if (antes) await antes(pagina, contexto);
  await pagina.goto(url);
  await pagina.waitForSelector('body.pronto');
  return pagina;
}
const fechar = async (p) => { assert.deepEqual(p.erros, [], 'erros no console'); assert.deepEqual(p.externos, [], 'pedidos para fora do site'); await p.context().close(); };
const cartao = (p, id) => p.locator(`#sabor-${id}`);
const tamanho = (escopo, sigla) => escopo.locator(`input[type=radio][value=${sigla}]`).check({ force: true });
const adicionar = (escopo) => escopo.locator('.adicionar').click();
const textoDe = async (l) => limpo(await l.innerText());
const contador = (p) => p.locator('#sacola-contador').textContent();
const subtotal = async (p) => limpo(await p.locator('#sacola-subtotal').textContent());
const abrirSacola = async (p) => { await p.locator('#abrir-sacola').click(); await p.waitForTimeout(360); };
const fecharSacola = async (p) => { await p.locator('#sacola .vista:not([hidden]) [data-fechar]').click(); await p.waitForFunction(() => !document.querySelector('#sacola').open); };
const item = (p, chave) => p.locator(`.item[data-chave="${chave}"]`);

async function teste(nome, funcao) {
  if (!escolhidos.some((e) => nome.startsWith(e))) return;
  try { await funcao(); resultados.push([nome, true]); console.log(`ok      ${nome}`); } catch (erro) { resultados.push([nome, false]); console.log(`FALHOU  ${nome}\n        ${erro.stack.split('\n').slice(0, 6).join('\n        ')}`); }
}

const PRECOS = { P: 'R$ 35,00', M: 'R$ 40,00', G: 'R$ 50,50' };

await teste('1. matriz de preços no destaque, no catálogo, na sacola e no resumo', async () => {
  const p = await abrir();
  for (const produto of original.catalogo) {
    await p.locator('.faixa', { hasText: produto.nome }).click();
    for (const t of ['P', 'M', 'G']) {
      await tamanho(cartao(p, produto.id), t);
      assert.equal(limpo(await cartao(p, produto.id).locator('.adicionar-preco').textContent()), PRECOS[t]);
      assert.equal(limpo(await p.locator('#destaque-texto .adicionar-preco').textContent()), PRECOS[t], 'destaque acompanha o catálogo');
      assert.equal(limpo(await cartao(p, produto.id).locator(`.tamanho:has([value=${t}]) .tamanho-preco`).textContent()), PRECOS[t]);
      await adicionar(cartao(p, produto.id));
    }
  }
  assert.equal(await contador(p), '15');
  await abrirSacola(p);
  assert.equal(await p.locator('.item').count(), 15);
  for (const produto of original.catalogo) for (const t of ['P', 'M', 'G']) {
    assert.equal(limpo(await item(p, `${produto.id}|${t}`).locator('.item-total').textContent()), PRECOS[t]);
    assert.equal(limpo(await item(p, `${produto.id}|${t}`).locator('.item-unitario').textContent()), `${PRECOS[t]} cada`);
  }
  assert.equal(await subtotal(p), 'R$ 627,50');
  await p.locator('#ir-para-revisao').click();
  const mensagem = await p.locator('#mensagem-pronta').textContent();
  for (const produto of original.catalogo) for (const [t, nome] of [['P', 'Pequena'], ['M', 'Média'], ['G', 'Grande']]) assert.ok(mensagem.includes(`1 × ${produto.nome} — ${nome}\n${PRECOS[t]} cada · ${PRECOS[t]}`));
  assert.ok(mensagem.includes('Subtotal das pizzas — R$ 627,50'));
  await fechar(p);
});

await teste('2. alteração do pedido até esvaziar', async () => {
  const p = await abrir();
  await tamanho(cartao(p, 'calabresa'), 'M');
  await adicionar(cartao(p, 'calabresa'));
  await adicionar(cartao(p, 'calabresa'));
  await tamanho(cartao(p, 'chocolate-morango'), 'G');
  await adicionar(cartao(p, 'chocolate-morango'));
  await abrirSacola(p);
  assert.equal(await p.locator('.item').count(), 2);
  assert.equal(await contador(p), '3');
  assert.equal(await subtotal(p), 'R$ 130,50');
  await p.getByRole('button', { name: 'Diminuir quantidade de Calabresa média' }).click();
  assert.equal(await subtotal(p), 'R$ 90,50');
  await item(p, 'chocolate-morango|G').locator('select').selectOption('P');
  assert.equal(await subtotal(p), 'R$ 75,00');
  await p.getByRole('button', { name: 'Remover Calabresa média' }).click();
  assert.equal(await subtotal(p), 'R$ 35,00');
  await p.getByRole('button', { name: 'Remover Chocolate com morango pequena' }).click();
  assert.equal(await p.locator('#sacola-contador').isVisible(), false);
  assert.equal(await contador(p), '0');
  assert.equal(await subtotal(p), 'R$ 0,00');
  assert.equal(await p.locator('#ir-para-revisao').isVisible(), false);
  assert.ok(await p.getByText('Sua sacola está vazia').isVisible());
  await p.locator('#sacola-desfazer').click();
  assert.equal(await subtotal(p), 'R$ 35,00', 'desfazer devolve o último item');
  await p.locator('#sacola-esvaziar').click();
  assert.ok(await p.getByText('Sua sacola está vazia').isVisible());
  await p.locator('#sacola-escolher').click();
  await p.waitForFunction(() => !document.querySelector('#sacola').open && document.activeElement.id === 'cardapio-titulo');
  await fechar(p);
});

await teste('3. mesmo sabor em dois tamanhos, junção e vitrine independente', async () => {
  const p = await abrir();
  const carne = cartao(p, 'carne-seca');
  await adicionar(carne);
  await tamanho(carne, 'G');
  await adicionar(carne);
  await abrirSacola(p);
  assert.equal(await p.locator('.item').count(), 2);
  assert.equal(await subtotal(p), 'R$ 85,50');
  await item(p, 'carne-seca|P').locator('select').selectOption('G');
  assert.equal(await p.locator('.item').count(), 1);
  assert.equal(await p.locator('.quantidade-campo').inputValue(), '2');
  assert.equal(await subtotal(p), 'R$ 101,00');
  assert.match(await p.locator('#sacola-recado').textContent(), /Juntamos/);
  await fecharSacola(p);
  await tamanho(carne, 'M');
  assert.equal(await contador(p), '2');
  assert.equal(await subtotal(p), 'R$ 101,00');
  await adicionar(carne);
  assert.equal(await subtotal(p), 'R$ 141,00');
  await fechar(p);
});

await teste('4. só o campo G muda: 5000 em todos os lugares', async () => {
  const config = structuredClone(original);
  config.precosEmCentavos.G = 5000;
  const p = await abrir({ config });
  for (const produto of config.catalogo) {
    await tamanho(cartao(p, produto.id), 'G');
    assert.equal(limpo(await cartao(p, produto.id).locator('.adicionar-preco').textContent()), 'R$ 50,00');
  }
  await adicionar(cartao(p, 'camarao'));
  await tamanho(cartao(p, 'calabresa'), 'M');
  await adicionar(cartao(p, 'calabresa'));
  await adicionar(cartao(p, 'calabresa'));
  await abrirSacola(p);
  assert.equal(await subtotal(p), 'R$ 130,00');
  await p.locator('#ir-para-revisao').click();
  assert.ok(!limpo(await p.locator('body').textContent()).includes('50,50'), 'nenhum preço antigo na página');
  await fechar(p);
});

await teste('5. canais: vazios, um só, todos, inválidos e demonstração', async () => {
  const ligado = structuredClone(original);
  Object.assign(ligado, { modoDemonstracao: false, whatsapp: '+55 (11) 91234-5678' });
  ligado.canaisRevisados.whatsapp = true;
  let p = await abrir({ config: { ...structuredClone(original), modoDemonstracao: false } });
  assert.equal(await p.locator('#canais a, #canais button').count(), 0, 'sem destino, sem botão');
  assert.equal(await p.locator('meta[name=robots]').count(), 1);
  await adicionar(cartao(p, 'camarao'));
  await abrirSacola(p);
  assert.equal(await textoDe(p.locator('#ir-para-revisao')), 'Revisar e copiar o resumo');
  await p.locator('#ir-para-revisao').click();
  assert.equal(await p.locator('#abrir-conversa').isVisible(), false);
  await fechar(p);

  p = await abrir({ config: ligado });
  assert.deepEqual(await p.locator('#canais h3').allTextContents(), ['WhatsApp']);
  const saudacao = p.getByRole('link', { name: /Falar com a pizzaria/ });
  assert.equal(await saudacao.getAttribute('rel'), 'noopener noreferrer');
  assert.ok(!decodeURIComponent(await saudacao.getAttribute('href')).includes('×'));
  await tamanho(cartao(p, 'camarao'), 'M');
  await adicionar(cartao(p, 'camarao'));
  await adicionar(cartao(p, 'frango-requeijao'));
  await abrirSacola(p);
  await p.locator('#ir-para-revisao').click();
  const link = new URL(await p.locator('#abrir-conversa').getAttribute('href'));
  assert.equal(link.origin + link.pathname, 'https://wa.me/5511912345678');
  assert.equal(link.searchParams.get('text'), await p.locator('#mensagem-pronta').textContent());
  for (const trecho of ['Camarão — Média', 'requeijão', '\n\n']) assert.ok(link.searchParams.get('text').includes(trecho));
  assert.equal(await p.locator('a[href=""], a:not([href]):visible').count(), 0);
  await fechar(p);

  const todos = structuredClone(ligado);
  Object.assign(todos, { urlIFood: 'https://www.ifood.com.br/delivery/sao-paulo-sp/teste-centro/0a1b2c3d-1111-2222-3333-444455556666?utm=x', urlGoogleMaps: 'https://maps.google.com/?cid=1', endereco: 'Rua de teste, 10', condicoesDeEntrega: 'Taxa combinada na conversa' });
  todos.canaisRevisados = { whatsapp: true, ifood: true, googleMaps: true };
  p = await abrir({ config: todos });
  assert.deepEqual(await p.locator('#canais h3').allTextContents(), ['WhatsApp', 'iFood', 'Localização']);
  assert.equal(await p.getByRole('link', { name: /Pedir pelo iFood/ }).getAttribute('href'), todos.urlIFood.split('?')[0]);
  assert.equal(await p.getByRole('link', { name: /Abrir no Google Maps/ }).getAttribute('href'), 'https://maps.google.com/?cid=1');
  await adicionar(cartao(p, 'calabresa'));
  await abrirSacola(p);
  assert.ok(await p.locator('#sacola-condicoes').getByText('Taxa combinada na conversa').isVisible(), 'condição aparece na decisão');
  await fechar(p);

  const ruins = structuredClone(todos);
  Object.assign(ruins, { whatsapp: '11 9123', urlIFood: 'https://ifood.com.br.golpe.com/delivery/a/b', urlGoogleMaps: 'javascript:alert(1)', endereco: '' });
  p = await abrir({ config: ruins });
  assert.equal(await p.locator('#canais a').count(), 0);
  await adicionar(cartao(p, 'calabresa'));
  assert.equal(await contador(p), '1', 'link ruim não impede escolher');
  await fechar(p);

  p = await abrir({ url: `${base}?whatsapp=5511999999999&nome=Golpe&precos=1` });
  assert.equal(await textoDe(p.locator('.topo .marca-nome')), 'Disco Quente');
  for (const [botao, titulo] of [['Falar com a pizzaria', /WhatsApp ainda não foi conectado/], ['Pedir pelo iFood', /loja do iFood ainda não foi conectada/], ['Abrir no Google Maps', /endereço da pizzaria ainda não foi cadastrado/]]) {
    await p.getByRole('button', { name: botao }).click();
    assert.match(await p.locator('#canal-titulo').textContent(), titulo);
    await p.locator('#canal').getByRole('button', { name: 'Entendi' }).click();
    await p.waitForFunction(() => !document.querySelector('#canal').open);
    assert.equal(await textoDe(p.locator(':focus')), botao, 'foco volta para o botão');
  }
  assert.equal(await p.locator('a[href^="http"]').count(), 0, 'nenhum link externo na demonstração');
  await fechar(p);
});

await teste('5b. copiar: sucesso confirmado e recusa com cópia manual', async () => {
  const p = await abrir({ antes: (pg) => pg.addInitScript(() => {
    window.copiado = null;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => (window.negar ? Promise.reject(new Error('negado')) : Promise.resolve(void (window.copiado = t))) } });
  }) });
  await adicionar(cartao(p, 'frango-requeijao'));
  await abrirSacola(p);
  await p.locator('#ir-para-revisao').click();
  await p.locator('#copiar-resumo').click();
  assert.equal(await p.locator('#copiado').textContent(), 'Resumo copiado');
  assert.ok((await p.evaluate(() => window.copiado)).includes('Frango com requeijão — Pequena\nR$ 35,00 cada'));
  await p.evaluate(() => { window.negar = true; });
  await p.locator('#copiar-resumo').click();
  assert.notEqual(await p.locator('#copiado').textContent(), 'Resumo copiado');
  assert.ok(await p.locator('#copia-texto').isVisible());
  assert.equal(await p.evaluate(() => { const c = document.querySelector('#copia-texto'); return c.value.slice(c.selectionStart, c.selectionEnd); }), await p.locator('#mensagem-pronta').textContent());
  await fechar(p);
});

await teste('6. trocas rápidas, imagem lenta, falha de imagem e um clique por pizza', async () => {
  let p = await abrir({ antes: (pg) => pg.route('**/imagens/*.webp', async (rota) => { await new Promise((r) => setTimeout(r, 500 + Math.random() * 600)); await rota.continue().catch(() => {}); }) });
  const proximo = p.getByRole('button', { name: 'Próximo sabor' });
  for (let i = 0; i < 7; i += 1) await proximo.click();
  // Calabresa é o 2º; sete passos adiante é o 4º: Camarão.
  await tamanho(p.locator('#destaque-texto'), 'G');
  await adicionar(p.locator('#destaque-texto'));
  assert.equal(await p.locator('#destaque-nome').textContent(), 'Camarão');
  await p.waitForTimeout(2200);
  const vivos = p.locator('.palco-pratos .prato');
  assert.equal(await vivos.count(), 1, 'só um prato no palco');
  assert.equal(await vivos.getAttribute('data-sabor'), 'camarao');
  assert.equal(await p.locator('.palco-capa .capa').count(), 1);
  assert.equal(await contador(p), '1');
  assert.equal(limpo(await p.locator('#barra-total').textContent()), 'R$ 50,50');
  await p.getByRole('button', { name: 'Sabor anterior' }).click();
  await p.getByRole('button', { name: 'Sabor anterior' }).click();
  await p.waitForTimeout(600);
  assert.equal(await p.locator('#destaque-nome').textContent(), 'Calabresa');
  await tamanho(p.locator('#destaque-texto'), 'G');
  await proximo.click();
  await p.getByRole('button', { name: 'Sabor anterior' }).click();
  assert.equal(await p.locator('#destaque-texto input:checked').getAttribute('value'), 'G', 'tamanho lembrado por sabor');
  await fechar(p);

  p = await abrir({ antes: (pg) => pg.route('**/imagens/*.webp', (r) => r.abort()) });
  await p.waitForTimeout(500);
  const desenho = p.locator('#palco .pizza-ilustrada');
  assert.equal(await desenho.getAttribute('role'), 'img');
  assert.match(await desenho.getAttribute('aria-label'), /calabresa/i);
  assert.equal(await p.locator('#palco img').count(), 0);
  await adicionar(cartao(p, 'camarao'));
  assert.equal(await contador(p), '1');
  await p.locator('#destaque-texto .adicionar').dblclick();
  assert.equal(await contador(p), '3', 'dois toques são duas pizzas, um toque é uma');
  await fechar(p);
});

await teste('6b. menos movimento e uso só por teclado', async () => {
  const p = await abrir({ reduzido: true });
  await p.getByRole('button', { name: 'Próximo sabor' }).click();
  assert.equal(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0);
  assert.equal(await p.locator('.palco-pratos .prato').count(), 1);
  await p.reload();
  await p.waitForSelector('body.pronto');
  await p.keyboard.press('Tab');
  assert.equal(await textoDe(p.locator(':focus')), 'Pular para o cardápio');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.activeElement.id === 'cardapio-titulo');
  for (let i = 0; i < 12 && !(await p.evaluate(() => document.activeElement.name === 'tamanho-frango-requeijao')); i += 1) await p.keyboard.press('Tab');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Tab');
  assert.match(limpo(await p.locator(':focus').textContent()), /Adicionar à sacola · R\$ 40,00, Frango com requeijão média/);
  await p.keyboard.press('Enter');
  assert.equal(await contador(p), '1');
  await p.locator('#abrir-sacola').focus();
  await p.keyboard.press('Enter');
  for (let i = 0; i < 25; i += 1) {
    await p.keyboard.press('Tab');
    assert.ok(await p.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('#sacola'))), 'foco fica no painel');
  }
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#sacola').open);
  assert.equal(await p.evaluate(() => document.activeElement.id), 'abrir-sacola');
  await fechar(p);
});

await teste('6c. quantidade digitada: inválida é recusada, grande é calculada', async () => {
  const p = await abrir();
  await adicionar(cartao(p, 'calabresa'));
  await abrirSacola(p);
  const campo = p.locator('.quantidade-campo');
  for (const ruim of ['0', '-3', '1,5', 'abc', '', '99999999999999999999']) {
    await campo.fill(ruim);
    await campo.press('Enter');
    assert.equal(await campo.inputValue(), '1', `"${ruim}" volta para 1`);
    assert.equal(await subtotal(p), 'R$ 35,00');
  }
  await campo.fill('24');
  await campo.press('Enter');
  assert.equal(await subtotal(p), 'R$ 840,00');
  await fechar(p);
});

// Devolve o primeiro texto cortado ou a rolagem horizontal, ou '' quando está tudo certo.
const CORTES = `(() => {
  const largo = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (largo > 1) return 'rolagem horizontal de ' + largo + 'px';
  for (const no of document.querySelectorAll('.destaque-nome, .sabor-nome, .adicionar, .tamanho-preco, .tamanho-nome, .titulo, .lado-titulo, .etiqueta, .faixa-nome, .marca-nome')) {
    const r = no.getBoundingClientRect();
    if (r.width && (r.left < -1 || r.right > innerWidth + 1)) return no.className + ' sai da tela';
    if (no.scrollWidth > no.clientWidth + 2 && getComputedStyle(no).display !== 'inline') return no.className + ' "' + no.textContent.slice(0, 30) + '" cortado: ' + no.scrollWidth + ' > ' + no.clientWidth;
  }
  return '';
})()`;

await teste('7a. fonte do navegador em 150% e 200%, de 320 a 1440', async () => {
  for (const tamanhoDaFonte of [24, 32]) {
    const outro = await chromium.launch({ args: [`--blink-settings=defaultFontSize=${tamanhoDaFonte}`] });
    try {
      for (const largura of [320, 390, 768, 1024, 1440]) {
        const p = await outro.newPage({ viewport: { width: largura, height: 800 } });
        await p.goto(base);
        await p.waitForSelector('body.pronto');
        assert.equal(await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)), tamanhoDaFonte);
        for (let i = 0; i < 5; i += 1) {
          assert.equal(await p.evaluate(CORTES), '', `${largura}px, fonte de ${tamanhoDaFonte}px`);
          await p.locator('.destaque-topo .botao-icone').last().click();
          await p.waitForTimeout(60);
        }
        await p.close();
      }
    } finally { await outro.close(); }
  }
});

await teste('7. larguras de 320 a 1440 e paisagem', async () => {
  for (const [largura, altura] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1024, 768], [1440, 900]]) {
    const p = await abrir({ largura, altura, toque: largura < 900 });
    await tamanho(cartao(p, 'chocolate-morango'), 'M');
    await adicionar(cartao(p, 'chocolate-morango'));
    for (let i = 0; i < 5; i += 1) {
      assert.equal(await p.evaluate(CORTES), '', `${largura}px`);
      await p.locator('.destaque-topo .botao-icone').last().click();
      await p.waitForTimeout(60);
    }
    await p.evaluate(() => { scrollTo({ top: 1e6, behavior: 'instant' }); });
    await p.waitForTimeout(100);
    const barra = p.locator('#barra-sacola');
    if (await barra.isVisible()) {
      const topo = (await barra.boundingBox()).y;
      const ultima = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.rodape a, .rodape p')].map((n) => n.getBoundingClientRect().bottom)));
      assert.ok(ultima <= topo, `última linha (${ultima}) acima da barra (${topo}) em ${largura}px`);
    } else assert.ok(largura >= 900);
    await fechar(p);
  }
});

await teste('7c. nada se desloca no carregamento, link direto para a seção e aviso sem JavaScript', async () => {
  for (const [largura, altura] of [[1440, 900], [768, 1024], [390, 844]]) {
    const p = await abrir({ largura, altura, antes: (pagina) => pagina.addInitScript(() => { window.saltos = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.saltos += e.value; })).observe({ type: 'layout-shift', buffered: true }); }) });
    await p.waitForTimeout(1200);
    const saltos = await p.evaluate(() => window.saltos);
    assert.ok(saltos < 0.02, `deslocamento de ${saltos} em ${largura}px`);
    await fechar(p);
  }
  const p = await abrir({ url: `${base}#historia` });
  await p.waitForTimeout(900);
  const topo = await p.locator('#historia').evaluate((n) => n.getBoundingClientRect().top);
  assert.ok(topo > -5 && topo < 200, `a seção do link abre no topo (${topo})`);
  await fechar(p);
  const contexto = await navegador.newContext({ javaScriptEnabled: false });
  const q = await contexto.newPage();
  await q.goto(base);
  const aviso = await q.locator('noscript .falha').boundingBox({ timeout: 4000 });
  assert.ok(aviso && aviso.y < 400, 'o aviso aparece na primeira tela');
  await contexto.close();
});

await teste('7b. em 390 × 844 o preço e a ação cabem na primeira tela, sem pular de lugar', async () => {
  const p = await abrir({ largura: 390, altura: 844, toque: true });
  const alturas = [];
  for (let i = 0; i < 5; i += 1) {
    const caixa = await p.locator('#destaque-texto .adicionar').boundingBox();
    alturas.push(Math.round(caixa.y));
    assert.ok(caixa.y + caixa.height <= 844);
    await p.getByRole('button', { name: 'Próximo sabor' }).click();
    await p.waitForTimeout(500);
  }
  assert.ok(Math.max(...alturas) - Math.min(...alturas) <= 1, `botão parado ao trocar: ${alturas}`);
  await fechar(p);
});

await teste('8. documentos, menu móvel, botão Voltar e sacola preservada', async () => {
  const p = await abrir({ largura: 390, altura: 844, toque: true });
  await adicionar(cartao(p, 'calabresa'));
  for (const [texto, titulo, trecho] of [['Política de Privacidade', 'Política de Privacidade', 'na memória desta visita'], ['Termos de Uso', 'Termos de Uso', 'A sacola é um rascunho'], ['Cookies e armazenamento', 'Cookies e armazenamento', 'localStorage']]) {
    const link = p.locator('.rodape').getByRole('link', { name: texto });
    await link.click();
    assert.equal(await p.locator('#documento-titulo').textContent(), titulo);
    assert.ok((await p.locator('#documento-corpo').textContent()).includes(trecho));
    assert.ok(await p.locator('.documento-modelo').isVisible());
    if (texto === 'Termos de Uso') await p.goBack(); else await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('#documento').open);
    assert.equal(await textoDe(p.locator(':focus')), texto, 'foco volta para o link');
    assert.equal(await contador(p), '1', 'sacola preservada');
  }
  const menu = p.locator('#abrir-menu');
  await menu.click();
  assert.ok(await p.locator('#navegacao').isVisible());
  await p.locator('#navegacao').getByRole('link', { name: 'Nossa história' }).click();
  assert.equal(await p.locator('#navegacao').isVisible(), false);
  await p.waitForTimeout(900);
  const topo = await p.locator('#historia').evaluate((n) => n.getBoundingClientRect().top);
  assert.ok(topo >= 0 && topo < 120, `história abaixo do cabeçalho (${topo})`);
  await menu.click();
  await p.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  await menu.click();
  await p.mouse.click(200, 700);
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  await p.locator('#barra-sacola').click();
  await p.waitForTimeout(300);
  await p.goBack();
  await p.waitForFunction(() => !document.querySelector('#sacola').open);
  assert.equal(await contador(p), '1');
  const quebrados = await p.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter((a) => !a.dataset.documento && !document.getElementById(a.hash.slice(1))).map((a) => a.outerHTML));
  assert.deepEqual(quebrados, []);
  await fechar(p);
  const direto = await abrir({ url: `${base}#termos` });
  assert.equal(await direto.locator('#documento-titulo').textContent(), 'Termos de Uso');
  await fechar(direto);
});

await teste('9. trocar o nome muda todas as citações da marca', async () => {
  const config = structuredClone(original);
  config.nome = 'Pizzaria da Praça';
  const p = await abrir({ config });
  assert.equal(await p.title(), 'Pizzaria da Praça · Pizzaria');
  assert.deepEqual(await p.locator('.marca-nome').allTextContents(), ['Pizzaria da Praça', 'Pizzaria da Praça']);
  await adicionar(cartao(p, 'calabresa'));
  await abrirSacola(p);
  await p.locator('#ir-para-revisao').click();
  assert.ok((await p.locator('#mensagem-pronta').textContent()).startsWith('Olá, Pizzaria da Praça!'));
  await fecharSacola(p);
  for (const doc of ['privacidade', 'termos']) {
    await p.locator(`[data-documento=${doc}]`).click();
    assert.ok((await p.locator('#documento-corpo').textContent()).includes('Pizzaria da Praça'));
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('#documento').open);
  }
  assert.ok(!(await p.locator('body').textContent()).includes('Disco Quente'));
  assert.match(await p.locator('meta[name=description]').getAttribute('content'), /Pizzaria da Praça/);
  await fechar(p);
});

await teste('9b. editor: preço, foto, exportar, reimportar e arquivo único', async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'editor-'));
  const contexto = await navegador.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const p = await contexto.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(new URL('editor/editor.html', raiz).href);
  const campo = (rotulo) => p.getByLabel(rotulo, { exact: true });
  const baixar = async (tipo) => { const [d] = await Promise.all([p.waitForEvent('download'), p.locator(`[data-baixar=${tipo}]`).click()]); const destino = join(pasta, d.suggestedFilename()); await d.saveAs(destino); return destino; };

  await campo('Grande (R$)').fill('50,505');
  assert.ok(await p.getByText('Use no máximo duas casas depois da vírgula.').first().isVisible());
  assert.ok(await p.locator('[data-baixar=dados]').isDisabled());
  await campo('Grande (R$)').fill('5.050,00');
  await campo('Nome da pizzaria').fill('Pizzaria da Praça <b>&');
  await campo('Grande (R$)').fill('54,90');
  await campo('WhatsApp').fill('11 91234-5678');
  assert.ok(await p.getByText(/Comece com 55 e o DDD/).isVisible());
  await campo('WhatsApp').fill('55 11 91234-5678');
  await p.getByLabel('Conferi: este número é da pizzaria').check();
  await p.getByLabel(/Modo de demonstração ligado/).uncheck();
  await p.locator('details.sabor summary', { hasText: 'Camarão' }).click();
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#00f'; x.fillRect(0, 0, 1600, 1200); x.fillStyle = '#f00'; x.beginPath(); x.arc(800, 600, 590, 0, 7); x.fill(); return c.toDataURL('image/png').split(',')[1]; });
  await p.locator('#foto-catalogo-3-foto').setInputFiles({ name: 'camarao.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForTimeout(1200);

  const quadro = p.frameLocator('#previa');
  await quadro.locator('body.pronto').waitFor();
  assert.equal(await quadro.locator('.topo .marca-nome').textContent(), 'Pizzaria da Praça <b>&');
  assert.equal(limpo(await quadro.locator('#sabor-camarao .tamanho:has([value=G]) .tamanho-preco').textContent()), 'R$ 54,90');
  await quadro.locator('#sabor-camarao .adicionar').click();
  await quadro.locator('#abrir-sacola').click();
  assert.equal(limpo(await quadro.locator('#sacola-subtotal').textContent()), 'R$ 35,00', 'a prévia funciona dentro do editor');

  const json = await baixar('dados');
  const dados = JSON.parse(await readFile(json, 'utf8'));
  assert.equal(dados.precosEmCentavos.G, 5490);
  assert.equal(dados.whatsapp, '55 11 91234-5678');
  assert.match(dados.catalogo[3].foto.grande, /^imagens\/camarao-\d+-1080\.webp$/);
  const zip = await readFile(await baixar('pacote'));
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  for (const nome of ['index.html', 'dados/restaurante.json', dados.catalogo[3].foto.media]) assert.ok(zip.includes(nome));
  assert.ok(zip.includes('_headers') && zip.includes('X-Content-Type-Options'), 'as proteções vão no pacote');
  assert.ok(!zip.includes('noindex'), 'fora da demonstração, nada no pacote esconde o site dos buscadores');
  await writeFile(join(pasta, 'pacote.zip'), zip);
  const unico = await baixar('pagina');

  const q = await contexto.newPage();
  q.on('pageerror', (e) => erros.push(e.message));
  q.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await q.goto(pathToFileURL(unico).href);
  await q.waitForSelector('body.pronto');
  assert.equal(await q.locator('meta[name=robots]').count(), 0, 'fora da demonstração sai o noindex');
  assert.equal(await q.locator('meta[http-equiv="Content-Security-Policy"]').count(), 1);
  assert.match(await q.getByRole('link', { name: /Falar com a pizzaria/ }).getAttribute('href'), /^https:\/\/wa\.me\/5511912345678\?text=/);
  const proporcao = await q.locator('#sabor-camarao .prato img').evaluate(async (i) => { i.loading = 'eager'; await i.decode(); return [i.naturalWidth === i.naturalHeight, getComputedStyle(i).objectFit]; });
  assert.deepEqual(proporcao, [true, 'cover'], 'foto quadrada, sem esticar');

  await p.locator('#cancelar').click();
  assert.equal(await campo('Nome da pizzaria').inputValue(), 'Disco Quente');
  await p.locator('#importar').setInputFiles(json);
  await p.waitForFunction(() => document.querySelector('#campo-nome').value.startsWith('Pizzaria da Praça'));
  assert.equal(await campo('Grande (R$)').inputValue(), '54,90');
  const volta = JSON.parse(await readFile(await baixar('dados'), 'utf8'));
  assert.deepEqual(volta, dados, 'exportar e reimportar dá no mesmo');
  await p.locator('#importar').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nome":"x"}') });
  await p.waitForSelector('.recado.ruim');
  assert.equal(await campo('Grande (R$)').inputValue(), '54,90', 'arquivo ruim não apaga nada');
  assert.deepEqual(erros, []);
  await contexto.close();
});

await teste('cliente final: Chocolate com morango média e Calabresa grande no celular', async () => {
  const p = await abrir({ largura: 390, altura: 844, toque: true });
  await p.getByRole('link', { name: /Ver os 5 sabores/ }).tap();
  await p.waitForTimeout(700);
  await p.locator('#atalhos').getByRole('link', { name: /Doces/ }).tap();
  await p.waitForTimeout(700);
  await cartao(p, 'chocolate-morango').getByRole('radio', { name: /Média/ }).tap();
  await cartao(p, 'chocolate-morango').getByRole('button', { name: /Adicionar/ }).tap();
  await cartao(p, 'calabresa').getByRole('radio', { name: /Grande/ }).tap();
  await cartao(p, 'calabresa').getByRole('button', { name: /Adicionar/ }).tap();
  assert.equal(await p.locator('#barra-quantas').textContent(), '2 pizzas');
  assert.equal(limpo(await p.locator('#barra-total').textContent()), 'R$ 90,50');
  await fechar(p);
});

await teste('nada gravado no navegador e configuração quebrada tem explicação', async () => {
  const p = await abrir();
  await adicionar(cartao(p, 'calabresa'));
  assert.deepEqual(await p.evaluate(async () => [localStorage.length, sessionStorage.length, document.cookie, (await indexedDB.databases()).length]), [0, 0, '', 0]);
  await p.reload();
  await p.waitForSelector('body.pronto');
  assert.equal(await contador(p), '0', 'recarregar começa vazia');
  await fechar(p);
  const semG = structuredClone(original);
  semG.precosEmCentavos.G = null;
  const q = await abrir({ config: semG });
  assert.ok(await cartao(q, 'calabresa').locator('[value=G]').isDisabled());
  assert.ok(!(await q.locator('body').textContent()).replace(/\u00a0/g, ' ').includes('R$ 0,00 '));
  await fechar(q);
  const contexto = await navegador.newContext();
  const r = await contexto.newPage();
  await r.route('**/restaurante.json', (rota) => rota.fulfill({ status: 500, body: '' }));
  await r.goto(base);
  await r.getByText('Não conseguimos carregar o cardápio agora.').waitFor();
  await contexto.close();
});

await navegador.close();
site.close();
const falhas = resultados.filter(([, ok]) => !ok).length;
console.log(`\n${resultados.length - falhas} de ${resultados.length} roteiros passaram.`);
process.exit(falhas ? 1 : 0);
