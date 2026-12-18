# Wayora Dokümanları

Belgeler konuya göre klasörlenmiştir. Yeni belge eklerken aşağıdaki tabloya da ekle.

| Klasör | Ne var? | Başlangıç noktası |
| :--- | :--- | :--- |
| [`product/`](product/) | Kapsam, yol haritası, backlog, ekip, şehir kataloğu, fotoğraf lisansları | [`PROJECT_OVERVIEW.md`](product/PROJECT_OVERVIEW.md) |
| [`engineering/`](engineering/) | Mimari, API, frontend, kurulum/deploy, operasyon, test, güvenlik, tasarım sistemi | [`ARCHITECTURE.md`](engineering/ARCHITECTURE.md) |
| [`agentic/`](agentic/) | Bağlam yönetimi, orkestrasyon, AI review, software factory, AI-native ekip, oturum handoff | [`PROGRESS.md`](agentic/PROGRESS.md) |
| [`specs/`](specs/) | Spec-driven development: constitution, spec, plan, tasks | [`001-mvp/spec.md`](specs/001-mvp/spec.md) |
| [`adr/`](adr/) | Mimari karar kayıtları | [`ADR-004-weather-integration.md`](adr/ADR-004-weather-integration.md) |
| [`tasks/`](tasks/) | Sprint görev spec'leri (Repo Metrics formatı) | [`sprint-3/W-36-T-1.md`](tasks/sprint-3/W-36-T-1.md) |
| [`course/`](course/) | Ders kavramı izlenebilirliği ve teslim listesi | [`COURSE_TRACEABILITY.md`](course/COURSE_TRACEABILITY.md) |
| [`audit/`](audit/) | Denetim raporu, düzeltme kaydı, `reports/` (JSON/HTML), `screenshots/` | [`AUDIT_REPORT.md`](audit/AUDIT_REPORT.md) |
| [`deliverables/`](deliverables/) | Final proje özeti ve İngilizce sunum | [Teslim dosyaları](course/TESLIMLER.md) |
| [`assets/`](assets/) | README ve belgelerde kullanılan görseller | — |

## Belge listesi

**product/** · [`PROJECT_OVERVIEW`](product/PROJECT_OVERVIEW.md) · [`ROADMAP`](product/ROADMAP.md) ·
[`BACKLOG`](product/BACKLOG.md) · [`TEAM`](product/TEAM.md) · [`CITY_CATALOG`](product/CITY_CATALOG.md) ·
[`PHOTO_CREDITS`](product/PHOTO_CREDITS.md)

**engineering/** · [`ARCHITECTURE`](engineering/ARCHITECTURE.md) · [`API`](engineering/API.md) ·
[`FRONTEND`](engineering/FRONTEND.md) · [`SETUP`](engineering/SETUP.md) · [`TESTING`](engineering/TESTING.md) ·
[`OPERATIONS`](engineering/OPERATIONS.md) ·
[`WEATHER_INTEGRATION_WORKFLOW`](engineering/WEATHER_INTEGRATION_WORKFLOW.md) ·
[`SECURITY`](engineering/SECURITY.md) · [`DESIGN_SYSTEM`](engineering/DESIGN_SYSTEM.md) ·
[`DESIGN_V2`](engineering/DESIGN_V2.md)

**agentic/** · [`CONTEXT`](agentic/CONTEXT.md) · [`ORCHESTRATION`](agentic/ORCHESTRATION.md) ·
[`AI_REVIEW`](agentic/AI_REVIEW.md) · [`SOFTWARE_FACTORY`](agentic/SOFTWARE_FACTORY.md) ·
[`AI_NATIVE_TEAM`](agentic/AI_NATIVE_TEAM.md) · [`MASTER_AUDIT_PROMPT`](agentic/MASTER_AUDIT_PROMPT.md) ·
[`PROGRESS`](agentic/PROGRESS.md)

**specs/** · [`001-mvp`](specs/001-mvp/) · [`002-live-discovery`](specs/002-live-discovery/) ·
[`003-hitchhiker-match`](specs/003-hitchhiker-match/) · [`004-weather-integration`](specs/004-weather-integration/) ·
[`005-demo-mode`](specs/005-demo-mode/)

## Kurallar

- Final dosyaları [teslim listesinde](course/TESLIMLER.md) yer alır. Sunum değiştiğinde
  PPTX ve slayt PDF’ini birlikte güncelle. Konuşma metni ve konuşmacı notları ekip içinde kalır.
- `scripts/docs/` altındaki önceki rapor üreticileri yerel çıktıları `dist/` altına yazar.
- Ekran görüntüleri `audit/screenshots/`, makine çıktısı raporlar `audit/reports/` altına yazılır.
- Agent'ların her oturumda okuduğu kurallar burada değil, kök ve alan `AGENTS.md` dosyalarındadır.
