# ADR-004: Aktivite konumuna göre saatlik hava durumu

- Durum: Uygulandı
- Tarih: 2026-12-08
- Kapsam: Gezi detayında saatli aktivitelerin hava bilgisi ve risk uyarısı
- Uygulama belgeleri: `../specs/004-weather-integration/spec.md`, `plan.md`, `tasks.md`
- Akış: [Weather Integration Workflow](../engineering/WEATHER_INTEGRATION_WORKFLOW.md)

## Bağlam

Wayora'nın kaydedilmiş gezi planında gün, saat ve isteğe bağlı `Place` bağlantısı vardır.
Hava bilgisi kullanıcıya plan hakkında bağlam sağlar; planı veya AI kararını otomatik
olarak değiştirmez. Aynı gezi içindeki aktiviteler farklı yerlerde olabilir. Bu yüzden
şehir merkezi tek bir hava konumu olarak kullanılamaz. Geçmiş aktiviteler için gerçek
geçmiş gözlem arşivi de tutulmaz.

## Karar

### Veri kaynağı ve sınır

- Saatlik tahmin, backend üzerinden Open-Meteo Forecast API'den alınır. Frontend
  sağlayıcıya doğrudan bağlanmaz. Arayüzde `Weather data by Open-Meteo.com` kaynağı
  gösterilir. Anahtarsız, ticari olmayan ders demosu kapsamı esastır.
- Kullanıcı hava isteğinde yalnızca `tripId` verir. Koordinat, tarih veya provider
  parametresi göndermez. Backend önce Trip'i `userId` ile okur; başka kullanıcının
  Trip'i için `404` döner ve provider çağırmaz.
- Yalnızca açılan Trip'in günlerindeki aktivitelerin bağlı `Place.lat/lng` çiftleri
  kullanılır. Sonlu olmayan, enlem/boylam aralığı dışındaki veya `(0, 0)` koordinatı
  olan Place için tahmin alınmaz. Şehir merkezi tahminiyle doldurma yapılmaz.
- Aynı iki sayısal koordinatı taşıyan farklı Place kayıtları tahmini paylaşır;
  `placeIds` listesi her istekte güncel Trip'ten kurulur. Aynı mahalle/adresteki
  farklı koordinatlar birleştirilmez.
- `city.slug`, `city.name` ve IANA `city.timezone` destinasyon metadata'sıdır.
  Şehrin katalog koordinatları hava isteğinin kaynağı değildir.

### Sağlayıcı, normalizasyon ve cache

- Her benzersiz konum için Trip'in destinasyon yerel bugününden itibaren bugün
  dahil 16 günlük tahmin ufkuna giren tarihlerini kapsayan saatlik Forecast API
  isteği yapılır. Ufuk dışı günler `unknown` ve `hours: []` döner; tamamı ufuk
  dışındaki gezi provider çağrısı yapmaz. Alanlar: `weather_code`, `temperature_2m`,
  `precipitation_probability`, `precipitation`; `timezone=auto` kullanılır.
- Backend WMO kodlarını `clear`, `cloudy`, `rain`, `snow`, `storm`, `unknown`
  durumlarına dönüştürür. `time` ve `weather_code` zorunludur; yardımcı diziler
  eksikse `null` değerlerle normalize edilir. Zorunlu dizilerin uzunluğu eşit
  olmalı ve saatler geçerli `YYYY-MM-DDTHH:mm` biçiminde olmalıdır. Bozuk yanıt, timeout veya sağlayıcı
  hatası ilgili konumun günlerini `unknown` yapar. Diğer konumlar ve gezi görünür kalır.
- Konum istekleri kontrollü eşzamanlılıkla yürütülür. Başarılı normalize saatlik
  verinin process cache anahtarı tam koordinat çifti + istenen tahmin tarih aralığıdır; TTL
  15 dakikadır. Ufuk dışı `unknown` günler cache'te tutulmaz. Cache `placeIds` saklamaz. Bu TTL otomatik yenileme aralığı değildir.
- Hava verisi, geçmiş gözlemler, uyarılar ve görüldü bilgisi Prisma'ya yazılmaz.
  Weather/History tablosu veya migration yoktur; Historical API kullanılmaz.

### API sözleşmesi

```text
GET /api/trips/:tripId/weather
```

Yanıt `source`, `attribution`, `city: { slug, name, timezone }` ve
`locations: [{ placeIds, days }]` içerir. Her `WeatherDay` bir `date`,
`available|unknown` durumu ve saatlik `hours` listesi taşır. Her saat
`start`, `end`, `condition`, `temperature`, `precipitationProbability`,
`rainWarning`, `primaryAlert` ve ana `displayText` alanlarına sahiptir.
Üst seviyede `days`, günlük özet veya `alerts[]` yoktur. Bir saatte tek
`primaryAlert` seçilir; `displayText` içine uyarı metni eklenmez.

### Risk ve görünüm kararı

Saatlik uyarı, backend'de deterministik seçilir:

