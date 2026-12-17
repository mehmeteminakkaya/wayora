#!/usr/bin/env node
// Week 8: sınırlı Ralph / goal loop.
// Aynı hedef promptunu bir agent komutuna döngüde verir; durma sinyali modelin kendisi değil
// dışsal check komutudur. State dosyalarda (git worktree) kalır.
//
// Kullanım:
//   node scripts/goal-loop.mjs --prompt <hedef.md> --agent "<komut>" --check "<komut>" [--max 3]
//
// Örnek:
//   node scripts/goal-loop.mjs --prompt docs/goals/ornek.md --agent "claude -p" --check "npm test -w api"
//
// Çıkış kodları: 0 = check geçti, 1 = turlar bitti check kırmızı, 2 = değişiklik yok / kullanım hatası.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const MAX_ROUNDS_HARD_LIMIT = 10
const DEFAULT_ROUNDS = 3

function usage() {
  console.log(`Kullanım:
  node scripts/goal-loop.mjs --prompt <dosya> --agent "<komut>" --check "<komut>" [--max 3] [--allow-main]

  --prompt <dosya>   Hedef promptu (spec maddesi, kabul kriteri, done check)
  --agent "<komut>"  Prompt stdin'den verilir (ör. "claude -p"); GOAL_PROMPT_FILE yolu da env'de
  --check "<komut>"  Dışsal durma sinyali; çıkış kodu 0 ise loop başarıyla biter
  --max <1-10>       En fazla tur (varsayılan ${DEFAULT_ROUNDS})
  --allow-main       main/master üzerinde çalışmaya izin ver (önerilmez; worktree kullan)

Örnek:
  node scripts/goal-loop.mjs --prompt docs/goals/ornek.md --agent "claude -p" --check "npm test -w api" --max 3

Kurallar: worktree/branch içinde çalıştır; en fazla 10 tur; her turda check kırmızıysa ve repoda
değişiklik yoksa loop durur (insan devralır).`)
}

function fail(message) {
  console.error(`[goal-loop] Hata: ${message}`)
  process.exit(2)
}

function parseArgs(argv) {
  const opts = { promptFile: null, agent: null, check: null, max: DEFAULT_ROUNDS, allowMain: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      usage()
      process.exit(0)
    }
    if (arg === '--allow-main') {
      opts.allowMain = true
      continue
    }
    if (arg === '--prompt' || arg === '--agent' || arg === '--check' || arg === '--max') {
      const value = argv[i + 1]
      if (!value) fail(`${arg} için değer eksik`)
      i += 1
      if (arg === '--prompt') opts.promptFile = resolve(value)
      else if (arg === '--agent') opts.agent = value
      else if (arg === '--check') opts.check = value
      else {
        const parsed = Number(value)
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_ROUNDS_HARD_LIMIT) {
          fail(`--max 1-${MAX_ROUNDS_HARD_LIMIT} arasında tam sayı olmalı`)
        }
        opts.max = parsed
      }
      continue
    }
    fail(`Bilinmeyen argüman: ${arg} (yardım için --help)`)
  }
  if (!opts.promptFile) fail('--prompt zorunlu')
  if (!opts.agent) fail('--agent zorunlu')
  if (!opts.check) fail('--check zorunlu')
  if (!existsSync(opts.promptFile)) fail(`Prompt dosyası bulunamadı: ${opts.promptFile}`)
  return opts
}

function git(args) {
  const result = spawnSync('git', args, { encoding: 'utf8' })
  if (result.status !== 0) {
    fail(`git ${args.join(' ')} başarısız: ${(result.stderr || '').trim()}`)
  }
  return result.stdout
}

/** Repodaki görünür değişikliğin parmak izi: takip edilen diff + takip edilmeyen dosyalar. */
function snapshot() {
  const hash = createHash('sha1')
  hash.update(git(['diff', '--binary', 'HEAD']))
  const untracked = git(['ls-files', '-z', '--others', '--exclude-standard'])
    .split('\0')
    .filter(Boolean)
  for (const file of untracked.sort()) {
    hash.update(file)
    try {
      hash.update(readFileSync(file))
    } catch {
      hash.update('unreadable')
    }
  }
  return hash.digest('hex')
}

const opts = parseArgs(process.argv.slice(2))
const prompt = readFileSync(opts.promptFile, 'utf8').trim()
if (!prompt) fail('Prompt dosyası boş')

// Komutlar ve snapshot yolları depo köküne göre çalışsın.
process.chdir(git(['rev-parse', '--show-toplevel']).trim())
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim()
if (!opts.allowMain && (branch === 'main' || branch === 'master')) {
  fail(
    `Ralph loop ${branch} üzerinde çalışmaz; worktree/branch aç (scripts/new-worktree.mjs) veya --allow-main kullan`,
  )
}

const startedAt = Date.now()
console.log(`[goal-loop] branch=${branch} max=${opts.max} check="${opts.check}"`)
for (let round = 1; round <= opts.max; round += 1) {
  const before = snapshot()
  console.log(`\n[goal-loop] Tur ${round}/${opts.max} — agent: ${opts.agent}`)
  const agentResult = spawnSync(opts.agent, {
    shell: true,
    input: prompt,
    stdio: ['pipe', 'inherit', 'inherit'],
    env: {
      ...process.env,
      GOAL_PROMPT_FILE: opts.promptFile,
      GOAL_ROUND: String(round),
      GOAL_MAX: String(opts.max),
    },
  })
  if (agentResult.error) fail(`Agent çalıştırılamadı: ${agentResult.error.message}`)
  console.log(`[goal-loop] Agent bitti (çıkış ${agentResult.status ?? 'yok'}); check: ${opts.check}`)
  const checkResult = spawnSync(opts.check, { shell: true, stdio: 'inherit' })
  if (checkResult.error) fail(`Check çalıştırılamadı: ${checkResult.error.message}`)
  if (checkResult.status === 0) {
    console.log(
      `[goal-loop] Check geçti — tur ${round}/${opts.max}, süre ${Math.round((Date.now() - startedAt) / 1000)}s`,
    )
    process.exit(0)
  }
  if (snapshot() === before) {
    console.error(
      `[goal-loop] Tur ${round}: check kırmızı ve repoda değişiklik yok — durduruldu, insan devralsın.`,
    )
    process.exit(2)
  }
}
console.error(`[goal-loop] ${opts.max} tur sonunda check hâlâ kırmızı — durduruldu.`)
process.exit(1)
