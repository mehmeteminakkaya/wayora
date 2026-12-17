# 004 · Aktivite konumuna göre saatlik hava

> Durum: Uygulandı · Karar: [ADR-004](../../adr/ADR-004-weather-integration.md) · [Workflow](../../engineering/WEATHER_INTEGRATION_WORKFLOW.md)

## Problem ve hedef

Gezi içindeki aktiviteler farklı yer ve saatlerde gerçekleşir. Kullanıcı, gezi
detayındaki her saatli aktivitede o yerin hava durumunu ve kendisini etkileyebilecek
tek saatli risk uyarısını görmelidir. Hava alınamasa da plan kullanılabilir kalır.
Hava verisi aktiviteyi veya AI planını değiştirmez.

## Kapsam

- Açılan Trip'in sahiplik kontrollü saatlik hava endpoint'i.
- `Activity.placeId` ile bağlı geçerli `Place.lat/lng` için konum bazlı tahmin.
- Open-Meteo Forecast API, backend normalizasyonu, 15 dakikalık process cache.
- Aktivite saatinde baskın hava metni, gerçek sıcaklık/aralık ve ayrı tek risk uyarısı.
- Geçmiş gün/bitmiş aktivitede siyah çizgi; destinasyon yerel saati.
- Katalog Place koordinatlarının yazılması ve eski `(0, 0)` kayıtları için ayrı onarım betiği.

## Kapsam dışı

Historical Weather API, geçmiş hava arşivi, Prisma weather tablosu/migration,
şehir merkezi fallback'i, günlük hava özeti, otomatik plan değişikliği,
yeni LLM çağrısı, browser polling ve aktivite başına provider isteği.

## API sözleşmesi

```text
GET /api/trips/:tripId/weather
Cookie: wayora_session=...
```

Kullanıcı koordinat, tarih, şehir veya provider parametresi vermez. Backend Trip'i
`id + userId` ile bulur. Oturum yoksa `401`, başkasının/bilinmeyen Trip için `404`,
destinasyon katalogda yoksa `422 WEATHER_LOCATION_MISSING` döner. Hata biçimi
`{ "error": { "code": "...", "message": "..." } }` olarak kalır. Başkasının
Trip'i için Open-Meteo çağrılmaz.

Başarılı yanıtın yapısı:

```json
{
  "source": "open-meteo",
  "attribution": "Weather data by Open-Meteo.com",
  "city": {
    "slug": "istanbul",
    "name": "İstanbul",
    "timezone": "Europe/Istanbul"
  },
  "locations": [
    {
      "placeIds": ["place-1", "place-2"],
      "days": [
        {
          "date": "2026-12-06",
          "status": "available",
          "hours": [
            {
              "start": "12:00",
              "end": "13:00",
              "condition": "rain",
              "temperature": 14,
              "precipitationProbability": 70,
              "rainWarning": true,
              "primaryAlert": {
                "severity": "warning",
                "type": "rain",
                "displayText": "Yağış/sağanak"
              },
              "displayText": "🌧 Yağmurlu · 14°C"
            }
          ]
        }
      ]
    }
  ]
}
```

`locations` boş olabilir. Konum bazındaki başarısız tahminin günleri `unknown`
ve `hours: []` olur. Üst seviye `days`, günlük özet ve `alerts[]` yoktur.
`city` yalnızca destinasyon adı ve yerel saat metadata'sıdır. Hava alanının
kaynağı şehir merkezinin koordinatı değildir.

## Konum ve kayıt kuralları

- Yalnızca açılan Trip'in günleri, aktiviteleri ve Place kayıtları okunur.
- `Place` yoksa veya koordinatı sonlu değilse, enlem `[-90,90]` / boylam
  `[-180,180]` dışında ya da `(0,0)` ise o aktivite tahmin grubuna girmez.
- Tam olarak aynı sayısal koordinat çiftindeki farklı Place'ler tek tahmin
  paylaşır ve hepsinin `id` değeri `placeIds` içinde yer alır. Yakınlık,
  mahalle veya adres eşleştirme anahtarı değildir.
- Katalog deneyimi aktarmada ve AI adaylarında bilinen koordinat kullanılır;
  mevcut geçerli Place koordinatı bozulmaz, yenisi uydurulmaz. Aynı yeni Place'in
  eşzamanlı aktarımındaki `P2002` yarışı kaydı yeniden okuyarak çözülür.
- Eski `(0,0)` katalog kayıtları `db:repair-places` ile güvenilir kimlik
  eşleşmesinden onarılabilir. Betik tekrar çalıştırılabilir; weather GET yazma yapmaz.
  Betiğin canlı veride çalıştırılması hâlâ açıktır.

## Sağlayıcı ve cache

Backend benzersiz konum başına Trip'in sağlayıcının tahmin ufkuna giren günleri
için saatlik Forecast API verisini ister. Ufuk, destinasyonun yerel bugününden
başlayarak bugün dahil 16 gündür; daha sonraki Trip günleri `unknown` ve
`hours: []` döner. Gezi bütünüyle ufuk dışındaysa provider çağrılmaz.
`weather_code` ve `time` zorunludur; sıcaklık ve yağış
alanları eksikse `null` olarak normalize edilir. Zorunlu dizilerin uzunluğu
eşit, saatler geçerli `YYYY-MM-DDTHH:mm` biçiminde olmalıdır; bozuk yanıt
reddedilir. Eksik saat komşu saatten tamamlanmaz. Sağlayıcı hatası yalnızca ilgili konumu `unknown` yapar. Dış
istekler aynı anda en fazla dört konumla sınırlandırılır.

