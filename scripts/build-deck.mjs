import { spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const outputDir = path.join(root, 'dist', 'deck')

// Slidev builds outside its project root without clearing the target. Remove
// the previous deck explicitly so stale content-hashed assets never pile up.
rmSync(outputDir, { recursive: true, force: true })

const cli = path.join(root, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs')
const result = spawnSync(
  process.execPath,
  [cli, 'build', 'slides/slides.md', '--base', '/deck/', '--out', '../dist/deck'],
  { cwd: root, stdio: 'inherit' },
)

if (result.error)
  throw result.error
process.exit(result.status ?? 1)
