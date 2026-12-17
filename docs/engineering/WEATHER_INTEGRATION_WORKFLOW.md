# Weather Integration Workflow

> Wayora'nın **aktivite konumuna göre saatlik hava** akışı. Karar için
> [ADR-004](../adr/ADR-004-weather-integration.md), davranış için
> [spec](../specs/004-weather-integration/spec.md), teknik yapı için
> [plan](../specs/004-weather-integration/plan.md), iş durumu için
> [tasks](../specs/004-weather-integration/tasks.md) kullanılır.

## 1. Konumun geziye bağlanması

```text
Katalog deneyimi seçilir veya AI planı aday yer seçer
  → katalogda bilinen gerçek koordinat Place kaydına yazılır
  → mevcut geçerli Place koordinatı korunur
  → Activity.placeId, Place.id'ye bağlanır
  → aynı yeni Place için eşzamanlı P2002 oluşursa kayıt yeniden okunur
```

Koordinatı bilinmeyen yer için yeni konum uydurulmaz. Eski `(0,0)` katalog
Place kayıtları weather isteği sırasında değiştirilmez; ayrı
`db:repair-places` betiğiyle güvenilir eşleşme varsa onarılabilir.

## 2. Kullanıcının hava isteği

```text
Kullanıcı /trips/:id sayfasını açar
  → GET /api/trips/:id ile gezi ve aktiviteler yüklenir
  → GET /api/trips/:id/weather için tek istek yapılır
  → auth cookie + Trip.id/userId sahipliği doğrulanır
      ├─ oturum yok → 401
      ├─ Trip yok veya başka kullanıcıya ait → 404; provider çağrısı yok
      └─ sahip olunan Trip → tüm TripDay/Activity/Place kayıtları okunur
```

Frontend koordinat, tarih veya sağlayıcı adı göndermez. Destinasyonun katalog
kaydı timezone metadata'sını sağlar; şehir merkezi forecast konumu değildir.
Destinasyon katalogda yoksa `422 WEATHER_LOCATION_MISSING` döner.

## 3. Konum başına tahmin

```text
Açılan Trip'in Place kayıtları
  → sonlu, aralık içi ve (0,0) olmayan koordinatları seç
  → aynı lat/lng çiftlerini birebir tekilleştir
  → her gruba güncel Place.id değerlerini bağla
  → destinasyonun yerel bugününden 16 günlük ufukla Trip günlerini kesiştir
  → kesişim boşsa provider çağırma; tüm Trip günleri unknown
  → koordinat + istenen tahmin tarih aralığı cache anahtarını kontrol et
      ├─ hit → normalize saatlik WeatherDay[] kullan
      └─ miss → Open-Meteo Forecast API'den saatlik veri al
                   → WMO/sıcaklık/yağış alanlarını doğrula ve normalize et
                   → saat başına tek primaryAlert seç
                   → başarılı sonucu 15 dakika process cache'e yaz
  → ufuk dışı günleri unknown ekle
  → { source, attribution, city: { slug, name, timezone }, locations }
```

Backend aynı anda en fazla dört konum isteği yürütür. Bir konumun provider
hatası yalnızca o konumu `unknown` yapar; diğer konumlar ve Trip görünümü
korunur. Cache `placeIds` saklamaz; bu liste her Trip isteğinde yeniden kurulur.
Konumsuz aktivite için provider çağrısı veya şehir tahmini yapılmaz. API'de
üst seviye günlük `days` özeti yoktur.
Ufuk dışındaki `unknown` günlerde saatli aktiviteler hava metni yerine kısa
siyah çizgi gösterir; geçmiş günlerde aynı çizgi kuralı uygulanır.

## 4. Aktiviteye gösterim

