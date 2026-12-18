# PROGRESS

> Oturumlar arası handoff. Yeni bir agent oturumu başlarken önce bunu, sonra ilgili
> `AGENTS.md` ve spec dosyasını okur. Ayrıntılı geçmiş yerine **karar / yapıldı / sıradaki**
> listeleri tutulur.

## Decided

- GitHub teslim paketinde proje özeti, notsuz PPTX ve sunum PDF’i tutulur. Konuşma metni ve notlu PPTX ekip içinde kalır.

- Demo akışında elle seçilen durakların günlere dağıtılması ve otomatik plan üretimi ayrı anlatılıyor.
- Ürün V2 görsel dili ve mobil öncelikli düzen korunuyor.
- AI sağlayıcısı DeepSeek; anahtar yoksa offline plan fallback'i çalışır.
- Yol Arkadaşları ayrı `003-hitchhiker-match` spec'inde; ev sahipliği yalnızca niyet bilgisi.
- Sosyal eşleşmelerde sunucu tarafı `offset/limit`; UI en fazla 20’lik sayfalar yükler.
- Demo verisi local/production ayrımı korunur; `demo:seed` production için açık onay ister.
- Ana dal doğrudan merge edilmeden önce lint, typecheck, test ve build kanıtı gerekir.
- Agent tek bir yüzen eylem düğmesidir; profil, onboarding ve rota sihirbazı gibi odaklı
  ekranlarda gizlenir. Mobilde bottom sheet, masaüstünde yüzen panel olarak açılır.
- Sayfa gövdeleri rota bazında kod bölmeye tabidir; harita/Three.js yalnızca gerektiğinde yüklenir.
- `docs/` konu klasörlerine (product, engineering, agentic, course, specs, adr, tasks, audit,
  deliverables, assets), `scripts/` amaç klasörlerine (e2e, audit, capture, docs, dev)
  ayrılır; kök README kısa tutulur.

## Done

- [Final teslimi](../course/TESLIMLER.md) hazır. Mehmet açılışı, Selim canlı demoyu ve kapanışı üstleniyor.
  Final sunumunun 4. slaydında dosya yollarını güncelleme örneği, 12. slaydında ekip incelemesi yer alıyor.

- 14 şehir / 140 deneyim kataloğu; production katalogu seed edildi.
- Yol Arkadaşları: profil, eşleşme, istek, sohbet, engelleme/bildirim.
- Eşleşme boş durumu rehberi, ortak ilgi/ev sahipliği filtreleri ve “Daha fazla” sayfalama.
- 44px dokunma hedefleri; 390px mobil ve 1280px masaüstü audit temiz.
- 75 profilli demo hesabı ve `demo:clear` temizliği.
- 1000 kullanıcı / 14 gün kullanım simülasyonu ve mühendislik sprinti raporu.
- Demo hesabının Berlin rotası katalogdan 15 gerçek duraklarla seed edilir; boş planda
  “Plan hazır” yerine “Plan boş” gösterilir.
- Agent sohbeti erişilebilir dialog oldu: odak tuzağı, Escape, gövde kilidi, mobil bottom
  sheet ve 56 px ikon FAB. Mobilde alt menü/FAB artık Çıkış yap ve kart eylemlerini örtmüyor.
- Keşfet/rota listeleri, harita yedeği ve deneyim fiyat kartı mobilde yeniden hizalandı.
- Rota bazlı kod bölme: ana JS paketi 2,28 MB → 247 kB (gzip 78 kB); harita ayrı yükleniyor.
- 12 sayfa mobil + masaüstü axe (WCAG 2.1 AA) taraması temiz.
- README'deki test tablosu [CI çalışmasına](https://github.com/mehmeteminakkaya/wayora/actions/runs/50160780377)
  bağlandı; güncel doğrulama 254 test (web 55 + api 199).
- Wayora Agent araç çağırma: katalog arama, site içi yönlendirme, Ticketmaster etkinlikleri ve
  Duffel uçuş fikri. Uçuş test modu hem araç sonucunda hem yanıtta açıkça etiketlenir.
- Agent maliyet koruması: 20 mesaj / 8.000 karakter bağlam sınırı, saatte 60 istek ve
  `LLM_TIMEOUT_MS` ile uyumlu sağlayıcı zaman aşımı.
- Harita yedeği dürüstleştirildi: eksik Mapbox token'ı ile WebGL hatası ayrı mesaj gösterir;
  harita stil düğmeleri 44 px dokunma hedefine çıkarıldı.
- W-36 web tarafı: rota detayında "Takvime aktar (.ics)" düğmesi; `GET /api/trips/:id/calendar.ics`
  dosyasını indirir (test: `App.test.tsx`).
- Week 10 LLM gateway (`llm-gateway.ts`): görev bazlı routing (itinerary=hard, agent_chat=easy),
  SMART → FAST → offline fallback zinciri, token/maliyet hesabı, `event=llm_call` JSON logu
  ve `npm run llm:bench -w api` ölçüm betiği.
