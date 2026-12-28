import { read, site, Config, defaults } from '../shared'
import { sensitive } from './detect'
import { pick } from './picker'
import { reveal } from './reveal'
import css from '../../public/guard.css'

import { Factory } from './adapter'
export function boot(factory?: Factory) {
  const globalState = globalThis as typeof globalThis & { ssStop?: () => void }
  globalState.ssStop?.()
  const key = site(location.protocol.startsWith('http') ? location.href : self.origin)
  const ready = 'data-ss-ready',
    mask = 'data-ss-mask',
    wait = 'data-ss-wait',
    block = 'data-ss-block'
  const lifetime = new AbortController()
  let cleanup = () => {}
  function notify(status: string) {
    chrome.runtime.sendMessage({ status }).catch(() => {})
  }
  function run(c: Config) {
    const events = new AbortController(),
      opts = { capture: true, signal: events.signal }
    const adapter = self === top ? factory?.(c) : undefined
    let status = ''
    let fault = false
    function failClosed() {
      fault = true
      status = '!'
      document.documentElement?.setAttribute(block, '')
      notify(status)
    }
    const checks = adapter
      ? [adapter.anchor, c.user ? adapter.user : null, c.avatar ? adapter.avatar : null].filter(
          (s) => s !== null
        )
      : []
    // Keep a single witness per required selector. Only search for a replacement
    // if that witness disappears or no longer matches after navigation.
    const required = [...checks, ...c.rules.map((r) => r.selector)].map((selector) => ({
      selector,
      el: null as Element | null,
    }))
    function verify() {
      if (fault) {
        document.documentElement?.setAttribute(block, '')
        return
      }
      let failed = false
      for (const item of required) {
        if (item.el && (!item.el.isConnected || !item.el.matches(item.selector))) {
          item.el = document.querySelector(item.selector)
          if (!item.el)
            for (const root of shadows) {
              item.el = root.querySelector(item.selector)
              if (item.el) break
            }
        }
        if (!item.el) failed = true
      }
      const next = c.whole ? 'ALL' : failed ? '!' : 'ON'
      document.documentElement?.toggleAttribute(block, !!(failed || c.whole))
      if (status !== next) {
        status = next
        notify(status)
      }
    }
    const cache = new WeakSet<Element>()
    const tips = new WeakMap<Element, string>()
    const shadows = new Set<ShadowRoot>()
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)

    let title = document.title
    let scanning = true,
      scheduled = false,
      stopped = false
    const pending = new Map<Element, boolean>()
    // Large mutation lists must not monopolize the observer callback. Keep the
    // document covered until their records and any resulting scans have drained.
    const backlog: Generator<void>[] = []
    let collecting = false
    const busy = 'data-ss-busy'
    function schedule() {
      if (!scheduled) {
        scheduled = true
        queueMicrotask(slice)
      }
    }
    let cursor: TreeWalker | undefined, base: Element | undefined
    const channel = new MessageChannel()
    const mode = c.blur ? 'blur' : 'solid'
    const rules = (c.rules || []).map((r) => r.selector)
    const userSelectors = [c.user && adapter?.user, c.avatar && adapter?.avatar, ...rules].filter(
      Boolean
    ) as string[]
    const ruleSheet = new CSSStyleSheet()
    for (const selector of userSelectors) {
      ruleSheet.insertRule(
        selector +
          '{' +
          (c.blur ? 'filter:blur(12px)' : 'opacity:0') +
          '!important;transition:none!important}'
      )
    }
    document.adoptedStyleSheets.push(ruleSheet)
    const revealSheet = reveal(events.signal, shadows, ruleSheet)
    let cancel = () => {}
    function message(
      m: { pick?: boolean; probe?: boolean },
      _: unknown,
      reply: (v: boolean) => void
    ) {
      if (m.probe) {
        reply(true)
        notify(status || '…')
        return
      }
      if (m.pick && status === 'ON') {
        cancel()
        cancel = pick((rule) => {
          chrome.runtime
            .sendMessage({ picked: rule })
            .then((ok) => {
              if (!ok) throw Error()
            })
            .catch(failClosed)
        })
        reply(true)
      }
    }
    chrome.runtime.onMessage.addListener(message)
    const avatar = '[itemprop="image"],img[alt*="avatar" i],[role="img"][aria-label*="avatar" i]'
    function inspect(el: Element) {
      if (cache.has(el)) return
      cache.add(el)
      if (el.shadowRoot) observeShadow(el.shadowRoot)
      for (const item of required) {
        if (!item.el && item.selector && el.matches(item.selector)) item.el = el
      }
      if (el.tagName === 'TITLE' && el.parentElement === document.head) {
        if (document.title !== 'ScreenSafe') {
          title = document.title
          document.title = 'ScreenSafe'
        }
        return
      }
      if (/^(SCRIPT|STYLE|META|LINK|NOSCRIPT|HEAD|HTML)$/.test(el.tagName)) return
      const tip = el.getAttribute('title')
      if (tip) {
        tips.set(el, tip)
        el.setAttribute('data-ss-tip', '')
        el.removeAttribute('title')
      }
      let hide =
        userSelectors.some((s) => el.matches(s)) ||
        (c.user &&
          el.matches('[itemprop="alternateName"],[autocomplete~="username" i],[role="tooltip"]')) ||
        (c.avatar && el.matches(avatar))
      if (el.shadowRoot)
        for (const n of el.shadowRoot.childNodes)
          if (n.nodeType === 3 && sensitive(n.textContent!, c)) hide = true
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        hide ||=
          sensitive(el.value, c) ||
          sensitive(el.placeholder, c) ||
          (c.email && el.type === 'email') ||
          (c.phone && el.type === 'tel')
      }
      if (!hide) {
        for (let n = el.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3 && sensitive(n.textContent!, c)) {
            hide = true
            break
          }
        }
      }
      if (hide) el.setAttribute(mask, mode)
      else el.removeAttribute(mask)
    }
    function enqueue(el: Element, deep: boolean) {
      cache.delete(el)
      if (!el.isConnected) return
      if (!scanning && !collecting) el.setAttribute(wait, '')
      pending.set(el, deep || !!pending.get(el))
      schedule()
    }
    function slice() {
      if (stopped) return
      const start = performance.now()
      try {
        let count = 0
        while (backlog.length) {
          const last = backlog[backlog.length - 1]
          if (last.next().done) backlog.pop()
          if (++count % 32 === 0 && performance.now() - start >= 4) {
            channel.port2.postMessage(0)
            return
          }
        }
        while (cursor || pending.size) {
          if (!cursor) {
            const [el, deep] = pending.entries().next().value!
            pending.delete(el)
            base = el
            if (el.isConnected) {
              inspect(el)
              if (deep) cursor = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT)
            }
          }
          if (cursor) {
            if (!base!.contains(cursor.currentNode)) cursor.currentNode = base!
            const next = cursor.nextNode()
            if (next) {
              // A reattached subtree may have changed while disconnected.
              if (!scanning) cache.delete(next as Element)
              inspect(next as Element)
            } else cursor = undefined
          }
          if (!cursor && base && !pending.has(base)) base.removeAttribute(wait)
          if (++count % 16 === 0 && performance.now() - start >= 4) {
            channel.port2.postMessage(0)
            return
          }
        }
        scheduled = false
        base = undefined
        if (scanning && document.readyState !== 'loading' && document.documentElement) {
          if (document.title !== 'ScreenSafe' && document.head) {
            title = document.title
            document.title = 'ScreenSafe'
          }
          scanning = false
          document.documentElement.setAttribute(ready, '')
        }
        if (!scanning) verify()
        if (collecting) {
          collecting = false
          document.documentElement?.removeAttribute(busy)
        }
      } catch {
        failClosed()
      }
    }
    channel.port1.onmessage = slice
    function* collectMutations(records: MutationRecord[]) {
      let removed = false
      for (const r of records) {
        yield
        const target = r.target
        if (r.type === 'childList') {
          let textChanged = false
          for (const n of r.addedNodes) {
            yield
            if (n instanceof Element) enqueue(n, true)
            else if (n.nodeType === 3) textChanged = true
          }
          if (
            target instanceof Element &&
            (textChanged ||
              target.tagName === 'TITLE' ||
              (r.removedNodes.length && target.hasAttribute(mask)))
          )
            enqueue(target, false)
          if (target instanceof ShadowRoot) enqueue(target.host, false)
          if (r.removedNodes.length) removed = true
        } else if (r.type === 'characterData') {
          if (target.parentElement) enqueue(target.parentElement, false)
          else if (target.parentNode instanceof ShadowRoot) enqueue(target.parentNode.host, false)
        } else if (target instanceof Element) enqueue(target, false)
      }
      if (removed)
        for (const root of shadows) {
          yield
          if (!root.host.isConnected) shadows.delete(root)
        }
    }
    const observer = new MutationObserver((records) => {
      try {
        collectBatch(records)
      } catch {
        failClosed()
      }
    })
    function collectBatch(records: MutationRecord[]) {
      const iterator = collectMutations(records)
      // The small batch path doesn't touch any unaffected container.
      for (let i = 0; i < 96; i++) {
        if (iterator.next().done) {
          if (!scanning && required.length) verify()
          return
        }
      }
      collecting = true
      document.documentElement?.setAttribute(busy, '')
      backlog.push(iterator)
      schedule()
    }
    const watch = {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        'value',
        'type',
        'placeholder',
        'title',
        'alt',
        'aria-label',
        'class',
        'id',
        'role',
        'autocomplete',
        'itemprop',
      ],
    }
    function observeShadow(s: ShadowRoot) {
      if (shadows.has(s)) return
      shadows.add(s)
      if (!s.adoptedStyleSheets.includes(sheet))
        s.adoptedStyleSheets = [...s.adoptedStyleSheets, sheet, ruleSheet, revealSheet]
      observer.observe(s, watch)
      for (const el of s.children) enqueue(el, true)
    }
    document.addEventListener(
      'ss-shadow',
      (e) => {
        const host = e.composedPath()[0]
        if (host instanceof Element && host.shadowRoot) observeShadow(host.shadowRoot)
      },
      opts
    )
    for (const type of ['input', 'change', 'ss-value'])
      document.addEventListener(
        type,
        (e) => {
          const el = e.composedPath()[0]
          if (el instanceof Element) enqueue(el, false)
        },
        opts
      )
    observer.observe(document, watch)
    window.addEventListener(
      'pageshow',
      (e) => {
        if (e.persisted) read(key).then(configure).catch(failClosed)
      },
      opts
    )
    if (document.documentElement) enqueue(document.documentElement, true)
    document.addEventListener(
      'DOMContentLoaded',
      () => enqueue(document.documentElement, false),
      opts
    )
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== ruleSheet)
      cancel()
      chrome.runtime.onMessage.removeListener(message)
      stopped = true
      observer.disconnect()
      events.abort()
      channel.port1.close()
      channel.port2.close()
      for (const root of [document, ...shadows]) {
        for (const el of root.querySelectorAll(
          '[data-ss-mask],[data-ss-tip],[data-ss-wait],[data-ss-block],[data-ss-busy]'
        )) {
          el.removeAttribute(mask)
          el.removeAttribute(wait)
          el.removeAttribute(block)
          el.removeAttribute(busy)
          el.removeAttribute('data-ss-tip')
          const tip = tips.get(el)
          if (tip && !el.hasAttribute('title')) el.setAttribute('title', tip)
        }
        if (root instanceof ShadowRoot)
          root.adoptedStyleSheets = root.adoptedStyleSheets.filter(
            (s) => s !== sheet && s !== ruleSheet
          )
      }
      if (document.title === 'ScreenSafe') document.title = title
    }
  }
  function configure(c: Config) {
    if (lifetime.signal.aborted) return
    document.documentElement?.removeAttribute(ready)
    cleanup()
    if (c.enabled) {
      try {
        cleanup = run(c)
      } catch {
        notify('!')
      }
    } else {
      document.documentElement?.setAttribute(ready, '')
      cleanup = () => {}
      document.dispatchEvent(new Event('ss-stop'))
      globalState.ssStop?.()
    }
  }
  let received = false
  function changed(changes: Record<string, chrome.storage.StorageChange>) {
    if (changes[key]) received = true
    if (changes[key]) configure({ ...defaults, ...(changes[key].newValue as Config) })
  }
  globalState.ssStop = () => {
    lifetime.abort()
    cleanup()
    cleanup = () => {}
    chrome.storage.onChanged.removeListener(changed)
    delete globalState.ssStop
  }
  chrome.storage.onChanged.addListener(changed)
  read(key)
    .then((c) => {
      if (!received) configure(c)
    })
    .catch(() => notify('!'))
}
