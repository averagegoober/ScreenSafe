import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
// Intercept every request before navigating. No live Discord connection.
const ext = path.resolve('.soak-extension')
const key = 'https://discord.com/*'
fs.cpSync('dist', ext, { recursive: true })
const manifest = JSON.parse(fs.readFileSync('dist/manifest.json'))
manifest.host_permissions = [key]
fs.writeFileSync(ext + '/manifest.json', JSON.stringify(manifest))
const ctx = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
})
try {
  const w = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const ui = await ctx.newPage()
  await ui.goto(new URL('options.html', w.url()).href)
  await ui.evaluate(
    (save) =>
      chrome.runtime.sendMessage({
        save,
        config: { enabled: true, anchor: 'main', names: '.author', pictures: '.photo' },
      }),
    key
  )
  await ui.close()
  const p = await ctx.newPage()
  const client = await ctx.newCDPSession(p)
  await p.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<main></main>' }))
  await p.goto('https://discord.com/channels/fixture')
  await p.evaluate(() => {
    const root = document.querySelector('main')
    let i = 0
    function append() {
      const line = document.createElement('div')
      line.innerHTML =
        '<span class="photo"></span><span class="author">Example</span><span>chat ' +
        ++i +
        ' user@example.test</span>'
      root.append(line)
    }
    for (let j = 0; j < 1250; j++) append()
    window.batches = 0
    setInterval(() => {
      for (let j = 0; j < 5; j++) {
        root.firstChild.remove()
        append()
      }
      window.batches++
    }, 100)
  })
  await p.waitForFunction(
    () =>
      document.querySelectorAll('[data-ss-mask]').length === 3750 &&
      !document.documentElement.hasAttribute('data-ss-block')
  )
  const start = Date.now()
  for (let i = 0; i <= 30; i++) {
    await new Promise((r) => setTimeout(r, Math.max(0, start + i * 60000 - Date.now())))
    await client.send('HeapProfiler.collectGarbage')
    const { usedSize } = await client.send('Runtime.getHeapUsage')
    const { nodes } = await client.send('Memory.getDOMCounters')
    const info = await p.evaluate(() => ({
      batches: window.batches,
      masks: document.querySelectorAll('[data-ss-mask]').length,
      blocked: document.documentElement.hasAttribute('data-ss-block'),
    }))
    assert.equal(info.masks, 3750)
    assert(!info.blocked)
    console.log(JSON.stringify({ minutes: i, usedSize, nodes, ...info }))
  }
} finally {
  await ctx.close()
}
