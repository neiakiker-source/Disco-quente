import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatarPrecoTexto, lerPreco, precoParaCampo } from '../site/js/nucleo/moeda.js';
import { menorPreco, precoDe, produtoPorId } from '../site/js/nucleo/catalogo.js';
import { adicionar, contarPizzas, definirQuantidade, lerQuantidade, removerLinha, subtotal, trocarTamanho, valorDaLinha } from '../site/js/nucleo/sacola.js';
import { mensagemDoPedido, mensagemDeSaudacao } from '../site/js/nucleo/mensagem.js';
import { canais, linkDoWhatsApp, validarIFood, validarMaps, validarWhatsApp } from '../site/js/nucleo/destinos.js';
import { IDS_DO_CATALOGO, caminhoDeFotoValido, pendencias, validarConfiguracao } from '../site/js/nucleo/configuracao.js';

const original = JSON.parse(readFileSync(new URL('../site/dados/restaurante.json', import.meta.url), 'utf8'));
const copia = () => structuredClone(original);
const T = ['P', 'M', 'G'];
const montar = (config, itens) => itens.reduce((linhas, [p, t, q = 1]) => {
  const r = adicionar(config, linhas, p, t, q);
  assert.ok(r.ok, r.erro);
  return r.linhas;
}, []);

test('configuração inicial é válida e segue o briefing', () => {
  assert.deepEqual(validarConfiguracao(original), { erros: [], avisos: [] });
  assert.deepEqual(original.precosEmCentavos, { P: 3500, M: 4000, G: 5050 });
  assert.deepEqual(original.catalogo.map((p) => p.id), IDS_DO_CATALOGO);
  assert.equal(original.saborInicial, 'calabresa');
  assert.equal(original.modoDemonstracao, true);
  assert.equal(pendencias(original).length, 14);
});

test('1. matriz completa de preços', () => {
  const esperado = { P: 'R$ 35,00', M: 'R$ 40,00', G: 'R$ 50,50' };
  for (const produto of original.catalogo) {
    for (const t of T) {
      const linhas = montar(original, [[produto.id, t]]);
      assert.equal(formatarPrecoTexto(precoDe(original, t)), esperado[t]);
      assert.equal(formatarPrecoTexto(valorDaLinha(original, linhas[0])), esperado[t]);
      assert.ok(mensagemDoPedido(original, linhas).includes(`${esperado[t]} cada · ${esperado[t]}`));
    }
    assert.equal(subtotal(original, montar(original, T.map((t) => [produto.id, t]))), 12550);
    assert.equal(menorPreco(original, produto), 3500);
  }
  const tudo = montar(original, original.catalogo.flatMap((p) => T.map((t) => [p.id, t])));
  assert.equal(tudo.length, 15);
  assert.equal(contarPizzas(tudo), 15);
  assert.equal(formatarPrecoTexto(subtotal(original, tudo)), 'R$ 627,50');
});

test('2. alteração do pedido', () => {
  let l = montar(original, [['calabresa', 'M'], ['calabresa', 'M'], ['chocolate-morango', 'G']]);
  assert.equal(l.length, 2);
  assert.equal(contarPizzas(l), 3);
  assert.equal(subtotal(original, l), 13050);
  l = definirQuantidade(original, l, 'calabresa|M', 1).linhas;
  assert.equal(subtotal(original, l), 9050);
  l = trocarTamanho(original, l, 'chocolate-morango|G', 'P').linhas;
  assert.equal(subtotal(original, l), 7500);
  l = removerLinha(l, 'calabresa|M');
  assert.equal(subtotal(original, l), 3500);
  l = removerLinha(l, 'chocolate-morango|P');
  assert.deepEqual([l.length, contarPizzas(l), subtotal(original, l), mensagemDoPedido(original, l)], [0, 0, 0, '']);
});

test('3. mesmo sabor em tamanhos diferentes junta ao igualar', () => {
  const l = montar(original, [['carne-seca', 'P'], ['carne-seca', 'G']]);
  assert.equal(l.length, 2);
  assert.equal(subtotal(original, l), 8550);
  const r = trocarTamanho(original, l, 'carne-seca|P', 'G');
  assert.equal(r.juntou, true);
  assert.deepEqual(r.linhas, [{ produto: 'carne-seca', tamanho: 'G', quantidade: 2 }]);
  assert.equal(subtotal(original, r.linhas), 10100);
  assert.equal(l.length, 2, 'a lista original não pode ser alterada');
});

test('4. mudar só o campo G atualiza tudo', () => {
  const c = copia();
  c.precosEmCentavos.G = 5000;
  for (const p of c.catalogo) assert.equal(formatarPrecoTexto(valorDaLinha(c, montar(c, [[p.id, 'G']])[0])), 'R$ 50,00');
  const l = montar(c, [['calabresa', 'M', 2], ['chocolate-morango', 'G']]);
  assert.equal(subtotal(c, l), 13000);
  assert.ok(!mensagemDoPedido(c, l).includes('50,50'));
});

