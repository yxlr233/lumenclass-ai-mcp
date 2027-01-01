/**
 * AI-only acceptance test.
 *
 * Starts an isolated LumenClass server, enters a topic on the AI home page,
 * waits for the live Slidev deck generation and automatic AI teaching, then
 * checks the completion state and replay.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const edgePath = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const screenshotDir = path.join(root, 'tests', 'screenshots')
const dataDir = path.join(root, '.data', 'e2e-ai')

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as net.AddressInfo).port
      server.close(() => resolve(port))
    })
  })
}

async function waitForHealth(baseUrl: string, timeoutMs = 20_000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(`${baseUrl}/api/health`)
      if (response.ok)
        return
    }
    catch {
      // Server still booting.
    }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error('Server did not become healthy in time')
}

async function main(): Promise<void> {
  if (!existsSync(path.join(root, 'dist', 'web', 'index.html'))) {
    console.log('[e2e-ai] SKIP: run `pnpm build` first (dist/web missing).')
    return
  }
  if (!existsSync(edgePath)) {
    console.log('[e2e-ai] SKIP: Microsoft Edge was not found at', edgePath)
    return
  }
  rmSync(dataDir, { recursive: true, force: true })
  mkdirSync(dataDir, { recursive: true })
  mkdirSync(screenshotDir, { recursive: true })

  const port = await freePort()
  const baseUrl = `http://127.0.0.1:${port}`
  const child = spawn(process.execPath, [path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'src/server/index.ts'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dataDir,
      AI_API_KEY: '',
      AI_LECTURE_CHAR_DELAY_MS: '8',
      AI_LECTURE_SLIDE_DELAY_MS: '120',
    },
    stdio: 'ignore',
  })
  let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null
  let lectureId = ''
  let failed: unknown = null

  try {
    await waitForHealth(baseUrl)
    console.log(`[e2e-ai] 独立运行时：${baseUrl}（DATA_DIR=.data/e2e-ai）`)
    browser = await chromium.launch({ executablePath: edgePath, headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    const heading = (await page.locator('h1').first().innerText()).replace(/\s+/g, ' ')
    if (!heading.includes('AI 现场开一堂课'))
      throw new Error(`Unexpected home heading: ${heading}`)
    if (await page.locator('a', { hasText: /讲师工作台|MCP 集成中心/ }).count())
      throw new Error('Teacher-facing navigation is still present on the home page')
    await page.screenshot({ path: path.join(screenshotDir, 'e2e-ai-home.png') })
    console.log('[e2e-ai] ✓ AI-only 首页就绪，无讲师工作台 / 集成中心入口')

    await page.locator('#lecture-topic').fill('概率论入门')
    await page.getByRole('button', { name: /生成课件并开课/ }).click()
    await page.waitForURL(/\/lecture\/lec_/, { timeout: 45_000 })
    lectureId = page.url().split('/lecture/')[1]?.split(/[?#]/)[0] ?? ''
    if (!lectureId)
      throw new Error('No generated lecture id in URL')
    await page.waitForSelector('.ai-class__deck iframe', { timeout: 20_000 })
    // The iframe is remounted on every AI page advance. Use a retrying browser
    // predicate instead of holding a Frame handle that can detach between pages.
    await page.waitForFunction(() => {
      const iframe = document.querySelector('.ai-class__deck iframe') as HTMLIFrameElement | null
      const text = iframe?.contentDocument?.body?.innerText ?? ''
      return /概率|样本空间|随机/.test(text)
    }, undefined, { timeout: 20_000 })
    const slideText = await page.evaluate(() => {
      const iframe = document.querySelector('.ai-class__deck iframe') as HTMLIFrameElement | null
      return iframe?.contentDocument?.body?.innerText ?? ''
    })
    if (!slideText.includes('样本空间') && !slideText.includes('概率'))
      throw new Error('Generated Slidev deck does not contain the course content')
    console.log('[e2e-ai] ✓ 输入主题后现场生成并加载了 Slidev 课件')

    const status = await page.locator('.ai-teacher__status').innerText()
    if (!/正在授课|已讲完/.test(status))
      throw new Error(`Unexpected initial lecture status: ${status}`)
    await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(button => button.textContent?.includes('重新讲一遍')), undefined, { timeout: 45_000 })
    console.log('[e2e-ai] ✓ AI 自动完成全部讲解，进入结课状态')

    await page.screenshot({ path: path.join(screenshotDir, 'e2e-ai-complete.png') })
    await page.getByRole('button', { name: /重新讲一遍/ }).click()
    await page.waitForFunction(() => document.querySelector('.ai-teacher__status')?.textContent?.includes('正在授课'), undefined, { timeout: 10_000 })
    await page.waitForTimeout(900)
    await page.screenshot({ path: path.join(screenshotDir, 'e2e-ai-replay.png') })
    console.log('[e2e-ai] ✓ 重新讲一遍可重新开始 AI 自动授课')

    if (errors.length)
      throw new Error(`Browser errors: ${errors.join(' | ')}`)
    console.log('[e2e-ai] ✓ 浏览器无错误')
    console.log('[e2e-ai] 全部通过。')
  }
  catch (error) {
    failed = error
    console.error('[e2e-ai] 失败：', error instanceof Error ? error.message : error)
  }
  finally {
    await browser?.close().catch(() => {})
    child.kill()
    await new Promise(resolve => setTimeout(resolve, 400))
    rmSync(dataDir, { recursive: true, force: true })
    if (lectureId)
      rmSync(path.join(root, 'dist', 'generated', lectureId), { recursive: true, force: true })
  }
  if (failed)
    process.exit(1)
}

main().catch((error) => {
  console.error('[e2e-ai] Fatal:', error instanceof Error ? error.message : error)
  process.exit(1)
})
