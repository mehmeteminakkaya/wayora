#!/usr/bin/env node
// Agent event hook (PostToolUse): kod dosyası düzenlendikten sonra ilgili workspace'in
// lint'ini çalıştırır. Hata varsa çıkış kodu 2 ile stderr'de özet döner (Claude Code bunu
// agent'a geri besler). Girdi: stdin'de hook JSON'u (`tool_input.file_path`) veya argv[2] yol.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OXLINT_BIN = join(ROOT, 'node_modules', 'oxlint', 'bin', 'oxlint')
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

// Kabuk kullanmadan güncel Node ile oxlint'i ilgili workspace'te çalıştır.
const result = spawnSync(process.execPath, [OXLINT_BIN], {
  cwd: join(ROOT, workspace),
  encoding: 'utf8',
})
if (result.error || result.status !== 0) {
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}\n${result.error?.message ?? ''}`.trim()
  console.error(`[hook:post-edit] lint başarısız (${rel}):\n${output.slice(-2000)}`)
  process.exit(2)
}
process.exit(0)
