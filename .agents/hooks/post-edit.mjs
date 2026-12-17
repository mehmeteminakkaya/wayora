#!/usr/bin/env node
// Agent event hook (PostToolUse): kod dosyası düzenlendikten sonra ilgili workspace'in
// lint'ini çalıştırır. Hata varsa çıkış kodu 2 ile stderr'de özet döner (Claude Code bunu
// agent'a geri besler). Girdi: stdin'de hook JSON'u (`tool_input.file_path`) veya argv[2] yol.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/

function pathFromInput() {
  try {
    const raw = readFileSync(0, 'utf8').trim()
    if (!raw) return ''
    const input = JSON.parse(raw)
    return input?.tool_input?.file_path ?? input?.tool_input?.path ?? ''
  } catch {
    return ''
  }
}

const argPath = process.argv[2]
const file = argPath ?? pathFromInput()
if (!file || !CODE_FILE.test(file)) process.exit(0)

const rel = relative(ROOT, resolve(ROOT, file)).split('\\').join('/')
if (rel.startsWith('..') || rel.includes('node_modules/')) process.exit(0)
const workspace = rel.startsWith('api/') ? 'api' : rel.startsWith('web/') ? 'web' : null
if (!workspace) process.exit(0)

const result = spawnSync(`npm run lint -w ${workspace}`, {
  cwd: ROOT,
  shell: true,
  encoding: 'utf8',
})
if (result.status !== 0) {
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim()
  console.error(`[hook:post-edit] lint başarısız (${rel}):\n${output.slice(-2000)}`)
  process.exit(2)
}
process.exit(0)
