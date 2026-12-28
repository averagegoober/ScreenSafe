import { read, site, Config } from './shared'
import { calibrate } from './content/setup'
import { adapterId, sites } from './sites'
const api = chrome.scripting
const action = chrome.action
const ids = (key: string) => ['ss-' + key, 'shadow-' + key]
async function badge(tabId: number, text: string) {
  await action.setBadgeText({ tabId, text })
  await action.setBadgeBackgroundColor({
    tabId,
    color: text === 'ON' || text === 'ALL' ? '#137961' : text === 'OFF' ? '#485466' : '#ae4214',
  })
  await action.setTitle({
    tabId,
    title: text === '!' ? 'ScreenSafe needs attention. Open the popup.' : 'ScreenSafe · ' + text,
  })
}
void action.setBadgeText({ text: 'OFF' })
async function save(key: string, c: Config) {
  const script = (adapterId(key) || 'generic') + '.js'
  const [id, hook] = ids(key)
  const registrations = await api.getRegisteredContentScripts({ ids: [id, hook] })
  const fresh = registrations.length !== 2
  const tabs = await chrome.tabs.query({ url: key })
  if (c.enabled && !(await chrome.permissions.contains({ origins: [key] })))
    throw Error('Grant access from the site popup first.')
  if (!c.enabled || fresh) {
    if (registrations.length)
      await api.unregisterContentScripts({ ids: registrations.map((r) => r.id) })
  }
  const spec = {
    matches: [key],
    runAt: 'document_start' as const,
    allFrames: true,
    matchOriginAsFallback: true,
  }
  if (c.enabled && fresh) {
    await api.registerContentScripts([
      { ...spec, id: hook, js: ['shadow.js'], world: 'MAIN' },
      { ...spec, id, css: ['guard.css'], js: [script] },
    ])
  }
  await Promise.all(tabs.map((t) => badge(t.id!, c.enabled ? '…' : 'OFF')))
  await chrome.storage.local.set({ [key]: c })
  if (!c.enabled) return
  await Promise.all(
    tabs.map(async (tab) => {
      const tabId = tab.id!
      try {
        if (
          !fresh &&
          (await chrome.tabs.sendMessage(tabId, { probe: true }, { frameId: 0 }).catch(() => false))
        )
          return
        // Do not apply the top-level site's settings to unrelated frames.
        const frames = await api.executeScript({
          target: { tabId, allFrames: true },
          func: () => self.origin,
        })
        const frameIds = frames
          .filter((f) => f.result && f.result !== 'null' && site(f.result) === key)
          .map((f) => f.frameId)
        if (!frameIds.includes(0)) throw Error('Page changed during activation')
        const target = { tabId, frameIds }
        await api.insertCSS({ target, files: ['guard.css'] })
        await api.executeScript({ target, files: ['shadow.js'], world: 'MAIN' })
        await api.executeScript({ target, files: [script] })
      } catch {
        await badge(tabId, '!')
      }
    })
  )
}
let sequence = Promise.resolve()
function serialize(job: () => Promise<void>) {
  const result = sequence.then(job)
  sequence = result.catch(() => {})
  return result
}
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (m.status && s.tab?.id && !s.frameId) void badge(s.tab.id, m.status)
  if (m.picked && s.url) {
    const key = site(s.url)
    serialize(async () => {
      const c = await read(key)
      if (c.enabled) await save(key, { ...c, rules: [...c.rules, m.picked] })
    }).then(
      () => reply(true),
      () => reply(false)
    )
    return true
  }
  if (m.setup && s.url?.startsWith(chrome.runtime.getURL(''))) {
    const key = m.setup,
      id = adapterId(key)
    if (!id) return
    const meta = sites[id]
    void api
      .executeScript({
        target: { tabId: m.tabId },
        func: calibrate,
        args: [['the ' + meta.anchor, 'a ' + meta.user, 'an avatar']],
      })
      .then(([frame]) => {
        if (!frame?.result) return
        const [anchor, names, pictures] = frame.result
        return serialize(async () => {
          const c = await read(key)
          if (!c.enabled) await save(key, { ...c, anchor, names, pictures, enabled: true })
        })
      })
      .catch(() => badge(m.tabId, '!'))
    reply(true)
    return
  }
  if (m.save && s.url?.startsWith(chrome.runtime.getURL(''))) {
    serialize(() => save(m.save, m.config)).then(
      () => reply({ ok: true }),
      (e) => reply({ error: e.message })
    )
    return true
  }
})
chrome.commands.onCommand.addListener(async (_, tab) => {
  if (!tab?.id || !tab.url || !/^https?:/.test(tab.url)) return
  const key = site(tab.url)
  if (!(await chrome.permissions.contains({ origins: [key] }))) {
    try {
      await chrome.permissions.request({ origins: [key] })
    } catch {
      await action.openPopup()
      return
    }
    if (!(await chrome.permissions.contains({ origins: [key] }))) return
  }
  await serialize(async () => {
    const c = await read(key)
    await save(key, { ...c, enabled: !c.enabled })
  }).catch(() => badge(tab.id!, '!'))
})
chrome.permissions.onRemoved.addListener(() => {
  void serialize(async () => {
    for (const [key, value] of Object.entries(await chrome.storage.local.get(null))) {
      if ((value as Config).enabled && !(await chrome.permissions.contains({ origins: [key] })))
        await save(key, { ...(value as Config), enabled: false })
    }
  })
})
