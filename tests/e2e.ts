/**
 * LumenClass 浏览器端 E2E（Playwright-core + 本机 Edge，headless）。
 *
 * 推荐用法（自起独立运行时，不依赖 8787、不读取/修改 .env、不污染正式数据）：
 *   $env:PATH='C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin;'+$env:PATH
 *   node node_modules\tsx\dist\cli.mjs tests/e2e.ts
 *
 * 也可通过 BASE_URL 指向已有服务（此时必须显式提供 HOST_KEY）：
 *   $env:BASE_URL='http://127.0.0.1:8787'; $env:HOST_KEY='<讲师密钥>'
 *   node node_modules\tsx\dist\cli.mjs tests/e2e.ts
 *
 * 行为：
 * - 自起模式要求 dist/web/index.html 存在；若不存在则跳过 UI 并退出 0（先执行 pnpm build）。
 * - 自起模式会启动随机端口运行时，数据目录固定为 <repo>/.data/e2e（每次运行前清空），
 *   使用一次性的测试 HOST_KEY，不读取 .env 中的正式密钥。
 * - 正式课件 dist/deck 尚未构建时：/deck 返回 503，工作台 iframe 显示占位文本；
 *   脚本仍验证 Landing、/teach 工作台外壳（含 HOST_KEY 解锁）与 /live 学员端，并保存截图，
 *   同时在结尾打印 WARNING 汇总。设置 E2E_REQUIRE_DECK=1 可把“课件未构建”视为失败。
 * - 截图输出到 tests/screenshots/e2e-*.png；失败时另存 e2e-failure.png。
 */
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright-core'
import { createLumenRuntime, type LumenRuntime } from '../src/server/app'
import { loadConfig } from '../src/server/config'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCREENSHOT_DIR = path.join(ROOT, 'tests', 'screenshots')
const E2E_DATA_DIR = path.join(ROOT, '.data', 'e2e')
const ROOM_ID = 'lumen-101'
const E2E_HOST_KEY = 'e2e-host-key-lumen-2026'
const E2E_MCP_TOKEN = 'e2e-mcp-token-lumen-2026'
const DEFAULT_EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const EDGE_CANDIDATES = [
  process.env.E2E_BROWSER_PATH,
  DEFAULT_EDGE,
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter((value): value is string => Boolean(value))
const VIEWPORT = { width: 1440, height: 900 }

const passed: string[] = []
const warnings: string[] = []
const consoleProblems: string[] = []

function pass(message: string): void {
  passed.push(message)
  console.log(`[e2e] ✓ ${message}`)
}

function warn(message: string): void {
  warnings.push(message)
  console.log(`[e2e] ! WARNING: ${message}`)
}

function info(message: string): void {
  console.log(`[e2e] ${message}`)
}

function watchPage(page: Page, label: string): void {
  page.on('pageerror', error => { consoleProblems.push(`${label} pageerror: ${error.message}`) })
  page.on('console', (message) => {
    if (message.type() === 'error')
      consoleProblems.push(`${label} console.error: ${message.text()}`)
  })
}

async function settle(page: Page, ms = 300): Promise<void> {
  await page.evaluate(async () => { await document.fonts.ready }).catch(() => {})
  await page.waitForTimeout(ms)
}

async function screenshot(page: Page, name: string, fullPage = false): Promise<void> {
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, name), fullPage, animations: 'disabled', caret: 'hide' })
  info(`截图已保存：tests/screenshots/${name}`)
}

async function readVisibleText(page: Page, selector: string): Promise<string> {
  return (await page.locator(selector).first().innerText()).replace(/\s+/g, ' ').trim()
}

