# Ders Konseptleri · Week 1-10 İzlenebilirlik

Kaynak: `scottyUX/Software-engineering-in-the-age-of-ai` (ders repo'su; yalnızca okundu).
Son doğrulama: 17 Ara 2026, kapatma turu: 18 Ara 2026; ders repo commit `6960cbc` (Week 7
Security ↔ Week 8 Orchestration sırası ve Week 8 slaytları dahil). Kapsam: Week 1-10 dersleri ve midterm study guide'daki kavramlar.
Dersin ayrı starter repolardaki lab ödevleri bu belgenin kapsamı dışındadır; burada ders
kavramlarının Wayora ürününe entegrasyonu izlenir.

> Kısa cevap: **Tüm konseptler %100 işlenmiş değil.** Ürün mühendisliği pratiklerinin
> büyük bölümü repoda karşılık buluyor; bazıları kısmi, bazıları ise ders/reading
> kavramı olduğu için kod artefaktı gerektirmiyor. Aşağıdaki tablo kanıt ve boşlukları ayırır.

## Gösterge

- **✅ Karşılandı:** Repoda somut artefakt ve doğrulama var.
- **◐ Kısmi:** PrensiP uygulanıyor veya dokümante ediliyor; araç/otomasyon eksik.
- **— Kapsam dışı / ders kavramı:** Ürün koduna dönüşmesi zorunlu değil; sınav/reading bilgisi.

## Week 1 · AI-Native Software Engineer

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Vibe coding vs engineering; verification farkı | ✅ | `AGENTS.md` test-first kuralı, CI, `docs/agentic/AI_REVIEW.md`, 249 otomatik test (web 55 + api 194). |
| Spectrum (vibe → structured → agentic) ve risk | ◐ | Pratikte agentic/structured akış var; spektrum tablosu ayrıca yazılı değil. |
| Implementer → orchestrator rol değişimi | ✅ | `docs/agentic/AI_NATIVE_TEAM.md`, `docs/agentic/ORCHESTRATION.md` rolleri. |
| Human-in-the-loop zorunlu checkpoint | ✅ | `AGENTS.md`, autonomy L0-L4, insan onayı; AI kendi işini onaylamıyor. |
| AI-native mühendisin yaptıkları (spec/context/review) | ✅ | Specs, AGENTS, skills, test ve review akışı. |
| Beş yeni pattern (shift up/left, environment, workforce, values) | ◐ | Bazıları örtük; ayrı bir “pattern” dokümanı yok. |
| Junior/career/reading bulguları | — | Ürün artefaktı değil; sınav/reading kapsamı. |

## Week 2 · Spec-Driven Development

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Agentic SDLC döngüsü | ✅ | `docs/specs/001-mvp/{spec,plan,tasks}.md`; 002 ve 003 ayrı spec. |
| Spec-first / spec-anchored | ✅ | Spec'ler repoda; PR ile birlikte güncelleniyor. |
| Spec-as-source | — | Kodu spec'ten üretme modeli bilinçli olarak benimsenmedi. |
| Goal, Constraints, Acceptance, Out of scope | ✅ | 001 ve 003 spec'lerinde dört başlık var. |
| User story vs requirements vs spec | ✅ | 001 user story + acceptance criteria; plan teknik gereksinimleri taşıyor. |
| Plan Mode / plan review | ✅ | `docs/agentic/ORCHESTRATION.md` planner/implementer/critic; Plan Mode aracı zorunlu değil. |
| Dört insan checkpoint'i | ◐ | Spec/plan/code/deploy review rolleri var; branch protection/otomasyon kanıtı sınırlı. |
| Stop-and-ask koşulları | ◐ | `AGENTS.md`'ye belirsizlik, 3 başarısız deneme, çelişki ve geri alınamaz işlem kuralı eklendi. |
| Done check'li küçük task'lar | ◐ | `tasks.md` var; her task için ayrı done check zorunluluğu her yerde değil. |
| SDD framework'leri (Spec Kit/Kiro/OpenSpec/BMAD/Tessl) | — | Hand-rolled spec artefaktları kullanılıyor; framework adaptasyonu yok. |

## Week 3 · Anatomy of Coding Agents

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| LLM token/attention/RLHF/in-weights vs in-context | — | Ders/reading bilgisi; ürün kodu gerektirmiyor. |
| Model landscape ve model routing | ✅ | `docs/agentic/AI_NATIVE_TEAM.md`, `routeModel`, `LLM_PROVIDER`, fallback. |
| Agent = model + harness; tool access | ◐ | AGENTS/skills/MCP ve agent araçları var; harness'in altı bileşeni ayrı dokümante değil. |
| Agentic loop / ReAct | ◐ | Orchestration generator-critic döngüsü var; ReAct çıktı izi yok. |
| Context reduction (clip/dedupe/summarize) | ◐ | Skill/context disiplini var; otomatik compaction aracı yok. |
| Session memory / transcript / working memory | ◐ | `docs/agentic/CONTEXT.md` oturum yönetimi; `PROGRESS.md` handoff eklendi. |
| Subagent delegation | ✅ | `.agents/subagents/` rol kartları (explorer, planner, implementer, critic, verifier) + `docs/agentic/ORCHESTRATION.md` §5. |
| Test behaviour, not strings | ✅ | Servis testleri çıktı davranışını/fallback'i doğruluyor; snapshot-string testi yok. |

## Week 4 · Advanced Context Management

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Context taxonomy: always-on vs on-demand | ✅ | Kök/alan `AGENTS.md` + `.agents/skills/*/SKILL.md`. |
| Progressive disclosure | ✅ | Skill frontmatter + body + referans/script yapısı. |
| Prompt engineering vs context engineering | ◐ | `docs/agentic/CONTEXT.md` var; terim ayrımı sınırlı. |
| Context budget / context rot / Lost in the Middle | ◐ | Kısa AGENTS ve oturum disiplini; attention bütçesi açıkça ölçülmüyor. |
| Curse of instructions | ◐ | Kısa kurallar var; kural sayısı/uyum ölçümü yok. |
| Context assembly/discovery | ◐ | Bağlam haritası var; semantic search/LSP politikası yok. |
| Session reset ve handoff | ◐ | `docs/agentic/CONTEXT.md` + yeni `docs/agentic/PROGRESS.md`; otomatik handoff yok. |
| MCP host/client/server | ✅ | `mcp/wayora-context/server.mjs`, `.mcp.json`, araç şemaları. |
| MCP transport ve güvenlik | ✅ | stdio; `read_doc` path traversal kontrolü; cookie repo dışında. |
| RAG / MemGPT / RULER | — | Ders/reading kavramları; ürün gereksinimi değil. |

## Week 5 · Agentic Codebase Structure

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Skills | ✅ | `wayora-feature`, `wayora-review`, `wayora-security`. |
| Rules ve AGENTS.md hiyerarşisi | ✅ | Kök + `api/` + `web/` + `api/src/services/` AGENTS. |
| Hook'lar / guardrails | ✅ | `.githooks/pre-commit`, CI (CodeQL, Semgrep, gitleaks) ve agent event hook'ları: `.agents/hooks/post-edit.mjs` (edit sonrası lint), `stop-test.mjs` (tur sonrası test); `.claude/settings.json` ile bağlı. |
| Guide vs enforce ayrımı | ✅ | `docs/agentic/AI_REVIEW.md` + test/CI/hook'lar. |
| Subagent pattern'leri (planner/reviewer/verifier) | ✅ | `.agents/subagents/` (explorer, planner, implementer, critic, verifier); her kartta girdi, kısıt, çıktı ve durma koşulu. |
| MCP configuration | ✅ | `.mcp.json`, Wayora Context. |
| ACI / SWE-agent interface lessons | ◐ | Tool/route/CLI tasarımı var; ACI ilkeleri ayrı yazılı değil. |
| Cloud agents | — | Deployment GitHub/Vercel; cloud agent runtime yok. |
| Worktree izolasyonu | ✅ | `scripts/dev/new-worktree.mjs`, `docs/agentic/ORCHESTRATION.md`. |
| Critic ayrı oturum / kendi işini onaylamama | ✅ | Review skill + human approval. |
| AGENTS.md / reading evidence | ◐ | Pratik uygulanıyor; required reading özetleri ayrı dokümante değil. |

## Gerçek boşluklar

1. **Context rot / Lost in the Middle / curse of instructions** prensipleri uygulanıyor
   ama ölçüm ve otomatik bağlam sıkıştırma yok.
2. **Spec-as-source ve SDD framework adaptasyonu** bilinçli kapsam dışı.
3. **Ders reading'lerinin özetleri** (SWE-agent, AGENTS.md evaluation, Guardrails Beat Guidance)
   repoda ayrı bir “reading notes” dosyası değil.
4. **Cloud agent** ve **ACI** dersin ileri konuları; ürün deployment'ı bunları gerektirmiyor.

> 18 Ara 2026'da kapananlar: `.agents/subagents/` (subagent config) ve `.agents/hooks/` +
> `.claude/settings.json` (agent event hook'ları).

## Bu turda eklenen kapatma adımları

- `docs/agentic/PROGRESS.md`: Decided / Done / Next handoff artefaktı.
- `AGENTS.md`: belirsizlik, 3 başarısız deneme, çelişki ve geri alınamaz işlem için durma kuralı.
- `docs/agentic/CONTEXT.md`: context budget, context rot ve handoff referansı.
- Spec/katalog sayaçları 14 şehir / 140 deneyim ile hizalandı.

## Dürüst değerlendirme

- **Ürün mühendisliği pratikleri:** güçlü; SDD, human-in-the-loop, test/CI, skills, MCP,
  worktree ve critic akışı gerçekten kullanılıyor.
- **Dersin teorik/reading kavramları:** tamamı kod artefaktına dönüşmedi; bazıları sadece
  sınav/reading bilgisi. Özellikle context rot, ACI, SWE-agent ve AGENTS.md evidence
  konularında ayrı reading notes yok.
- **Sonuç:** “Her şeyi kodladım” demek yanlış olur; “ürün pratiğinde Week 1-5'in ana
  mühendislik konseptlerini büyük ölçüde uyguladım, teorik okumaların bir kısmını dokümante
  etmedim” doğru cevap.

---

# Ders Konseptleri · Week 6-10 İzlenebilirlik

Kaynak: ders reposundaki `lectures/06…10` ve `assignments/06…10` (17-18 Ara 2026 doğrulaması;
ders repo `6960cbc`). Gösterge yukarıdakiyle aynı.

## Week 6 · Agentic Code Review and Testing

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Deterministic guardrails (lint/test build'i kırar) | ✅ | `.github/workflows/ci.yml`: lint, typecheck, test, build, `npm audit`; `.githooks/pre-commit`. |
| LLM-based review | ◐ | `.coderabbit.yaml` path talimatları ve `.agents/skills/wayora-review` (ACCEPT / REVISE) hazır; ancak depo PR'larında kayıtlı CodeRabbit yorumu yok (17 Ara kontrolü — app kurulu/aktif değil). |
| Human-vs-AI review karşılaştırması | ◐ | `docs/agentic/AI_REVIEW.md` rubriği ve genel tablo var; PR bazında "benim yorumum vs AI yorumu" kaydı yok (PR'larda AI review yorumu yok). |
| Safe deployment (preview, rollback, kademeli yayın) | ◐ | `docs/engineering/OPERATIONS.md`: Vercel preview → merge → prod akışı, instant rollback, migration/veri güvenliği, `LLM_PROVIDER=offline` kill-switch; feature flag/canary henüz yok. |
| Runtime safety / monitoring agents | ◐ | `docs/engineering/OPERATIONS.md`: SLO/error budget, incident runbook, `/api/health`, rate limit, LLM zaman aşımı + offline fallback, `event=llm_call` JSON logu; Sentry benzeri hata izleme ve alarm yok. |

## Week 7 · Security in the Age of AI

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| SAST | ✅ | `semgrep.yml`, `codeql.yml` workflow'ları. |
| SCA / bağımlılık | ✅ | `dependabot.yml`, CI `npm audit`, `.npmrc` `min-release-age=7`, `npm audit fix` (vite 8.4.2, semver 7.8.6). |
| Secret leak | ✅ | `secret-scan.yml` + `.gitleaks.toml`; `.env` gitignore'da. |
| Prompt injection azaltımı | ✅ | `itinerary.ts` `<untrusted_user_notes>` / `<untrusted_web_research>`; `agent.ts` `wrapUntrustedToolResult` ile `<untrusted_tool_result>` bloğu (`<`/`>` kaçırılır), `MAX_TOOL_CALLS_PER_STEP=4`, bilinmeyen araç reddi, `https://` dışı bilet URL'i reddi; zod doğrulama + aday filtresi. |
| Injection'ın gösterilmesi + engellendiğinin kanıtı | ✅ | `agent.test.ts` "prompt injection savunması": araç sonucu enjeksiyonu kapanış etiketi taklit edemez, kullanıcı mesajı system rolüne yükselmez, tek adımda en fazla 4 çağrı, bilinmeyen araç çalışmaz, `javascript:` URL eyleme dönüşmez. Not: canlı LLM'e karşı kırmızı takım denemesi anahtar gerektirir. |
| Agent-assisted triage | ✅ | `.agents/skills/wayora-security`. |

## Week 8 · Agent Orchestration

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Generator-critic loop | ✅ | `docs/agentic/ORCHESTRATION.md`, `wayora-feature` + `wayora-review` skill'leri. |
| Paralel agent'lar + worktree izolasyonu | ✅ | `scripts/dev/new-worktree.mjs`, `task/W-35-T-1` ve `task/W-36-T-1` paralel dalları. |
| Goal pattern | ✅ | `docs/agentic/ORCHESTRATION.md` §7: hedef + çalıştırılabilir done check + tur bütçesi + durdurma kuralı. |
| Ralph loop | ✅ | `scripts/dev/goal-loop.mjs` + `docs/agentic/ORCHESTRATION.md` §8: aynı prompt stdin'den, dışsal check sinyali, `main`'de red, en fazla 10 tur, no-progress durdurması. |
| Subagent pattern | ✅ | `.agents/subagents/`: explorer, planner, implementer, critic, verifier rol kartları (girdi, kısıt, çıktı, durma koşulu); `.agents/README.md` ve ORCHESTRATION rollerine bağlı. |
| Autonomy seviyeleri | ✅ | `docs/agentic/AI_NATIVE_TEAM.md` L0-L4. |

## Week 9 · Software Factory

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Üretilen kodu eleştirel değerlendirme | ✅ | `docs/audit/` (UI/e2e/axe audit'leri, `FIX_LOG.md`). |
| Deploy sonrası agent'ı çalıştırma/güvenceye alma | ◐ | Wayora Agent'ta saatlik limit, bağlam sınırı, zaman aşımı var; üretimde agent davranış izlemesi yok. |
| Kendini iyileştiren sistem | — | Kapsam dışı; 1000 kullanıcı simülasyonu ilgili bir deney. |

## Week 10 · AI-Native Teams, Gateway, Routing, Cost

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Task-aware model routing | ✅ | `api/src/services/llm-gateway.ts`: `itinerary` (hard) → SMART, `agent_chat` (easy) → FAST; DeepSeek için `DEEPSEEK_MODEL_SMART/FAST`. Agent sohbeti artık gateway'den model alıyor. |
| Fallback (döngü korumalı) | ✅ | `modelChain`: SMART → FAST → offline; en fazla iki model, tekrar yok. Test: `itinerary.test.ts` "Week 10 model zinciri". |
| Tek politika noktası (gateway) | ✅ | Yönlendirme, fallback, token/maliyet ve `event=llm_call` logu tek modülde; LiteLLM yerine kendi ince katmanımız. |
| Maliyet/latency ölçümü ve politika | ◐ | `meta.usage/costUsd/attempts`, `npm run llm:bench -w api` tablosu ve `docs/agentic/AI_NATIVE_TEAM.md` politikası hazır; **gerçek anahtarla 10+10 ölçüm henüz çalıştırılmadı.** |

## Week 6-10 kalan boşluklar (18 Ara 2026 sonrası)

1. **Week 10:** gerçek anahtarla `npm run llm:bench -w api` çalıştırıp sonucu
   `docs/audit/llm-benchmark.md`'ye eklemek.
2. **Week 7:** canlı LLM'e karşı kırmızı takım denemesi (deterministik savunma ve testler tamam;
   `api/.env` ve anahtar yok).
3. **Week 6:** Sentry benzeri hata izleme + alarm; CodeRabbit uygulamasının depoda
   aktifleştirilmesi; PR bazında insan-vs-AI review kaydı; feature flag/canary.

## Kapatma turu · 18 Ara 2026

Slaytlardaki eksik kalan konular koda/dokümana bağlandı:

- **Week 7 prompt injection:** `agent.ts` araç sonuçlarını `wrapUntrustedToolResult` ile
  `<untrusted_tool_result>` bloğuna alır, `<`/`>` kaçırılır; tek adımda en fazla 4 araç çağrısı
  işlenir, bilinmeyen araç çalışmaz. `agent.test.ts` altında 5 yeni savunma testi; AGENTS.md
  kuralı güncellendi. Canlı LLM ile saldırı denemesi anahtar gerektirdiği için açık.
- **Week 8 orchestration:** `.agents/subagents/` (explorer, planner, implementer, critic,
  verifier) rol kartları; `docs/agentic/ORCHESTRATION.md` §5 rol eşlemesi, §7 goal pattern, §8 sınırlı
  Ralph loop. `scripts/dev/goal-loop.mjs` elle 3 senaryoyla doğrulandı: 2. turda check yeşili (çıkış 0),
  değişiklik yok (çıkış 2), geçersiz `--max` (çıkış 2); `main` üzerinde çalışmayı reddeder.
- **Week 6 operasyon:** `docs/engineering/OPERATIONS.md` (ortamlar, yayın akışı, rollback + veri güvenliği,
  runtime sinyalleri, SLO/error budget, incident runbook, insan kapısı, açık kalanlar).
- **Week 4/5 agent hook'ları:** `.agents/hooks/post-edit.mjs` (düzenlenen kod dosyasına göre
  `api`/`web` lint'i) ve `stop-test.mjs` (kod değişikliği varsa `npm test`; kırmızıysa çıkış 2);
  `.claude/settings.json` PostToolUse + Stop ile bağlar. Elle doğrulandı: api/web lint yolu (0),
  md atlama (0), temiz ağaçta stop-test hızlı çıkış (0).
- **CodeRabbit kontrolü:** `.coderabbit.yaml` dolu; ancak depo PR'larında (gh ile kontrol)
  kayıtlı CodeRabbit yorumu yok → LLM-based review ◐ olarak düzeltildi.
- **Test ve audit:** 254 test (web 55 + api 199), lint/typecheck/build temiz; `npm audit` 0 açık.

## Doğrulama turu · 17 Ara 2026

Ders reposu `6960cbc`'a çekildi (Week 7/8 sırası ve Week 8 slaytları geldi); aşağıdaki
iddialar dokümana değil koda karşı kontrol edildi:

- **CI ve guardrail'ler:** `.github/workflows/ci.yml` lint, typecheck, test, build ve
  `npm audit --omit=dev --audit-level=high` çalıştırıyor; `.githooks/pre-commit` lint + typecheck;
  Semgrep, CodeQL, gitleaks ve dependabot workflow'ları yerinde.
- **Review:** `.coderabbit.yaml` path bazlı talimatlarla dolu; `wayora-review` skill'i
  ACCEPT/REVISE rubric'ini taşıyor.
- **Güvenlik:** `itinerary.ts` içinde `<untrusted_user_notes>` / `<untrusted_web_research>`
  sınırlayıcıları ve testi var; `agent.ts` sistem promptu kullanıcı ve araç sonuçlarını
  güvenilmez sayıyor.
- **Orchestration:** `scripts/dev/new-worktree.mjs`, `docs/agentic/ORCHESTRATION.md` rolleri,
  `docs/agentic/AI_NATIVE_TEAM.md` L0-L4 autonomy; `.agents/` altında yalnızca 3 skill var
  (subagent tanım dosyası yok).
- **MCP:** `mcp/wayora-context/server.mjs` stdio + path traversal kontrolü ile yerinde.
- **Week 10:** `llm-gateway.ts` routing + iki adımlı zincir + maliyet + `llm_call` logu;
  `llm-benchmark.ts` çalışmaya hazır ama `api/.env` olmadığı için gerçek ölçüm yapılmadı;
  `docs/audit/llm-benchmark.md` henüz yok.
- **Test ve audit:** 249 test (web 55 + api 194), lint/typecheck/build temiz;
  `npm audit` 0 açık (vite 8.4.2, semver 7.8.6).

17 Ara itibarıyla açık olanlar: yukarıdaki Week 6-10 listesi, Week 1-5 "Gerçek boşluklar"
listesi, subagent config dosyaları, agent event hook'ları, reading notları ve per-PR
insan-vs-AI review karşılaştırması. (18 Ara kapatma turu için aşağıya bakın.)