Başarılı normalize saatler, koordinat çifti + başlangıç/bitiş tarihine göre
15 dakika process cache'te tutulur. `placeIds` cache'te tutulmaz; her Trip
isteğinde tekrar oluşturulur. Cache hit provider çağrısı yapmaz. Aynı konum ve
tarih aralığı farklı Trip'ler arasında cache paylaşabilir. Forecast ve uyarılar
Prisma'ya yazılmaz.

## Saatlik durum ve uyarı kuralları

| Veri | Normalize sonuç |
| :--- | :--- |
| WMO 0–1 | `clear` |
| WMO 2–3, 45–48 | `cloudy` |
| WMO 51–67, 80–82 | `rain` |
| WMO 71–77, 85–86 | `snow` |
| WMO 95–99 | `storm` |
| Eksik/geçersiz WMO | `unknown` |

Backend her saatin sinyallerinden tek `primaryAlert` seçer. Önemli durumlar:
fırtına, `<=0°C` don, `>=40°C` aşırı sıcak (`critical`); yağmur, kar,
yağış olasılığı `>=50%`, `1–5°C` çok soğuk, `35–39°C` çok sıcak (`warning`).
`6–10°C` serin hava yalnızca `info`dur. Yağış olasılığı `50–79%` ve `>=80%`
metinleri ayrıdır. Aynı saatte tür önceliği:
`storm > extreme_heat > freezing > rain > snow > precipitation_probability > cold > hot > cool`.
Uyarı metni ana saatlik `displayText` içine eklenmez.

## Aktivite görünümü

- Her aktivite kendi `place.id` grubunu ve `TripDay.date` gününü seçer.
- Saat kesişimi `[startTime,endTime)` kuralıyla yapılır. `endTime` yoksa
  başlangıçtan sonraki bir saat kullanılır; `startTime` yoksa gelecek veya
  devam eden gün için hava alanı yoktur. `23:00–00:00` aralığı gün sonuna kadar
  geçerlidir; gün sonu saati görünür ve risk uyarısına katılır.
- Ana metin kesişen saatlerin en sık `condition` değerini gösterir. Eşitlikte
  `storm > rain > snow > cloudy > clear` sırası uygulanır. Sıcaklık varsa
  gerçek minimum–maksimum aralığı ya da tek derece yazılır.
- Baskın durum riski gizlemez. Kesişen saatlerdeki `warning`/`critical`
  `primaryAlert` kayıtlarından aktivite başına tek ayrı uyarı seçilir:
  önem, tür önceliği, en erken saat. Seçilen türün bitişik saatleri birleştirilir.
  `info` tek başına uyarı değildir. Bugün bitmiş risk saatleri elenir; devam eden
  saatin tam aralığı korunur.
- `status=unknown` günde uyarı yoktur. `available` günde `condition=unknown`
  olsa bile güvenilir risk varsa yalnızca uyarı gösterilir; ana metin uydurulmaz.
  `unknown` günün saatli aktivitesinde hava metni yerine kısa siyah çizgi görünür.
- Metin "Uyarı 12:00–13:00 Yağış/sağanak" ya da "Önemli uyarı 14:00–15:00
  Fırtına" biçimindedir. "Uyarı" sonrasında nokta ayırıcı yoktur. Mobilde
  gerekirse alt satıra geçer; ikon/rengin yanında önem ve saat metinle okunur.
- Geçmiş gün veya yerel bitiş saatine ulaşmış bugünkü aktivitede metin ve uyarı
  yerine siyah yatay çizgi vardır (masaüstü 22×2, mobil 14×2 px). Geçmiş gün
  çizgisi konumsuz ve başlangıç saati olmayan aktivitede de gösterilir. Çizgi
  geçmiş gözlem anlamına gelmez. Trip ve aktivite görünür kalır.
- Destinasyonun IANA timezone'u esas alınır. Sayfa açılışında tek weather
  isteği vardır; gün sekmesi değişiminde istek yoktur. Focus/visibilitychange
  dönüşünde yalnızca eldeki yanıtla yerel saat yeniden hesaplanır. Timer ve
  polling yoktur.

## Kabul kriterleri

1. Başka kullanıcının Trip'i `404` döner ve provider çağrılmaz.
2. Farklı koordinatlar farklı; tam aynı koordinatlar paylaşılan forecast alır.
3. Konumsuz aktiviteye başka yerin veya şehrin tahmini verilmez.
4. Dört açık ve bir yağışlı saatte ana metin açık kalabilir; yağış saati ayrı
   uyarı olarak görünür. Fırtına/aşırı sıcak önceliği korunur.
5. Geçmiş gün ve bitmiş aktivite siyah çizgi gösterir; uyarı göstermez.
6. Provider hatası geziyi engellemez; yalnızca ilgili hava grubu `unknown` olur.
7. Hava için yeni DB tablosu, migration, Historical API veya otomatik plan
   değişikliği yoktur.
8. 21 günlük gezide ufuk içindeki saatler görünür; sonraki günler `unknown`
   olur ve saatli aktiviteler çizgi gösterir. `23:00–00:00` saatindeki aktivite
   hava ve varsa riski gösterir.
