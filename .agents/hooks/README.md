# Agent Event Hook'ları

Slaytlardaki "hooks for lint gates and test runs" fikrinin Wayora karşılığı. Script'ler
tool-agnostiktir; Claude Code'da proje ayarıyla otomatik çalışır.

| Hook | Ne zaman | Ne yapar | Hata davranışı |
| :--- | :--- | :--- | :--- |
| `post-edit.mjs` | Kod dosyası düzenlendikten sonra (`Edit`/`Write`) | `api/` veya `web/` altındaysa ilgili workspace lint'ini çalıştırır | Çıkış 2 + stderr özeti (agent'a geri beslenir) |
| `stop-test.mjs` | Agent turu bitirmek üzereyken (`Stop`) | `api/`, `web/`, `scripts/`, `package*.json` altında değişiklik varsa api ve web Vitest paketlerini (`vitest run`) çalıştırır; yoksa hemen çıkar | Çıkış 2 + stderr özeti (durdurmayı engeller) |

## Bağlantı

- **Claude Code:** `.claude/settings.json` hazır — `PostToolUse` → `post-edit.mjs`, `Stop` → `stop-test.mjs`.
- **Diğer araçlar (OpenCode, Antigravity, Codex):** kendi hook/plugin olayına aynı komutu bağla;
  stdin'de hook JSON'u yoksa dosya yolunu argümanla ver:

```bash
node .agents/hooks/post-edit.mjs api/src/services/agent.ts
node .agents/hooks/stop-test.mjs
```

Notlar:

- Script'ler depo kökünü kendi konumlarından çözer; `cwd` farklı olsa da çalışır.
- `post-edit` yalnızca `.ts/.tsx/.js/.jsx/.mjs/.cjs` dosyalarında, `api/` veya `web/` altında tetiklenir.
- Pre-commit hook'u (`.githooks/pre-commit`) ve CI aynen yedek katmandır; agent hook'ları onların yerini tutmaz.
