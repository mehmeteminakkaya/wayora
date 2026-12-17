# Operasyon, Deploy ve Runtime Güvenliği

> Kaynak: Week 6 · Agentic Code Review and Testing slaytları (deterministik guardrail'ler,
> güvenli deploy, runtime safety/AI ops, insan kapısı). Bu belge Wayora'nın **mevcut**
> kurulumunu anlatır; olmayan şeyler "henüz yok" olarak işaretlenir.

## 1. Ortamlar ve topoloji

| Ortam | Web | API | Veritabanı |
| :--- | :--- | :--- | :--- |
| Local | `npm run dev -w web` (`:5180`) | `npm run dev -w api` (`:4000`) | `prisma dev` (`npm run db:start -w api`) |
| Production | Vercel `web/` servisi (Vite, SPA rewrite) | Vercel `api/` servisi (`/api/*`) | Neon Serverless PostgreSQL |

Canlı adres `https://wayora-ten.vercel.app`; sağlık kontrolü `GET /api/health` →
`{ "status": "ok", "db": "ok" | "error" }` döner. Servis tanımları `vercel.json` içindedir.

**Sırlar:** `api/.env` (local, gitignore) ve Vercel Environment Variables (production).
Repoda yalnızca `api/.env.example` vardır. Başlıca değişkenler: `DATABASE_URL`, `JWT_SECRET`,
`COOKIE_SECURE=true`, `CORS_ORIGIN`, `LLM_PROVIDER`, `DEEPSEEK_API_KEY`,
`TICKETMASTER_API_KEY`, `DUFFEL_ACCESS_TOKEN`, web için `VITE_MAPBOX_TOKEN`.

## 2. Yayın akışı (kademeli ve kapılı)

1. **PR açılır.** CI (`ci.yml`) lint, typecheck, test, build ve
   `npm audit --omit=dev --audit-level=high` çalıştırır. Ayrıca CodeQL, Semgrep ve gitleaks
   workflow'ları çalışır; kırmızıysa merge edilmez.
2. **Preview deploy.** Vercel her PR için ayrı preview URL üretir. Duman testi:
   giriş/kayıt, Keşfet, rota oluşturma, rota detayı (hava durumu + `.ics`), agent sohbeti.
3. **İnsan onayı + merge → production.** `main`'e merge production deploy'u tetikler.
4. **Deploy sonrası doğrulama.** `GET /api/health` yanıtında `"db": "ok"` görülmeli;
   kritik akışlar canlıda bir kez denenir.
5. **Veritabanı migration'ı.** `npm run db:deploy -w api` (Prisma migrate deploy). Yıkıcı
   değişikliklerde expand-contract: önce ekle → kodu deploy et → temizliği ayrı PR'da yap.

Dürüst durum: feature flag servisi, canary ve yüzde bazlı kademeli yayın **henüz yok**;
değişiklikler atomik deploy edilir. Preview ve anlık rollback Vercel platformunda mevcuttur.

## 3. Rollback ve veri güvenliği

- **Kod rollback:** Vercel Dashboard → Deployments → önceki başarılı production deployment →
  Promote to Production (Instant Rollback). Alternatif: `git revert <sha>` + yeniden deploy,
  ya da `vercel deploy --prod`.
- **Veri rollback'i koddan ayrıdır.** Neon'da branch/restore veya PITR ile yedek alınmadan
  yıkıcı migration çalıştırılmaz. `DROP`/`RENAME`/veri silme içeren migration ayrı PR,
  açık insan onayı ve geri dönüş planı ister.
- **Kill-switch:** LLM sağlayıcısı bozulursa Vercel'de `LLM_PROVIDER=offline` yapılıp
  redeploy edilir; plan üretimi deterministik offline üreticiye düşer, agent sohbeti 503 ile
  zarif hata verir. Hava durumu anahtarsız (Open-Meteo) çalışmaya devam eder.

## 4. Runtime sinyalleri

