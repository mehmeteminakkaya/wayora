# AI-Native Ekip ve LLM Gateway

Wayora'da model çağrıları "infrastructure" olarak ele alınır: sağlayıcı, model, maliyet ve
gecikme koddan ayrı yapılandırılır. Bu dosya ekibin agent'larla çalışma biçimini ve LLM
yönlendirme politikasını açıklar.

## 1. Ekip ve agent sorumlulukları

| Kişi | İnsan rolü | Agent'larla ilişkisi |
| :--- | :--- | :--- |
| Bayram Selim Yılmaz | PO + Frontend Lead | UI spec'ini netleştirir; frontend PR'larını review eder |
| Mehmet Emin Akkaya | Scrum Master + Backend/AI Lead | LLM gateway, API ve deploy kararları |
| Ezgi Turan | Designer | Tasarım sistemi, erişilebilirlik; UI critic |
| Aykut Kayra Akkuş | Database | Migration, seed, veri modeli review |
| Berfin Aksoy | Frontend + Test | Form/test akışları, demo senaryosu |

Agent'lar insan rolünün yerine geçmez; **üretir, insan doğrular**. Her PR'da en az bir insan
onayı ve test kanıtı vardır.

## 2. Standart geliştirme yığını

- **Editör/agent:** Antigravity, OpenCode, Claude Code veya Codex (tercih serbest).
- **Bağlam:** `AGENTS.md` + `.agents/skills/` + `docs/specs/`.
- **İzolasyon:** `scripts/dev/new-worktree.mjs` ile worktree.
- **Guardrail:** lint, typecheck, test, build, audit, gitleaks, CodeQL, Semgrep.
- **Review:** CodeRabbit/Graphite + insan.
- **Model erişimi:** politika tek noktada (`llm-gateway.ts`); sağlayıcı ve modeller env ile seçilir.

## 3. LLM gateway tasarımı

Tüm model çağrılarının politikası tek dosyada: `api/src/services/llm-gateway.ts`
(yönlendirme, fallback zinciri, token/maliyet hesabı, çağrı logu). Plan üretimi
(`itinerary.ts`) ve Wayora Agent sohbeti (`agent.ts`) bu katmanı kullanır.

```
POST /api/trips/:id/generate                 POST /api/agent/chat
        │                                            │
generateItinerary()  (task=itinerary, hard)   chatWithAgent()  (task=agent_chat, easy)
        │                                            │
        ├─ offline → generateOfflinePlan ($0)        └─ routeModel → FAST model (DeepSeek)
        └─ modelChain: SMART → FAST → offline
                │   (en fazla 2 model, tekrar yok → döngü yok)
                ├─ timeout (LLM_TIMEOUT_MS) / HTTP hatası / zod şema hatası → sıradaki model
                ├─ her çağrı: recordLlmCall → tek satır JSON log (event=llm_call)
                └─ meta: { provider, model, fallback, latencyMs, attempts, usage, costUsd }
```

### Model yönlendirme

| Görev | Katman | Gemini/OpenAI | DeepSeek | Neden |
| :--- | :--- | :--- | :--- | :--- |
| `itinerary` | hard | `LLM_MODEL_SMART` | `DEEPSEEK_MODEL_SMART` (yoksa `DEEPSEEK_MODEL`) | Çok günlü, şemaya bağlı JSON plan |
| `agent_chat` | easy | `LLM_MODEL_FAST` | `DEEPSEEK_MODEL_FAST` (yoksa `DEEPSEEK_MODEL`) | Kısa yanıt + araç çağrısı, çok sayıda istek |

`routeModel` ve `modelChain` saf fonksiyonlardır; `llm-gateway.test.ts` ile test edilir.
Agent sohbeti araç çağrısı gerektirdiği için her zaman DeepSeek kullanır.

### Fallback

1. Güçlü model (SMART) denenir.
2. Hata, timeout veya şema uyuşmazlığında **bir kez** hızlı modele (FAST) düşülür.
   SMART ile FAST aynıysa bu adım atlanır.
3. O da olmazsa deterministik **offline üretici** çalışır; kullanıcı yine plan alır.

`meta.fallback=true` birincil model dışında bir sonuç döndüğünü gösterir; `meta.attempts`
hangi modellerin denendiğini listeler. Ham hata metni istemciye gitmez, yalnızca sunucu loguna yazılır.

### Maliyet ve gecikme ölçümü

