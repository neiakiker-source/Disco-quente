import { s } from './dom.js';

// Desenhos próprios: a marca, o vinil, as capas e uma versão ilustrada de cada pizza.
// A pizza ilustrada ocupa o lugar da foto enquanto ela carrega ou se ela falhar.

const TINTA = '#211913';
const PAPEL = '#FFF6DF';
const TOMATE = '#B42519';
const MANTEIGA = '#FFDC70';
const PARDO = '#D6AC78';
const MANJERICAO = '#24503D';
const ROSA = '#F2C3AC';

// Sorteio repetível: o mesmo sabor sai sempre com o mesmo desenho.
function sorteio(semente) {
  let n = semente;
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

const f = (numero) => Number(numero.toFixed(1));

function contorno(raio, variacao, pontos, azar) {
  const p = Array.from({ length: pontos }, (_, i) => {
    const a = (i / pontos) * Math.PI * 2;
    const r = raio + (azar() - 0.5) * variacao;
    return [200 + Math.cos(a) * r, 200 + Math.sin(a) * r];
  });
  const meio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const inicio = meio(p[pontos - 1], p[0]);
  return `M${f(inicio[0])} ${f(inicio[1])}${p.map((q, i) => {
    const m = meio(q, p[(i + 1) % pontos]);
    return `Q${f(q[0])} ${f(q[1])} ${f(m[0])} ${f(m[1])}`;
  }).join('')}Z`;
}

function espalhar(quantos, distancia, raio, azar) {
  const pontos = [];
  for (let i = 0; i < quantos * 40 && pontos.length < quantos; i += 1) {
    const a = azar() * Math.PI * 2;
    const r = Math.sqrt(azar()) * raio;
    const p = [200 + Math.cos(a) * r, 200 + Math.sin(a) * r];
    if (pontos.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > distancia)) pontos.push(p);
  }
  return pontos;
}

const linha = (d, cor, largura, extra) => s('path', { d, fill: 'none', stroke: cor, 'stroke-width': largura, 'stroke-linecap': 'round', ...extra });

function fibras(quantas, cores, azar, tamanho = 26) {
  return espalhar(quantas, 9, 138, azar).map(([x, y]) => {
    const a = azar() * Math.PI;
    const t = tamanho * (0.6 + azar() * 0.8);
    const [dx, dy] = [Math.cos(a) * t, Math.sin(a) * t];
    const c = (azar() - 0.5) * 22;
    return linha(`M${f(x - dx / 2)} ${f(y - dy / 2)}q${f(dx / 2 + c)} ${f(dy / 2 - c)} ${f(dx)} ${f(dy)}`, cores[Math.floor(azar() * cores.length)], f(4 + azar() * 5));
  });
}

const ervas = (quantas, cor, azar) => espalhar(quantas, 12, 142, azar).map(([x, y]) => s('ellipse', {
  cx: f(x), cy: f(y), rx: f(2.4 + azar() * 2.4), ry: 1.8, fill: cor, transform: `rotate(${f(azar() * 180)} ${f(x)} ${f(y)})`,
}));

function morango(x, y, giro, escala) {
  return s('g', { transform: `translate(${f(x)} ${f(y)}) rotate(${f(giro)}) scale(${f(escala)})` },
    s('path', { d: 'M0 26C-16 14-22 0-19-10-15-20-5-20 0-15 5-20 15-20 19-10 22 0 16 14 0 26Z', fill: '#C4202A' }),
    s('path', { d: 'M0 17C-9 9-13 0-11-6-8-12-3-11 0-8 3-11 8-12 11-6 13 0 9 9 0 17Z', fill: '#EE7A70' }),
    s('path', { d: 'M0 9C-4 4-5 0-4-2-2-5 2-5 4-2 5 0 4 4 0 9Z', fill: '#FBDCD0' }),
    [[-14, -6], [14, -6], [-11, 7], [11, 7], [0, 21]].map(([a, b]) => s('circle', { cx: a, cy: b, r: 1.3, fill: '#FBD98A' })));
}

function camarao(x, y, giro, escala) {
  return s('g', { transform: `translate(${f(x)} ${f(y)}) rotate(${f(giro)}) scale(${f(escala)})` },
    linha('M-18 12C-26-6-12-24 6-21 20-18 24-4 17 7', '#C9583B', 17),
    linha('M-18 12C-26-6-12-24 6-21 20-18 24-4 17 7', '#F29B7B', 13),
    linha('M-19-5l9 3M-8-19l4 9M8-20l-2 9M20-9l-9 3', '#FCD3BF', 2.6),
    s('path', { d: 'M13 8l10 11-13 1z', fill: '#C9583B' }));
}

