#!/usr/bin/env node
// Agent event hook (Stop): kod değişikliği varsa testleri çalıştırır; kırmızıysa çıkış kodu 2
// ile durdurmayı engeller (Claude Code stderr'i agent'a gösterir). Temiz ağaçta hızlı çıkar.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const VITEST_BIN = join(ROOT, 'node_modules', 'vitest', 'vitest.mjs')
if (!process.stdin.isTTY) {
  try {
    readFileSync(0, 'utf8')
  } catch {
    // Hook girdisi okunamazsa test kontrolüne devam et.
  }
}

const status = spawnSync(
  'git',
  ['status', '--porcelain', '--', 'api', 'web', 'scripts', 'package.json', 'package-lock.json'],
  { cwd: ROOT, encoding: 'utf8' },
)
if (status.error || status.status !== 0) process.exit(0)

const changedCode = (status.stdout ?? '')
  .split('\n')
  .filter(Boolean)
  .filter((line) => /\.(?:[cm]?[jt]sx?|json)$/.test(line.slice(3)))
if (changedCode.length === 0) process.exit(0)

const failures = []
for (const workspace of ['api', 'web']) {
  // Kabuk kullanmadan güncel Node ile Vitest'i workspace dizininde çalıştır.
  const result = spawnSync(process.execPath, [VITEST_BIN, 'run'], {
    cwd: join(ROOT, workspace),
    encoding: 'utf8',
  })
  if (result.error || result.status !== 0) {
    failures.push(`${workspace}:\n${result.stdout ?? ''}\n${result.stderr ?? ''}\n${result.error?.message ?? ''}`)
  }
}
if (failures.length > 0) {
  console.error(`[hook:stop-test] testler başarısız — düzeltmeden bitirme:\n${failures.join('\n').slice(-2500)}`)
  process.exit(2)
}
process.exit(0)