- `docs/course/COURSE_TRACEABILITY.md` Week 6-10 ile genişletildi; boşluklar öncelik sırasıyla listelendi.
- Spec 004 hava durumu (Aykut): `GET /api/trips/:tripId/weather` Open-Meteo ile konum bazlı
  saatlik tahmin, tek saatlik risk uyarıları ve 15 dk cache; web'de aktivite yanında hava
  etiketi, geçmiş aktivitede çizgi; Place koordinat onarım betiği (`db:repair-places`).
- `npm audit fix`: vite 8.4.2 + semver 7.8.6 (kritik RCE ve ReDoS kapatıldı, `npm audit` temiz).
- Bağımlılık güncellemeleri (dependabot): React 19.3.1, three 0.187, mapbox-gl 3.35,
  express-rate-limit 8.7.5, GitHub Actions major sürümleri; dev bağımlılıkları TypeScript 7.0.2,
  Vite 8.4.x, Vitest 5.1.x, oxlint 1.97, jsdom 31.
- `COURSE_TRACEABILITY.md` 17 Ara doğrulama turu: ders repo `6960cbc` (Week 7/8 sırası,
  Week 8 slaytları), iddialar koda karşı kontrol edildi; açık boşluklar listelendi.
- Week 7 agent prompt injection savunması: araç sonuçları `<untrusted_tool_result>` bloğunda
  (`<`/`>` kaçırılır), `MAX_TOOL_CALLS_PER_STEP=4`, bilinmeyen araç reddi; `agent.test.ts`
  altında 5 savunma testi (254 test toplam). Canlı LLM ile kırmızı takım denemesi anahtar bekliyor.
- Week 8 orchestration: `.agents/subagents/` rol kartları (explorer, planner, implementer,
  critic, verifier), `docs/agentic/ORCHESTRATION.md` §7 goal pattern + §8 sınırlı Ralph loop,
  `scripts/dev/goal-loop.mjs` (main'de red, en fazla 10 tur, no-progress durdurması; elle doğrulandı).
- Week 6 operasyon: `docs/engineering/OPERATIONS.md` (deploy akışı, rollback + veri güvenliği,
  runtime sinyalleri, SLO/error budget, incident runbook, insan kapısı). CodeRabbit PR yorumu
  olmadığı için LLM-based review ◐ olarak düzeltildi.
- Agent event hook'ları: `.agents/hooks/post-edit.mjs` (edit sonrası lint) ve
  `stop-test.mjs` (tur sonrası test); `.claude/settings.json` PostToolUse + Stop ile bağlı.
- Repo yapısı düzenlendi (PR #57): `docs/` konu klasörleri, `scripts/` amaç klasörleri;
  README sadeleştirildi, ayrıntılar `docs/engineering/{SETUP,API,FRONTEND,TESTING}.md`
  dosyalarına taşındı; `docs/README.md` doküman haritası eklendi.
- Canlı Demo Modu (`docs/specs/005-demo-mode/spec.md`): yalnızca demo hesabında görünen
  `Demo` düğmesi ve 7 adımlı `Next` kılavuz paneli. Next tıklamalarıyla 3 durak seçimi,
  rota sihirbazı (Bu hafta sonu → 2 gün, 200 € + Dengeli), `Planı oluştur`, sıralama,
  Harita + 2. gün ve Wayora Agent (örnek soru) gerçek API çağrılarıyla otomatik yürür;
  `web/src/demo/DemoFlow.test.tsx` uçtan uca kapsar.

## Next

- Week 10: gerçek anahtarla `npm run llm:bench -w api` çalıştır, sonucu `docs/audit/llm-benchmark.md`'ye ekle.
- Week 7: canlı LLM ile prompt injection kırmızı takım denemesi (anahtar gerektirir).
- Week 6: Sentry benzeri hata izleme + alarm; CodeRabbit uygulamasını depoda aktifleştir;
  feature flag/canary; PR bazlı insan-vs-AI review kaydı (`docs/agentic/AI_REVIEW_LOG.md`).
- Week 4: reading notları (Lost in the Middle vb.); context rot ölçümü.
- Demo öncesi İstanbul rotasını canlı uygulamada aç ve yedek sekmeyi hazırla.
- Bildirim/e-posta ve gerçek zamanlı sohbet.
- AI üretiminde adım adım ilerleme ve tahmini süre.
- Gerçek kullanıcı doğrulaması, moderasyon kuyruğu ve rapor SLA’sı.
- EN çevirisinin kalan sayfalarda tamamlanıp dil anahtarının açılması.
- Görsel regresyon (Playwright) kontrollerinin CI’a eklenmesi.
- Gerçek 20-30 kişilik kullanılabilirlik testi.

## Open questions

- Sosyal özellikler production’da kalıcı mı kalacak, yoksa sunum sonrası temizlenecek mi?
- Google Places/Duffel gibi dış sağlayıcılar için gerçek anahtar sağlanacak mı?