const COBERTURAS = {
  'frango-requeijao': (azar) => [
    fibras(110, ['#D8963C', '#B8752A', '#EFC277', '#F6D79B'], azar, 30),
    [-92, -44, 6, 54, 100].map((dy, i) => {
      const y = 200 + dy;
      const l = Math.sqrt(150 ** 2 - dy ** 2) - 14;
      const o = i % 2 ? 26 : -24;
      const d = `M${f(200 - l)} ${y}C${f(200 - l / 2)} ${y - o} ${f(200 - l / 4)} ${y + o} 200 ${y}S${f(200 + l / 2)} ${y - o} ${f(200 + l)} ${y + o / 3}`;
      return [linha(d, '#CDAE73', 19, { transform: 'translate(2 4)' }), linha(d, '#FFFBEF', 17)];
    }),
  ],
  calabresa: (azar) => [
    espalhar(17, 58, 132, azar).map(([x, y]) => {
      const r = 21 + azar() * 6;
      return s('g', null,
        s('circle', { cx: f(x + 2), cy: f(y + 3), r: f(r), fill: '#B9762A', opacity: 0.6 }),
        s('circle', { cx: f(x), cy: f(y), r: f(r), fill: '#7E2415' }),
        s('circle', { cx: f(x), cy: f(y), r: f(r - 3), fill: '#B63E22' }),
        Array.from({ length: 5 }, () => s('circle', { cx: f(x + (azar() - 0.5) * r), cy: f(y + (azar() - 0.5) * r), r: f(1.6 + azar() * 1.8), fill: '#E99A6B' })));
    }),
    espalhar(13, 46, 126, azar).map(([x, y]) => s('ellipse', {
      cx: f(x), cy: f(y), rx: f(19 + azar() * 10), ry: f(13 + azar() * 6), fill: 'none', stroke: '#FDF0CC', 'stroke-width': 3.6,
      'stroke-dasharray': `${f(60 + azar() * 30)} 22`, transform: `rotate(${f(azar() * 180)} ${f(x)} ${f(y)})`,
    })),
    ervas(46, '#4C5A24', azar),
  ],
  'carne-seca': (azar) => [
    fibras(100, ['#5E2C1A', '#7B3D22', '#4A2012', '#96532F'], azar, 32),
    espalhar(12, 48, 124, azar).map(([x, y]) => {
      const r = 19 + azar() * 9;
      return linha(`M${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}`, '#8E3A6E', 5, { transform: `rotate(${f(azar() * 360)} ${f(x)} ${f(y)})` });
    }),
    espalhar(20, 44, 130, azar).map(([x, y]) => s('g', { transform: `translate(${f(x)} ${f(y)}) rotate(${f(azar() * 90)})` },
      s('rect', { x: -11, y: -11, width: 22, height: 22, rx: 4, fill: '#C98832' }),
      s('rect', { x: -9, y: -9, width: 16, height: 16, rx: 3, fill: '#FBEBC0' }))),
    ervas(34, '#4E7A33', azar),
  ],
  camarao: (azar) => [
    espalhar(14, 62, 122, azar).map(([x, y]) => camarao(x, y, azar() * 360, 1 + azar() * 0.2)),
    espalhar(26, 22, 138, azar).map(([x, y]) => s('rect', { x: f(x), y: f(y), width: 5, height: 4, rx: 1.5, fill: '#FFF1C4', stroke: '#CF9440' })),
    ervas(54, '#3F7A35', azar),
  ],
  'chocolate-morango': (azar) => [
    s('path', { d: contorno(154, 14, 26, azar), fill: '#4B2415' }),
    Array.from({ length: 7 }, (_, i) => linha(`M${84 + i * 12} ${100 + i * 32}q60 ${i % 2 ? 26 : -22} ${190 - i * 12} ${i % 2 ? -6 : 10}`, '#6E3B24', 7)),
    espalhar(15, 58, 122, azar).map(([x, y]) => morango(x, y, azar() * 360, 1.05 + azar() * 0.3)),
    espalhar(26, 20, 134, azar).map(([x, y]) => linha(`M${f(x)} ${f(y)}q6 -7 13 -2`, '#8A5636', 3.6, { transform: `rotate(${f(azar() * 360)} ${f(x)} ${f(y)})` })),
  ],
};

