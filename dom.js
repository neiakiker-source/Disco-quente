// Cria elementos sem innerHTML: todo texto vindo da configuração entra como texto puro.

const SVG = 'http://www.w3.org/2000/svg';

function aplicar(no, atributos) {
  for (const [nome, valor] of Object.entries(atributos ?? {})) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (nome.startsWith('on')) no.addEventListener(nome.slice(2), valor);
    else no.setAttribute(nome, valor === true ? '' : String(valor));
  }
}

export function el(tag, atributos, ...filhos) {
  const no = document.createElement(tag);
  aplicar(no, atributos);
  no.append(...filhos.flat(Infinity).filter((f) => f !== null && f !== undefined && f !== false));
  return no;
}

export function s(tag, atributos, ...filhos) {
  const no = document.createElementNS(SVG, tag);
  aplicar(no, atributos);
  no.append(...filhos.flat(Infinity).filter(Boolean));
  return no;
}

export const pegar = (seletor, raiz = document) => raiz.querySelector(seletor);

const TRACOS = {
  sacola: ['M5 8h14l-1 12.5H6z', 'M8.5 8V7a3.5 3.5 0 0 1 7 0v1'],
  menu: ['M4 7.5h16', 'M4 12h16', 'M4 16.5h16'],
  fechar: ['M6 6l12 12', 'M18 6L6 18'],
  anterior: ['M14.5 5.5L8 12l6.5 6.5'],
  proximo: ['M9.5 5.5L16 12l-6.5 6.5'],
  baixo: ['M12 5v14', 'M6 13l6 6 6-6'],
  certo: ['M5 12.5l4.5 4.5L19 7.5'],
  mais: ['M12 5.5v13', 'M5.5 12h13'],
  menos: ['M5.5 12h13'],
  lixeira: ['M5 7h14', 'M9.5 7V4.5h5V7', 'M7 7l.8 12.5h8.4L17 7', 'M10.3 10.5v5.5', 'M13.7 10.5v5.5'],
  conversa: ['M4 19.5l1.4-4.1A7.8 7.8 0 1 1 8.4 18z', 'M9 10.5h6', 'M9 13.5h3.5'],
  entrega: ['M3.5 16.5h2', 'M9.5 16.5h5', 'M3.5 16.5V7h9.5v9.5', 'M13 10h4l3.5 3.5v3H18.5', 'M7.5 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M16.5 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  local: ['M12 21s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11z', 'M12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z'],
  copiar: ['M9 9h10.5v10.5H9z', 'M15 9V4.5H4.5V15H9'],
  sair: ['M13.5 5H19v5.5', 'M19 5l-8 8', 'M16.5 14v5H5V7.5h5'],
  atencao: ['M12 4.5l8.5 15h-17z', 'M12 10v4.5', 'M12 16.8v.2'],
  voltar: ['M19 12H5', 'M11 6l-6 6 6 6'],
};

export function icone(nome) {
  return s('svg', { viewBox: '0 0 24 24', class: 'icone', 'aria-hidden': 'true', focusable: 'false' },
    TRACOS[nome].map((d) => s('path', { d })));
}
