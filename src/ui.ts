import { Config, read, site } from './shared'
import { sites, adapterId } from './sites'
const popup = document.body.className === 'popup'
const area = document.querySelector('#sites')!
const errorBox = document.querySelector('[role=alert]')!
function report(e: unknown) {
  errorBox.textContent = e instanceof Error ? e.message : String(e)
}
function add<T extends keyof HTMLElementTagNameMap>(root: Element, tag: T, text = '', cls = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = cls
  root.append(node)
  return node
}
function button(root: Element, label: string, fn: () => Promise<unknown> | void, cls = '') {
  const b = add(root, 'button', label, cls)
  b.onclick = async () => {
    b.disabled = true
    errorBox.textContent = ''
    try {
      await fn()
    } catch (e) {
      report(e)
    } finally {
      b.disabled = false
    }
  }
  return b
}
function field(root: Element, label: string, value = '') {
  const input = add(root, 'input')
  input.type = 'text'
  input.placeholder = label
  input.value = value
  input.setAttribute('aria-label', label)
  input.maxLength = 250
  return input
}
function selector(s: string) {
  s = s.trim()
  if (!s || s.length > 250 || !/^[-\w.*# >]+$/.test(s) || !CSS.supports('selector(' + s + ')'))
    throw Error('Use a tag, .class, #id or a child path such as main > .name.')
  return s
}
async function render(key: string, tabId?: number) {
  const c = await read(key)
  const id = adapterId(key),
    adapter = id && sites[id]
  const card = add(area, 'section')
  const line = add(card, 'div', '', 'row')
  add(line, 'h2', key.slice(0, -2))
  const state = add(line, 'span', c.enabled ? 'Enabled' : 'OFF', 'badge')
  const status = tabId ? await chrome.action.getBadgeText({ tabId }) : ''
  if (tabId && c.enabled) {
    state.textContent = status === 'ON' || status === 'ALL' ? status : 'Check'
    if (state.textContent === 'Check') state.classList.add('attention')
    // A scan may finish while this popup is open. Avoid stale green states.
    const timer = setInterval(async () => {
      const current = await chrome.action.getBadgeText({ tabId })
      if (current !== status) {
        clearInterval(timer)
        location.reload()
      }
    }, 400)
  }
  async function save(patch: Partial<Config>) {
    const next = { ...c, ...patch }
    if (next.enabled && !c.enabled && !(await chrome.permissions.request({ origins: [key] })))
      throw Error('Site access declined. Protection stays off.')
    const response = await chrome.runtime.sendMessage({ save: key, config: next })
    if (response?.error) throw Error(response.error)
    location.reload()
  }
  if (tabId && c.enabled && !['ON', 'ALL'].includes(status)) {
    add(
      card,
      'p',
      status === '!'
        ? 'Stop sharing. A layout pattern or saved rule may be missing. Check your rules, or turn protection off and repeat setup privately.'
        : 'Keep sharing paused until ON or ALL appears. If the scan stalls, reload the tab.',
      'warn'
    )
    button(card, 'Mask the entire page', () => save({ whole: true }))
  }
  if (adapter && !c.whole) {
    add(
      card,
      'p',
      adapter.name + ' uses local layout patterns. Check names and avatars before sharing.'
    )
    if (!c.anchor)
      add(card, 'p', 'Until setup is complete, enabling protection hides this page.', 'warn')
    if (tabId && !c.enabled)
      button(card, 'Set up by clicking examples', async () => {
        if (
          !confirm(
            'Set up privately with screen sharing stopped. The page will remain visible during setup. Continue?'
          )
        )
          return
        if (!(await chrome.permissions.request({ origins: [key] }))) return
        await chrome.runtime.sendMessage({ setup: key, tabId })
        window.close()
      })
  }
  button(
    card,
    c.enabled ? 'Turn off protection' : 'Turn on protection',
    () => save({ enabled: !c.enabled }),
    'primary'
  )
  if (tabId) {
    const shortcuts = add(card, 'div', '', 'shortcuts')
    for (const [label, combo] of [
      ['Toggle', 'Alt + Shift + S'],
      ['Hold to reveal', 'Alt + Shift + R'],
    ]) {
      const row = add(shortcuts, 'div', '', 'row')
      add(row, 'small', label)
      add(row, 'kbd', combo)
    }
    if (c.enabled && !c.whole && status === 'ON')
      button(add(card, 'div', '', 'row'), 'Pick an element to hide', async () => {
        if (!(await chrome.tabs.sendMessage(tabId, { pick: true }, { frameId: 0 })))
          throw Error('Reload the page and try again.')
        window.close()
      })
  }
  const controls = add(card, 'details')
  add(controls, 'summary', 'Masking preferences')
  controls.open = !popup || !adapter
  const switches = [
    ['email', 'Email addresses'],
    ['phone', 'Phone numbers'],
    ['user', 'Usernames'],
    ['avatar', 'Avatars'],
    ['whole', 'Entire page (solid)'],
    ['blur', 'Use blur instead of solid'],
  ] as const
  for (const [name, label] of switches) {
    const input = add(add(controls, 'label', label), 'input')
    input.type = 'checkbox'
    input.checked = c[name]
    input.onchange = () =>
      save({ [name]: input.checked }).catch((e) => {
        input.checked = c[name]
        report(e)
      })
  }
  add(
    controls,
    'p',
    'Weak blur can sometimes be reversed. Solid masking is safer.',
    c.blur ? 'warn' : ''
  )
  const details = add(card, 'details')
  add(details, 'summary', 'Hidden elements and rules (' + c.rules.length + ')')
  details.open = !popup || c.rules.length > 0
  for (const [i, r] of c.rules.entries()) {
    const row = add(details, 'div', '', 'row')
    const name = field(row, 'Rule name', r.name)
    button(row, 'Rename', () =>
      save({
        rules: c.rules.map((rule, j) =>
          i === j ? { ...rule, name: name.value.trim() || 'Hidden element' } : rule
        ),
      })
    )
    button(row, 'Delete', () => save({ rules: c.rules.filter((_, j) => i !== j) }))
    add(details, 'code', r.selector)
  }
  add(
    details,
    'p',
    'Use stable CSS selectors. Avoid private text or account IDs. Picked paths can move when a page changes.'
  )
  const name = field(details, 'Rule name')
  const pattern = field(details, 'CSS selector, e.g. .private')
  button(details, 'Add rule', () =>
    save({
      rules: [
        ...c.rules,
        { name: name.value.trim() || 'Hidden element', selector: selector(pattern.value) },
      ],
    })
  )
  if (adapter) {
    const panel = add(card, 'details')
    add(panel, 'summary', adapter.name + ' layout patterns')
    add(
      panel,
      'p',
      'The page stays hidden if a required pattern has no match. Use the popup with protection off for guided setup.'
    )
    const anchor = field(panel, adapter.anchor, c.anchor)
    const names = field(panel, adapter.user, c.names)
    const pictures = field(panel, 'Avatar', c.pictures)
    button(panel, 'Save patterns', () =>
      save({
        anchor: selector(anchor.value),
        names: selector(names.value),
        pictures: selector(pictures.value),
      })
    )
  }
  if (!popup && !c.enabled)
    button(card, 'Forget site and remove access', async () => {
      await chrome.permissions.remove({ origins: [key] })
      await chrome.storage.local.remove(key)
      location.reload()
    })
}
async function init() {
  if (popup) {
    document
      .querySelector('#settings')!
      .addEventListener('click', () => chrome.runtime.openOptionsPage())
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.url || !/^https?:/.test(tab.url)) throw Error('Open a regular HTTP or HTTPS page.')
    await render(site(tab.url), tab.id)
  } else {
    add(area, 'h2', 'Website settings')
    add(area, 'p', 'Manage each site separately. Enable a new site from the toolbar popup.')
    for (const key of Object.keys(await chrome.storage.local.get(null)).sort()) await render(key)
  }
}
init().catch(report)
