# Agent Artefaktları

Bu klasör, Wayora'da çalışan coding agent'ların **tekrar kullanılabilir iş akışlarını** içerir.
Amaç: her oturumda aynı talimatları yeniden yazmak yerine, kanıtlanmış bir prosedürü çağırmak.

```
.agents/
├── skills/
│   ├── wayora-feature/     # plan → test → uygula → doğrula
│   ├── wayora-review/      # bağımsız critic; ACCEPT / REVISE
│   └── wayora-security/    # SAST, secret, prompt injection kontrolü
├── subagents/              # rol kartları: girdi, kısıt, çıktı, durma koşulu
│   ├── explorer.md         # L0: keşif, kod haritası
│   ├── planner.md          # L0: plan + test planı
│   ├── implementer.md      # L2: kendi worktree'sinde kod + test
│   ├── critic.md           # L0: bağımsız review
│   └── verifier.md         # L0: lint/typecheck/test/build/audit kanıtı
├── hooks/                  # agent event hook'ları (.claude/settings.json ile bağlı)
│   ├── post-edit.mjs       # edit sonrası ilgili workspace lint
│   └── stop-test.mjs       # tur sonrası kod değişikliği varsa npm test
└── README.md
```

## Araç eşlemesi

| Araç | Bu artefaktı nasıl bulur? |
| :--- | :--- |
| OpenCode / Claude Code / Codex | Kök `AGENTS.md` + `skills/*/SKILL.md` (Agent Skills standardı) |
| Antigravity | Agent Manager'da skill/command olarak içe aktar; `AGENTS.md` otomatik bağlam |
| Gemini CLI | `GEMINI.md` yerine `AGENTS.md`'yi işaret et; skill'i manuel prompt olarak çağır |
| Cursor / Copilot | `.github/copilot-instructions.md` veya proje kurallarına `AGENTS.md`'yi bağla |

## Kullanım

- Yeni özellik: **wayora-feature**
- PR öncesi bağımsız kontrol: **wayora-review**
- Güvenlik/LLM değişikliği: **wayora-security**
- Alt görev (subagent) rolü: `subagents/` içindeki ilgili kartı ayrı bir oturuma/subagent'a prompt olarak ver
  (planner → implementer → critic → verifier). Aynı oturumda generator ve critic çalıştırma.
- Otomatik lint/test kapısı: `hooks/` script'leri (Claude Code `.claude/settings.json` ile otomatik;
  diğer araçlar için `.agents/hooks/README.md`).

Skill'ler kısa tutulur; ayrıntılı ürün kuralları `AGENTS.md` ve `docs/specs/` içindedir.
