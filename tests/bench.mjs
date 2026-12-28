import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { build } from 'esbuild'
const ext = path.resolve('.bench-extension')
fs.cpSync('dist', ext, { recursive: true })
const manifest = JSON.parse(fs.readFileSync('dist/manifest.json'))
const key = 'http://localhost/*'
manifest.host_permissions = [key]
fs.writeFileSync(ext + '/manifest.json', JSON.stringify(manifest))
// Instrument the test build only. Track both record collection and processing slices.
const source = fs.readFileSync('src/content/main.ts', 'utf8')
const measured = source
  .replace(
    'function slice()',
    `function slice(){
 const t=performance.now()
 try{work()}finally{performance.measure('ss-slice',{start:t})}
 }
 function work()`
  )
  .replace(
    'function collectBatch(records: MutationRecord[])',
    `function collectBatch(records:MutationRecord[]){
      const t=performance.now()
      try{collect(records)}finally{performance.measure('ss-collect',{start:t})}
    }
    function collect(records:MutationRecord[])`
  )
await build({
  entryPoints: ['src/content/generic.ts'],
  bundle: true,
  minify: true,
  target: 'chrome120',
  outdir: ext,
  loader: { '.css': 'text' },
  plugins: [
    {
      name: 'measure',
      setup(b) {
        b.onLoad({ filter: /main\.ts$/ }, () => ({ contents: measured, loader: 'ts' }))
      },
    },
  ],
})
const ctx = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
})
const summary = (values) => {
  const v = values.slice().sort((a, b) => a - b)
  const at = (q) => Number(v[Math.ceil(q * v.length) - 1]?.toFixed(2))
  return { n: v.length, median: at(0.5), p95: at(0.95), max: at(1) }
}
try {
  const w = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const ui = await ctx.newPage()
  await ui.goto(new URL('options.html', w.url()).href)
  await ui.evaluate((save) => chrome.runtime.sendMessage({ save, config: { enabled: true } }), key)
  const p = await ctx.newPage()
  await p.route('http://localhost/**', (r) =>
    r.fulfill({ contentType: 'text/html', path: 'tests/benchmark.html' })
  )
  const runs = [],
    slices = [],
    collect = []
  for (let i = 0; i < 15; i++) {
    await p.goto('http://localhost/benchmark.html')
    await p.waitForFunction(() => window.timing, null, { timeout: 5000 })
    const t = await p.evaluate(() => window.timing)
    assert.equal(t.guard, '0')
    assert.equal(t.masks, 500)
    runs.push(t)
    slices.push(
      ...(await p.evaluate(() => performance.getEntriesByName('ss-slice').map((e) => e.duration)))
    )
    collect.push(
      ...(await p.evaluate(() => performance.getEntriesByName('ss-collect').map((e) => e.duration)))
    )
  }
  const batch = await p.evaluate(async () => {
    const totals = []
    performance.clearMeasures()
    for (let i = 0; i < 150; i++) {
      await new Promise((r) => requestAnimationFrame(r))
      const time = performance.now()
      addRows(10)
      await new Promise((resolve) => {
        const check = () => {
          if (
            feed.lastChild.hasAttribute('data-ss-mask') &&
            !feed.lastChild.hasAttribute('data-ss-wait')
          )
            resolve()
          else setTimeout(check, 0)
        }
        queueMicrotask(() => queueMicrotask(check))
      })
      totals.push(performance.now() - time)
    }
    return {
      totals,
      slices: performance.getEntriesByName('ss-slice').map((e) => e.duration),
      collect: performance.getEntriesByName('ss-collect').map((e) => e.duration),
    }
  })
  assert(slices.length && collect.length)
  const burst = await p.evaluate(async () => {
    performance.clearMeasures()
    let exposed = false,
      frames = 0
    const t = performance.now()
    addRows(5000)
    await new Promise((resolve) => {
      const check = () => {
        const root = document.documentElement
        const covered = getComputedStyle(root).opacity === '0'
        if (!covered) {
          if (!feed.lastChild.hasAttribute('data-ss-mask')) exposed = true
          resolve()
        } else {
          frames++
          requestAnimationFrame(check)
        }
      }
      requestAnimationFrame(check)
    })
    return {
      exposed,
      frames,
      elapsed: performance.now() - t,
      masks: document.querySelectorAll('p[data-ss-mask]').length,
      slices: performance.getEntriesByName('ss-slice').map((e) => e.duration),
      collect: performance.getEntriesByName('ss-collect').map((e) => e.duration),
    }
  })
  assert(!burst.exposed)
  assert.equal(burst.masks, 1800)
  const typing = await p.evaluate(async () => {
    const field = document.createElement('input')
    document.body.append(field)
    const times = [],
      frames = []
    let previous = 0
    for (let i = 0; i < 120; i++) {
      const tick = await new Promise(requestAnimationFrame)
      if (previous) frames.push(tick - previous)
      previous = tick
      scrollBy(0, 60)
      const now = performance.now()
      field.value = i % 2 ? 'typing@example.test' : 'typing'
      await new Promise((r) => queueMicrotask(() => queueMicrotask(r)))
      times.push(performance.now() - now)
      if (field.hasAttribute('data-ss-mask') !== !!(i % 2)) throw Error('typing failed')
    }
    return { frames, times }
  })
  console.log(
    JSON.stringify(
      {
        browser: ctx.browser().version(),
        cpu: os.cpus()[0].model,
        platform: os.platform(),
        units: 'ms',
        coldFromDomConstruction: summary(runs.map((t) => t.fromBuildStart)),
        coldFromDomBuilt: summary(runs.map((t) => t.fromBuildEnd)),
        coldSlices: summary(slices),
        coldCollection: summary(collect),
        tenRows: summary(batch.totals),
        batchSlices: summary(batch.slices),
        batchCollection: summary(batch.collect),
        burst5000: {
          elapsed: burst.elapsed,
          coveredFrames: burst.frames,
          slices: summary(burst.slices),
          collection: summary(burst.collect),
        },
        field: summary(typing.times),
        frameIntervalWhileScrolling: summary(typing.frames),
      },
      null,
      2
    )
  )
} finally {
  await ctx.close()
}
