import { mkdir, rm, copyFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'tsup'

const root = process.cwd()
const tempDir = path.join(root, 'dist', '.mcp-build')
await rm(tempDir, { recursive: true, force: true })
await mkdir(tempDir, { recursive: true })
await build({
  entry: ['src/mcp/stdio.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node20',
  outDir: tempDir,
  clean: false,
  splitting: false,
})
await copyFile(path.join(tempDir, 'stdio.js'), path.join(root, 'dist', 'mcp-stdio.mjs'))
await rm(tempDir, { recursive: true, force: true })
console.log('MCP bridge written to dist/mcp-stdio.mjs')
