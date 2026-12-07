const $ = (id) => document.getElementById(id)
const telas = ['t-cnpj', 't-codigo', 't-envio', 't-pronto']
let pedido = null

function mostrar(id) { telas.forEach((t) => { $(t).hidden = t !== id }); window.scrollTo(0, 0) }

const limpar = (v) => v.replace(/[^0-9]/g, '').slice(0, 14)
function formatar(v) {
  const c = limpar(v)
  return [c.slice(0, 2), c.slice(2, 5), c.slice(5, 8)].filter(Boolean).join('.') + (c.length > 8 ? '/' + c.slice(8, 12) : '') + (c.length > 12 ? '-' + c.slice(12) : '')
}
const limparTel = (v) => v.replace(/[^0-9]/g, '').slice(0, 11)
function formatarTel(v) {
  const t = limparTel(v)
  if (t.length < 3) return t
  const corte = t.length > 10 ? 7 : 6
  return '(' + t.slice(0, 2) + ') ' + t.slice(2, corte) + (t.length > corte ? '-' + t.slice(corte) : '')
}
// Só celular (linha do chip TIM): 11 números, com 9 depois do DDD.
const telefoneValido = (v) => /^[1-9][1-9]9[0-9]{8}$/.test(limparTel(v))
function cpfValido(v) {
  const c = limpar(v)
  if (c.length !== 11 || /^(.)\1+$/.test(c)) return false
  const digito = (n) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i)
    return ((soma * 10) % 11) % 10
  }
  return digito(9) === Number(c[9]) && digito(10) === Number(c[10])
}
// Só números: o CNPJ novo, com letras, não entra.
function cnpjValido(v) {
  const c = limpar(v)
  if (c.length !== 14 || /^(.)\1+$/.test(c)) return false
  const digito = (n) => {
    let peso = 2, soma = 0
    for (let i = n - 1; i >= 0; i--) { soma += (c.charCodeAt(i) - 48) * peso; peso = peso === 9 ? 2 : peso + 1 }
    const r = soma % 11
    return r < 2 ? 0 : 11 - r
  }
  return digito(12) === Number(c[12]) && digito(13) === Number(c[13])
}

async function enviar(form, erro, fazer) {
  const b = form.querySelector('.principal'), nome = b.textContent
  $(erro).textContent = ''
  b.disabled = true
  b.textContent = 'Aguarde...'
  try { await fazer() } catch (e) { $(erro).textContent = e.message || 'Não deu certo. Tente de novo.' }
  b.disabled = false
  b.textContent = nome
}

