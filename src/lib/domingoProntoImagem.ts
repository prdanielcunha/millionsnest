// Imagem compartilhável do culto, gerada 100% no aparelho (canvas).
// Logo oficial exata do MusicScale, sem redesenhar e sem fundo atrás:
// /brand/musicscale/v1/mark-192.png (PNG com transparência confirmada).

import {
  DICA_TRANSICAO,
  fraseDataCulto,
  ordenarPorMomento,
  type Culto,
  type MusicaDomingoPronto,
} from './domingoPronto.js';

const LARGURA = 1080;
const ALTURA = 1350;

function quebrarTexto(
  ctx: CanvasRenderingContext2D,
  texto: string,
  larguraMaxima: number,
  maxLinhas: number,
): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of palavras) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (ctx.measureText(tentativa).width <= larguraMaxima || !atual) {
      atual = tentativa;
    } else {
      linhas.push(atual);
      atual = palavra;
      if (linhas.length === maxLinhas - 1) break;
    }
  }
  if (atual && linhas.length < maxLinhas) {
    const resto = palavras.join(' ');
    const consumido = linhas.join(' ').length;
    let ultima = resto.slice(consumido).trim() || atual;
    while (ctx.measureText(ultima).width > larguraMaxima && ultima.length > 4) {
      ultima = `${ultima.slice(0, -2).trim()}…`;
    }
    linhas.push(ultima);
  }
  return linhas.slice(0, maxLinhas);
}

function carregarLogo(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const imagem = new Image();
    imagem.onload = () => resolve(imagem);
    imagem.onerror = reject;
    imagem.src = '/brand/musicscale/v1/mark-192.png';
  });
}

export async function gerarImagemCulto(params: {
  culto: Culto;
  musicas: MusicaDomingoPronto[];
  dataCulto: string;
  link: string;
}): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-indisponivel');

  // Fundo escuro azul-petróleo com brilhos da identidade.
  const fundo = ctx.createLinearGradient(0, 0, LARGURA, ALTURA);
  fundo.addColorStop(0, '#0A1020');
  fundo.addColorStop(0.55, '#050914');
  fundo.addColorStop(1, '#07111F');
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, LARGURA, ALTURA);
  const brilho = (x: number, y: number, raio: number, cor: string) => {
    const gradiente = ctx.createRadialGradient(x, y, 0, x, y, raio);
    gradiente.addColorStop(0, cor);
    gradiente.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradiente;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
  };
  brilho(60, -60, 620, 'rgba(217,70,239,0.28)');
  brilho(1060, 120, 640, 'rgba(34,211,238,0.24)');
  brilho(540, 1420, 760, 'rgba(37,99,235,0.20)');

  // Cartão de vidro escuro com borda fina.
  const margem = 64;
  ctx.beginPath();
  ctx.roundRect(margem, 56, LARGURA - margem * 2, ALTURA - 112, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(186,230,253,0.20)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const esquerda = margem + 56;
  const larguraTexto = LARGURA - (margem + 56) * 2;

  // Logo oficial exata, transparente, sem caixa atrás.
  try {
    const logo = await carregarLogo();
    ctx.drawImage(logo, esquerda, 108, 88, 88);
  } catch {
    // Sem logo a imagem continua válida; nunca inventar outra marca.
  }
  ctx.fillStyle = '#F7F9FF';
  ctx.font = '700 38px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MusicScale', esquerda + 110, 150);
  ctx.fillStyle = '#A7B4CC';
  ctx.font = '400 24px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Menos caos. Mais propósito.', esquerda + 110, 184);

  ctx.fillStyle = '#22D3EE';
  ctx.font = '800 22px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('DOMINGO PRONTO · ORDEM DO LOUVOR', esquerda, 278);

  // Frase com a data cadastrada, em gradiente da identidade.
  const frase = fraseDataCulto(params.culto, params.dataCulto);
  ctx.font = '800 52px system-ui, -apple-system, "Segoe UI", sans-serif';
  const gradienteTitulo = ctx.createLinearGradient(esquerda, 0, esquerda + larguraTexto, 0);
  gradienteTitulo.addColorStop(0, '#F0ABFC');
  gradienteTitulo.addColorStop(0.38, '#A78BFA');
  gradienteTitulo.addColorStop(0.72, '#60A5FA');
  gradienteTitulo.addColorStop(1, '#22D3EE');
  ctx.fillStyle = gradienteTitulo;
  const linhasTitulo = quebrarTexto(ctx, frase, larguraTexto, 2);
  let y = 348;
  for (const linha of linhasTitulo) {
    ctx.fillText(linha, esquerda, y);
    y += 62;
  }

  // Músicas com momentos, sem corte nem sobreposição: o tamanho da
  // fonte se ajusta ao espaço real entre o título e o rodapé.
  const ordenadas = ordenarPorMomento(params.musicas).slice(0, 6);
  const rodapeTopo = ALTURA - 210;
  const medir = (fonteNome: number) => {
    ctx.font = `700 ${fonteNome}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    return ordenadas.map((musica, indice) =>
      quebrarTexto(ctx, `${indice + 1}. ${musica.nome}`, larguraTexto - 44, 2));
  };
  let fonteNome = 34;
  let linhasNomes = medir(fonteNome);
  const alturaNecessaria = () =>
    linhasNomes.reduce((total, linhas) => total + linhas.length * (fonteNome + 8) + 50, 0);
  while (fonteNome > 24 && y + 34 + alturaNecessaria() > rodapeTopo) {
    fonteNome -= 3;
    linhasNomes = medir(fonteNome);
  }
  let cursor = y + 34;
  ordenadas.forEach((musica, indice) => {
    ctx.beginPath();
    ctx.arc(esquerda + 10, cursor - 12, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    ctx.fillStyle = '#F7F9FF';
    ctx.font = `700 ${fonteNome}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    for (const linha of linhasNomes[indice]) {
      ctx.fillText(linha, esquerda + 44, cursor);
      cursor += fonteNome + 8;
    }
    ctx.fillStyle = '#A7B4CC';
    ctx.font = '400 24px system-ui, -apple-system, "Segoe UI", sans-serif';
    const dica = quebrarTexto(ctx, `${musica.momento} · ${DICA_TRANSICAO[musica.momento]}`, larguraTexto - 44, 1);
    ctx.fillText(dica[0] ?? musica.momento, esquerda + 44, cursor);
    cursor += 50;
  });

  // Rodapé com link curto visível.
  const rodapeY = ALTURA - 150;
  ctx.strokeStyle = 'rgba(186,230,253,0.16)';
  ctx.beginPath();
  ctx.moveTo(esquerda, rodapeY - 44);
  ctx.lineTo(LARGURA - esquerda, rodapeY - 44);
  ctx.stroke();
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 29px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Veja a ordem completa no link · Conheça o MusicScale', esquerda, rodapeY);
  ctx.fillStyle = '#67E8F9';
  ctx.font = '700 30px system-ui, -apple-system, "Segoe UI", sans-serif';
  const linkBruto = params.link.replace(/^https?:\/\//, '');
  // Link codificado longo não cabe legível: a imagem mostra o endereço
  // da ferramenta e o link completo vai no texto da mensagem.
  const linkCurto = linkBruto.includes('?c=')
    ? 'millionsnest.com/musicscale/domingo-pronto'
    : linkBruto.replace(/^localhost:\d+/, 'millionsnest.com');
  const linhasLink = quebrarTexto(ctx, linkCurto, larguraTexto, 1);
  ctx.fillText(linhasLink[0] ?? linkCurto, esquerda, rodapeY + 46);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('imagem-falhou'))), 'image/png');
  });
}
