# 004 · Aktivite konumuna göre saatlik hava teknik planı

> Durum: Uygulandı · [ADR-004](../../adr/ADR-004-weather-integration.md) · [Spec](spec.md) · [Görevler](tasks.md) · [Workflow](../../engineering/WEATHER_INTEGRATION_WORKFLOW.md)

## Mimari akış

```text
TripDetailPage → GET /api/trips/:tripId/weather
  → auth + Trip(id, userId) sahiplik kontrolü
  → TripDay → Activity → Place kayıtları
  → geçerli Place koordinatlarını tam çift olarak tekilleştir
  → destinasyonun yerel bugününden başlayarak 16 günlük ufukla kesişimi al
  → koordinat + istenen tahmin tarih aralığı cache hit/miss
  → miss başına Open-Meteo Forecast API (en fazla 4 eşzamanlı)
  → WMO/sıcaklık/yağış normalizasyonu + saatlik primaryAlert
  → ufuk dışı günleri unknown ekle; locations[{ placeIds, days }] + city.timezone + attribution
  → aktivite Place.id, gün ve saat aralığı eşleşmesi
  → baskın metin + ayrı tek risk veya geçmiş çizgisi
```

Frontend gün sekmesi değiştirirken eldeki response'u kullanır. Focus veya
visibilitychange dönüşünde yeni istek açmadan yerel saati hesaplar.

## Dosya sorumlulukları

| Katman | Dosyalar | Sorumluluk |
| :--- | :--- | :--- |
| Katalog | `api/src/data/city-catalog.ts`, `api/src/data/places.ts`, `api/src/services/city-catalog.ts` | Timezone metadata'sı ve bilinen deneyim koordinatları |
| Place yazımı | `api/src/routes/trips.ts`, `api/src/services/place-coordinates.ts`, `api/scripts/repair-place-coordinates.ts` | Geçerli koordinatı koruma, eşzamanlı `P2002` yarışını çözme, eski `(0,0)` katalog kayıtlarını onarma |
| API | `api/src/app.ts`, `api/src/routes/weather.ts` | Rate limit, auth, sahiplik, konum grupları, response |
| Weather servisleri | `api/src/services/weather/{open-meteo-adapter,normalizer,rules,cache,types}.ts` | Provider, veri doğrulama, kurallar, 15 dk process cache |
| Web istemcisi | `web/src/api.ts` | Weather response tipi ve tek Trip weather isteği |
| Web görünümü | `web/src/lib/activity-weather.ts`, `web/src/pages/TripDetailPage.tsx`, `web/src/index.css` | Saat kesişimi, baskın metin, tek risk, geçmiş çizgisi ve erişilebilir yerleşim |

## Veri ve sahiplik

1. `weatherRouter` Trip'i `id + userId` ile okur; bulunmazsa `404` döner.
   İstek body/query koordinatı, tarih veya provider seçimi kullanmaz.
2. Yalnızca Trip'in bağlı Place kayıtları dolaşılır. Geçersiz, sonlu olmayan,
   aralık dışı ve `(0,0)` çiftleri elenir. Şehir merkezine fallback yapılmaz.
3. Koordinatlar yuvarlanmaz; birebir aynı enlem/boylam çifti tek gruptur.
   Her grubun `placeIds` kümesi istek sırasında kurulur. Katalogdaki planda
   olmayan yerler ve başka Trip'ler provider'a gönderilmez.
4. `findCandidates` ve deneyim importu bilinen koordinatları yazar. Var olan
   geçerli Place koordinatı korunur. İlk `findUnique` sonrası `create` işlemi
   `P2002` alırsa aynı `googlePlaceId` yeniden okunur ve aktiviteye bağlanır.
   Farklı hata davranışı değiştirilmez.
5. Onarım betiği yalnızca `catalog:` kimliğiyle güvenilir katalog eşleşmesi
   bulunan geçersiz kayıtları günceller. GET route'u veri onarımı yapmaz.
   Canlı `(0,0)` onarımı uygulanmadı; ayrı insan onayı gerektirir.

## Provider ve normalize etme

- Open-Meteo isteği her benzersiz konum için Trip'in destinasyon yerel bugününden
  başlayan 16 günlük ufka giren tarihlerini ve `timezone=auto` değerini kullanır.
  Daha sonraki günler `unknown` kalır; gezi bütünüyle ufuk dışındaysa istek yoktur. Saatlik alanlar
  `weather_code`, `temperature_2m`, `precipitation_probability`, `precipitation`.
- Adapter timeout/HTTP/parse hatasını kontrollü olarak döner; normalizer
  başarısız konumun Trip günlerini `unknown` yapar. Bir konumun hatası
  diğer konumları durdurmaz; eşzamanlılık sınırı dörttür.
