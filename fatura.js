// Tela da fatura: valor, QR Code do Pix e código de barras.

// Linha digitável (47 ou 48 números) -> 44 números do código de barras.
function linhaParaBarras(linha) {
  const n = linha.replace(/[^0-9]/g, '')
  if (n.length === 48) return [0, 12, 24, 36].map((i) => n.slice(i, i + 11)).join('')
  if (n.length === 47) return n.slice(0, 4) + n[32] + n.slice(33) + n.slice(4, 9) + n.slice(10, 20) + n.slice(21, 31)
  return ''
}
function linhaBonita(linha) {
  const n = linha.replace(/[^0-9]/g, '')
  if (n.length === 48) return [0, 12, 24, 36].map((i) => n.slice(i, i + 11) + '-' + n[i + 11]).join(' ')
  return n
}
// Código de barras no padrão dos boletos (intercalado 2 de 5).
function desenharBarras(numeros) {
  const P = ['00110', '10001', '01001', '11000', '00101', '10100', '01100', '00011', '10010', '01010']
  const barras = []
  let x = 10
  const par = (preta, branca) => { barras.push('<rect x="' + x + '" width="' + preta + '" height="60"/>'); x += preta + branca }
  par(1, 1); par(1, 1)
  for (let i = 0; i < numeros.length; i += 2) {
    const a = P[numeros[i]], b = P[numeros[i + 1]]
    for (let k = 0; k < 5; k++) par(a[k] === '1' ? 3 : 1, b[k] === '1' ? 3 : 1)
  }
  par(3, 1); par(1, 0)
  return '<svg viewBox="0 0 ' + (x + 10) + ' 60" preserveAspectRatio="none" role="img" aria-label="Código de barras">' + barras.join('') + '</svg>'
}

async function copiar(botao, texto) {
  const nome = botao.dataset.nome || (botao.dataset.nome = botao.textContent)
  try { await navigator.clipboard.writeText(texto); botao.textContent = 'Copiado!' } catch { botao.textContent = 'Não deu para copiar' }
  setTimeout(() => { botao.textContent = nome }, 2000)
}

// f = { mes, vencimento, valor, linha, pix }. Sem pix ou sem linha, o bloco some.
async function abrirFatura(lista, qual = 0) {
  const f = lista[qual]
  $('f-meses').replaceChildren(...lista.map((x, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = x.mes
    b.setAttribute('aria-pressed', i === qual)
    b.onclick = () => abrirFatura(lista, i)
    return b
  }))
  $('f-meses').hidden = lista.length < 2
  $('f-mes').textContent = 'Fatura de ' + f.mes
  $('f-valor').textContent = f.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  $('f-venc').textContent = 'Vencimento: ' + f.vencimento
  $('f-exemplo').hidden = !f.exemplo
  $('f-pix').hidden = !f.pix
  if (f.pix) {
    await QRCode.toCanvas($('f-qr'), f.pix, { width: 220, margin: 1, color: { dark: '#101a3a', light: '#ffffff' } })
    $('f-copiar-pix').onclick = (e) => copiar(e.currentTarget, f.pix)
  }
  const barras = linhaParaBarras(f.linha || '')
  $('f-boleto').hidden = !barras
  if (barras) {
    $('f-barras').innerHTML = desenharBarras(barras)
    $('f-linha').textContent = linhaBonita(f.linha)
    $('f-copiar-linha').onclick = (e) => copiar(e.currentTarget, f.linha.replace(/[^0-9]/g, ''))
  }
  const abrir = $('f-abrir')
  if (abrir.href.startsWith('blob:')) URL.revokeObjectURL(abrir.href)
  $('f-pdf').hidden = !f.pdf
  if (f.pdf) {
    abrir.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.pdf), (c) => c.charCodeAt(0))], { type: 'application/pdf' }))
    // Alguns celulares não mostram PDF dentro da página: aí fica só o botão.
    const mostra = navigator.pdfViewerEnabled !== false
    $('f-ver').hidden = !mostra
    $('f-ver').src = mostra ? abrir.href + '#toolbar=0&navpanes=0&view=FitH' : 'about:blank'
    abrir.textContent = mostra ? 'Abrir em tela cheia' : 'Abrir fatura completa'
  } else {
    abrir.removeAttribute('href')
    $('f-ver').src = 'about:blank'
  }
  document.querySelector('.f-corpo').hidden = !f.pix && !barras
  $('entrada').hidden = true
  $('t-fatura').hidden = false
  window.scrollTo(0, 0)
}
$('f-voltar').onclick = () => {
  $('t-fatura').hidden = true
  $('entrada').hidden = false
  window.scrollTo(0, 0)
}

// Exemplo inventado, só na demonstração. Não dá para pagar.
const EXEMPLO = [
  { mes: 'novembro de 2026', vencimento: '15/12/2026', valor: 129.9, exemplo: true, pix: 'EXEMPLO 1 - NAO E UM PIX DE VERDADE', linha: '000011112222'.repeat(4) },
  { mes: 'outubro de 2026', vencimento: '15/11/2026', valor: 89.9, exemplo: true, pix: 'EXEMPLO 2 - NAO E UM PIX DE VERDADE', linha: '000033334444'.repeat(4) },
]
$('ver-exemplo').onclick = () => abrirFatura(EXEMPLO)