test('mensagem do WhatsApp igual ao exemplo do briefing', () => {
  const l = montar(original, [['calabresa', 'M', 2], ['chocolate-morango', 'G']]);
  assert.equal(mensagemDoPedido(original, l), `Olá, Disco Quente! Gostaria de fazer este pedido.

2 × Calabresa — Média
R$ 40,00 cada · R$ 80,00

1 × Chocolate com morango — Grande
R$ 50,50 cada · R$ 50,50

Subtotal das pizzas — R$ 130,50

Podem confirmar a disponibilidade, as opções de entrega ou retirada, o prazo e o valor final?`);
  assert.ok(!mensagemDeSaudacao(original).includes('×'));
});

test('link do WhatsApp codifica uma única vez e preserva acentos', () => {
  const texto = mensagemDoPedido(original, montar(original, [['camarao', 'M'], ['frango-requeijao', 'G']]));
  const { url, cabe } = linkDoWhatsApp('5511912345678', texto);
  assert.equal(new URL(url).searchParams.get('text'), texto);
  assert.equal(new URL(url).hostname, 'wa.me');
  assert.ok(!url.includes('%25') && !url.includes('+') && url.includes('%0A') && cabe);
  for (const trecho of ['Camarão', 'requeijão', 'Média', '\n\n']) assert.ok(texto.includes(trecho));
  const tudo = montar(original, original.catalogo.flatMap((p) => T.map((t) => [p.id, t, 12])));
  assert.ok(linkDoWhatsApp('5511912345678', mensagemDoPedido(original, tudo)).cabe);
  assert.equal(linkDoWhatsApp('5511912345678', 'ã'.repeat(3000)).cabe, false);
});

test('quantidades e preços inválidos são recusados', () => {
  const l = montar(original, [['calabresa', 'P']]);
  for (const q of [0, -1, 1.5, NaN, Infinity, '2', null, undefined, Number.MAX_SAFE_INTEGER]) {
    const r = definirQuantidade(original, l, 'calabresa|P', q);
    assert.equal(r.ok, false);
    assert.equal(r.linhas, l);
  }
  for (const t of ['', ' ', '-2', '1,5', '1.5', '2e3', 'abc', '0', '99999999999999999999']) assert.equal(lerQuantidade(t), null);
  assert.equal(lerQuantidade(' 12 '), 12);
  assert.equal(adicionar(original, l, 'inexistente', 'P').ok, false);
  assert.equal(adicionar(original, l, 'calabresa', 'GG').ok, false);
  const c = copia();
  c.precosEmCentavos.G = 'cinquenta';
  assert.equal(precoDe(c, 'G'), null);
  assert.equal(adicionar(c, l, 'calabresa', 'G').ok, false);
  assert.equal(menorPreco(c, produtoPorId(c, 'calabresa')), 3500);
  assert.ok(validarConfiguracao(c).erros.some((e) => e.campo === 'precosEmCentavos.G'));
});

test('leitura de preço em reais é exata', () => {
  const certos = { '50,50': 5050, 'R$ 35,00': 3500, 40: 4000, '1.250,00': 125000, '50,5': 5050, '0,29': 29, '1234,56': 123456 };
  for (const [texto, centavos] of Object.entries(certos)) assert.deepEqual(lerPreco(texto), { ok: true, centavos });
  for (const texto of ['', '50,505', '50.50', '-5', 'abc', '5,0,0', '0', '0,00', '1.25,00']) assert.equal(lerPreco(texto).ok, false, texto);
  for (const c of [29, 3500, 5050, 125000]) assert.equal(lerPreco(precoParaCampo(c)).centavos, c);
});

test('5. WhatsApp: só número completo ou wa.me em https', () => {
  for (const v of ['55 11 91234-5678', '+55 (11) 91234-5678', '5511912345678', 'https://wa.me/5511912345678', 'https://wa.me/5511912345678?text=oi&utm_source=x', 'https://wa.me/5511912345678/']) {
    assert.deepEqual(validarWhatsApp(v), { ok: true, numero: '5511912345678' }, v);
  }
  assert.equal(validarWhatsApp('+351 912 345 678').numero, '351912345678');
  for (const v of ['11 91234-5678', '12987654321', '55 11 1234', '55 20 91234-5678', 'ligue 5511912345678', 'http://wa.me/5511912345678', 'https://wa.me.golpe.com/5511912345678',
    'https://golpe.com/wa.me/5511912345678', 'https://wa.me@golpe.com/5511912345678', 'https://u:s@wa.me/5511912345678', 'https://wa.me:8443/5511912345678', 'https://wa.me/message/ABC123',
    'https://wa.me/', 'javascript:alert(5511912345678)', 'data:text/html,5511912345678']) {
    assert.equal(validarWhatsApp(v).ok, false, v);
  }
  assert.equal(validarWhatsApp('').vazio, true);
});

