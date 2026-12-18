# 005 · Canlı Demo Modu

> Durum: Uygulandı (18 Aralık 2026) · Kapsam: sunum için kılavuzlu canlı demo

## Problem

Final sunumundaki 75 saniyelik canlı demodade (İstanbul → 3 durak → 2 gün/200 € →
plan → sıralama → harita → Agent) adımların elle tıklanması zaman kaybettiriyor ve
sıra/eksik tık riski taşıyor. Konuşmacı yalnızca metnini okuyup ilerleyebilmeli.

## Kapsam

- Yalnızca **demo hesabında** (`demo@wayora.app`) görünen `Demo` başlatıcı düğmesi.
- Sağ üstte kılavuz panel: adım sayacı, İngilizce konuşma satırı, Türkçe ipucu ve `Next`
  düğmesi. `Next` her tıklandığında sıradaki gerçek ürün eylemi kendiliğinden çalışır:
  1. `/kesfet/istanbul` → Kadıköy Pazarı, İstanbul Modern, Galata Kulesi seçilir.
  2. `Rotanı oluştur` → `/trips/new?...` sihirbazı açılır.
  3. Tarih adımı → `Bu hafta sonu` (2 gün) seçilip `Devam`a geçilir.
  4. Bütçe ve tempo → `200` € + `Dengeli`, ardından `Planı oluştur` (gerçek API).
  5. Rota detayı → ilk günün 2. durağı yukarı taşınır.
  6. `Harita` görünümü + `2. Gün` sekmesi açılır.
  7. `Wayora Agent` açılır ve örnek soru gönderilir.
- Panel her adımda kapatılabilir; hata olursa adımda kalır ve mesajı gösterir.
- Normal kullanıcı deneyimi değişmez; düğme ve panel yalnızca demo hesabında görünür.

## Kapsam dışı

- Seslendirme veya otomatik slayt geçişi.
- Farklı hesaplar için demo butonu; ürün davranışına yeni API endpoint'i.

## Kabul kriterleri

- [x] Demo hesabıyla giriş yapıldığında `Demo` düğmesi görünür; diğer hesaplarda görünmez.
- [x] `Next` sırayla adımları çalıştırır; rota gerçek API çağrılarıyla oluşturulur.
- [x] Adım metinleri güncel final konuşma metniyle uyumludur (Roma açılışı, İstanbul demosu).
- [x] Başarısız adım panelde hata gösterir ve tekrar denenebilir.
- [x] `web/src/demo/DemoFlow.test.tsx` tüm akışı kapsar; lint, typecheck, test, build yeşil.
