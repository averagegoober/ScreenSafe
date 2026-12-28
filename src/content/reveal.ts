// A separate constructed stylesheet keeps pending and fail-closed guards intact.
export function reveal(signal: AbortSignal, roots: Set<ShadowRoot>, rules: CSSStyleSheet) {
  const style = new CSSStyleSheet()
  document.adoptedStyleSheets.push(style)
  let held = false,
    expires = 0
  function reset() {
    if (!held) return
    held = false
    rules.disabled = false
    clearTimeout(expires)
    style.replaceSync('')
  }
  const opts = { capture: true, signal }
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        !e.isTrusted ||
        e.repeat ||
        e.code !== 'KeyR' ||
        !e.altKey ||
        !e.shiftKey ||
        document.hidden ||
        !document.hasFocus()
      )
        return
      e.preventDefault()
      held = true
      rules.disabled = true
      style.replaceSync(
        '[data-ss-mask="solid"]:not([data-ss-busy],[data-ss-wait],[data-ss-block]){opacity:1!important}[data-ss-mask="blur"]{filter:none!important}'
      )
      expires = window.setTimeout(reset, 10000)
    },
    opts
  )
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.isTrusted && (/^(Alt|Shift)/.test(e.code) || e.code === 'KeyR')) reset()
    },
    opts
  )
  window.addEventListener('blur', reset, opts)
  window.addEventListener('pagehide', reset, opts)
  document.addEventListener('visibilitychange', reset, opts)
  signal.addEventListener(
    'abort',
    () => {
      reset()
      for (const root of [document, ...roots])
        root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== style)
    },
    { once: true }
  )
  return style
}