test('5. iFood: só a página de uma loja', () => {
  const loja = 'https://www.ifood.com.br/delivery/sao-paulo-sp/minha-pizzaria-centro/0a1b2c3d-1111-2222-3333-444455556666';
  assert.deepEqual(validarIFood(`${loja}?utm_source=insta#x`), { ok: true, url: loja });
  for (const v of ['https://www.ifood.com.br', 'https://www.ifood.com.br/', 'https://www.ifood.com.br/restaurantes', 'http://www.ifood.com.br/delivery/a/b', 'https://ifood.com.br.golpe.com/delivery/a/b',
    'https://meuifood.com.br/delivery/a/b', 'https://www.ifood.com.br:444/delivery/a/b', 'javascript:alert(1)', 'https://bit.ly/abc']) assert.equal(validarIFood(v).ok, false, v);
});

test('5. Maps: só com local definido', () => {
  for (const v of ['https://www.google.com/maps/place/Pizzaria+X/@-23.5,-46.6,17z/data=!3m1', 'https://maps.google.com/?cid=123456', 'https://maps.app.goo.gl/AbCdEf123456', 'https://www.google.com/maps/search/?api=1&query=Rua+A+10']) {
    assert.equal(validarMaps(v).ok, true, v);
  }
  assert.ok(validarMaps('https://maps.app.goo.gl/AbCdEf123456').aviso);
  assert.ok(!validarMaps('https://www.google.com/maps/place/X/?utm_source=a&entry=ttu').url.includes('utm'));
  for (const v of ['https://www.google.com/maps', 'https://www.google.com/maps/@-23.5,-46.6,17z', 'https://maps.google.com/', 'https://www.google.com/search?q=pizza', 'https://maps.google.com.golpe.com/?q=a',
    'http://maps.google.com/?q=a', 'https://golpe.com/maps/place/x']) assert.equal(validarMaps(v).ok, false, v);
});

test('5. canais: demonstração, isolado, todos e link quebrado', () => {
  const estados = (c) => Object.fromEntries(Object.entries(canais(c)).map(([k, v]) => [k, v.estado]));
  const c = copia();
  assert.deepEqual(estados(c), { whatsapp: 'demonstracao', ifood: 'demonstracao', googleMaps: 'demonstracao' });
  c.modoDemonstracao = false;
  assert.deepEqual(estados(c), { whatsapp: 'ausente', ifood: 'ausente', googleMaps: 'ausente' });
  c.whatsapp = '55 11 91234-5678';
  assert.equal(estados(c).whatsapp, 'ausente', 'sem revisão do proprietário não ativa');
  c.canaisRevisados.whatsapp = true;
  assert.deepEqual(estados(c), { whatsapp: 'ativo', ifood: 'ausente', googleMaps: 'ausente' });
  c.urlIFood = 'https://www.ifood.com.br/delivery/a-sp/b';
  c.urlGoogleMaps = 'https://maps.google.com/?cid=1';
  c.canaisRevisados = { whatsapp: true, ifood: true, googleMaps: true };
  assert.deepEqual(estados(c), { whatsapp: 'ativo', ifood: 'ativo', googleMaps: 'ativo' });
  c.mostrarLocalizacao = false;
  assert.equal(estados(c).googleMaps, 'oculto');
  c.urlIFood = 'javascript:alert(1)';
  assert.equal(estados(c).ifood, 'ausente');
  assert.equal(validarConfiguracao(c).erros.length, 0, 'link ruim não bloqueia o cardápio');
  assert.ok(validarConfiguracao(c).avisos.some((a) => a.campo === 'urlIFood'));
});

test('configurações quebradas são recusadas com explicação', () => {
  for (const ruim of [null, [], 'x', 3]) assert.equal(validarConfiguracao(ruim).erros.length, 1);
  const c = copia();
  c.catalogo[1].id = 'camarao';
  assert.ok(validarConfiguracao(c).erros.some((e) => e.campo === 'catalogo'));
  const d = copia();
  d.catalogo[0].foto.media = 'https://site.com/foto.webp';
  assert.ok(validarConfiguracao(d).erros.some((e) => e.campo === 'catalogo.0.foto'));
  for (const v of ['../x.webp', 'imagens/../x.webp', 'imagens/x.svg', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', '//x/y.webp']) assert.equal(caminhoDeFotoValido(v), false, v);
});
