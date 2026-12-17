#!/usr/bin/env node
// Agent event hook (Stop): kod değişikliği varsa testleri çalıştırır; kırmızıysa çıkış kodu 2
// ile durdurmayı engeller (Claude Code stderr'i agent'a gösterir). Temiz ağaçta hızlı çıkar.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
if (!process.stdin.isTTY) {
  try {
    readFileSync(0, 'utf8')
  } catch {
    // Hook girdisi okunamazsa test kontrolüne devam et.
  }
}

const status = spawnSync(
  'git status --porcelain -- api web scripts package.json package-lock.json',
  { cwd: ROOT, shell: true, encoding: 'utf8' },
)
if (status.status !== 0) process.exit(0)

const changedCode = (status.stdout ?? '')
  .split('\n')
  .filter(Boolean)
  .filter((line) => /\.(?:[cm]?[jt]sx?|json)$/.test(line.slice(3)))
if (changedCode.length === 0) process.exit(0)

const result = spawnSync('npm test', { cwd: ROOT, shell: true, encoding: 'utf8' })
if (result.status !== 0) {
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim()
  console.error(`[hook:stop-test] npm test başarısız — düzeltmeden bitirme:\n${output.slice(-2500)}`)
  process.exit(2)
}
process.exit(0)