$('cnpj').addEventListener('input', (e) => { e.target.value = formatar(e.target.value) })
$('telefone').addEventListener('input', (e) => { e.target.value = formatarTel(e.target.value) })
$('t-cnpj').addEventListener('submit', (e) => {
  e.preventDefault()
  enviar(e.target, 'e-cnpj', async () => {
    if (!cnpjValido($('cnpj').value)) { $('cnpj').focus(); throw new Error('CNPJ inválido. Confira os números.') }
    const r = await FONTE.iniciar(limpar($('cnpj').value))
    pedido = r.pedido
    // Só aparecem os contatos que existem no cadastro.
    for (const m of ['sms', 'email', 'site']) {
      $('op-' + m).hidden = !r[m]
      $('para-' + m).textContent = r[m] || ''
    }
    const unico = ['sms', 'email', 'site'].filter((m) => r[m])
    document.querySelectorAll('[name=metodo]').forEach((x) => { x.checked = unico.length === 1 && x.value === unico[0] })
    if (!unico.length) throw new Error('Não achamos um contato no cadastro. Fale com a gente pelo WhatsApp.')
    mostrarEmail()
    mostrar('t-envio')
    document.querySelector('.opcao:not([hidden]) input').focus()
  })
})
// Ver no site: segunda a quinta = dia seguinte. Sexta, sábado e domingo = segunda.
// Vale o dia de São Paulo.
function avisoSite(agora = new Date()) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)
  const d = new Date(hoje + 'T12:00:00Z')
  const semana = d.getUTCDay()
  const pula = semana === 5 ? 3 : semana === 6 ? 2 : 1
  d.setUTCDate(d.getUTCDate() + pula)
  const dia = d.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' })
  if (semana === 5 || semana === 6 || semana === 0) return 'Sua fatura estará disponível aqui no site a partir de segunda-feira, dia ' + dia + '.'
  const nome = d.toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long' })
  return 'Logo sua fatura estará disponível aqui no site, a partir de amanhã, ' + nome + ', dia ' + dia + '.'
}
// O campo de e-mail e o aviso só aparecem na opção deles.
function mostrarEmail() {
  const m = document.querySelector('[name=metodo]:checked')?.value
  $('bloco-email').hidden = m !== 'email'
  $('bloco-tel').hidden = m !== 'sms'
  $('aviso-site').hidden = m !== 'site'
  $('aviso-site').textContent = m === 'site' ? avisoSite() : ''
}
document.querySelectorAll('[name=metodo]').forEach((x) => x.addEventListener('change', mostrarEmail))
$('t-envio').addEventListener('submit', (e) => {
  e.preventDefault()
  enviar(e.target, 'e-envio', async () => {
    const m = document.querySelector('[name=metodo]:checked')
    if (!m) throw new Error('Escolha uma opção.')
    const email = m.value === 'email' ? $('email').value.trim().toLowerCase() : ''
    if (m.value === 'email' && !/^[^ @,;]+@[^ @,;]+[.][^ @,;.]{2,}$/.test(email)) { $('email').focus(); throw new Error('E-mail inválido. Confira e digite de novo.') }
    pedido.telefone = null
    if (m.value === 'sms') {
      if (!telefoneValido($('telefone').value)) { $('telefone').focus(); throw new Error('Número inválido. Digite o celular do chip TIM, com o DDD.') }
      await FONTE.conferirTim(limparTel($('telefone').value))
      pedido.telefone = limparTel($('telefone').value)
    }
    const codigo = await FONTE.pedir(pedido, m.value, email)
    $('pronto-codigo').hidden = !codigo
    $('pronto-codigo').textContent = codigo ? 'Guarde o seu código: ' + codigo.replace(/(....)(?=.)/g, '$1-') + '. Com ele você abre a fatura aqui no site, por até 7 dias.' : ''
    $('pronto-para').textContent = m.value === 'site' ? avisoSite() : 'Vamos enviar sua fatura por ' + (m.value === 'sms' ? 'SMS.' : 'e-mail.')
    $('ver-exemplo').hidden = !(FONTE.demonstracao && m.value === 'site')
    mostrar('t-pronto')
    $('pronto-titulo').focus()
  })
})
$('tenho-codigo').onclick = () => { mostrar('t-codigo'); $('codigo').focus() }
$('t-codigo').addEventListener('submit', (e) => {
  e.preventDefault()
  enviar(e.target, 'e-codigo', async () => {
    const c = $('codigo').value.toUpperCase().replace(/[^0-9A-Z]/g, '')
    if (c.length !== 12) { $('codigo').focus(); throw new Error('O código tem 12 letras e números.') }
    const lista = await FONTE.ver(c)
    await abrirFatura(lista.map((f) => ({ ...f, valor: Number(f.valor.replace(/[^0-9]/g, '')) / 100 })))
  })
})
document.querySelectorAll('[data-voltar]').forEach((b) => b.addEventListener('click', () => {
  pedido = null
  $('cnpj').value = $('telefone').value = $('email').value = ''
  $('codigo').value = ''
  $('e-envio').textContent = $('e-codigo').textContent = ''
  mostrar('t-cnpj')
}))

// Sorteia um dos WhatsApps de dados.js. Sem nenhum, abre a janela de dúvidas.
function linkWhatsapp() {
  const opcoes = FONTE.whatsapp.map((w) => w.trim()).filter(Boolean)
  if (!opcoes.length) return null
  const w = opcoes[Math.floor(Math.random() * opcoes.length)]
  if (w.startsWith('https://')) return w
  return 'https://wa.me/' + w.replace(/[^0-9]/g, '') + '?text=' + encodeURIComponent(FONTE.mensagem)
}
$('abrir-ajuda').onclick = () => {
  const link = linkWhatsapp()
  if (link) window.open(link, '_blank', 'noopener')
  else $('ajuda').showModal()
}
$('fechar-ajuda').onclick = () => $('ajuda').close()
$('contato').textContent = 'O WhatsApp do atendimento será colocado aqui.'
$('demo').hidden = !FONTE.demonstracao