- Token sayısı sağlayıcı yanıtındaki `usage` / `usageMetadata` alanından okunur.
- Maliyet = token × `PRICES_PER_MILLION_USD` (Eylül 2025 liste fiyatları, önbellek
  indirimi hariç; **sunumdan önce sağlayıcı sayfasından doğrulayın**). Bilinmeyen model → `null`.
- Şemaya uymayan başarısız denemelerin token'ları da maliyete eklenir.
- Her çağrı log'a tek satır yazılır:

```json
{"event":"llm_call","task":"itinerary","provider":"deepseek","model":"deepseek-chat","ok":true,"latencyMs":4210,"usage":{"inputTokens":3100,"outputTokens":1400},"costUsd":0.001456}
```

Ödevdeki "görev başına 10 istek" ölçümü için:

```bash
npm run llm:bench -w api          # api/.env içindeki sağlayıcı ve anahtarla, gerçek ücretli çağrı
npm run llm:bench -w api -- 3     # görev başına 3 istek
```

Betik görev/model bazında çağrı sayısı, başarı oranı, ortalama ve p95 gecikme, ortalama token,
istek başı ve toplam maliyeti Markdown tablo olarak basar; ayrıca "hepsi güçlü model olsaydı"
maliyetini ve tasarruf oranını hesaplar. Sonucu `docs/audit/llm-benchmark.md` dosyasına ekleyin.

### Bulgular ve önerilen politika

- **DeepSeek'te yönlendirme maliyet düşürmez:** `deepseek-chat` ve `deepseek-reasoner` aynı
  token fiyatına sahip (tabloya göre). Sahte yanıtlarla yapılan kuru çalıştırmada tasarruf ≈ %0
  çıktı. DeepSeek'te SMART/FAST ayrımının faydası maliyet değil, kalite ve gecikmedir;
  `deepseek-reasoner`'ın JSON çıktısı ve gecikmesi benchmark ile doğrulanmalıdır.
  Doğrulanmazsa zincir zaten `deepseek-chat`'e düşer.
- **Fiyat farkı olan sağlayıcıda tasarruf gerçektir (tahmin):** plan ≈ 3000/1500 token,
  sohbet çağrısı ≈ 2400/120 token varsayımıyla, 10 plan + 10 sohbet için hepsi
  `gemini-2.5-pro` ≈ $0.23; sohbet `gemini-2.0-flash`'ta ≈ $0.19 (≈ %17 tasarruf). Sohbet
  hacmi plandan çok daha yüksek olduğu için gerçek oranda tasarruf daha büyüktür.
  Bu bir varsayımdır; gerçek rakam `llm:bench` ile ölçülmelidir.

Politika:

1. Demo ve testte **offline**: sıfır maliyet, deterministik.
2. Plan (hard) güçlü modelde, sohbet (easy) hızlı/ucuz modelde.
3. Güçlü model hatasında hızlı modele, o da olmazsa offline'a düş.
4. `event=llm_call` loglarından günlük maliyet ve hata oranı izlenir; bütçe aşımında
   `LLM_PROVIDER=offline` ile servis ayakta kalır. Kullanıcı başı limit `AI_DAILY_LIMIT`.

## 4. Sırlar ve yapılandırma

```bash
LLM_PROVIDER=offline          # offline | gemini | openai
GEMINI_API_KEY=...            # yalnızca gemini seçiliyse
OPENAI_API_KEY=...            # yalnızca openai seçiliyse
LLM_MODEL_FAST=gemini-2.0-flash
LLM_MODEL_SMART=gemini-2.5-pro
DEEPSEEK_MODEL_SMART=...      # opsiyonel; plan üretimi (hard)
DEEPSEEK_MODEL_FAST=...       # opsiyonel; agent sohbeti + plan fallback'i (easy)
LLM_TIMEOUT_MS=20000
AI_DAILY_LIMIT=10
```

Anahtarlar repoya girmez; CI'da gitleaks ve CodeQL çalışır.

## 5. Agent'larla çalışma kuralları

- Bir agent'a aynı anda birden fazla story verme; worktree izolasyonu kullan.
- Agent'a **spec + kabul kriteri + test komutu** ver; "iyi bir şey yap" deme.
- Critic'i ayrı oturumda çalıştır; generator kendi işini onaylamasın.
- Agent'ın ürettiği her diff'i insan okur; özellikle auth, migration ve prompt değişiklikleri.
- Kararları `docs/engineering/ARCHITECTURE.md` "Karar kaydı" ve `docs/specs/001-mvp/plan.md` içine yaz.
