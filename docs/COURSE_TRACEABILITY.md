# Ders Konseptleri · Week 1-10 İzlenebilirlik

Kaynak: `scottyUX/Software-engineering-in-the-age-of-ai` (ders repo'su; yalnızca okundu).
Son doğrulama: 17 Ara 2026, ders repo commit `6960cbc` (Week 7 Security ↔ Week 8 Orchestration
sırası ve Week 8 slaytları dahil). Kapsam: Week 1-10 dersleri ve midterm study guide'daki kavramlar.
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
| Vibe coding vs engineering; verification farkı | ✅ | `AGENTS.md` test-first kuralı, CI, `docs/AI_REVIEW.md`, 249 otomatik test (web 55 + api 194). |
| Spectrum (vibe → structured → agentic) ve risk | ◐ | Pratikte agentic/structured akış var; spektrum tablosu ayrıca yazılı değil. |
| Implementer → orchestrator rol değişimi | ✅ | `docs/AI_NATIVE_TEAM.md`, `docs/ORCHESTRATION.md` rolleri. |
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
| Plan Mode / plan review | ✅ | `docs/ORCHESTRATION.md` planner/implementer/critic; Plan Mode aracı zorunlu değil. |
| Dört insan checkpoint'i | ◐ | Spec/plan/code/deploy review rolleri var; branch protection/otomasyon kanıtı sınırlı. |
| Stop-and-ask koşulları | ◐ | `AGENTS.md`'ye belirsizlik, 3 başarısız deneme, çelişki ve geri alınamaz işlem kuralı eklendi. |
| Done check'li küçük task'lar | ◐ | `tasks.md` var; her task için ayrı done check zorunluluğu her yerde değil. |
| SDD framework'leri (Spec Kit/Kiro/OpenSpec/BMAD/Tessl) | — | Hand-rolled spec artefaktları kullanılıyor; framework adaptasyonu yok. |

## Week 3 · Anatomy of Coding Agents

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| LLM token/attention/RLHF/in-weights vs in-context | — | Ders/reading bilgisi; ürün kodu gerektirmiyor. |
| Model landscape ve model routing | ✅ | `docs/AI_NATIVE_TEAM.md`, `routeModel`, `LLM_PROVIDER`, fallback. |
| Agent = model + harness; tool access | ◐ | AGENTS/skills/MCP ve agent araçları var; harness'in altı bileşeni ayrı dokümante değil. |
| Agentic loop / ReAct | ◐ | Orchestration generator-critic döngüsü var; ReAct çıktı izi yok. |
| Context reduction (clip/dedupe/summarize) | ◐ | Skill/context disiplini var; otomatik compaction aracı yok. |
| Session memory / transcript / working memory | ◐ | `docs/CONTEXT.md` oturum yönetimi; `PROGRESS.md` handoff eklendi. |
| Subagent delegation | ◐ | `ORCHESTRATION.md` pattern'leri var; somut subagent config dosyası yok. |
| Test behaviour, not strings | ✅ | Servis testleri çıktı davranışını/fallback'i doğruluyor; snapshot-string testi yok. |

## Week 4 · Advanced Context Management

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Context taxonomy: always-on vs on-demand | ✅ | Kök/alan `AGENTS.md` + `.agents/skills/*/SKILL.md`. |
| Progressive disclosure | ✅ | Skill frontmatter + body + referans/script yapısı. |
| Prompt engineering vs context engineering | ◐ | `docs/CONTEXT.md` var; terim ayrımı sınırlı. |
| Context budget / context rot / Lost in the Middle | ◐ | Kısa AGENTS ve oturum disiplini; attention bütçesi açıkça ölçülmüyor. |
| Curse of instructions | ◐ | Kısa kurallar var; kural sayısı/uyum ölçümü yok. |
| Context assembly/discovery | ◐ | Bağlam haritası var; semantic search/LSP politikası yok. |
| Session reset ve handoff | ◐ | `docs/CONTEXT.md` + yeni `docs/PROGRESS.md`; otomatik handoff yok. |
| MCP host/client/server | ✅ | `mcp/wayora-context/server.mjs`, `.mcp.json`, araç şemaları. |
| MCP transport ve güvenlik | ✅ | stdio; `read_doc` path traversal kontrolü; cookie repo dışında. |
| RAG / MemGPT / RULER | — | Ders/reading kavramları; ürün gereksinimi değil. |

## Week 5 · Agentic Codebase Structure

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Skills | ✅ | `wayora-feature`, `wayora-review`, `wayora-security`. |
| Rules ve AGENTS.md hiyerarşisi | ✅ | Kök + `api/` + `web/` + `api/src/services/` AGENTS. |
| Hook'lar / guardrails | ✅/◐ | Pre-commit, CI, CodeQL, Semgrep, gitleaks var; agent event hook'ları yok. |
| Guide vs enforce ayrımı | ✅ | `docs/AI_REVIEW.md` + test/CI/hook'lar. |
| Subagent pattern'leri (planner/reviewer/verifier) | ◐ | `ORCHESTRATION.md` roller; somut agent config dosyaları yok. |
| MCP configuration | ✅ | `.mcp.json`, Wayora Context. |
| ACI / SWE-agent interface lessons | ◐ | Tool/route/CLI tasarımı var; ACI ilkeleri ayrı yazılı değil. |
| Cloud agents | — | Deployment GitHub/Vercel; cloud agent runtime yok. |
| Worktree izolasyonu | ✅ | `scripts/new-worktree.mjs`, `docs/ORCHESTRATION.md`. |
| Critic ayrı oturum / kendi işini onaylamama | ✅ | Review skill + human approval. |
| AGENTS.md / reading evidence | ◐ | Pratik uygulanıyor; required reading özetleri ayrı dokümante değil. |

## Gerçek boşluklar

1. **Subagent config'leri** dokümante edildi ama `.agents/subagents/*.md` gibi somut dosyalar yok.
2. **Agent event hook'ları** (edit sonrası lint, turn sonrası test) yok; pre-commit/CI var.
3. **Context rot / Lost in the Middle / curse of instructions** prensipleri uygulanıyor
   ama ölçüm ve otomatik bağlam sıkıştırma yok.
4. **Spec-as-source ve SDD framework adaptasyonu** bilinçli kapsam dışı.
5. **Ders reading'lerinin özetleri** (SWE-agent, AGENTS.md evaluation, Guardrails Beat Guidance)
   repoda ayrı bir “reading notes” dosyası değil.
6. **Cloud agent** ve **ACI** dersin ileri konuları; ürün deployment'ı bunları gerektirmiyor.

## Bu turda eklenen kapatma adımları

- `docs/PROGRESS.md`: Decided / Done / Next handoff artefaktı.
- `AGENTS.md`: belirsizlik, 3 başarısız deneme, çelişki ve geri alınamaz işlem için durma kuralı.
- `docs/CONTEXT.md`: context budget, context rot ve handoff referansı.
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

Kaynak: ders reposundaki `lectures/06…10` ve `assignments/06…10` (11 Ara 2026 itibarıyla).
Gösterge yukarıdakiyle aynı.

## Week 6 · Agentic Code Review and Testing

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Deterministic guardrails (lint/test build'i kırar) | ✅ | `.github/workflows/ci.yml`: lint, typecheck, test, build, `npm audit`; `.githooks/pre-commit`. |
| LLM-based review | ✅ | `.coderabbit.yaml`, `.agents/skills/wayora-review` (ACCEPT / REVISE). |
| Human-vs-AI review karşılaştırması | ◐ | `docs/AI_REVIEW.md` süreci var; PR bazında "benim yorumum vs AI yorumu" tablosu yok. |
| Safe deployment (preview, rollback, kademeli yayın) | ◐ | Vercel preview/instant rollback platformda var ama süreç olarak dokümante değil. |
| Runtime safety / monitoring agents | ◐ | `/api/health`, rate limit, LLM zaman aşımı + offline fallback ve `event=llm_call` JSON logu var; hata izleme (Sentry vb.) ve alarm yok, log'lar `console.*` üzerinden. |

## Week 7 · Security in the Age of AI

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| SAST | ✅ | `semgrep.yml`, `codeql.yml` workflow'ları. |
| SCA / bağımlılık | ✅ | `dependabot.yml`, CI `npm audit`, `.npmrc` `min-release-age=7` (ör. effect GHSA-7589-6fvf-x4pw düzeltmesi). |
| Secret leak | ✅ | `secret-scan.yml` + `.gitleaks.toml`; `.env` gitignore'da. |
| Prompt injection azaltımı | ✅ | `itinerary.ts` `<untrusted_user_notes>` / `<untrusted_web_research>` sınırlayıcıları, zod ile çıktı doğrulama, aday dışı yer kimliklerinin atılması; agent sistem promptu araç sonuçlarını güvenilmez sayar. |
| Injection'ın gösterilmesi + engellendiğinin kanıtı | ◐ | Itinerary testinde sınırlayıcı kontrolü var; agent sohbeti için "ignore the above" saldırı testi yok. |
| Agent-assisted triage | ✅ | `.agents/skills/wayora-security`. |

## Week 8 · Agent Orchestration

| Konsept | Durum | Kanıt / not |
| :--- | :--- | :--- |
| Generator-critic loop | ✅ | `docs/ORCHESTRATION.md`, `wayora-feature` + `wayora-review` skill'leri. |
| Paralel agent'lar + worktree izolasyonu | ✅ | `scripts/new-worktree.mjs`, `task/W-35-T-1` ve `task/W-36-T-1` paralel dalları. |
| Goal pattern | ◐ | Task spec'lerinde kabul kriterleri hedef görevi görüyor; desen adıyla dokümante değil. |
| Ralph loop | — | Repoda karşılığı yok. |
| Subagent pattern | ◐ | Rolleri tarif ediliyor; somut subagent tanım dosyası yok (Week 5'teki boşlukla aynı). |
| Autonomy seviyeleri | ✅ | `docs/AI_NATIVE_TEAM.md` L0-L4. |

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
| Maliyet/latency ölçümü ve politika | ◐ | `meta.usage/costUsd/attempts`, `npm run llm:bench -w api` tablosu ve `docs/AI_NATIVE_TEAM.md` politikası hazır; **gerçek anahtarla 10+10 ölçüm henüz çalıştırılmadı.** |

## Week 6-10 gerçek boşlukları (öncelik sırasıyla)

1. **Week 10:** routing, fallback ve ölçüm altyapısı tamam; kalan iş gerçek anahtarla
   `npm run llm:bench -w api` çalıştırıp sonucu `docs/audit/llm-benchmark.md`'ye eklemek.
2. **Week 7:** agent sohbeti için prompt injection saldırı + engelleme testi.
3. **Week 6:** yapılandırılmış log / hata izleme; deploy ve rollback adımlarının yazılması.
4. **Week 8:** goal pattern ve Ralph loop'un repoda örneklenmesi.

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
- **Orchestration:** `scripts/new-worktree.mjs`, `docs/ORCHESTRATION.md` rolleri,
  `docs/AI_NATIVE_TEAM.md` L0-L4 autonomy; `.agents/` altında yalnızca 3 skill var
  (subagent tanım dosyası yok).
- **MCP:** `mcp/wayora-context/server.mjs` stdio + path traversal kontrolü ile yerinde.
- **Week 10:** `llm-gateway.ts` routing + iki adımlı zincir + maliyet + `llm_call` logu;
  `llm-benchmark.ts` çalışmaya hazır ama `api/.env` olmadığı için gerçek ölçüm yapılmadı;
  `docs/audit/llm-benchmark.md` henüz yok.
- **Test ve audit:** 249 test (web 55 + api 194), lint/typecheck/build temiz;
  `npm audit` 0 açık (vite 8.4.2, semver 7.8.6).

Hâlâ açık olanlar: yukarıdaki Week 6-10 listesi, Week 1-5 "Gerçek boşluklar" listesi,
subagent config dosyaları, agent event hook'ları, reading notları ve per-PR insan-vs-AI
review karşılaştırması.
