;(function () {
  const D = window.STALL_I18N
  const FIAT = { en: 'usd', tr: 'try', es: 'eur', fr: 'eur', ru: 'rub', zh: 'cny', ar: 'aed', az: 'azn' }
  const LOCALE = { en: 'en-US', tr: 'tr-TR', es: 'es-ES', fr: 'fr-FR', ru: 'ru-RU', zh: 'zh-CN', ar: 'ar-AE', az: 'az-AZ' }
  const pick = () => {
    const q = new URLSearchParams(location.search).get('lang')
    if (q && D[q]) return q
    const s = localStorage.getItem('stall-lang')
    if (s && D[s]) return s
    const n = (navigator.language || 'en').slice(0, 2)
    return D[n] ? n : 'en'
  }
  let lang = pick()
  let rates = null

  function apply() {
    const t = D[lang]
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = t[el.dataset.i18n]
      if (v) el.textContent = v
    })
    if (t.pTitle && document.body.dataset.page === 'privacy') document.title = 'Stall · ' + t.pTitle
    const sel = document.getElementById('lang')
    if (sel) sel.value = lang
    renderTicker()
  }

  function renderTicker() {
    if (!rates || !document.getElementById('tSol')) return
    const f = (n, d) => new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: rates.vs.toUpperCase(), maximumFractionDigits: d }).format(n)
    document.getElementById('tSol').textContent = f(rates.sol, 2)
    document.getElementById('tUsdc').textContent = f(rates.usdc, 2)
    document.getElementById('tSkr').textContent = rates.skr ? f(rates.skr, 4) : '…'
    document.getElementById('tLock').textContent = D[lang].lock.replace('{s}', rates.lockSeconds)
  }

  async function loadRates() {
    if (!document.getElementById('tSol')) return
    try {
      const r = await fetch('/api/rates?vs=' + FIAT[lang])
      if (r.ok) {
        rates = await r.json()
        renderTicker()
      }
    } catch (e) {}
  }

  const sel = document.getElementById('lang')
  if (sel) {
    window.STALL_LANGS.forEach(([c, n]) => {
      const o = document.createElement('option')
      o.value = c
      o.textContent = n
      sel.appendChild(o)
    })
    sel.addEventListener('change', () => {
      lang = sel.value
      localStorage.setItem('stall-lang', lang)
      apply()
      loadRates()
    })
  }
  apply()
  loadRates()
  setInterval(loadRates, 30000)
})()
