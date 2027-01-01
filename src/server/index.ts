import path from 'node:path'
import dotenv from 'dotenv'
dotenv.config({ path: path.resolve(process.cwd(), '.env'), quiet: true })

async function main(): Promise<void> {
  const [{ createLumenRuntime }, { loadConfig }] = await Promise.all([
    import('./app'),
    import('./config'),
  ])
  const config = loadConfig(process.env)
  const runtime = createLumenRuntime(config)
  await new Promise<void>((resolve, reject) => {
    runtime.server.once('error', reject)
    runtime.server.listen(config.port, () => resolve())
  })
  const base = `http://localhost:${config.port}`
  console.log('')
  console.log('  ◆ LumenClass · AI-only 现场授课')
  console.log(`  ├─ 后端服务     ${base}`)
  console.log(config.isProductionAssets ? `  ├─ 课堂首页     ${base}/` : `  ├─ 前端开发     ${config.webOrigin}/`)
  console.log(`  ├─ Agent 开讲   ${base}/api/agent/teach`)
  console.log(`  ├─ Agent MCP    ${config.publicUrl}/mcp/agent`)
  console.log(`  ├─ 当前课程     ${runtime.course.getInfo().title}（${runtime.course.getInfo().totalSlides} 页）`)
  console.log(`  ├─ 旧 MCP 端点  ${config.publicUrl}/mcp  （兼容课堂工具）`)
  console.log('  ├─ Agent 工具   ai_start_lecture / ai_lecture_status / ai_replay_lecture')
  console.log(`  ├─ AI 助教      ${runtime.settingsStore.mode === 'model' ? `${runtime.settingsStore.get().providerName} / ${runtime.settingsStore.get().model}` : '本地导学模式（未配置 AI_API_KEY）'}`)
  console.log(`  └─ 课堂码       ${config.roomId}`)
  if (config.generatedSecrets.length)
    console.log(`  ⚠ 未在 .env 中设置 ${config.generatedSecrets.join(' / ')}，已自动生成并保存到 .data/runtime-secrets.json`)
  console.log('')

  const shutdown = async () => {
    await runtime.close()
    process.exit(0)
  }
  process.once('SIGINT', () => { void shutdown() })
  process.once('SIGTERM', () => { void shutdown() })
}

main().catch((error) => {
  console.error('[lumen] Failed to start:', error)
  process.exit(1)
})
