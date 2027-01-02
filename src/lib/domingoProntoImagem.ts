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

// QR fixo da página do MusicScale (anúncio do app), matriz gerada uma
// única vez e embutida: zero biblioteca e zero custo em execução.
// Aponta para https://www.millionsnest.com/musicscale
const QR_MUSICSCALE = [
  '111111101011111101110011001111111',
  '100000100011010010100111101000001',
  '101110101110011100111001001011101',
  '101110101000101111101010001011101',
  '101110100111101000111101001011101',
  '100000101101110010110100101000001',
  '111111101010101010101010101111111',
  '000000001110100011100100000000000',
  '010101111000111100000101111101101',
  '010111011000000101101000111100011',
  '110010100011110000110010101110101',
  '101001000011011010101101101011010',
  '011000110111110000101101111101010',
  '010101001001111011101010111011011',
  '011110100101001100110001011110010',
  '001010011110010010001100001010010',
  '101001100000101111000110101010010',
  '000010011110011111000101000101010',
  '101010101100100010001000001000101',
  '000000001100101000111100111100000',
  '101000100001011001111011010000010',
  '001011001100011100010000111000111',
  '111000111100101110010010001111001',
  '011010011011001000111101000011000',
  '100101100010001000001100111110011',
  '000000001001011110111110100011011',
  '111111101000101000001010101011110',
  '100000101111001101001100100010001',
  '101110100010101100001000111111011',
  '101110101011001011010001101011110',
  '101110100101100000111011110011101',
  '100000101101111110011101101001000',
  '111111100010001101010100110011010',
];

function desenharQr(ctx: CanvasRenderingContext2D, x: number, y: number, tamanho: number) {
  const modulos = QR_MUSICSCALE.length;
  const quieta = 2;
  const celula = tamanho / (modulos + quieta * 2);
  ctx.beginPath();
  ctx.roundRect(x, y, tamanho, tamanho, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#0B1220';
  QR_MUSICSCALE.forEach((linha, linhaIndice) => {
    [...linha].forEach((bit, colunaIndice) => {
      if (bit === '1') {
        ctx.fillRect(
          x + (colunaIndice + quieta) * celula,
          y + (linhaIndice + quieta) * celula,
          Math.ceil(celula),
          Math.ceil(celula),
        );
      }
    });
  });
}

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
  ctx.fillText('DOMINGO ESCALADO · ORDEM DO LOUVOR', esquerda, 278);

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

  const ordenadas = ordenarPorMomento(params.musicas).slice(0, 6);
  const rodapeTopo = ALTURA - 268;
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

  // Rodapé-anúncio do app: marca, Instagram, dores como solução e QR
  // para a página do MusicScale. Só soluções que o app já entrega.
  // Discreto, sem cobrir músicas: fica na zona segura inferior.
  const rodapeY = ALTURA - 212;
  ctx.strokeStyle = 'rgba(186,230,253,0.16)';
  ctx.beginPath();
  ctx.moveTo(esquerda, rodapeY - 40);
  ctx.lineTo(LARGURA - esquerda, rodapeY - 40);
  ctx.stroke();
  try {
    const logoRodape = await carregarLogo();
    ctx.drawImage(logoRodape, esquerda, rodapeY - 8, 62, 62);
  } catch {
    // Sem logo a assinatura continua legível pelo texto.
  }
  const textoX = esquerda + 80;
  ctx.fillStyle = '#F7F9FF';
  ctx.font = '800 34px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('@musicscaleapp', textoX, rodapeY + 24);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 27px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Quem confirmou? E o tom da cifra?', textoX, rodapeY + 66);
  ctx.fillStyle = '#F0ABFC';
  ctx.font = '700 27px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Escalas, transposição e criação com IA', textoX, rodapeY + 100);
  ctx.fillStyle = '#67E8F9';
  ctx.font = '700 25px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('millionsnest.com/musicscale', textoX, rodapeY + 134);
  desenharQr(ctx, LARGURA - esquerda - 148, rodapeY - 10, 148);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('imagem-falhou'))), 'image/png');
  });
}
