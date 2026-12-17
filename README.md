# Wayora

**Şehri hisset, gününü şekillendir.**

Wayora, ilgi alanlarına, bütçene ve tempona göre **gün gün, saat saat seyahat planı**
üreten mobil öncelikli bir şehir rehberi ve planlama uygulamasıdır. Kullanıcı yalnızca bir
şehir seçmez; deneyimleri keşfeder, rotasına ekler, tarih ve bütçesini belirler ve oluşan
planı gün gün düzenler.

İstinye Üniversitesi **JOB-191** ders projesi (GrepThink ekibi).

**[Final teslimi](docs/deliverables/final-project-wayora.md)** · [Sunum (PPTX)](docs/deliverables/slides/Wayora_Final_Presentation_EN_Team.pptx) · [Sunum (PDF)](docs/deliverables/slides/Wayora_Final_Presentation_EN_Team.pdf)

[Canlı uygulama](https://wayora-ten.vercel.app/) · [Demo akışı](#demo-akışı) · [Test sonuçları](#test-ve-doğrulama)

14 şehirde 140 deneyimi keşfedebilir, durakları kendin seçebilir veya planı
Wayora'ya bırakabilirsin. Temel rota planlama için harici API anahtarı gerekmez.

![Wayora V2 keşfet ekranı](docs/audit/screenshots/v2-explore-desktop.png)

## İçindekiler

- [Ne yapar?](#ne-yapar)
- [Öne çıkanlar](#öne-çıkanlar)
- [Ekranlar](#ekranlar)
- [Hızlı başlangıç](#hızlı-başlangıç)
- [Canlı ortam](#canlı-ortam)
- [Demo akışı](#demo-akışı)
- [Repo yapısı](#repo-yapısı)
- [Mimari](#mimari)
- [AI plan üretimi](#ai-plan-üretimi)
- [Test ve doğrulama](#test-ve-doğrulama)
- [Güvenlik](#güvenlik)
- [Ders uyumu](#ders-uyumu)
- [Bilinen sınırlar](#bilinen-sınırlar)
- [Yol haritası](#yol-haritası)
- [Dokümanlar](#dokümanlar)
- [Komutlar](#komutlar)
- [Ekip](#ekip)
- [Katkı](#katkı)

## Ne yapar?

Wayora üç temel duygu üzerine kurulur:

- **Keşfederken merak:** Fotoğraflı şehir kartları, kategoriler ve kısa karar bilgileri.
- **Planlarken kontrol:** Seçilen durakların anlık özeti, tarih/bütçe adımları ve gün gün plan.
- **Tamamladığında rahatlık:** Sabit eylem çubuğu, kısa onay metinleri ve düzenlenebilir rota.

Mevcut sürümde kullanıcı:

1. **Keşfet** ekranında şehir veya deneyim arar; kategori ve sıralama filtrelerini kullanır.
2. Şehir rehberinde deneyimleri süre, tahmini fiyat ve katalog puanıyla karşılaştırır.
3. Beğendiği deneyimleri seçer; sabit özetten seçimlerini görür ve kaldırır.
4. Seçimlerini yeni rota akışına taşır; gerekirse giriş yapar ve kaldığı yerden devam eder.
5. Tarih, toplam bütçe ve tempo bilgisini belirler.
6. Oluşan rotayı gün şeridinde gezer; durak ekler, siler ve sıralamayı değiştirir.
7. Rota detayında etkinlikleri ve örnek uçuşları inceler.
8. Tercihlerini profilden günceller; rotalarını yaklaşan, taslak ve geçmiş olarak görür.
9. **Yol Arkadaşları** ekranında aynı şehir ve tarihlerdeki gezginlerle eşleşir; karşılıklı
   kabulden sonra güvenli biçimde mesajlaşır, engeller veya bildirir.

## Öne çıkanlar

### Ürün akışı

- 14 şehir ve 140 lisanslı deneyimden oluşan sürümlenmiş katalog.
- Şehir/deneyim arama, kategori filtresi, sıralama ve boş sonuç durumu.
- Deneyim detayında süre, tahmini kişi başı maliyet, katalog puanı, pratik bilgiler, harita
  ve OpenStreetMap bağlantısı.
- Seçim özeti URL'de taşınır; giriş veya yeni kayıt sonrası seçimler kaybolmaz.
- 3 adımlı yeni rota sihirbazı: şehir → tarih → bütçe/tempo.
- Rota detayında gün sekmeleri, gün panosu, dikey rota çizgisi, liste/harita görünümü,
  durak ekleme/silme ve sürükleme, klavye ve butonlarla sıralama.
- Şehir sayfasında ve rota detayında Ticketmaster ile canlı etkinlik keşfi; rota detayında
  Duffel test token'ı varsa uçuş fikri.
- Rotalarım ekranında yaklaşan, taslak ve geçmiş rotalar; silme onayı.
- Profilde kayıtlı tercihleri görüntüleme ve düzenleme.
- **Yol Arkadaşları:** aynı şehir ve tarih kesişimine göre açıklanabilir eşleşme, karşılıklı
  bağlantı isteği, kabul sonrası sohbet, engelleme ve bildirim. Ev sahipliği yalnızca niyet
  bilgisidir; adres, rezervasyon veya ödeme yoktur.
- **Canlı keşif** — Ticketmaster ve Duffel anahtarları isteğe bağlıdır; rota ekranı,
  yapılandırılmamış sağlayıcıların içeriğini "Örnek veri" etiketiyle gösterir.
  Otel/rezervasyon satışı bu sürümde yoktur.
- **Hava durumu** — Wayora, saati ve geçerli konumu olan duraklar için Open-Meteo'dan
  saatlik tahmin alır. Aşırı sıcak, yağış ve rüzgâr gibi riskleri gösterir. Bir durakta
  tahmin alınamazsa diğer duraklar ve gezi planı kullanılabilir kalır.
- **Takvim aktarımı** — Rota sahibi, rota detayındaki "Takvime aktar (.ics)" düğmesiyle
  geziyi `.ics` dosyası olarak indirip Google Takvim, Apple Takvim veya Outlook'a aktarabilir.
- **Wayora Agent** — Giriş yapan kullanıcılar DeepSeek destekli sohbetle katalogda
  arama yapabilir, uygulama içi sayfaları açabilir, etkinlik ve örnek uçuş bulabilir.

### Dayanıklılık

- LLM anahtarı yoksa deterministik **offline** plan üreticisi devreye girer.
- LLM yanıtı `zod` ile doğrulanır; katalogda olmayan yer kimlikleri atılır.
- API hata biçimi her yerde aynıdır: `{ "error": { "code": "...", "message": "..." } }`.
- Yükleme, boş, hata, tekrar dene, işlem sürüyor ve başarı durumları ayrı ayrı tasarlanmıştır.
- Optimistik seçim ve sıralama işlemlerinde tekrar dokunuşlar kuyruk oluşturmaz.
- Keşfet'te arama, filtre, sıralama ve scroll konumu geri dönüşte korunur.
- `prefers-reduced-motion` tercihinde tüm işlevler animasyonsuz kullanılabilir.

### Tasarım

- V2 kimliği: krem zemin, beyaz yüzey, güçlü Overpass tipografisi ve kontrollü sarı vurgu.
- Mobilde 5 sekmeli alt navigasyon: **Keşfet, Rotalarım, Yol, Planla, Profil**.
- 320, 375, 390 ve 430 px genişliklerde yatay taşma ve kesilen ana eylem kontrolü.
- 44 px dokunma hedefleri, görünür klavye odağı, dialog semantiği ve etiketli formlar.
- Gerçek lisanslı fotoğraflar; kategori/şehir görseli olduğu açıkça belirtilir.

## Ekranlar

Ekran görüntüleri yerel geliştirme ortamından alınmıştır. Tam boy görseller
[`docs/audit/`](docs/audit/) altındadır.

| Landing | Keşfet | Şehir |
| :---: | :---: | :---: |
| <img src="docs/audit/screenshots/polish-landing-375.png" width="240" alt="Wayora landing mobil"> | <img src="docs/audit/screenshots/v2-explore-mobile.png" width="240" alt="Wayora keşfet mobil"> | <img src="docs/audit/screenshots/v2-city-mobile.png" width="240" alt="Wayora şehir rehberi mobil"> |

| Deneyim | Seçim özeti | Yeni rota |
| :---: | :---: | :---: |
| <img src="docs/audit/screenshots/v2-experience-mobile.png" width="240" alt="Wayora deneyim detayı mobil"> | <img src="docs/audit/screenshots/polish-city-sheet-320.png" width="240" alt="Wayora seçim özeti bottom sheet"> | <img src="docs/audit/screenshots/v2-new-trip-prefilled-mobile.png" width="240" alt="Wayora yeni rota adımı"> |

| Rota detayı | Rotalarım | Profil |
| :---: | :---: | :---: |
| <img src="docs/audit/screenshots/v2-trip-detail-mobile.png" width="240" alt="Wayora rota detayı mobil"> | <img src="docs/audit/screenshots/v2-trips-mobile.png" width="240" alt="Wayora rotalarım mobil"> | <img src="docs/audit/screenshots/v2-profile-mobile.png" width="240" alt="Wayora profil mobil"> |

| Onboarding | Giriş |
| :---: | :---: |
| <img src="docs/audit/screenshots/v2-onboarding-mobile.png" width="240" alt="Wayora onboarding mobil"> | <img src="docs/audit/screenshots/v2-login-mobile.png" width="240" alt="Wayora giriş mobil"> |

> Not: Ekran görüntüleri gerçek API ve yerel PostgreSQL üzerinde çalışan uygulamadan alınmıştır.
> Fiziksel cihaz testi yapılmamıştır.

## Hızlı başlangıç

### Gerekenler

- **Node.js 22.22.2+ veya 24.15+** (önerilen 24; bkz. `.nvmrc`)
- npm
- Docker veya harici PostgreSQL hesabı **gerekmez**: Prisma'nın yerel PostgreSQL sunucusu
  `prisma dev` ile bilgisayarında çalışır.

> **Node sürümün eskiyse:** `npm install` / `npm run setup` en başta `EBADENGINE` ile durur
> (`.npmrc` içinde `engine-strict=true`). Alt sınırı web testlerini çalıştıran `jsdom` belirliyor;
> `jsdom@30`, `^22.22.2 || ^24.15.0 || >=26` istiyor. Node'u güncelle; sürüm yöneticisi
> kullanıyorsan proje klasöründe `nvm use` ya da `fnm use` `.nvmrc`'deki 24'ü seçer.

### Kurulum

```bash
git clone https://github.com/mehmeteminakkaya/wayora.git
cd wayora

npm run setup
# bağımlılıklar + api/.env + yerel PostgreSQL + migration'lar

npm run dev
# veritabanı + API :4000 + web :5180
# API açılışta 14 şehir / 140 deneyim kataloğunu idempotent seed eder
```

Tarayıcıda [http://localhost:5180](http://localhost:5180) açılır.

Sağlık kontrolü:

```bash
curl http://localhost:4000/api/health
# {"status":"ok","db":"ok"}
```

Ortam değişkenleri, opsiyonel sağlayıcılar (DeepSeek, Ticketmaster, Duffel, Mapbox), demo
verisi ve canlı ortam: [`docs/engineering/SETUP.md`](docs/engineering/SETUP.md).

**Canlı ortam:** https://wayora-ten.vercel.app · sağlık: https://wayora-ten.vercel.app/api/health

## Canlı ortam

- **Web + API:** https://wayora-ten.vercel.app
- **Vercel projesi:** `bsyilmazs-projects/wayora`
- **Veritabanı:** Neon Serverless PostgreSQL (Vercel Marketplace)
- **Mimari:** Vercel Services; `web/` Vite servisi, `api/` Express servisi
- **API sağlık:** https://wayora-ten.vercel.app/api/health

Canlı ortamda Prisma migration'ları uygulanmış ve 14 şehir / 140 deneyim kataloğu
seed edilmiştir. API anahtarları ve veritabanı URL'si Vercel Environment Variables
üzerinden yönetilir; repoda tutulmaz.

Yeniden deploy:

```bash
vercel deploy --prod
```

> Marketplace veritabanını değiştirirken migration'ları unutma:
> `npm run db:deploy -w api` ve katalog seed'i.

Deploy, rollback, SLO ve incident runbook: [`docs/engineering/OPERATIONS.md`](docs/engineering/OPERATIONS.md).

## Demo akışı

1. Giriş yap ve [İstanbul sayfasını](https://wayora-ten.vercel.app/kesfet/istanbul) aç.
2. Kadıköy Pazarı, İstanbul Modern ve Galata Kulesi gibi üç durak seç.
   **Rotanı oluştur** düğmesine bas.
3. İki günlük bir tarih aralığı seç ve **Devam** düğmesine bas. Bütçeyi 200 EUR,
   tempoyu **Dengeli** olarak ayarla ve **Planı oluştur** düğmesine bas.
4. Wayora seçtiğin durakları günlere sırayla dağıtır. İlk güne iki durak düşer.
   Sıralama tutamacını sürükleyerek veya ok tuşlarıyla bu iki durağın yerini değiştir.
5. **Harita** görünümüne geç, ikinci günü aç ve **Rotalarım** üzerinden kayıtlı planı tekrar görüntüle.

**Otomatik planı denemek için** ana sayfadan şehri seçip **Planı başlat** düğmesine bas.
Durak seçmeden ilerlediğinde Wayora planı yapılandırılan sağlayıcıyla üretir.
Harici model kullanılamazsa yerel planlayıcı devreye girer.

Yol Arkadaşları için 75 örnek gezgin: `npm run demo:seed -w api` (ayrıntı
[`SETUP.md`](docs/engineering/SETUP.md#yol-arkadaşları-demo-verisi)).

## Repo yapısı

```text
wayora/
├── web/                 React 19 + Vite arayüzü
├── api/                 Express 5 + Prisma API, LLM servisleri
├── mcp/wayora-context/  Wayora Context MCP sunucusu (geliştirici aracı)
├── scripts/
│   ├── e2e/             tarayıcı ve API uçtan uca akışları
│   ├── audit/           UI denetimleri, ürün laboratuvarı simülasyonları
│   ├── capture/         ekran görüntüsü üretimi
│   ├── docs/            rapor/sunum üreticileri (Python)
│   └── dev/             db watchdog, worktree ve goal-loop yardımcıları
├── docs/
│   ├── product/         kapsam, yol haritası, backlog, ekip, katalog
│   ├── engineering/     mimari, API, frontend, kurulum, operasyon, test, güvenlik, tasarım
│   ├── agentic/         bağlam, orkestrasyon, AI review, software factory, handoff
│   ├── course/          ders izlenebilirliği ve teslim listesi
│   ├── specs/           spec-driven development artefaktları (001–004)
│   ├── adr/             mimari karar kayıtları (ADR-004 hava durumu)
│   ├── tasks/           sprint görev spec'leri (W-35, W-36)
│   ├── audit/           denetim raporları (reports/) ve ekran görüntüleri (screenshots/)
│   ├── deliverables/    final proje özeti ve sunum
│   └── assets/          README ve belge görselleri
├── .agents/skills/      agent skill'leri (feature, review, security)
├── .agents/subagents/   rol kartları (explorer, planner, implementer, critic, verifier)
├── .agents/hooks/       edit sonrası lint, tur sonrası test hook'ları
├── .claude/settings.json  Claude Code hook bağlantısı
├── .github/             CI, CodeQL, Semgrep, gitleaks, PR şablonu, CODEOWNERS
└── AGENTS.md            her agent için her zaman yüklü bağlam (+ api/, web/ alt kuralları)
```

Doküman haritası: [`docs/README.md`](docs/README.md).

## Mimari

```text
┌────────────────────────────┐        REST/JSON        ┌─────────────────────────────┐
│ web/                       │ ──────────────────────▶ │ api/                        │
│ React 19 · TypeScript      │ ◀────────────────────── │ Express 5 · TypeScript      │
│ Vite · React Router        │      HttpOnly cookie    │ zod · helmet · rate limit   │
│ saf CSS · Lucide           │                         └───────────┬─────────────────┘
└─────────────┬──────────────┘                                     │
              │ Mapbox GL (token) / OSM yedeği                     │ Prisma 7
              ▼                                                    ▼
       Harita · stil seçici · marker                      PostgreSQL
                                                          (yerel prisma dev, canlıda Neon)
                                                                   │
                                                                   ▼
                                                     ┌──────────────────────────────────┐
                                                     │ itinerary service                │
                                                     │ offline · Gemini · OpenAI        │
                                                     │ DeepSeek · doğrulama + fallback │
                                                     └──────────────────────────────────┘
```

### Kararlar

- **Monorepo:** npm workspaces (`web/`, `api/`); ek araç gerekmez.
- **Frontend:** React 19 + Vite + React Router; global state kütüphanesi yok.
- **Backend:** Express 5 + zod; tüm hata yanıtları ortak biçimde.
- **Veritabanı:** Prisma 7 + `@prisma/adapter-pg`; yerelde `prisma dev`.
- **Auth:** JWT, HttpOnly cookie; token tarayıcıda localStorage'a yazılmaz.
- **Harita:** Mapbox GL (`VITE_MAPBOX_TOKEN` varsa) — Standard stil, 3B bina, uydu ve karanlık
  seçenekleri; token veya WebGL yoksa OpenStreetMap bağlantılı okunur yedek gösterilir.
- **Canlı keşif** — Ticketmaster ve Duffel anahtarları isteğe bağlıdır. Rota ekranı,
  yapılandırılmamış sağlayıcıların içeriğini "Örnek veri" etiketiyle gösterir.
- **Hava durumu:** Open-Meteo, anahtar gerektirmez; duraklar için saatlik tahmin ve
  risk uyarısı üretir, servis yanıt vermezse "bilinmiyor" gösterilir.
- **Tasarım:** saf CSS + merkezi tokenlar; Tailwind/UI kit yok.
- **AI:** offline varsayılan; Gemini/OpenAI/DeepSeek adaptörleri opsiyonel; görev bazlı
  yönlendirme ve fallback `api/src/services/llm-gateway.ts` içinde.

Ayrıntı: [`ARCHITECTURE.md`](docs/engineering/ARCHITECTURE.md) ·
[`API.md`](docs/engineering/API.md) · [`FRONTEND.md`](docs/engineering/FRONTEND.md) ·
[`DESIGN_SYSTEM.md`](docs/engineering/DESIGN_SYSTEM.md) ·
[`CITY_CATALOG.md`](docs/product/CITY_CATALOG.md).

## AI plan üretimi

```text
Kullanıcı girdisi
   │
   ▼
Aday deneyimler (şehir kataloğu)
   │
   ├── LLM_PROVIDER=offline  → deterministik offline üretici
   ├── LLM_PROVIDER=gemini   → Gemini
   ├── LLM_PROVIDER=openai   → OpenAI
   └── LLM_PROVIDER=deepseek → DeepSeek
   │
   ▼
zod doğrulaması + aday kimlik filtresi
   │
   ├── başarılı → TripDay / Activity kaydı
   └── hata     → offline fallback (meta.fallback = true)
```

- `offline` varsayılan ve ücretsizdir; demo/test için deterministiktir.
- DeepSeek Search & Fetch API ile isteğe bağlı canlı web araştırması yapılabilir.
- LLM'e yalnızca aday deneyimler verilir; olmayan yer kimlikleri atılır.
- Aynı katalog yeri aynı rotada tekrar ettirilmez.
- Toplam maliyet backend'de hesaplanır; bütçe aşımı UI'da uyarı olarak gösterilir.
- Üretim uzun sürebileceği için arayüzde sahte yüzde yerine gerçek aşama metni gösterilir.
- Sağlayıcı hatasında kullanıcı girdileri korunur; rota kaydı oluştuysa mevcut kayda dönüş sunulur.

## Test ve doğrulama

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

[`main` üzerindeki son CI çalışmalarını](https://github.com/mehmeteminakkaya/wayora/actions/workflows/ci.yml)
veya 18 Aralık 2026 yerel doğrulamasını baz al: **254 testin tamamı geçti.**

| Kontrol | Sonuç |
| :--- | ---: |
| API testleri | 199 / 199 |
| Web testleri | 55 / 55 |
| Toplam Vitest | **254 / 254** |
| Lint | geçti |
| Typecheck | geçti |
| Production build | geçti |
| `npm audit --omit=dev --audit-level=high` | geçti |

Tarayıcı E2E ve mobil denetim script'leri `scripts/e2e/` ve `scripts/audit/` altındadır;
kanıtlar [`docs/audit/`](docs/audit/) içinde tutulur. Fiziksel cihaz testi yapılmamıştır.
Ayrıntı: [`docs/engineering/TESTING.md`](docs/engineering/TESTING.md).

## Güvenlik

- JWT HttpOnly cookie; token localStorage'a yazılmaz.
- Şifreler bcryptjs ile hash'lenir.
- Production'da güçlü `JWT_SECRET` ve `COOKIE_SECURE=true` zorunludur.
- Helmet, CORS allowlist, JSON gövde limiti ve rate limit.
- Tüm kullanıcı kaynakları `userId` ile filtrelenir; başkasının kaynağı 404 döner.
- LLM çıktısı zod ile doğrulanır; prompt injection ve halüsinasyon filtreleri.
- Gitleaks, CodeQL, Semgrep, Dependabot ve CodeRabbit yapılandırması repoda.
- `.env` gitignore'dadır; yalnızca `.env.example` güncellenir.

Ayrıntı: [`docs/engineering/SECURITY.md`](docs/engineering/SECURITY.md).

## Ders uyumu

Proje, [`scottyUX/Software-engineering-in-the-age-of-ai`](https://github.com/scottyUX/Software-engineering-in-the-age-of-ai)
dersindeki pratikleri uygular. Her dersin repodaki karşılığı:

| Ders | Konu | Wayora'daki karşılığı |
| :--- | :--- | :--- |
| 1 | Setup Environments | `npm run setup`, `.nvmrc`, `.editorconfig`, `.githooks/` |
| 2 | Specs-Driven Development | [`docs/specs/`](docs/specs/) (constitution, spec, plan, tasks) |
| 3 | Anatomy of Coding Agents | Wayora Agent araç döngüsü: `api/src/services/agent.ts` |
| 4 | Agentic Codebase Structure | `AGENTS.md` hiyerarşisi, [`.agents/skills/`](.agents/skills/), [`.agents/subagents/`](.agents/subagents/), [`.agents/hooks/`](.agents/hooks/), `.githooks/` |
| 5 | Advanced Context Management | [`mcp/wayora-context/`](mcp/wayora-context/), [`CONTEXT.md`](docs/agentic/CONTEXT.md), [`PROGRESS.md`](docs/agentic/PROGRESS.md) |
| 6 | Agentic Code Review and Testing | CI, `.coderabbit.yaml`, [`AI_REVIEW.md`](docs/agentic/AI_REVIEW.md), [`TESTING.md`](docs/engineering/TESTING.md), [`OPERATIONS.md`](docs/engineering/OPERATIONS.md) |
| 7 | Agent Orchestration | [`ORCHESTRATION.md`](docs/agentic/ORCHESTRATION.md), `scripts/dev/new-worktree.mjs`, `scripts/dev/goal-loop.mjs` |
| 8 | Security in the Age of AI | CodeQL, Semgrep, gitleaks, Dependabot, [`SECURITY.md`](docs/engineering/SECURITY.md), prompt injection sınırlayıcıları (`agent.ts`) |
| 9 | Software Factory | [`SOFTWARE_FACTORY.md`](docs/agentic/SOFTWARE_FACTORY.md) |
| 10 | AI-Native Engineering Teams | [`AI_NATIVE_TEAM.md`](docs/agentic/AI_NATIVE_TEAM.md), `llm-gateway.ts` (`LLM_PROVIDER` yönlendirmesi + offline fallback) |

Kavram düzeyinde durum, kanıt ve açık boşluklar:
[`docs/course/COURSE_TRACEABILITY.md`](docs/course/COURSE_TRACEABILITY.md).

## Bilinen sınırlar

Bu sürümde bilinçli olarak kapsam dışında bırakılanlar:

- Google OAuth ve gerçek şifre sıfırlama sağlayıcısı.
- Canlı rezervasyon, bilet satın alma ve ödeme.
- Canlı açık/kapalı durumu, kesin fiyat veya transfer süresi.
- Ticketmaster bilet satın alma; yalnızca Discovery keşfi bağlı, Partner/Commerce erişimi yok.
- Duffel canlı uçuş/otel satışı; yalnızca test token'ı ile uçuş fikri gösterilir.
- Otel arama; Booking.com Demand API partner başvurusu gerektirir.
- Kullanıcı yorumu/puanı; katalog puanı editoryal veridir.
- Canlı trafik, toplu taşıma ve rota geometrisi çizimi; harita katalog koordinatlarını
  marker olarak gösterir, yol tarifi üretmez.
- PWA ve çevrimdışı harita.
- Open-Meteo tahminleri en fazla 16 günü kapsar; daha uzak tarihler için API `unknown` döndürür.
- Fiziksel iOS/Android cihaz testi.
- Her deneyim için tekil lisanslı fotoğraf; bazı küçük görseller kategori temsilidir.

Bu maddeler tamamlanmış gibi gösterilmez; arayüz gerekli yerlerde fallback ve açıklama sunar.

## Yol haritası

- [ ] Google OAuth ve e-posta doğrulamalı şifre sıfırlama.
- [ ] Deneyim başına tekil lisanslı görsel seti.
- [x] Mapbox GL ile katalog marker'ları, stil seçici ve WebGL yedeği.
- [ ] Rota geometrisi ve adım adım yol tarifi.
- [ ] Canlı fiyat/rezervasyon sağlayıcısı adaptörü.
- [ ] PWA ve çevrimdışı rota görüntüleme.
- [x] Bulut deploy ve üretim veritabanı (Vercel + Neon PostgreSQL).
- [x] Durak bazlı hava durumu ve risk uyarıları (Open-Meteo).
- [x] Rotayı API üzerinden takvim dosyası (`.ics`) olarak indirme.
- [x] Rota detayına takvim indirme düğmesi ekleme.
- [ ] Fiziksel cihaz ve gerçek kullanıcı testi.

## Dokümanlar

Tüm belgelerin haritası [`docs/README.md`](docs/README.md) içindedir. En sık gerekenler:

| Konu | Dosya |
| :--- | :--- |
| Ürün kapsamı | [`PROJECT_OVERVIEW.md`](docs/product/PROJECT_OVERVIEW.md), [`specs/001-mvp/spec.md`](docs/specs/001-mvp/spec.md) |
| Hava durumu | [Durak bazlı tahmin ve risk uyarıları](docs/specs/004-weather-integration/spec.md) |
| Takvim aktarımı | [iCalendar dosyası ve kapsamı](docs/tasks/sprint-3/W-36-T-1.md) |
| Mimari ve API | [`ARCHITECTURE.md`](docs/engineering/ARCHITECTURE.md), [`API.md`](docs/engineering/API.md) |
| Kurulum ve deploy | [`SETUP.md`](docs/engineering/SETUP.md) |
| Operasyon ve rollback | [`OPERATIONS.md`](docs/engineering/OPERATIONS.md) |
| Güvenlik | [`SECURITY.md`](docs/engineering/SECURITY.md) |
| Agent iş akışı | [`AGENTS.md`](AGENTS.md), [`ORCHESTRATION.md`](docs/agentic/ORCHESTRATION.md) |
| Sprint/backlog | [`ROADMAP.md`](docs/product/ROADMAP.md), [`BACKLOG.md`](docs/product/BACKLOG.md) |
| Ders teslimleri | [`TESLIMLER.md`](docs/course/TESLIMLER.md), [`deliverables/`](docs/deliverables/) |

## Komutlar

### Kök dizin

| Komut | Ne yapar |
| :--- | :--- |
| `npm run setup` | Bağımlılıklar, `api/.env`, yerel PostgreSQL, migration ve seed |
| `npm run dev` | Veritabanı + API + web |
| `npm run lint` | oxlint (tüm workspace) |
| `npm run typecheck` | TypeScript kontrolü |
| `npm test` | Vitest (API + web) |
| `npm run build` | Üretim derlemesi |
| `npm run hooks:install` | pre-commit hook (lint + typecheck) |

API ve web çalışma alanı komutları: [`SETUP.md`](docs/engineering/SETUP.md#çalışma-alanı-komutları).

## Ekip

| Kişi | Rol |
| :--- | :--- |
| Bayram Selim Yılmaz | Product Owner · UI/UX · H.O.E. |
| Mehmet Emin Akkaya | Scrum Master · Backend + AI Lead |
| Ezgi Turan | Designer |
| Aykut Kayra Akkuş | Database |
| Berfin Aksoy | Frontend + Test |

## Katkı

1. `feat/W-xx-kisa-ad` biçiminde dal aç.
2. İlgili spec/task ve `AGENTS.md` dosyalarını oku.
3. Davranış değişikliği için önce test yaz.
4. `npm run lint && npm run typecheck && npm test && npm run build` çalıştır.
5. PR aç; 1 onay + yeşil CI ile `main`e al.

Agent'larla çalışırken [`AGENTS.md`](AGENTS.md), [`docs/agentic/ORCHESTRATION.md`](docs/agentic/ORCHESTRATION.md)
ve [`.agents/skills/`](.agents/skills/) izlenir.

## Lisans

Bu repo bir ders projesidir. Üçüncü taraf fotoğrafların lisansları
[`docs/product/PHOTO_CREDITS.md`](docs/product/PHOTO_CREDITS.md) içinde belirtilmiştir; kod için ayrı bir
açık kaynak lisansı tanımlanmamıştır.

---

> Bu repo, ders materyali reposundan (`scottyUX/Software-engineering-in-the-age-of-ai`)
> bağımsızdır. O repoya PR/commit gönderilmez.