- `time` ve `weather_code` zorunludur; uzunlukları eşit ve saatler geçerli
  `YYYY-MM-DDTHH:mm` biçiminde olmalıdır. Yardımcı diziler eksikse `null`
  doldurulur; eksik saatin durumu komşusundan kopyalanmaz. WMO durum eşlemesi,
  sıcaklık sınırları ve tür önceliği spec'te tanımlıdır.
- Her saatin ana `displayText` değeri durum ve gerçek sıcaklığı gösterir.
  Risk ayrıca tek `primaryAlert` alanına yazılır. Günlük özet yoktur.

## API ve cache

```text
GET /api/trips/:tripId/weather
→ { source, attribution, city: { slug, name, timezone }, locations }
locations[] → { placeIds: string[], days: WeatherDay[] }
WeatherDay → { date, status: available|unknown, hours: WeatherHour[] }
```

Başarılı normalize `WeatherDay[]`, `weather:{lat}:{lng}:{requestStartDate}:{requestEndDate}`
anahtarıyla process belleğinde 15 dakika tutulur. Ufuk dışı `unknown` günler
cache dışında yanıt oluşturulurken eklenir. Cache kaydında `placeIds`
yoktur. Provider hatası cache'e başarılı veri olarak yazılmaz. Cache yenilemesi
sadece yeni Trip isteğinde olur; browser polling veya timer yoktur.

Weather yanıtı Trip, Activity veya Place üzerinde yazma yapmaz. Prisma şeması,
migration, WeatherObservation modeli ve Historical adapter yoktur.

## Frontend seçimi ve görünümü

1. Trip detay sayfası geziyle birlikte tek weather isteği yapar. Hava isteği
   başarısız olsa bile plan görünür. Attribution hava kaynağı satırındadır.
2. Her aktivite `place.id` ile `locations` grubunu, `TripDay.date` ile günü
   bulur. `[startTime,endTime)` ile kesişen saatler değerlendirilir; bitiş
   yoksa bir saat varsayılır, başlangıç yoksa gelecek veya devam eden günde hava alanı gösterilmez.
   `23:00–00:00` kesişimi gün sonu saati olarak ele alınır.
3. Geçmiş gün veya bugünkü bitmiş aktivite için siyah yatay çizgi gösterilir.
   Geçmiş gün çizgisi konum veya başlangıç saati olmadan da görünür. Karar
   destinasyonun IANA timezone'u ile verilir. Çizgi masaüstünde 22×2,
   mobilde 14×2 px'tir ve `aria-hidden` görseldir.
4. Gelecek/devam eden aktivitede ana metin baskın `condition` ve gerçek
   sıcaklık/aralıktır. Risk, aynı saatlerin `primaryAlert` kayıtlarından
   önem → tür → en erken saat sırasıyla seçilir. Seçilen türün bitişik
   saatleri birleştirilir; yalnızca tek saatli uyarı görünür.
5. `available` günde baskın condition `unknown` ise ana durum uydurulmaz.
   Güvenilir `warning`/`critical` alert varsa yalnızca uyarı görünür.
   `unknown` günde saatli aktivite kısa siyah çizgi gösterir; konumsuz
   aktivite veya risksiz saat için uyarı yoktur.
6. Uyarı metni "Uyarı"/"Önemli uyarı" + tam saat aralığı + risk adıdır;
   arada nokta ayırıcı yoktur. Mobilde alt satıra geçebilir. Renk/ikon
   metnin yerine geçmez; ekran okuyucu sırası korunur.
7. Focus/visibilitychange dinleyicileri yerel saati eldeki response ile
   günceller ve unmount sırasında temizlenir. Yeni API isteği başlatmaz.

## Test ve doğrulama

- API: sahiplik, yanlış/eksik koordinat, aynı/farklı koordinat, 16 günlük ufuk
  ve tamamen ufuk dışı gezi, kısmi provider hatası, cache paylaşımı/TTL, WMO ve sıcaklık eşikleri, `P2002` yarışında
  iki aktivitenin aynı Place'e bağlanması.
- Web: aktiviteye doğru Place/gün eşleşmesi, 23:00–00:00 kesişimi, baskın durumun korunması,
  `critical`/`warning` seçimi, bitişik saat, bilinmeyen condition ile güvenilir
  risk, geçmiş çizgisi, focus dönüşü ve tek istek.
- Kapı: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` ve
  `git diff --check`. Hava için DB veya canlı onarım işlemi test kapısına
  dahil değildir.

## Kalan operasyonel iş

`db:repair-places` betiği ekli ve testlidir. Canlı veri üzerinde çalıştırılması
henüz yapılmamıştır; `tasks.md` içindeki tek açık uygulama görevi budur.
