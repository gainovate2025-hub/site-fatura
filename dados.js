// Ligação do site com a fila de pedidos (Supabase).
// A chave abaixo é a pública: só consegue colocar pedido na fila.
// LIGADO = false: demonstração, nada é gravado.
const LIGADO = true
const SUPABASE_URL = 'https://cdbvevtsaorburbmogpk.supabase.co'
const SUPABASE_CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNkYnZldnRzYW9yYnVyYm1vZ3BrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY3MzkwODcsImV4cCI6MjEwMjMxNTA4N30.JQS_71VpIHELYUBK27eY8X7asAA3LvzlXbbps8Iaeho'

// Função conferir-tim (no Supabase o endereço ficou hyper-endpoint): diz se o celular é TIM. Só deixa passar se for.
async function conferirTim(telefone) {
  let r
  try {
    r = await fetch(SUPABASE_URL + '/functions/v1/hyper-endpoint', {
      method: 'POST',
      headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + SUPABASE_CHAVE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero: telefone }),
      signal: AbortSignal.timeout(12000),
    })
  } catch { r = null }
  if (r && r.status === 429) throw new Error('Muitas tentativas. Espere um minuto e tente de novo.')
  const corpo = r && r.ok ? await r.json().catch(() => ({})) : {}
  if (corpo.tim === true) return
  if (corpo.tim === false) throw new Error('Esse número não é TIM. Digite o número do chip TIM da empresa.')
  throw new Error('Não conseguimos conferir o número agora. Tente de novo ou fale com a gente pelo WhatsApp.')
}

const FONTE = {
  demonstracao: !LIGADO,
  // WhatsApps do botão "Tire sua dúvida". Cada um pode ser um número
  // (só dígitos, com 55 e DDD) ou um link pronto de wa.me ou wa.link.
  // Deixe '' no que não for usar.
  whatsapp: [
    'https://wa.me/5511978751958?text=Ol%C3%A1!%20Vim%20pelo%20site%20da%20fatura%20e%20preciso%20de%20ajuda.', // número ou link 1
    '', // número ou link 2
  ],
  mensagem: 'Olá, preciso de ajuda com a minha fatura.',

  // 1º passo: só o CNPJ. Não consulta cadastro, para ninguém descobrir se
  // um CNPJ é cliente. O número do chip só é pedido se escolher SMS.
  async iniciar(documento) {
    return { pedido: { documento }, sms: 'No chip TIM que você digitar', email: 'No e-mail que você digitar', site: 'A fatura abre aqui na tela' }
  },
  conferirTim,

  // 2º passo: coloca o pedido na fila.
  async pedir(pedido, metodo, email) {
    if (!LIGADO) { await new Promise((r) => setTimeout(r, 600)); return null }
    let r
    try {
      r = await fetch(SUPABASE_URL + '/rest/v1/rpc/pedir_fatura', {
        method: 'POST',
        headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + SUPABASE_CHAVE, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_documento: pedido.documento, p_telefone: pedido.telefone || null, p_metodo: metodo, p_email: email || null }),
      })
    } catch { throw new Error('Sem conexão. Tente de novo.') }
    if (r.ok) return r.json().catch(() => null)
    const e = await r.json().catch(() => ({}))
    throw new Error(e.code === 'P0001' ? e.message : 'Não deu certo. Tente de novo em alguns minutos.')
  },

  // Impressão: pergunta se a fatura do pedido já ficou pronta.
  // Devolve { status, faturas } ou null se o código não existir.
  async situacao(codigo) {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/ver_fatura_site', {
      method: 'POST',
      headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + SUPABASE_CHAVE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_codigo: codigo }),
    })
    if (!r.ok) throw new Error('Sem conexão.')
    return r.json()
  },

  // Abre a fatura pelo código do pedido.
  async ver(codigo) {
    if (!LIGADO) throw new Error('Na demonstração não há faturas para abrir.')
    let r
    try {
      r = await fetch(SUPABASE_URL + '/rest/v1/rpc/ver_fatura_site', {
        method: 'POST',
        headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + SUPABASE_CHAVE, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_codigo: codigo }),
      })
    } catch { throw new Error('Sem conexão. Tente de novo.') }
    if (!r.ok) throw new Error('Não deu certo. Tente de novo em alguns minutos.')
    const d = await r.json()
    if (!d) throw new Error('Código não encontrado. Confira e digite de novo. O código vale por 7 dias.')
    if (d.status === 'erro') throw new Error('Não achamos fatura para esse pedido. Fale com a gente pelo WhatsApp.')
    if (!d.faturas.length) throw new Error('Sua fatura ainda não está pronta. Tente mais tarde.')
    return d.faturas
  },
}