export function pizzaIlustrada(id) {
  const azar = sorteio(id.length * 7919 + id.charCodeAt(1) * 31);
  const doce = id === 'chocolate-morango';
  return s('svg', { viewBox: '0 0 400 400', class: 'pizza-ilustrada', 'aria-hidden': 'true', focusable: 'false' },
    s('path', { d: contorno(193, 9, 34, azar), fill: '#B26A26' }),
    s('path', { d: contorno(184, 10, 34, azar), fill: '#E2A650' }),
    espalhar(400, 15, 186, azar).filter(([x, y]) => Math.hypot(x - 200, y - 200) > 166).slice(0, 26)
      .map(([x, y]) => s('circle', { cx: f(x), cy: f(y), r: f(3 + azar() * 6), fill: '#8D4F1E', opacity: 0.65 })),
    doce ? s('path', { d: contorno(162, 8, 30, azar), fill: '#F0C57A' }) : [
      s('path', { d: contorno(162, 9, 30, azar), fill: '#A9341C' }),
      s('path', { d: contorno(154, 16, 26, azar), fill: '#F4CF77' }),
      espalhar(16, 44, 136, azar).map(([x, y]) => s('ellipse', { cx: f(x), cy: f(y), rx: f(9 + azar() * 12), ry: f(7 + azar() * 8), fill: '#DE9C40', opacity: 0.7 })),
    ],
    (COBERTURAS[id] ?? COBERTURAS.calabresa)(azar));
}

const onda = (y, altura) => `M-20 ${y}c45 ${-altura} 75 ${-altura} 120 0s75 ${altura} 120 0 75 ${-altura} 120 0 75 ${altura} 120 0`;

// Uma capa por sabor. Poucas tintas, e formas tiradas do ingrediente principal.
const CAPAS = {
  'frango-requeijao': { fundo: MANJERICAO, texto: PAPEL, arte: () => [140, 214, 288, 362].map((y) => [linha(onda(y, 46), PAPEL, 30), linha(onda(y + 30, 46), MANTEIGA, 7)]) },
  calabresa: { fundo: MANTEIGA, texto: TINTA, arte: () => [[78, 210, 58], [196, 330, 46], [60, 352, 34], [330, 90, 60], [236, 178, 38], [352, 250, 44]].map(([x, y, r], i) => [
    s('circle', { cx: x, cy: y, r, fill: TOMATE }), s('circle', { cx: x + 14, cy: y + 10, r: r * 0.86, fill: 'none', stroke: i % 2 ? PAPEL : TINTA, 'stroke-width': 5 })]) },
  'carne-seca': { fundo: PARDO, texto: TINTA, arte: () => [
    Array.from({ length: 11 }, (_, i) => linha(`M${-30 + i * 44} 410c30-90 -40-150 10-290`, i % 3 ? TINTA : TOMATE, i % 3 ? 7 : 12)),
    [[70, 190], [150, 320], [40, 330], [300, 200], [340, 340]].map(([x, y], i) => s('rect', { x: x - 26, y: y - 26, width: 52, height: 52, rx: 5, fill: MANTEIGA, transform: `rotate(${i * 23 - 20} ${x} ${y})` }))] },
  camarao: { fundo: '#F7E2B4', texto: TINTA, arte: () => [
    [[86, 214, 0], [70, 342, 120], [200, 330, 40], [330, 220, 200], [330, 350, 300], [330, 80, 80]].map(([x, y, g]) => s('g', { transform: `rotate(${g} ${x} ${y})` },
      linha(`M${x - 34} ${y + 24}A40 40 0 1 1 ${x + 36} ${y + 18}`, TOMATE, 25), linha(`M${x - 34} ${y + 24}A40 40 0 1 1 ${x + 36} ${y + 18}`, ROSA, 9))),
    [[140, 160], [28, 272], [136, 276], [270, 290], [250, 140], [28, 150]].map(([x, y]) => s('circle', { cx: x, cy: y, r: 9, fill: MANJERICAO }))] },
  'chocolate-morango': { fundo: ROSA, texto: TINTA, arte: () => [
    s('path', { d: 'M0 250c70-50 130 30 200-10s120-40 200 0v160H0z', fill: '#5A2D1B' }),
    [[74, 206, -16], [180, 300, 24], [62, 340, 160], [320, 120, 12], [336, 300, -30]].map(([x, y, g]) => s('g', { transform: `translate(${x} ${y}) rotate(${g}) scale(2.1)` },
      s('path', { d: 'M0 26C-16 14-22 0-19-10-15-20-5-20 0-15 5-20 15-20 19-10 22 0 16 14 0 26Z', fill: TOMATE }),
      [[-9, -7], [9, -7], [0, 2], [-7, 9], [7, 9]].map(([a, b]) => s('circle', { cx: a, cy: b, r: 1.8, fill: PAPEL }))))] },
};

export function capaDoSabor(produto) {
  const capa = CAPAS[produto.id] ?? CAPAS.calabresa;
  return s('svg', { viewBox: '0 0 400 400', class: 'capa', 'aria-hidden': 'true', focusable: 'false' },
    s('rect', { width: 400, height: 400, fill: capa.fundo }),
    capa.arte(),
    // Marca de uso: o anel que o disco deixa na capa de papel com o tempo.
    s('circle', { cx: 200, cy: 200, r: 176, fill: 'none', stroke: PAPEL, 'stroke-width': 7, opacity: 0.22 }),
    s('rect', { x: 0, y: 0, width: 134, height: 100, fill: capa.fundo }),
    s('text', { x: 20, y: 80, class: 'capa-codigo', fill: capa.texto }, produto.codigo));
}

