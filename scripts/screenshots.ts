/** Retakes the pictures in the README from the built site. Usage: npm run build && node scripts/screenshots.ts */
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const server = await preview({ preview: { port: 4189 }, logLevel: 'error' }), base = server.resolvedUrls!.local[0].replace(/\/$/, '')
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 })
const done = Object.fromEntries((await import('./content-lib.ts')).files().filter(f => /lessons\/(judgement|safe-delivery|linux|databases|networks)\//.test(f)).map(f => ['learn/' + f.split('lessons/')[1].replace('.md', ''), 1]))
await p.addInitScript(d => localStorage.setItem('running-dev-v1', JSON.stringify({ v: 1, stage: 4, done: d })), done)
await p.goto(base + '/learn/safe-delivery/canary-size'); await p.waitForTimeout(600); await p.evaluate(() => scrollTo(0, 860)); await p.locator('#cshare').waitFor(); await p.waitForTimeout(400); await p.screenshot({ path: 'docs/images/lesson.png' })
await p.goto(base + '/incident/retry-storm'); await p.waitForTimeout(500)
await p.locator('.opts button').nth(1).click(); await p.getByRole('button', { name: '70%' }).click(); await p.getByRole('button', { name: 'Start the clock' }).click(); await p.getByRole('button', { name: 'Roll back the release' }).click(); await p.waitForTimeout(3000); await p.getByRole('button', { name: '30%' }).click(); await p.waitForTimeout(2500)
await p.evaluate(() => scrollTo(0, 60)); await p.screenshot({ path: 'docs/images/incident.png' })
await p.goto(base + '/games'); await p.waitForTimeout(600); await p.screenshot({ path: 'docs/images/games.png' })
const first = await b.newPage({ viewport: { width: 1200, height: 630 } }) // a first visit, for the link preview and the README
await first.goto(base + '/'); await first.waitForTimeout(900); await first.screenshot({ path: 'public/og.png' })
await first.setViewportSize({ width: 1440, height: 877 }); await first.waitForTimeout(400); await first.screenshot({ path: 'docs/images/home.png' })
await b.close(); await server.close(); process.exit(0)
