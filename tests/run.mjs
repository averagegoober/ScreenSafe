import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
const ext = path.resolve('.test-extension')
fs.cpSync('dist', ext, { recursive: true })
const manifest = JSON.parse(fs.readFileSync('dist/manifest.json'))
const hosts = ['discord.com', 'mail.google.com', 'github.com', 'web.whatsapp.com', 'chatgpt.com']
manifest.host_permissions = ['http://localhost/*', ...hosts.map((h) => 'https://' + h + '/*')]
fs.writeFileSync(ext + '/manifest.json', JSON.stringify(manifest))
const ctx = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
})
try {
  ctx.setDefaultTimeout(4000)
  const w = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 5000 }))
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log(e.message))
  p.on('console', (m) => console.log(m.text()))
  await p.route('http://localhost/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<main><span>test@example.org</span><b>normal</b></main>',
    })
  )
  const key = 'http://localhost/*'
  const ui = await ctx.newPage()
  await ui.goto(new URL('options.html', w.url()).href)
  async function save(key, config) {
    const result = await ui.evaluate(
      ([save, config]) => chrome.runtime.sendMessage({ save, config }),
      [key, config]
    )
    assert(result.ok, result.error)
  }
  const enabled = {
    enabled: true,
    user: true,
    email: true,
    phone: true,
    avatar: true,
    anchor: '',
    names: '',
    pictures: '',
    rules: [],
  }
  await p.goto('http://localhost/')
  const popup = await ctx.newPage()
  await popup.setViewportSize({ width: 364, height: 640 })
  await p.bringToFront()
  await popup.goto(new URL('popup.html', w.url()).href)
  await popup.getByText('Turn on protection', { exact: true }).click()
  await popup.waitForURL('**/popup.html')
  await p.waitForSelector('[data-ss-mask]', { state: 'attached', timeout: 3000 })
  await p.reload()
  await p.waitForSelector('[data-ss-ready]', { state: 'attached', timeout: 3000 })
  assert.equal(await p.locator('span').evaluate((e) => getComputedStyle(e).opacity), '0')
  await p.evaluate(() => {
    const host = document.createElement('div')
    host.attachShadow({ mode: 'open' }).innerHTML = '<i title="tooltip">a@b.net</i>'
    document.body.append(host)
    document.querySelector('b').firstChild.data = '415-555-0181'
    document.title = 'Secret'
    document.body.insertAdjacentHTML(
      'beforeend',
      '<input value="a@b.net"><div contenteditable>u@example.org</div>'
    )
  })
  await p.waitForFunction(
    () =>
      document.querySelectorAll('[data-ss-mask]').length === 4 && document.title === 'ScreenSafe',
    null,
    { timeout: 3000 }
  )
  assert.equal(await p.locator('i').evaluate((e) => getComputedStyle(e).opacity), '0')
  await p.evaluate(() => (document.querySelector('b').textContent = 'ok'))
  await p.waitForFunction(() => !document.querySelector('b').hasAttribute('data-ss-mask'))
  await p.evaluate(() => {
    document.querySelector('input').value = 'public'
    const div = document.createElement('aside')
    document.body.append(div)
  })
  await p.waitForFunction(
    () => !document.querySelector('input').hasAttribute('data-ss-mask'),
    null,
    { timeout: 2000 }
  )
  await p.evaluate(() => {
    document.querySelector('input').value = 'new@example.test'
    document.querySelector('aside').attachShadow({ mode: 'open' }).innerHTML =
      '<strong>late@example.test</strong>'
    const frame = document.createElement('iframe')
    frame.src = '/frame.html'
    document.body.append(frame)
  })
  await p.waitForSelector('input[data-ss-mask]', { state: 'attached', timeout: 2000 })
  await p.waitForSelector('strong[data-ss-mask]', { state: 'attached', timeout: 2000 })
  await p
    .frameLocator('iframe')
    .locator('span[data-ss-mask]')
    .waitFor({ state: 'attached', timeout: 2500 })
  console.log('dynamic, input setter, shadow, same-origin frame, title passed')
  const opacity = () => p.locator('span').evaluate((e) => getComputedStyle(e).opacity)
  await p.bringToFront()
  await p.keyboard.down('Alt')
  await p.keyboard.down('Shift')
  await p.keyboard.down('r')
  assert.equal(await opacity(), '1')
  await p.keyboard.up('r')
  assert.equal(await opacity(), '0')
  await p.keyboard.down('r')
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await opacity(), '0')
  await p.keyboard.up('r')
  await p.keyboard.up('Shift')
  await p.keyboard.up('Alt')
  await p.keyboard.down('Alt')
  await p.keyboard.down('Shift')
  await p.keyboard.down('r')
  assert.equal(await opacity(), '1')
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  assert.equal(await opacity(), '0')
  await p.keyboard.up('r')
  await p.keyboard.up('Shift')
  await p.keyboard.up('Alt')
  await p.evaluate(() => {
    const el = document.createElement('div')
    el.innerHTML =
      '<span role="tooltip">Display name</span><input autocomplete="username" value="demo"><img alt="Sample avatar"><a title="private tip">Click here</a>'
    el.id = 'extra'
    el.querySelector('a').onclick = () => {
      el.dataset.clicked = 'true'
    }
    document.body.append(el)
  })
  await p.waitForFunction(() => document.querySelectorAll('#extra [data-ss-mask]').length === 3)
  assert.equal(await p.locator('#extra a').getAttribute('title'), null)
  await p.click('#extra a')
  assert.equal(await p.locator('#extra').getAttribute('data-clicked'), 'true')
  await p.evaluate(() => document.getElementById('extra').remove())
  assert.equal(await p.locator('main span').textContent(), 'test@example.org')
  console.log(
    'trusted hold, key release, blur, visibility reset, tooltip, username, avatar, click passed'
  )
  async function send(message) {
    return w.evaluate(
      async (m) =>
        chrome.tabs.sendMessage((await chrome.tabs.query({ url: 'http://localhost/*' }))[0].id, m, {
          frameId: 0,
        }),
      message
    )
  }
  await send({ pick: true })
  await p.hover('b')
  assert(await p.locator('[data-ss-hover]').count())
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('[data-ss-hover]').count(), 0)
  await send({ pick: true })
  await p.click('b')
  await p.waitForFunction(() => document.querySelector('b').hasAttribute('data-ss-mask'))
  await p.waitForTimeout(100)
  assert.equal(
    (await w.evaluate(async (k) => (await chrome.storage.local.get(k))[k].rules, key)).length,
    1
  )
  await p.reload()
  await p.waitForSelector('b[data-ss-mask]', { state: 'attached', timeout: 2000 })
  await w.evaluate(
    (k) =>
      chrome.storage.local.set({
        [k]: { enabled: true, rules: [{ name: 'main', selector: 'main' }] },
      }),
    key
  )
  await p.waitForSelector('main[data-ss-mask]', { state: 'attached', timeout: 2000 })
  await ui.reload()
  await ui.getByPlaceholder('Rule name').first().fill('My selection')
  await ui.getByText('Rename', { exact: true }).click()
  await ui.waitForFunction(
    () => document.querySelector('input[placeholder="Rule name"]')?.value === 'My selection'
  )
  await ui.getByText('Delete', { exact: true }).click()
  await p.waitForFunction(() => !document.querySelector('main[data-ss-mask]'))
  await ui.waitForSelector('text=Hidden elements and rules (0)')

  await ui
    .locator('details')
    .last()
    .evaluate((e) => (e.open = true))
  await ui.getByPlaceholder('CSS selector', { exact: false }).fill('.not-here')
  await ui.getByText('Add rule').click()
  await p.waitForSelector('[data-ss-block]', { state: 'attached' })
  await save(key, { ...enabled, blur: true })
  await p.waitForFunction(() =>
    getComputedStyle(document.querySelector('span')).filter.includes('blur')
  )
  console.log('picker, persistence, custom rule, rename/delete, blur passed')
  await save(key, { ...enabled, enabled: false })
  await p.waitForFunction(() => !document.querySelector('[data-ss-mask]'))
  assert.equal((await w.evaluate(() => chrome.scripting.getRegisteredContentScripts())).length, 0)
  await p.evaluate(() => (document.querySelector('b').textContent = 'off@example.org'))
  assert.equal(await p.locator('b').getAttribute('data-ss-mask'), null)
  assert.equal(
    await p.evaluate(() => Element.prototype.attachShadow.toString().includes('[native code]')),
    true
  )
  assert(
    !JSON.stringify(await w.evaluate(() => chrome.storage.local.get(null))).includes('example.org')
  )
  await p.reload()
  assert.equal(await opacity(), '1')
  await p.bringToFront()
  await popup.goto(new URL('popup.html', w.url()).href)
  await popup.getByText('Turn on protection', { exact: true }).waitFor()
  await popup.screenshot({ path: '.test-extension/popup.png', fullPage: true })
  console.log('popup, mask + disable passed')
  await p.route('https://**/*', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<main><article><span class="author">Demo Name</span><img class="photo"></article></main>',
    })
  )
  await p.goto('https://discord.com/')
  const tabId = await w.evaluate(
    async () => (await chrome.tabs.query({ url: 'https://discord.com/*' }))[0].id
  )
  await ui.evaluate(
    (tabId) => chrome.runtime.sendMessage({ tabId, setup: 'https://discord.com/*' }),
    tabId
  )
  await p.waitForSelector('text=ScreenSafe setup')
  await p.click('main', { position: { x: 300, y: 5 } })
  await p.click('span')
  p.once('dialog', (d) => d.accept())
  await p.evaluate(() => document.querySelector('img').click())
  await p.waitForSelector('span[data-ss-mask]', { state: 'attached' })
  await p.waitForFunction(() => !document.querySelector('[data-ss-block]'))
  assert(
    !JSON.stringify(await w.evaluate(() => chrome.storage.local.get(null))).includes('Demo Name')
  )
  console.log('guided setup passed')
  await save('https://discord.com/*', { ...enabled, enabled: false })
  for (const host of hosts) {
    const match = 'https://' + host + '/*'
    await save(match, enabled)
    await p.goto('https://' + host + '/')
    await p.waitForSelector('[data-ss-block]', { state: 'attached', timeout: 2500 })
    const configured = { ...enabled, anchor: 'main', names: '.author', pictures: '.photo' }
    await save(match, configured)
    await p.waitForSelector('html[data-ss-ready]:not([data-ss-block])', {
      state: 'attached',
      timeout: 2500,
    })
    assert.equal(await opacity(), '0')
    await p.evaluate(() => {
      history.pushState(null, '', '/changed')
      document.querySelector('span').className = 'unknown'
    })
    await p.waitForSelector('[data-ss-block]', { state: 'attached', timeout: 2500 })
    await p.bringToFront()
    await p.keyboard.down('Alt')
    await p.keyboard.down('Shift')
    await p.keyboard.down('r')
    assert.equal(await p.locator('html').evaluate((el) => getComputedStyle(el).opacity), '0')
    await p.keyboard.up('r')
    await p.keyboard.up('Shift')
    await p.keyboard.up('Alt')
    await save(match, { ...configured, whole: true })
    assert.equal(await p.locator('html').evaluate((el) => getComputedStyle(el).opacity), '0')
    await save(match, { ...enabled, enabled: false })
    console.log(host, 'synthetic contract and failure passed')
  }
} finally {
  await ctx.close()
}
