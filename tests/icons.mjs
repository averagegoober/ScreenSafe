import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
const browser = await chromium.launch({ channel: 'chromium' })
try {
  const page = await browser.newPage()
  const svg = readFileSync('public/popup.html', 'utf8').match(/<svg[\s\S]*?<\/svg>/)[0]
  await page.setContent('<style>body{margin:0}svg{width:100vw;height:100vh}</style>' + svg)
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size })
    await page.screenshot({ path: 'public/icon' + size + '.png', omitBackground: true })
  }
} finally {
  await browser.close()
}
