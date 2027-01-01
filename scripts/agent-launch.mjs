#!/usr/bin/env node

const topic = process.argv.slice(2).join(' ').trim()
const base = (process.env.LUMENCLASS_URL || 'http://localhost:8787').replace(/\/+$/, '')

if (!topic) {
  console.error('用法：pnpm agent "概率论入门"')
  process.exit(2)
}

const response = await fetch(`${base}/api/agent/teach`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt: topic }),
})
const payload = await response.json().catch(() => ({}))
if (!response.ok) {
  console.error(payload.error || `开讲失败（HTTP ${response.status}）`)
  process.exit(1)
}

console.log(`已开讲：${payload.lecture?.title || topic}`)
console.log(`课堂：${payload.url}`)
console.log(`状态流：${payload.events}`)
