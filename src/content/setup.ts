// Explicit, one-shot calibration on an unshared page, executed with activeTab.
export function calibrate(steps: string[]) {
  return new Promise<string[] | null>((resolve) => {
    const controller = new AbortController(),
      options = { capture: true, signal: controller.signal }
    const banner = document.createElement('div')
    banner.style.cssText =
      'position:fixed;inset:12px auto auto 50%;transform:translateX(-50%);padding:14px 24px;font:600 14px/1.5 system-ui;color:white;background:#142d35;box-shadow:0 6px 35px #0004;border-radius:12px;z-index:2147483647;pointer-events:none;text-align:center'
    const style = document.createElement('style')
    style.textContent =
      '[data-ss-setup]{outline:3px solid #19c9a6!important;outline-offset:-3px!important;cursor:crosshair!important}'
    document.documentElement.append(style, banner)
    const selectors: string[] = []
    let hover: Element | undefined
    let done = false
    function end(result: string[] | null) {
      if (done) return
      done = true
      clearTimeout(timer)
      controller.abort()
      hover?.removeAttribute('data-ss-setup')
      banner.remove()
      style.remove()
      resolve(result)
    }
    const timer = setTimeout(() => end(null), 120000)
    function hint(previous = '') {
      banner.textContent =
        'ScreenSafe setup · OFF   /   ' +
        previous +
        'Click ' +
        steps[selectors.length] +
        '   /   Esc to cancel'
    }
    hint()
    window.addEventListener(
      'pointermove',
      (e) => {
        hover?.removeAttribute('data-ss-setup')
        hover = e.target as Element
        hover.setAttribute('data-ss-setup', '')
      },
      options
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopImmediatePropagation()
          end(null)
        }
      },
      options
    )
    window.addEventListener(
      'click',
      (e) => {
        e.preventDefault()
        e.stopImmediatePropagation()
        const path: string[] = []
        let el: Element | null = e.target as Element
        // Use only common HTML tag names, never text, IDs, URLs or attribute values.
        while (el && path.length < 5) {
          path.unshift(
            /^(main|div|span|p|section|img|ul|li|article|nav|header|aside|a|button|strong|h[1-6]|svg|picture|table|tr|td|tbody|b|small|body)$/.test(
              el.localName
            )
              ? el.localName
              : '*'
          )
          el = el.parentElement
        }
        const selector = path.join(' > ')
        selectors.push(selector)
        if (selectors.length === steps.length) {
          const counts = selectors
            .map((s, i) => steps[i] + ' — ' + document.querySelectorAll(s).length + ' matches')
            .join('\n')
          end(
            confirm(
              'ScreenSafe setup\n' +
                counts +
                '\nSave these layout patterns and turn protection on? Check the results before sharing.'
            )
              ? selectors
              : null
          )
        } else hint(document.querySelectorAll(selector).length + ' matched. ')
      },
      options
    )
  })
}