| Sinyal | Sonuç |
| :--- | :--- |
| Fırtına, `>=40°C` aşırı sıcak, `<=0°C` don | `critical` |
| Yağmur/sağanak, kar, yağış olasılığı `>=50%`, `1–5°C` çok soğuk, `35–39°C` çok sıcak | `warning` |
| `6–10°C` serin | `info`; aktivitede ayrı risk uyarısı oluşturmaz |

Aynı saatte tür önceliği `storm > extreme_heat > freezing > rain > snow >
precipitation_probability > cold > hot > cool` olur. Yağış olasılığı `50–79%`
"Yağış ihtimali yüksek", `>=80%` "Yağış ihtimali çok yüksek" metnini verir.
Yalnızca o saatin en öncelikli sinyali `primaryAlert` olarak döner.

Frontend aktivitenin `[startTime, endTime)` aralığıyla kesişen kendi Place ve gün
saatlerini seçer. `endTime` yoksa `startTime + 1 saat` kullanılır; başlangıç saati
yoksa gelecek veya devam eden günde hava alanı gösterilmez. `23:00–00:00`
aralığı gün sonuna kadar geçerlidir. Ana metin, kesişen saatlerin çoğunluk durumunu ve
gerçek sıcaklık/aralığını gösterir. Eşitlikte daha riskli durum öne geçer. Bir
saatte yağmur olsa bile dört saat açık ise baskın metin "Açık" kalabilir.

Ayrı aktivite uyarısında yalnızca `warning`/`critical` saatler değerlendirilir.
Önce önem, sonra yukarıdaki tür önceliği, sonra en erken saat seçilir. Seçilen
türün bitişik saatleri tek aralıkta birleştirilir; aktivite başına yalnızca bir
uyarı görünür. Bugün bitmiş saatler elenir, devam eden saat kendi tam aralığıyla
(`12:00–13:00`) gösterilir. `status=unknown` gün uyarı üretmez; saatli
aktivitede hava metni yerine kısa siyah çizgi görünür. `available`
günde `condition=unknown` olsa bile güvenilir `primaryAlert` varsa uyarı
gösterilir; ana hava durumu uydurulmaz. Metin "Uyarı 12:00–13:00 Yağış/sağanak"
veya "Önemli uyarı 14:00–15:00 Fırtına" biçimindedir; "uyarı" sözcüğünün
ardında nokta ayırıcı yoktur. Masaüstünde ana metnin yanında, dar ekranda
alt satırda ve ekran okuyucu sırasına uygun gösterilir.

### Geçmiş ve yerel saat

Destinasyonun katalogdaki IANA timezone bilgisiyle hesaplanan yerel tarihe göre
geçmiş günlerde, aktivitenin konumu veya başlangıç saati olmasa da; bugünkü
aktivitenin bitiş saatine ulaşıldığında ise bitmiş aktivitelerde hava metni ve
uyarı yerine siyah yatay çizgi gösterilir. Çizgi
masaüstünde 22×2 px, mobilde 14×2 px'tir; geçmiş hava verisi iddiası değildir.
Trip, aktivite, saat ve fiyat görünür kalır. Başlangıç saati olmayan aktivitede
gelecek veya devam eden gün için hava alanı yoktur; geçmiş gün çizgisi görünür.

Sayfa açıldığında tek weather isteği yapılır. Gün sekmesi değişiminde yeni istek
yoktur. Sekme/pencere yeniden odaklandığında veya görünür olduğunda yerel saat
eldeki response ile tekrar hesaplanır; yeni weather isteği, timer ve polling yoktur.
Sayfa açık ve odakta kalırken dakika değişiminde anlık güncelleme garantisi verilmez.

### Place verisi

Katalog deneyimi geziye aktarılırken veya AI planına aday olurken bilinen gerçek
koordinatı `Place` kaydına yazılır; mevcut geçerli koordinat korunur, bilinmeyen
koordinat uydurulmaz. Eşzamanlı iki aktarım aynı Place'i oluşturmaya çalışırsa
benzersizlik hatasından sonra oluşan kayıt yeniden okunup aktivite ona bağlanır.
Önceden `(0, 0)` kaydedilmiş katalog Place kayıtları için tekrar çalıştırılabilir
`db:repair-places` betiği vardır. Yalnızca güvenilir katalog eşleşmesini düzeltir;
weather GET isteği veri onarımı yapmaz. Canlı veri üzerinde betik henüz çalıştırılmadı.

## Reddedilen yaklaşımlar

- Şehir merkezi veya mahalle/adres bazlı tahmin: aktivitenin gerçek konumunu
  temsil etmez.
- Frontend'den sağlayıcı çağrısı veya aktivite başına weather isteği: gereksiz
  tekrar ve sağlayıcı sözleşmesinin istemciye taşınması.
- Historical API, kalıcı geçmiş hava tablosu ve otomatik plan revizyonu: mevcut
  ürün ihtiyacında yoktur.
- Günlük özet, çoklu görünür risk listesi veya LLM ile hava yorumu: aktivite
  saatindeki baskın durumu ve tek güvenilir riski bulanıklaştırır.

## Sonuç

Mevcut Trip ve Activity kayıtları değişmeden kalır. Hava hatası planı engellemez;
kullanıcı yalnızca kendi aktivitesinin konumuna ait güvenilir saatlik bilgiyi görür.