export function vinil() {
  return s('svg', { viewBox: '0 0 400 400', class: 'vinil-desenho', 'aria-hidden': 'true', focusable: 'false' },
    s('circle', { cx: 200, cy: 200, r: 199, fill: TINTA }),
    s('path', { d: 'M200 200L118 18A199 199 0 0 1 214 1Z M200 200L282 382A199 199 0 0 1 186 399Z', fill: PAPEL, opacity: 0.09 }),
    s('path', { d: 'M200 200L20 116A199 199 0 0 1 46 74Z M200 200L380 284A199 199 0 0 1 354 326Z', fill: PAPEL, opacity: 0.06 }),
    [194, 189, 185, 181, 176, 172, 168, 163, 159, 155].map((r, i) => s('circle', { cx: 200, cy: 200, r, fill: 'none', stroke: PAPEL, 'stroke-width': i % 3 === 1 ? 1.1 : 0.6, opacity: 0.3 })));
}

// Disco com dois sulcos, uma fatia em negativo e três pontos de recheio.
let proximaMascara = 0;
export function marca() {
  proximaMascara += 1;
  const id = `marca-${proximaMascara}`;
  return s('svg', { viewBox: '0 0 24 24', class: 'marca-simbolo', 'aria-hidden': 'true', focusable: 'false' },
    s('mask', { id },
      s('rect', { width: 24, height: 24, fill: '#fff' }),
      s('circle', { cx: 12, cy: 12, r: 8.7, fill: 'none', stroke: '#000', 'stroke-width': 0.9 }),
      s('circle', { cx: 12, cy: 12, r: 6, fill: 'none', stroke: '#000', 'stroke-width': 0.9 }),
      s('path', { d: 'M11.2 13.2L13.6-1H26V11.6z', fill: '#000' })),
    s('circle', { cx: 12, cy: 12, r: 11.5, fill: 'currentColor', mask: `url(#${id})` }),
    [[15.4, 9.2], [16.2, 4.6], [20.1, 8.6]].map(([cx, cy]) => s('circle', { cx, cy, r: 1.35, fill: 'currentColor' })));
}

export function rotuloDoLado(letra) {
  return s('svg', { viewBox: '0 0 100 100', class: 'rotulo-lado', 'aria-hidden': 'true', focusable: 'false' },
    s('circle', { cx: 50, cy: 50, r: 49, fill: TOMATE }),
    s('circle', { cx: 50, cy: 50, r: 44, fill: 'none', stroke: PAPEL, 'stroke-width': 1.4 }),
    s('text', { x: 50, y: 41, 'text-anchor': 'middle', class: 'rotulo-letra', fill: PAPEL }, letra),
    s('circle', { cx: 50, cy: 56, r: 4, fill: PAPEL }),
    s('path', { d: 'M30 72h40M36 80h28', stroke: PAPEL, 'stroke-width': 2 }));
}

// Cena da história para quando a fotografia não estiver disponível.
export function cenaDaHistoria() {
  return s('svg', { viewBox: '0 0 1200 800', class: 'cena', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid slice' },
    s('rect', { width: 1200, height: 800, fill: '#7C1A11' }),
    s('path', { d: 'M760 520V300a190 190 0 0 1 380 0v220z', fill: TINTA }),
    s('path', { d: 'M800 520V310a150 150 0 0 1 300 0v210z', fill: '#E2702B' }),
    s('path', { d: 'M850 520c-10-70 40-80 40-140 40 40 30 70 60 80 10-30 0-50 20-80 40 50 80 80 60 140z', fill: MANTEIGA }),
    s('g', { transform: 'translate(330 330)' },
      s('circle', { r: 210, fill: TINTA }),
      [196, 180, 164, 148, 132, 116].map((r) => s('circle', { r, fill: 'none', stroke: PAPEL, 'stroke-width': 1.5, opacity: 0.35 })),
      s('circle', { r: 74, fill: TOMATE }), s('circle', { r: 8, fill: PAPEL })),
    s('rect', { x: 60, y: 210, width: 330, height: 330, fill: PARDO, transform: 'rotate(-5 225 375)' }),
    s('rect', { y: 520, width: 1200, height: 280, fill: '#C98E4E' }),
    s('path', { d: 'M0 560h1200M0 640h1200M0 730h1200', stroke: '#A9713A', 'stroke-width': 3 }),
    s('path', { d: 'M560 690c0-60 60-96 150-96s150 36 150 96-560 60-300 0z', fill: PAPEL }),
    s('path', { d: 'M880 640l300 70v34l-310-60z', fill: '#8A5527' }),
    s('ellipse', { cx: 830, cy: 650, rx: 130, ry: 44, fill: '#A66B35' }));
}