| Sinyal | Nerede | Ne söyler |
| :--- | :--- | :--- |
| `GET /api/health` | API | Süreç ayakta mı, DB erişilebilir mi (`db: ok/error`) |
| `event=llm_call` JSON logu | Vercel Function Logs | `task`, `provider`, `model`, `ok`, `latencyMs`, `usage`, `costUsd`, `error` |
| Rate limit yanıtları | API | `RATE_LIMITED`, `AI_LIMIT_REACHED`, `AGENT_RATE_LIMITED`, `DISCOVERY_RATE_LIMITED`, `WEATHER_RATE_LIMITED` |
| 5xx / `INTERNAL` | Vercel logs + `console.error` | Beklenmeyen hatalar |

Mevcut korumalar (`api/src/app.ts`): helmet, CORS allowlist, httpOnly oturum çerezi,
1 MB gövde limiti, auth denemeleri 30/15 dk, AI günlük `AI_DAILY_LIMIT` (varsayılan 10),
keşif 120/saat, hava durumu 60/saat, agent 60/saat; agent bağlamı 20 mesaj / 8.000 karakter;
LLM zaman aşımı `LLM_TIMEOUT_MS` (20 sn) + model zinciri + offline fallback.

**Henüz yok:** Sentry benzeri hata izleme, alarm/uyarı, uptime monitörü ve maliyet panosu.
Öneri: `/api/health` için 5 dakikalık dış uptime kontrolü, Vercel log drain ile `event=llm_call`
uyarısı (hata oranı veya günlük maliyet eşiği).

## 5. SLO ve error budget (başlangıç hedefi)

| Sinyal | Hedef (aylık) | Ölçüm |
| :--- | :--- | :--- |
| API kullanılabilirliği | %99.5 | Dış uptime probe (`/api/health`, `db: ok`) |
| 5xx oranı (auth dışı) | < %1 | Vercel Function Logs |
| LLM çağrı hata oranı | < %5 | `event=llm_call` içinde `ok=false` / toplam |
| Plan üretimi p95 (fallback dahil) | < 20 sn | `latencyMs` (LLM) + toplam istek süresi |
| Agent sohbeti p95 | < 8 sn | `latencyMs` |

%99.5 aylık kullanılabilirlik ≈ **3.6 saat** error budget demektir. Bütçe tükenirse riskli
değişiklikler dondurulur, yalnızca düzeltme deploy'u yapılır. Sayılar başlangıç hedefidir;
gerçek trafik ve ölçüm verisi geldikçe gözden geçirilir.

## 6. Incident runbook

1. **Algıla:** health `db: error`, 5xx artışı veya `llm_call` hata oranı.
2. **Etkiyi sınırla:** son deploy'u rollback et veya `LLM_PROVIDER=offline` yap.
3. **Kök nedeni bul:** Vercel logs, son deploy ve `git log`; gerekiyorsa preview'da üret.
4. **Düzelt:** testli küçük PR + CI + insan onayı.
5. **Kapat:** zaman çizelgesi, etki, kök neden ve aksiyonlar `docs/audit/FIX_LOG.md`'ye.

## 7. İnsan kapısı (human-in-the-loop)

- Zorunlu insan onayı: auth/oturum değişiklikleri, migration ve veri silme, güvenlik veya
  prompt değişiklikleri, production deploy.
- Deterministik gate (`ci.yml` + CodeQL + Semgrep + gitleaks) kırmızıysa merge yoktur.
- Otomatik risk skoruyla onay (L4) Wayora'da kullanılmaz; bkz. `docs/agentic/ORCHESTRATION.md`.

## 8. Açık kalanlar

- Hata izleme/alarm (Sentry vb.) ve maliyet panosu yok.
- Feature flag / canary / kademeli yayın yok (preview + instant rollback var).
- CodeRabbit yapılandırması (`.coderabbit.yaml`) hazır; ancak GitHub PR'larında kayıtlı
  CodeRabbit yorumu yok — uygulamanın depoya kurulduğu doğrulanmalı.
- PR bazında insan-vs-AI review karşılaştırma tablosu yok (`docs/agentic/AI_REVIEW.md` genel rubriği var).