async function main(): Promise<number> {
  const externalBase = process.env.BASE_URL?.trim().replace(/\/+$/, '')
  const selfHosted = !externalBase
  const requireDeck = process.env.E2E_REQUIRE_DECK === '1'
  let runtime: LumenRuntime | undefined
  let baseUrl = externalBase ?? ''
  let hostKey = process.env.HOST_KEY?.trim() ?? ''
  let browser: Browser | undefined
  let activePage: Page | undefined

  if (selfHosted) {
    const webIndex = path.join(ROOT, 'dist', 'web', 'index.html')
    if (!existsSync(webIndex)) {
      info('SKIP：dist/web/index.html 不存在，前端尚未构建；跳过浏览器 UI 测试并退出 0。')
      info('构建命令：node <pnpm.mjs> build（或 package.json 的 pnpm build），完成后重新运行本脚本。')
      return 0
    }

    // 仅清理专属的 .data/e2e，不触碰 .data/room-lumen-101.json 等正式数据。
    assert.equal(path.resolve(E2E_DATA_DIR), path.join(ROOT, '.data', 'e2e'), 'E2E 数据目录必须是 <repo>/.data/e2e')
    rmSync(E2E_DATA_DIR, { recursive: true, force: true })
    mkdirSync(E2E_DATA_DIR, { recursive: true })

    const config = loadConfig({
      LUMEN_ROOT: ROOT,
      DATA_DIR: E2E_DATA_DIR,
      HOST_KEY: E2E_HOST_KEY,
      MCP_TOKEN: E2E_MCP_TOKEN,
      ROOM_ID,
      // 固定为导学模式，确保 E2E 不会访问真实模型或读取 .env 里的密钥。
      AI_API_KEY: '',
    })
    // loadConfig 不接受 PORT=0（会回退 8787），这里直接覆盖并自行 listen(0)，避免碰到 8787。
    config.port = 0
    runtime = createLumenRuntime(config)
    runtime.server.listen(0, '127.0.0.1')
    await once(runtime.server, 'listening')
    const address = runtime.server.address() as AddressInfo
    baseUrl = `http://127.0.0.1:${address.port}`
    config.port = address.port
    config.publicUrl = baseUrl
    hostKey = E2E_HOST_KEY
    info(`自启独立运行时：${baseUrl}（DATA_DIR=.data/e2e，ROOM_ID=${ROOM_ID}；不触碰 8787 与正式数据）`)
  }
  else {
    info(`使用 BASE_URL 指向已有服务：${baseUrl}`)
    assert.ok(hostKey, 'BASE_URL 模式必须同时设置 HOST_KEY 环境变量（用于 /teach 解锁）')
  }

  mkdirSync(SCREENSHOT_DIR, { recursive: true })

  // 健康检查：确认目标服务可用且是 LumenClass。
  const healthResponse = await fetch(`${baseUrl}/api/health`)
  assert.equal(healthResponse.status, 200, `GET ${baseUrl}/api/health 应返回 200`)
  const health = await healthResponse.json() as { ok?: boolean; name?: string; mcpTools?: number }
  assert.equal(health.ok, true, '健康检查 ok 应为 true')
  assert.equal(health.name, 'lumen-class', '目标服务应为 lumen-class')
  assert.equal(health.mcpTools, 12, '服务应暴露 12 个 MCP 教学工具')
  pass(`运行时健康检查通过（${baseUrl}，12 个 MCP 工具）`)

  // 探测 /deck，决定本次能验证到哪一步（正式课件可能尚未构建）。
  const deckResponse = await fetch(`${baseUrl}/deck/?room=${encodeURIComponent(ROOM_ID)}&deckRole=host`)
  const deckBody = await deckResponse.text()
  const deckReady = deckResponse.status === 200 && !deckBody.includes('Slidev 课件尚未构建')
  let deckWarning = ''
  if (!deckReady) {
    deckWarning = `dist/deck 尚未构建：GET /deck 返回 ${deckResponse.status}（${deckBody.replace(/\s+/g, ' ').trim().slice(0, 80)}）。工作台 iframe 只能显示占位文本；本次验证 Landing、/teach 工作台外壳与 /live 学员端，未验证真实 Slidev 课件加载。`
    if (requireDeck)
      throw new Error(`${deckWarning}（E2E_REQUIRE_DECK=1，按失败处理）`)
    warn(deckWarning)
  }
  else {
    pass('/deck 返回已构建的 Slidev 课件（HTTP 200）')
  }

  const executablePath = EDGE_CANDIDATES.find(candidate => existsSync(candidate))
  assert.ok(executablePath, `找不到 Edge 浏览器。已尝试：${EDGE_CANDIDATES.join('；')}。可用 E2E_BROWSER_PATH 指定浏览器路径。`)
  info(`浏览器：${executablePath}（headless）`)
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--disable-gpu', '--no-first-run', '--disable-extensions', '--hide-scrollbars'],
  })

  try {
    // ── 1. Landing ──────────────────────────────────────────────────────
    const landingContext = await browser.newContext({ viewport: VIEWPORT, locale: 'zh-CN', reducedMotion: 'reduce' })
    const landingPage = await landingContext.newPage()
    activePage = landingPage
    watchPage(landingPage, 'landing')
    await landingPage.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await landingPage.locator('h1.hero__title').waitFor({ state: 'visible', timeout: 20_000 })
    const heroTitle = await readVisibleText(landingPage, 'h1.hero__title')
    assert.match(heroTitle, /让每一页幻灯片/, `Landing 主标题应包含“让每一页幻灯片”，实际：${heroTitle}`)
    assert.match(heroTitle, /都能开口讲课/, `Landing 主标题应包含“都能开口讲课”，实际：${heroTitle}`)
    assert.ok(await landingPage.locator('a[href="/teach"]').count() > 0, 'Landing 应提供 /teach 入口链接')
    assert.ok(await landingPage.locator('a[href^="/live"]').count() > 0, 'Landing 应提供 /live 入口链接')
    await settle(landingPage)
    await screenshot(landingPage, 'e2e-landing.png', true)
    pass(`Landing 首页标题与入口渲染正常（h1：“${heroTitle}”）`)
    await landingContext.close()
    activePage = undefined

    // ── 2. /teach：HOST_KEY 解锁工作台 ───────────────────────────────────
    const teachContext = await browser.newContext({ viewport: VIEWPORT, locale: 'zh-CN', reducedMotion: 'reduce' })
    const teachPage = await teachContext.newPage()
    activePage = teachPage
    watchPage(teachPage, 'teach')
    await teachPage.goto(`${baseUrl}/teach`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await teachPage.locator('#host-key').waitFor({ state: 'visible', timeout: 20_000 })
    const gateTitle = await readVisibleText(teachPage, '.gate__card h2')
    assert.match(gateTitle, /讲师工作台/, `未解锁时应显示讲师工作台门禁，实际：${gateTitle}`)
    await settle(teachPage)
    await screenshot(teachPage, 'e2e-teach-gate.png', true)
    pass('/teach 未解锁时显示 HOST_KEY 门禁（讲师工作台）')

    await teachPage.fill('#host-key', hostKey)
    await teachPage.locator('button.gate__submit').click()
    // 解锁后可能进入工作台，也可能显示数据加载/连接错误状态。
    await teachPage.locator('.studio, .studio-state').first().waitFor({ state: 'visible', timeout: 25_000 })
    if (await teachPage.locator('.studio').count() === 0) {
      const stateText = await readVisibleText(teachPage, '.studio-state')
      throw new Error(`/teach 解锁后未进入工作台，显示状态页：${stateText}。请检查 GET /api/host/course（需要 slides/slides.md 可读）与 WebSocket 连接。`)
    }
    await teachPage.locator('.stage-card__title h1').waitFor({ state: 'visible', timeout: 20_000 })
    // 预览连接成功后顶栏会从“连接中”变为“正在直播”；失败则等待超时并由下方状态判断。
    await teachPage.locator('.studio-live', { hasText: '正在直播' }).waitFor({ state: 'visible', timeout: 20_000 })
    const courseTitle = await readVisibleText(teachPage, '.studio-topbar__course strong')
    assert.equal(courseTitle, '从 Token 到 Agent', `工作台课程标题应为“从 Token 到 Agent”，实际：${courseTitle}`)
    const slideTitle = await readVisibleText(teachPage, '.stage-card__title h1')
    assert.equal(slideTitle, '从 Token 到 Agent', `工作台第 1 页标题应为“从 Token 到 Agent”，实际：${slideTitle}`)
    assert.ok(await teachPage.locator('iframe[title="Slidev 实时课件（讲师端）"]').count() === 1, '工作台应包含 Slidev 讲师端 iframe')

    // 若课件已构建，进一步确认 iframe 真的加载了 Slidev；否则保留警告但不阻塞外壳 UI 验证。
    if (deckReady) {
      try {
        const frame = teachPage.frames().find(candidate => candidate.url().includes('/deck/'))
        assert.ok(frame, '未找到 /deck/ iframe frame')
        await frame.waitForFunction(
          () => {
            const app = document.querySelector('#app')
            const text = (app?.textContent ?? document.body?.innerText ?? '').trim()
            return text.length > 0
          },
          undefined,
          { timeout: 20_000 },
        )
        pass('讲师工作台 iframe 已加载真实 Slidev 课件（#app 渲染出内容）')
      }
      catch (error) {
        const message = `dist/deck 存在且 /deck 返回 200，但工作台 iframe 未在 20s 内渲染出 Slidev 内容：${error instanceof Error ? error.message : String(error)}`
        if (requireDeck)
          throw new Error(message)
        warn(message)
      }
    }

    await settle(teachPage, 500)
    await screenshot(teachPage, 'e2e-teach-studio.png')
    pass(`/teach 输入 HOST_KEY 解锁进入工作台（课程：“${courseTitle}”，当前页：“${slideTitle}”，顶栏“正在直播”，共 ${await readVisibleText(teachPage, '.stage-nav__page')} 页）`)
    // 保持讲师页打开，让学员端能看到 hostOnline=true。

    // ── 3. /live：昵称进入学员页 ─────────────────────────────────────────
    const liveContext = await browser.newContext({ viewport: VIEWPORT, locale: 'zh-CN', reducedMotion: 'reduce' })
    const livePage = await liveContext.newPage()
    activePage = livePage
    watchPage(livePage, 'live')
    await livePage.goto(`${baseUrl}/live`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await livePage.locator('#student-name').waitFor({ state: 'visible', timeout: 20_000 })
    assert.match(await readVisibleText(livePage, '.join-card h2'), /加入实时课堂/, '学员端应显示加入课堂表单')
    await settle(livePage)
    await screenshot(livePage, 'e2e-live-gate.png', true)
    pass('/live 未加入时显示昵称加入表单（加入实时课堂）')

    await livePage.fill('#student-name', 'E2E 学员')
    await livePage.locator('button.join-card__submit').click()
    await livePage.locator('.live').first().waitFor({ state: 'visible', timeout: 25_000 })
    await livePage.locator('.live-me__name').waitFor({ state: 'visible', timeout: 20_000 })
    assert.equal((await readVisibleText(livePage, '.live-me__name')), 'E2E 学员', '学员端应显示刚输入的昵称')

    // 学员端通过 WebSocket 收到快照：页码、讲师在线、当前页标题。
    await livePage.locator('.live-top__page', { hasText: '/ 12' }).waitFor({ state: 'visible', timeout: 20_000 })
    await livePage.locator('.live-conn.is-on', { hasText: '正在直播' }).waitFor({ state: 'visible', timeout: 20_000 })
    await livePage.locator('.live-stage-head h1', { hasText: '从 Token 到 Agent' }).waitFor({ state: 'visible', timeout: 20_000 })
    const pageText = await readVisibleText(livePage, '.live-top__page')
    assert.match(pageText, /第 1 \/ 12 页/, `学员端应显示“第 1 / 12 页”，实际：${pageText}`)
    assert.equal(await readVisibleText(livePage, '.live-stage-head h1'), '从 Token 到 Agent', '学员端当前页标题应为“从 Token 到 Agent”')
    assert.equal(await livePage.locator('iframe[title="实时幻灯片"]').count(), 1, '学员端应包含幻灯片 iframe')

    await settle(livePage, 500)
    await screenshot(livePage, 'e2e-live-room.png')
    pass(`/live 输入昵称进入学员页（昵称“E2E 学员”，${pageText}，连接状态“正在直播”，当前页标题“从 Token 到 Agent”）`)
    activePage = undefined
    await liveContext.close()
  }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[e2e] ✗ 失败：${message}`)
    if (activePage) {
      await activePage.screenshot({ path: path.join(SCREENSHOT_DIR, 'e2e-failure.png'), animations: 'disabled' }).catch(() => {})
      console.error(`[e2e] 失败页面 URL：${activePage.url()}`)
      const bodyText = await activePage.locator('body').innerText().catch(() => '')
      if (bodyText)
        console.error(`[e2e] 失败页面文本（前 500 字）：${bodyText.replace(/\s+/g, ' ').slice(0, 500)}`)
    }
    if (consoleProblems.length) {
      console.error('[e2e] 浏览器控制台问题：')
      for (const problem of consoleProblems.slice(0, 12))
        console.error(`  - ${problem}`)
    }
    return 1
  }
  finally {
    if (browser)
      await browser.close().catch(() => {})
    if (runtime) {
      await runtime.close().catch(() => {})
      info('已关闭临时运行时（保留 .data/e2e 供排查，未触碰正式数据）。')
    }
  }

  if (consoleProblems.length) {
    // 只在失败/有异常时输出；成功路径下控制台噪音（例如未构建 deck 的 503）仅作为警告汇总。
    for (const problem of consoleProblems.slice(0, 8))
      warn(`浏览器控制台：${problem}`)
  }

  console.log('')
  console.log(`[e2e] 汇总：${passed.length} 项通过，${warnings.length} 个警告。`)
  if (warnings.length) {
    console.log('[e2e] 警告：')
    for (const warning of warnings)
      console.log(`  - ${warning}`)
  }
  if (!deckReady) {
    console.log('[e2e] 未完项：正式课件（dist/deck）尚未构建，因此未做真实 Slidev iframe 内容验证。')
    console.log('[e2e] 解除阻塞命令（构建后重跑本脚本，并可用 E2E_REQUIRE_DECK=1 强制要求课件）：')
    console.log('[e2e]   $env:PATH=\'C:\\Users\\Administrator\\.dsh\\dsh-runtimes\\dsh-primary-runtime\\dependencies\\node\\bin;\'+$env:PATH')
    console.log('[e2e]   node C:\\Users\\Administrator\\.dsh\\dsh-runtimes\\dsh-primary-runtime\\dependencies\\pnpm\\bin\\pnpm.mjs build')
    console.log('[e2e]   node node_modules\\tsx\\dist\\cli.mjs tests/e2e.ts')
    console.log(`[e2e] 已保存截图：${['e2e-landing.png', 'e2e-teach-gate.png', 'e2e-teach-studio.png', 'e2e-live-gate.png', 'e2e-live-room.png'].map(n => `tests/screenshots/${n}`).join('、')}`)
  }
  console.log('[e2e] 完成。')
  return 0
}

main()
  .then((code) => { process.exitCode = code })
  .catch((error) => {
    console.error(`[e2e] ✗ 未捕获错误：${error instanceof Error ? error.stack ?? error.message : String(error)}`)
    process.exitCode = 1
  })
