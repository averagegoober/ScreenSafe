import { Rule } from '../shared'
export function structural(el: Element): string {
  const parts: string[] = []
  for (let node: Element | null = el; node; node = node.parentElement) {
    let i = 1
    for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) i++
    const tag =
      /^(div|span|p|section|img|ul|li|article|nav|header|aside|a|button|strong|main|html|body|input|textarea|svg|table|tr|td|tbody)$/.test(
        node.localName
      )
        ? node.localName
        : '*'
    parts.unshift(tag + ':nth-child(' + i + ')')
  }
  return parts.join(' > ')
}
export function pick(save: (rule: Rule) => void) {
  const controller = new AbortController()
  const options = { capture: true, signal: controller.signal }
  let hovered: Element | undefined
  const banner = document.createElement('div')
  banner.textContent = 'ScreenSafe   ·   Click to hide   /   Esc to cancel'
  banner.style.cssText =
    'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:#102e31;color:white;padding:12px 18px;border-radius:10px;font:600 14px system-ui'
  document.documentElement.append(banner)
  function cancel() {
    controller.abort()
    hovered?.removeAttribute('data-ss-hover')
    banner.remove()
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      const el = e.composedPath()[0]
      if (!(el instanceof Element) || hovered === el) return
      hovered?.removeAttribute('data-ss-hover')
      hovered = el
      el.setAttribute('data-ss-hover', '')
    },
    options
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        e.preventDefault()
        cancel()
      }
    },
    options
  )
  for (const event of ['pointerdown', 'pointerup', 'mousedown', 'mouseup'])
    window.addEventListener(
      event,
      (e) => {
        e.preventDefault()
        e.stopImmediatePropagation()
      },
      options
    )
  window.addEventListener(
    'click',
    (e) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      const el = e.composedPath()[0]
      cancel()
      if (el instanceof Element) {
        el.setAttribute('data-ss-mask', 'solid')
        save({ name: 'Picked element', selector: structural(el) })
      }
    },
    options
  )
  return cancel
}
