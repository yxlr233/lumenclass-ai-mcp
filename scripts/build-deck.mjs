import { spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'

const root = process.cwd()
dotenv.config({ path: path.join(root, '.env'), quiet: true })
const courseKey = (process.env.COURSE_ID || '').trim().toLowerCase()
const isSetTheory = courseKey === 'set-theory' || courseKey === 'set-theory-01'
const deckFile = isSetTheory ? 'slides/set-theory.md' : 'slides/slides.md'
const outputDir = path.join(root, 'dist', isSetTheory ? 'deck-set-theory' : 'deck')

// Slidev builds outside its project root without clearing the target. Remove
// the previous deck explicitly so stale content-hashed assets never pile up.
rmSync(outputDir, { recursive: true, force: true })

const cli = path.join(root, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs')
const result = spawnSync(
  process.execPath,
  [cli, 'build', deckFile, '--base', '/deck/', '--out', `../dist/${isSetTheory ? 'deck-set-theory' : 'deck'}`],
  { cwd: root, stdio: 'inherit' },
)

if (result.error)
  throw result.error
process.exit(result.status ?? 1)
