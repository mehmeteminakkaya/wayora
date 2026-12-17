# 004 · Aktivite konumuna göre saatlik hava görevleri

> [ADR-004](../../adr/ADR-004-weather-integration.md) · [Spec](spec.md) · [Plan](plan.md) · [Workflow](../../engineering/WEATHER_INTEGRATION_WORKFLOW.md)
>
> `[x]` tamamlandı, `[ ]` açık. Bu liste güncel konum bazlı sistemi izler.

## Karar ve veri

- [x] Tek weather kararını ve güncel konum bazlı API sözleşmesini sabitle.
- [x] Katalog deneyimleri için bilinen koordinat ve destinasyon IANA timezone
  metadata'sını tanımla; katalog yerlerini AI adaylarına taşı.
- [x] Deneyim aktarırken `Place` koordinatını yaz, mevcut geçerli koordinatı
  koru ve bilinmeyen konum uydurma.
- [x] Aynı yeni Place'in eşzamanlı aktarımında `P2002` sonrası kaydı tekrar
  okuyup iki aktiviteyi de bağla; regresyon testini geçir.
- [x] Eski `(0,0)` katalog Place kayıtları için yalnızca güvenilir eşleşmeyi
  düzelten, tekrar çalıştırılabilir `db:repair-places` betiğini ekle ve test et.
- [ ] `db:repair-places` betiğini canlı veri üzerinde insan onayıyla çalıştır;
  henüz çalıştırılmadı.
- [x] Prisma weather modeli, migration, Historical API ve kalıcı forecast
  kaydı ekleme.

## Backend ve provider

- [x] Open-Meteo Forecast adapter'ını backend'de izole et; Trip'in yerel bugün
  dahil 16 günlük ufka giren tarihleri ve konum başına saatlik WMO, sıcaklık
  ve yağış alanlarını iste. Ufuk dışı günleri `unknown` döndür.
- [x] Timeout, retry, 429/5xx, bozuk JSON, eksik zorunlu diziler ve yardımcı
  alanların `null` normalizasyonunu test et.
- [x] WMO condition sınıfları, sıcaklık/yağış eşikleri ve tek saatlik
  `primaryAlert` önceliğini uygula; ana `displayText` içine uyarı koyma.
- [x] `GET /api/trips/:tripId/weather` route'una auth, `id + userId`
  sahiplik filtresi ve istek sınırı ekle; başka kullanıcının Trip'i `404` olsun.
- [x] Yalnızca açılan Trip'in Activity ve Place kayıtlarını oku; sonlu,
  aralık içi ve `(0,0)` olmayan koordinatları kabul et.
- [x] Tam aynı koordinat çiftlerini tekilleştir, her Place.id'yi doğru
  `placeIds` grubuna bağla; mahalle/adres ve şehir fallback'i kullanma.
- [x] Konum başına provider çağrılarını en fazla dört eşzamanlı istekle
  yürüt; bir konumun hatası yalnızca o konumu `unknown` yapsın.
- [x] Başarılı normalize saatleri koordinat + tarih aralığı anahtarıyla
  15 dakika process cache'te tut; `placeIds` listesini cache dışında kur.
- [x] `source`, `attribution`, `city.timezone` ve
  `locations: [{ placeIds, days }]` döndür; üst seviye `days`, günlük özet
  ve `alerts[]` üretme.

## Frontend ve zaman

- [x] Trip detayında tek weather isteği yap; aktiviteyi `Place.id`, gün ve
  `[startTime,endTime)` aralığıyla eşleştir. `endTime` yoksa bir saat kullan.
- [x] `23:00–00:00` kesişimini gün sonu say; gece yarısından sonra çizgiye geç.
- [x] Baskın condition ve gerçek sıcaklık/aralığı aktivite başlığının
  yanında göster; saatsiz veya konumsuz aktivite için hava uydurma.
- [x] Geçmiş gün/bitmiş aktivitede destinasyon yerel saatine göre siyah
  çizgi göster; Trip ve Activity görünümünü koru.
- [x] Riskli saatlerden önem → tür → en erken saat önceliğiyle aktivite
  başına tek ayrı uyarı seç; bitişik aynı tür saatleri birleştir.
- [x] `available` günde `condition=unknown` ve güvenilir risk varsa yalnızca
  uyarıyı göster; `unknown` günün saatli aktivitesinde çizgi göster, `info`
  riski için uyarı üretme.
- [x] Uyarı metninde "Uyarı" sonrasındaki nokta ayırıcıyı kaldır; mobil
  alt satır, kontrast ve ekran okuyucu sırasını koru.
- [x] Focus/visibilitychange dönüşünde eldeki response ile yerel zamanı
  yeniden hesapla; yeni istek, timer veya polling ekleme ve dinleyicileri temizle.
- [x] Gün sekmesi, Trip başlığı ve Rotalarım kartına hava görünümü taşıma;
  hava hatasında plan görünmeye devam etsin.

## Test ve kontrol

- [x] Sahiplik, yanlış/eksik konum, aynı/farklı koordinat, cache TTL,
  çok konumlu kısmi hata, API sözleşmesi ve sağlayıcı doğrulama testlerini geçir.
- [x] Baskın açık + kısa yağış, critical/warning önceliği, devam eden saat,
  bitişik birleştirme, geçmiş çizgi, bilinmeyen condition ve çok konumlu
  UI testlerini geçir.
- [x] `P2002` yarışında iki eşzamanlı isteğin de Place bağlantısını
  koruduğunu test et.
- [x] 21 günlük gezi, ufkun ortasında başlayan gezi ve tamamen ufuk dışı gezi
  için provider aralığını; 23:00–00:00 görünümü ve çizgiyi test et.
- [x] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
  ve belge bağlantı kontrolünü çalıştır.
- [ ] Çalışan ortamda provider çağrı sayısı, 15 dakika içi cache hit,
  TTL sonrası yenileme ve 9 günlük Trip sekmeleri için manuel ağ kontrolü yap.
- [ ] Çalışan ortamda provider hatası ile Trip/Activity görünümünü ve
  Rotalarım/başlık/gün sekmelerinde hava taşması olmadığını manuel kontrol et.