```text
Weather response + Activity.place.id (varsa) + TripDay.date
  → varsa doğru locations grubu ve gün seçilir
  → destinasyonun IANA timezone'una göre yerel tarih/saat hesaplanır
      ├─ geçmiş gün veya bitmiş aktivite → siyah yatay çizgi; uyarı yok
      └─ gelecek/devam eden aktivite
           → gün unknown ve saatli aktivite → siyah çizgi
           → [startTime, endTime) ile kesişen saatler seçilir
           ├─ startTime yok → hava alanı yok
           └─ endTime yok → startTime + 1 saat
           └─ 23:00–00:00 → gün sonu saatini dahil et
           ├─ baskın condition + gerçek sıcaklık/aralık ana metin
           └─ warning/critical primaryAlert saatlerinden tek ayrı uyarı
```

Dört saat açık, bir saat yağışlı bir aktivitede ana metin "Açık" kalabilir;
yağış saati ayrı risk uyarısıdır. Seçim sırası önem, risk türü, en erken
saattir; seçilen türün bitişik saatleri birleştirilir. Bugün bitmiş saatler
uyarıya girmez, devam eden saat tam aralığıyla yazılır. `available` günde
condition `unknown` olsa bile güvenilir risk varsa yalnızca uyarı görünür;
ana durum uydurulmaz. Uyarı metni "Uyarı 12:00–13:00 Yağış/sağanak"
biçimindedir; "Uyarı" sonrasında nokta ayırıcı yoktur.

## 5. Yenileme ve sınırlar

- Gün sekmesi değişimi yeni weather isteği yapmaz.
- Sekme/pencere focus veya visibilitychange ile geri geldiğinde eldeki
  weather response üzerinden yerel saat yeniden hesaplanır; yeni istek yoktur.
- Browser timer veya polling yoktur. Cache TTL'i 15 dakikadır; süre dolduğunda
  yalnızca sonraki Trip weather isteği provider verisini yeniler.
- Hava alınamazsa Trip ve Activity görünür kalır. Hava verisi, geçmiş gözlem
  veya uyarı Prisma'ya yazılmaz; Historical API ve otomatik plan değişikliği yoktur.
- Kullanıcıya Open-Meteo attribution'ı gösterilir.

## Açık operasyonel kontroller

`tasks.md` içinde canlı `(0,0)` Place onarımı ve çalışan ortamda yapılacak iki
manuel kontrol açık tutulur. Bunlar tamamlanmış gibi işaretlenmez.

## Uçtan uca karar akışı

Bu şema çalışan kodun sırasını gösterir. Kutular işlem, baklava biçimli düğümler
karar noktasıdır. Hava görünümü gezi planından bağımsızdır.

### A. Gezi açılışı, API ve tahmin

```mermaid
flowchart TD
    A["Kullanıcı gezi detayını açar"] --> B["GET /api/trips/:id"]
    B --> C{"Gezi yüklendi mi?"}
    C -- Hayır --> C0["Gezi hata durumu; weather isteği başlamaz"]
    C -- Evet --> D["Trip ve aktiviteleri göster; tek weather isteği başlat"]
    D --> E["GET /api/trips/:id/weather"]
    E --> F{"İstek limiti ve oturum geçerli mi?"}
    F -- "Hayır: 429 / 401" --> ERR["Weather yanıtı yok; gezi görünür, hava alanı boş"]
    F -- Evet --> G["Trip'i id + userId ile, gün/aktivite/Place dahil oku"]
    G --> H{"Trip bulundu mu?"}
    H -- "Hayır: 404" --> ERR
    H -- Evet --> I{"Destinasyon katalogda mı?"}
    I -- "Hayır: 422" --> ERR
    I -- Evet --> J["Geçerli Place koordinatlarını tam çift olarak grupla"]
    J --> K{"Geçerli konum grubu var mı?"}
    K -- Hayır --> P["locations boş; city.timezone ve attribution ile yanıt ver"]
    K -- Evet --> L["Trip günlerini 16 günlük yerel tahmin ufkuyla kesiştir"]
    L --> L0{"Tahmin ufkunda gün var mı?"}
    L0 -- Hayır --> U0["Bu konumun günleri unknown; provider çağrısı yok"]
    L0 -- Evet --> L1["Koordinat + istenen tahmin aralığı cache anahtarı"]
    L1 --> M{"15 dakikalık cache hit mi?"}
    M -- Evet --> N["Normalize saatlik günleri kullan"]
    M -- Hayır --> O["Open-Meteo saatlik forecast; en fazla 4 konum eşzamanlı"]
    O --> Q{"Bu konumun provider yanıtı geçerli mi?"}
    Q -- Evet --> R["Saatleri normalize et; tek primaryAlert seç; başarılı sonucu cache'e yaz"]
    Q -- Hayır --> R0["Yalnızca bu konumun günleri unknown; diğer konumlar devam eder"]
    N --> S["Ufuk dışı günleri unknown ekle; güncel Trip'ten placeIds bağla; locations oluştur"]
    R --> S
    R0 --> S
    U0 --> S
    S --> P
    P --> T["Frontend weather yanıtını saklar; city.timezone ile yerel saat hesaplar"]
```

Cache her konum için ayrı değerlendirilir; `placeIds` cache'te tutulmaz. Sağlayıcı
adapter'ı 429'da tekrar denemez; diğer başarısız sonuçlarda en fazla bir tekrar
dener. Üst seviyede günlük özet yoktur. API yalnızca hava bilgisi döner, Trip veya
Activity üzerinde yazma yapmaz.

### B. Her aktivitenin görünüm kararı

```mermaid
flowchart TD
    A["Weather yanıtı ve yerel saat bağlamı hazır"] --> B["Aktivitenin Place.id grubunu ve TripDay.date gününü bul"]
    B --> C{"TripDay tarihi destinasyonun yerel bugününden önce mi?"}
    C -- Evet --> LINE["Siyah çizgi; ana metin ve uyarı yok"]
    C -- Hayır --> D{"TripDay bugün mü ve etkin bitiş saati geçti mi?"}
    D -- Evet --> LINE
    D -- Hayır --> U{"Gün unknown ve startTime var mı?"}
    U -- Evet --> LINE
    U -- Hayır --> E{"startTime ve eşleşen saatlik veri var mı?"}
    E -- Hayır --> NONE["Hava alanı boş; aktivite görünür"]
    E -- Evet --> F["endTime yoksa +1 saat; aralıkla kesişen saatleri seç"]
    F --> G{"Gün available ve kesişen saat var mı?"}
    G -- Hayır --> NONE
    G -- Evet --> H["Baskın condition ve gerçek sıcaklık/aralığı hesapla"]
    H --> I["warning/critical primaryAlert saatlerini seç; bugün bitmiş saatleri ele"]
    I --> J["Önem, tür, en erken saat sırası; bitişik aynı türü birleştir"]
    J --> K{"Gösterilecek sonuç?"}
    K -- "Ana metin + risk" --> BOTH["Baskın hava metni ve ayrı tek saatli uyarı"]
    K -- "Yalnız ana metin" --> TEXT["Yalnız baskın hava metni"]
    K -- "Yalnız güvenilir risk" --> WARN["Ana durum uydurma; yalnız saatli uyarı"]
    K -- "İkisi de yok" --> NONE
```

- Geçmiş gün kontrolü saat veya Place eksikliğinden önce yapılır; weather yanıtı
  varsa geçmiş aktivitede çizgi görünür. Bugün `endTime` yoksa bitiş
  `startTime + 1 saat` olarak hesaplanır. `23:00–00:00` gün sonuna dek geçerlidir.
  Gelecek gün için bitiş kontrolü yapılmaz.
- Ana metin aralıktaki baskın durumu kullanır; bugün geçmiş saatler ana metin
  hesabından çıkarılmaz. Risk seçiminde ise bugün bitmiş saatler elenir. Devam
  eden saat `12:00–13:00` gibi tam aralığıyla gösterilir.
- `status=unknown` gün uyarı üretmez. `available` günde condition `unknown`
  olsa bile güvenilir `primaryAlert` varsa yalnız uyarı gösterilebilir.
- Gün sekmesi değişince aynı yanıt kullanılır. Focus veya görünürlük dönüşünde
  yerel saat eldeki yanıtla yeniden hesaplanır; yeni weather isteği, timer veya
  polling yoktur. Weather isteği bütünüyle başarısızsa yerel saat bağlamı da
  kurulmaz ve hava alanı boş kalır; plan görünür.
