# SafeTalk DRP — Texnik Hujjat

> **Loyiha:** SafeTalk DRP (Digital Risk Protection)
> **Musobaqa:** GDG: Build with AI Hackathon 2026
> **Buyurtmachi:** SQB Bank
> **Muallif jamoasi:** Sukhrob Tokhirov (Backend & Rahbar), Makhmedov Asilkhan (Ma'lumot analitikasi), Anorov Rasulberdi (Kiberxavfsizlik), Sevinch Abdivaitova (Kommunikatsiya)

---

## Mundarija

1. [Tizimga Umumiy Ko'rinish](#1-tizimga-umumiy-ko'rinish)
2. [Arxitektura va Komponentlar](#2-arxitektura-va-komponentlar)
3. [DRP Tizimi: Mexanizm va Ishlash Prinsipi](#3-drp-tizimi-mexanizm-va-ishlash-prinsipi)
4. [Ma'lumotlar Oqimi va Tarqatilgan Qayta Ishlash](#4-ma'lumotlar-oqimi-va-tarqatilgan-qayta-ishlash)
5. [O'rnatish va Ishga Tushirish](#5-o'rnatish-va-ishga-tushirish)
6. [Samaradorlik, Xavfsizlik va Arxitektura Afzalliklari](#6-samaradorlik-xavfsizlik-va-arxitektura-afzalliklari)
7. [Ma'lumotlar Oqimining Vizual Ko'rinishi](#7-ma'lumotlar-oqimining-vizual-ko'rinishi)

---

## 1. Tizimga Umumiy Ko'rinish

**SafeTalk DRP** — bu SMS va Telegram orqali tarqaladigan firibgarlik, fishing va zararli xabarlarni real vaqt rejimida aniqlash va tahlil qilish uchun mo'ljallangan **Digital Risk Protection (Raqamli Xavfni Himoya Qilish)** platformasidir. Tizim qurilmadagi sun'iy intellekt modeli, markaziy backend, sandbox tahlil xizmati va veb-administratsiya panelining birgalikdagi ishlashiga asoslanadi.

### Asosiy maqsad

Bank mijozlari va oddiy foydalanuvchilar telefonlariga keladigan shubhali xabarlarni avtomatik ravishda:

- Qurilmada (offline) tahlil qilish — ONNX ML modeli orqali
- Bulutda tahlil qilish — Google Gemini AI orqali
- Sandboxda chuqur tekshirish — URL, APK, PE, PDF fayl tahlili
- Vizual boshqaruv — Veb panel orqali monitoring va hisobot

### To'rtta asosiy komponent

| Komponent | Texnologiya | Maqsad |
|---|---|---|
| **Mobile App** | Android / Kotlin / Jetpack Compose | Foydalanuvchi qurilmasida xabarlarni qabul qilish, ML tahlili, backend bilan sinxronizatsiya |
| **Backend (DRP Core)** | FastAPI / PostgreSQL / Redis / Celery | Markaziy ma'lumot qabul qilish, AI tahlili, skaner jarayonlari, REST API |
| **Sandbox Service** | FastAPI / Docker / Celery | URL, APK, PE va boshqa fayllarni dinamik muhitda tahlil qilish |
| **Web Application** | React 19 / TypeScript / TanStack | Administrator paneli — tahdidlarni ko'rish, tahlil, hisobot va monitoring |

---

## 2. Arxitektura va Komponentlar

### 2.1 Mobile Ilova (Android)

Mobil ilova SafeTalk tizimining "sensor qatlami" bo'lib, foydalanuvchi qurilmasida doimiy ishlaydi.

**Xabarni ushlash:**
- `SmsReceiver` — Android `BroadcastReceiver` orqali kiruvchi SMS xabarlarni ushlaydi
- `TelegramNotificationListenerService` — `NotificationListenerService` API orqali Telegram bildirishnomalarini o'qiydi
- `MessageDeduplicator` — bir xil xabarning qayta tahlil qilinishini oldini oladi

**Qurilmadagi ML tahlil quvuri:**

```
Xom matn
   │
   ▼
TextPreprocessor        ← Kichik harfga aylantirish, URL/telefon/emoji olib tashlash
   │
   ▼
FeatureVectorizerV10    ← TF-IDF (9,000 n-gramm), strukturaviy belgilar
   │
   ▼
OnnxModelManager        ← ONNX Runtime: DANGEROUS / SUSPICIOUS / SAFE ehtimolliklari
   │
   ▼
PatternEngine           ← Qoidaviy kombinatsion tekshiruvlar (qo'pol chegara)
   │
   ▼
RiskFusion              ← Yakuniy ball = 0.4 × Qoidalar + 0.6 × ML ehtimolligi
   │
   ▼
HumanReasons            ← O'zbek tilida tushuntirish (2 ta ustuvor kategoriya)
   │
   ▼
Natija: SAFE / SUSPICIOUS / DANGEROUS + skor (0–100)
```

**Risk chegaralari (`AnalysisConstants.kt`):**
- `SAFE`: 0–39 ball
- `SUSPICIOUS`: 40–69 ball
- `DANGEROUS`: 70–100 ball

**PatternEngine qattiq qoidalari:**
- Havola + zararli fayl + shoshilinchlik → minimal 90 ball
- Sovg'a/yutuq + havola → minimal 75 ball
- OTP so'rovi → minimal 85 ball
- Karta ma'lumotlari so'rovi → minimal 90 ball

**Sinxronizatsiya:**
`SyncManager` → `SyncWorker` → `SyncApiClient` — aniqlangan tahdidlarni `POST /api/v1/threats/bulk` endpointiga paketlarda yuboradi. Har qurilma `X-Device-Id` sarlavhasi bilan identifikatsiya qilinadi.

---

### 2.2 Backend (DRP Yadrosi)

Backend barcha komponentlarni birlashtiruvchi markaziy xizmat bo'lib, FastAPI asosida qurilgan.

**Asosiy xizmatlar:**

| Xizmat | Fayl | Funksiya |
|---|---|---|
| `threat_service` | `app/services/threat_service.py` | Mobil ilovadan tahdidlarni qabul qilish, takrorlanishni bartaraf etish, qurilmani ro'yxatdan o'tkazish |
| `ai_service` | `app/services/ai_service.py` | Google Gemini REST API orqali AI tahlili (yoki Claude fallback) |
| `auth_service` | `app/services/auth_service.py` | JWT tokenlar, parolni xeshlash (bcrypt) |
| `tagging_service` | `app/services/tagging_service.py` | Avtomatik teglash (qoidaviy) |
| `screenshot_service` | `app/services/screenshot_service.py` | Playwright orqali URL skrinshotlari |
| `report_service` | `app/services/report_service.py` | Markaziy bank uchun PDF hisobotlar (ReportLab) |
| `storage_service` | `app/services/storage_service.py` | MinIO (S3) ob'ekt ombori bilan ishlash |
| `rate_limit_service` | `app/services/rate_limit_service.py` | Redis asosidagi skayding oyna tezlik cheklovi |
| `audit_service` | `app/services/audit_service.py` | Barcha ma'mur harakatlarini loglash |

**Celery asosidagi skanerlar (avtomatik tarqatilgan jarayonlar):**

| Skaner | Jadval | Maqsad |
|---|---|---|
| `domain_scanner` | Har 30 daqiqa | Typosquatting domenlarni aniqlash |
| `phishing_scanner` | Har 15 daqiqa | Fishing URL feedlarini tekshirish |
| `app_store_scanner` | Har 2 soat | Google Play'dagi soxta ilovalarni aniqlash |
| `social_scanner` | Har 1 soat | Ijtimoiy tarmoqlardagi tahdidlarni monitoring qilish |
| `paste_scanner` | Har 3 soat | Pastebin va shunga o'xshash saytlarni skanerlash |

**Ma'lumotlar bazasi sxemasi (PostgreSQL):**

```
threats ──────── devices          (device_id FK)
     │
     └─────────  ai_analyses      (threat_id FK)
     │
     └─────────  audit_logs       (actor_id FK)

admin_users ──── audit_logs       (actor_id FK)
             └── ai_analyses      (requested_by FK)

brand_assets
scanner_patterns
scan_runs
discovered_domains
```

**12 ta REST API endpoint guruhi:**

```
/api/v1/threats/bulk      ← Mobil ilovadan ma'lumot qabul qilish (POST)
/api/v1/auth/*            ← Tizimga kirish, tokenlarni yangilash
/api/v1/threats/*         ← Tahdidlar ro'yxati, filtrlash, yangilash
/api/v1/ai/analyze        ← AI tahlilini boshlash
/api/v1/dashboard/*       ← Statistik ko'rsatkichlar, trendlar
/api/v1/devices/*         ← Qurilmalar parki monitoring
/api/v1/scanners/*        ← Skaner holati
/api/v1/brand-assets/*    ← Brendlarni monitoring
/api/v1/screenshots/*     ← URL skrinshot olish
/api/v1/reports/*         ← PDF hisobot generatsiya
/api/v1/tags/*            ← Teg boshqaruvi
/api/v1/audit             ← Audit logi
```

---

### 2.3 Sandbox Xizmati

Sandbox xizmati shubhali fayllar va URL manzillarni izolyatsiyalangan Docker konteynerlarda dinamik ravishda tahlil qiladi.

**Qo'llab-quvvatlanadigan artefakt turlari:**

| Tur | Tahlil usuli |
|---|---|
| URL | HTTP tekshiruvi, skrinshot, IOC skanerlash |
| APK | Dekompilatsiya, ruxsatlar, zararli kod izlash |
| PE (EXE/DLL) | Statik analiz, imzalar |
| ELF (Linux binary) | Syscall tahlili |
| Office (DOCX, XLSX) | Makros, ichki havola |
| PDF | JavaScript, muqobil oqimlar |
| Script | Bash, PowerShell, Python tahlili |
| Archive (ZIP, RAR, 7z) | Ichidagi fayllarni rekursiv tekshirish |

**Tahdid razvedkasi integratsiyasi:**
- **VirusTotal** — ko'p antivirus tekshiruvi
- **URLhaus** — zararli URL ma'lumotlar bazasi
- **ThreatFox** — IOC (Compromise ko'rsatkichlari) bazasi
- **OTX (OpenThreatExchange)** — AlienVault tahdid ma'lumotlari

**Tarqatilgan ishchi navbatlar (Celery):**
```
worker-url  (8 parallel jarayon)  ← URL va veb tahlili
worker-apk  (2 parallel jarayon)  ← APK tahlili (resurs talab qiladi)
worker-file (4 parallel jarayon)  ← Boshqa fayl turlari
```

---

### 2.4 Veb Ilova (Administrator Paneli)

React 19 + TypeScript asosidagi Single Page Application (SPA) bo'lib, backend REST API bilan Axios orqali muloqot qiladi.

**Asosiy sahifalar:**

| Yo'nalish | Sahifa | Kontent |
|---|---|---|
| `/login` | Tizimga kirish | JWT autentifikatsiya |
| `/` | Dashboard | KPI kartalar, xavf doira diagrammasi, skaner holati, so'nggi tahdidlar |
| `/threats` | Tahdidlar ro'yxati | Board ko'rinish, filtrlash, massa operatsiyalari |
| `/threats/:id` | Tahdid detallari | AI tahlili, skrinshot, teglash, eslatmalar |
| `/scanners` | Skanerlar | Celery skaner telemetriyasi |
| `/devices` | Qurilmalar | Mobil qurilmalar parki statistikasi |
| `/brand-assets` | Brendlar | Monitoring qilinadigan brendlar |
| `/domains` | Domenlar | Aniqlangan shubhali domenlar |
| `/audit` | Audit | Ma'mur harakatlari logi |

**Texnik xususiyatlar:**
- **TanStack React Query 5** — server holati keshlash va avtomatik yangilash
- **Zustand** — autentifikatsiya holati boshqaruvi
- **TanStack React Table 8** — samarali paginated jadvallar
- **Recharts 3** — interaktiv statistik grafiklar
- **Axios interceptor** — JWT tokenlarini avtomatik yangilash (401 da refresh)

---

## 3. DRP Tizimi: Mexanizm va Ishlash Prinsipi

### 3.1 DRP nima?

**DRP (Digital Risk Protection)** — raqamli muhitdagi tahdidlarni proaktiv ravishda aniqlash, tahlil qilish va ularga javob berish uchun mo'ljallangan arxitekturaviy yondashuv. SafeTalk tizimida DRP uch qatlamda ishlaydi:

```
Qatlam 1: ANIQLASH   → Mobil qurilmada real vaqt ML tahlili
Qatlam 2: TAHLIL     → Backend + Sandbox + AI chuqur tahlili
Qatlam 3: JAVOB      → Admin panel monitoring + PDF hisobot + Telegram ogohlantirishlari
```

### 3.2 So'rovni Qayta Ishlash Jarayoni

**1-bosqich: Mobil aniqlash (qurilmada, ~0.18ms)**

```
SMS/Telegram xabari keladi
        │
        ▼
[MessageDeduplicator] → Agar allaqachon tahlil qilingan bo'lsa, o'tkazib yuboradi
        │
        ▼
[TextPreprocessor] → Matnni standartlashtiradi
        │
        ▼
[TF-IDF Vectorizer V10] → 9,000 ta n-gramm xususiyat + strukturaviy belgilar
        │
        ▼
[ONNX Model] → ehtimollik: { DANGEROUS: 0.82, SUSPICIOUS: 0.12, SAFE: 0.06 }
        │
        ▼
[PatternEngine] → Qoidaviy kombinatsiyalarni tekshiradi
        │             - if (fishing + file + urgency) → floor=90
        │             - if (prize + link) → floor=75
        ▼
[RiskFusion] → yakuniy_ball = (0.4 × qoida_ball) + (0.6 × ml_ehtimolligi × 100)
        │
        ▼
[HumanReasons] → O'zbek tilida: "Xabar bank yoki moliyaviy ma'lumot so'raydi..."
        │
        ▼
Natija foydalanuvchiga ko'rsatiladi + HistoryDatabase ga saqlanadi
```

**2-bosqich: Backend ingest va takrorlanishni bartaraf etish**

```
[SyncManager] → Tahdidlarni batch to'playdi
      │
      ▼ POST /api/v1/threats/bulk
      │  Sarlavhalar: X-Device-Id: <device_hash>
      │               X-Api-Key: <optional>
      │               Authorization: Bearer <token> (ixtiyoriy)
      ▼
[rate_limit_service] → Redis sliding window: max 120 so'rov/daqiqa/qurilma
      │
      ▼
[threat_service.ingest_bulk()]
      │
      ├── device = await get_or_create_device(device_hash, app_version)
      │
      ├── for each item in request.items:
      │     if await db.exists(mobile_id=item.mobile_id): SKIP (takrorlangan)
      │     else: threat = await db.create(Threat(...))
      │
      ├── await tagging_service.apply_auto_tags(threats)
      │
      └── return BulkSyncResponse(created=N, duplicates=M)
```

**3-bosqich: AI tahlili (ixtiyoriy, admin tomonidan boshlanadi)**

```
[Admin: POST /api/v1/ai/analyze]
        │
        ▼
[ai_service.analyze_threat(threat_id)]
        │
        ├── threat = await db.get_threat(id)
        │
        ├── Prompt quriladi:
        │   - System: "Siz moliyaviy firibgarlikni aniqlovchi ekspertsiz..."
        │   - User: threat.message + metama'lumotlar
        │
        ├── if config.AI_PROVIDER == "gemini":
        │     response = await gemini_rest_call(prompt)
        │   else:
        │     response = await anthropic_sdk_call(prompt)
        │
        ├── Javob tahlil qilinadi:
        │   { severity_assessment, threat_type, ioc_indicators,
        │     confidence_score, recommended_actions, visual_analysis }
        │
        └── AIAnalysis yozuvi saqlanadi + audit logi yoziladi
```

**4-bosqich: Sandbox chuqur tahlili (URL yoki fayl uchun)**

```
[POST /sandbox/api/v1/jobs/url  yoki  /jobs/file]
        │
        ▼
[job_service.create_job()] → Celery navbatiga topshiriladi
        │
        ├── URL uchun → queue="url" → worker-url
        ├── APK uchun → queue="apk" → worker-apk
        └── Boshqa → queue="file" → worker-file
                │
                ▼
        [Docker konteyneri ishga tushadi]
                │
                ├── Artefakt tahlil qilinadi (analyzer_registry[type])
                │
                ├── Tahdid razvedkasi so'raladi:
                │   VirusTotal + URLhaus + ThreatFox + OTX
                │
                └── Natija: { threat_level, ioc_indicators, network_egress,
                              permissions, behavior_summary }
```

### 3.3 Celery orqali Tarqatilgan Skanerlash

Backend Celery Beat scheduler orqali 5 ta proaktiv skaner ishlatadi:

```
Celery Beat (Asia/Tashkent vaqti)
        │
        ├── [har 15 daqiqa] → phishing_scanner.run_phishing_scan()
        │     └── Fishing URL feedlaridan yangi tahdidlarni yuklab oladi
        │         va discovered_domains jadvaliga yozadi
        │
        ├── [har 30 daqiqa] → domain_scanner.run_domain_scan()
        │     └── Kuzatilayotgan brendlar domenlarining
        │         typosquatting variantlarini generatsiya va tekshiradi
        │
        ├── [har 1 soat] → social_scanner.run_social_scan()
        │     └── Ijtimoiy tarmoqlardagi SafeTalk va SQB nomini
        │         noto'g'ri ishlatishlarni aniqlaydi
        │
        ├── [har 2 soat] → app_store_scanner.run_app_store_scan()
        │     └── Google Play'da SafeTalk nomi ostida soxta
        │         ilovalarni qidiradi
        │
        └── [har 3 soat] → paste_scanner.run_paste_scan()
              └── Pastebin va shunga o'xshash saytlarda
                  ma'lumot oqishlarini tekshiradi
```

---

## 4. Ma'lumotlar Oqimi va Tarqatilgan Qayta Ishlash

### 4.1 End-to-End Ma'lumotlar Oqimi

```
Foydalanuvchi telefoni
        │  SMS/Telegram
        ▼
[SafeTalk Mobile App]
        │  ONNX ML tahlil → natija + skor
        │  Room DB ga saqlanadi
        │  Foydalanuvchiga ogohlantiriladi
        │
        │  (background)
        ▼  POST /api/v1/threats/bulk (X-Device-Id)
[Backend API Server]
        │
        ├── Rate limiting (Redis)
        ├── Autentifikatsiya tekshiruvi
        ├── Tahdidni saqlash (PostgreSQL)
        └── Avtomatik teglash
                │
                ├── (admin talabiga ko'ra)
                ▼
        [Gemini / Claude AI]
                │  Chuqur tahlil + IOC + tavsiyalar
                ▼
        [PostgreSQL: ai_analyses]
                │
                │  (URL/fayl aniqlansa)
                ▼
        [Sandbox Service]
                │  Docker izolyatsiya
                │  VirusTotal + URLhaus + ThreatFox + OTX
                ▼
        [Natijalar PostgreSQL ga]
                │
                ▼
[Web Admin Panel] ← React Query bilan real vaqt yangilash
        │
        └── Admin: monitoring, tasdiqlash, PDF hisobot, auditlash
```

### 4.2 Xavf Baholash Formulasi

```
Yakuniy xavf skori = (0.4 × Qoidaviy signal skori) + (0.6 × ML ehtimolligi × 100)

Cheklovlar:
  - PatternEngine qattiq qoidalari FLOOR sifatida qo'llaniladi
    (masalan: karta_so'rovi → minimum 90 ball)
  - ML modeli: if P(DANGEROUS) ≥ 0.60 → majburiy DANGEROUS
  - Yakuniy ball 0–100 oralig'ida
```

---

## 5. O'rnatish va Ishga Tushirish

### 5.1 Talablar

| Vosita | Minimal versiya |
|---|---|
| Docker | 24.x |
| Docker Compose | 2.x |
| Node.js | 20.x (veb panel uchun) |
| Git | Istalgan |

Mahalliy ishlab chiqish uchun qo'shimcha:
- Python 3.12+ (backend to'g'ridan-to'g'ri ishga tushirish uchun)
- Android Studio (mobil ilova uchun)

---

### 5.2 Backend va Infratuzilmani O'rnatish

**1-qadam: Repozitoriyani klonlash**

```bash
git clone <repo-url> SafeTalk
cd SafeTalk
```

**2-qadam: Backend muhit o'zgaruvchilarini sozlash**

```bash
cd backend
cp .env.example .env
```

`.env` faylini muharrir bilan oching va quyidagi qiymatlarni o'zgartiring:

```env
# Ma'lumotlar bazasi
DATABASE_URL=postgresql+asyncpg://safetalk:safetalk@localhost:5432/safetalk_drp

# Xavfsizlik (MAJBURIY o'zgartiring)
JWT_SECRET=kamida_32_belgidan_iborat_kuchli_kalit_kiriting
INGEST_API_KEY=mobil_ilova_uchun_maxfiy_kalit

# Boshlang'ich admin hisobi
INITIAL_ADMIN_EMAIL=admin@sqb.uz
INITIAL_ADMIN_PASSWORD=kuchli_parol_kiriting

# Sun'iy intellekt provayderi
AI_PROVIDER=gemini          # yoki: claude
GEMINI_API_KEY=AIza...      # Google AI Studio dan olinadi
ANTHROPIC_API_KEY=sk-ant-... # Claude uchun (ixtiyoriy)

# Redis (Docker ichida avtomatik)
REDIS_URL=redis://localhost:6379/0

# MinIO ob'ekt ombori (Docker ichida avtomatik)
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=safetalk
MINIO_SECRET_KEY=safetalk123
MINIO_BUCKET=screenshots

# SMTP (PDF hisobot yuborish uchun, ixtiyoriy)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@sqb.uz
SMTP_PASSWORD=...
CB_EMAIL=markazibank@cbu.uz
```

**3-qadam: Docker orqali to'liq stackni ishga tushirish**

```bash
# Backend papkasida turib:
docker compose build
docker compose up -d
```

Bu buyruq quyidagi xizmatlarni avtomatik ishga tushiradi:

| Xizmat | Port | Holat |
|---|---|---|
| FastAPI API | `http://localhost:8000` | Asosiy backend |
| PostgreSQL 16 | `localhost:5433` | Ma'lumotlar bazasi |
| Redis 7 | `localhost:6379` | Kesh va broker |
| MinIO | `http://localhost:9000` (API), `http://localhost:9001` (Panel) | Ob'ekt ombori |
| Celery Worker | — | Fon skanerlar |
| Celery Beat | — | Jadvalchi |

**4-qadam: API ishlashini tekshirish**

```bash
# Swagger UI
curl http://localhost:8000/docs

# Sog'lom holat tekshiruvi
curl http://localhost:8000/api/v1/health
```

**5-qadam: Dastlabki admin hisobiga kirish**

`http://localhost:8000/docs` da `POST /api/v1/auth/login` endpointiga:

```json
{
  "email": "admin@sqb.uz",
  "password": "kuchli_parol_kiriting"
}
```

---

### 5.3 Sandbox Xizmatini O'rnatish

```bash
cd ../sandbox-service
cp .env.example .env
```

`.env` faylini sozlang:

```env
DATABASE_URL=sqlite:///./sandbox.db    # ishlab chiqish uchun
DOCKER_ENABLED=true                    # Docker tahlili uchun
VIRUSTOTAL_API_KEY=...                 # VirusTotal API kaliti
THREATFOX_API_KEY=...                  # ThreatFox API kaliti
OTX_API_KEY=...                        # AlienVault OTX API kaliti
SANDBOX_TIMEOUT_SECONDS=300
MAX_FILE_SIZE_MB=100
```

```bash
docker compose build
docker compose up -d
```

Sandbox API: `http://localhost:8080/docs`

---

### 5.4 Veb Administrator Panelini O'rnatish

```bash
cd ../web-application
npm install
```

`.env` faylini yarating:

```env
VITE_API_URL=/api/v1
```

**Ishlab chiqish rejimida ishga tushirish:**

```bash
npm run dev
# Panel: http://localhost:5173
```

**Ishlab chiqarish uchun qurilish:**

```bash
npm run build
# dist/ papkasidagi fayllarni Nginx yoki CDN ga joylashtiring
```

> **Eslatma:** `vite.config.ts` da development proxy sozlangan: `/api` → `http://localhost:8000`. Ishlab chiqarish muhitida Nginx reverse proxy yoki CORS sozlamasini to'g'rilang.

---

### 5.5 Mobil Ilovani O'rnatish

**Android Studio da:**

1. `mobile-app/` papkasini Android Studio da oching
2. `app/build.gradle.kts` da backend URL ni sozlang:

```kotlin
buildConfigField("String", "SAFETALK_BACKEND_URL", "\"https://your-backend.com\"")
buildConfigField("String", "SAFETALK_INGEST_API_KEY", "\"your-ingest-api-key\"")
```

3. `Sync Project with Gradle Files` ni bosing
4. Qurilmaga yoki emulatorda ishga tushiring

**ML modeli fayllari** (`app/src/main/assets/ml/` da bo'lishi kerak):
- `v10_model.onnx`
- `v10_metadata.json`
- `v10_tfidf_vocabulary.json`
- `v10_tfidf_idf.json`

---

### 5.6 To'liq Tizimni Tekshirish

Barcha komponentlar ishga tushgandan keyin:

```bash
# 1. Backend sog'lig'ini tekshirish
curl http://localhost:8000/api/v1/health

# 2. Sandbox sog'lig'ini tekshirish
curl http://localhost:8080/api/v1/health

# 3. Test tahdid yuborish (mobil ilovani simulyatsiya qilish)
curl -X POST http://localhost:8000/api/v1/threats/bulk \
  -H "Content-Type: application/json" \
  -H "X-Device-Id: test-device-001" \
  -d '{
    "items": [{
      "mobile_id": "test-001",
      "source": "sms",
      "message": "Siz 50,000,000 so'\''m yutuq qozondinggiz! Havolaga kiring: bit.ly/win-prize",
      "risk_score": 85,
      "label": "DANGEROUS",
      "reasons": ["Yutuq va havola kombinatsiyasi"],
      "sender_name": "+998901234567"
    }],
    "app_version": "1.0.0"
  }'

# 4. Veb panelni tekshirish
# http://localhost:5173 da brauzerda oching
```

---

### 5.7 Ishlab Chiqarish Muhitiga O'tkazish

**Muhim sozlamalar:**

```env
# Ishlab chiqarish uchun majburiy
JWT_SECRET=<256 bitli tasodifiy satr>
INGEST_API_KEY=<kuchli tasodifiy kalit>
INITIAL_ADMIN_PASSWORD=<eng kuchli parol>

# CORS ni cheklang
CORS_ORIGINS=["https://admin.sqb.uz"]

# SSL/TLS yoqing
# Nginx reverse proxy orqali
```

**Docker Compose override (ishlab chiqarish uchun):**

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

---

## 6. Samaradorlik, Xavfsizlik va Arxitektura Afzalliklari

### 6.1 Tahlil Aniqligi

**Gibrid tahlil modeli** — SafeTalk DRP ikki qatlamli tahlilni birlashtiradi:

| Qatlam | Texnologiya | Aniqlik | Tezlik |
|---|---|---|---|
| Qoidaviy | PatternEngine (Kotlin) | Yuqori (ishonchli naqshlar uchun) | < 0.1ms |
| ML (qurilma) | ONNX Logistic Regression V10 | ~93% F1 (test to'plamida) | ~0.18ms |
| AI (bulut) | Google Gemini Flash | Eng yuqori (kontekstli) | ~2-5 saniya |

**Kuchli tomonlar:**
- Qurilmadagi ML to'liq oflayn ishlaydi — internet aloqasiz ham tahdid aniqlanadi
- RiskFusion (0.4 × qoidalar + 0.6 × ML) yolg'on ijobiy natijalarni kamaytiradi
- PatternEngine "qattiq chegara" qoidalari eng xavfli naqshlarni (karta so'rovi, OTP fishing) 90+ ball bilan belgilaydi
- HumanReasons o'zbek tilida tushunarli izoh beradi — foydalanuvchi nima uchun xavfli ekanini tushunadi

**ML modeli o'quv ma'lumotlari:**
- `sms_spam_collection` (inglizcha spam SMS)
- `spam.csv` (umumiy spam)
- `telegram_spam_cleaned` (Telegram spam)
- `sms_uz.csv` (o'zbek tilidagi SMS spam)
- Birlashtirilgan dataset + TF-IDF (9,000 n-gramm, 1-2 gram)
- Model hajmi: ~73 KB ONNX + 341 KB vektorizator

### 6.2 Xavfsizlik Afzalliklari

**Ko'p qatlamli xavfsizlik modeli:**

```
┌─────────────────────────────────────────────────────┐
│  Transport xavfsizligi                              │
│  ├── HTTPS (TLS 1.3) barcha API so'rovlari uchun   │
│  └── JWT (HS256) + refresh token rotatsiyasi        │
├─────────────────────────────────────────────────────┤
│  Kirish nazorati (RBAC)                             │
│  ├── SUPER_ADMIN — to'liq kirish                   │
│  ├── ANALYST — tahdidlar + AI tahlili              │
│  └── VIEWER — faqat o'qish                         │
├─────────────────────────────────────────────────────┤
│  Tezlik cheklovi                                    │
│  ├── Global: 300 so'rov/daqiqa IP ga               │
│  └── Ingest: 120 so'rov/daqiqa qurilmaga           │
├─────────────────────────────────────────────────────┤
│  Ma'lumot izolyatsiyasi                             │
│  ├── To'liq xabar DB da saqlanmaydi (truncated)    │
│  ├── Skrinshotlar MinIO da, DB da faqat kalit       │
│  └── Qurilma hash — haqiqiy identifikator yo'q     │
├─────────────────────────────────────────────────────┤
│  Sandbox izolyatsiyasi                              │
│  ├── Zararli fayllar Docker konteynerlarda tahlil   │
│  └── Network egress monitoring                      │
├─────────────────────────────────────────────────────┤
│  Audit va kuzatuv                                   │
│  ├── Barcha ma'mur harakatlari loglanadi            │
│  └── audit_logs jadvali (immutable log)             │
└─────────────────────────────────────────────────────┘
```

**Ma'lumotlarni himoya qilish:**
- Foydalanuvchi xabarlari to'liq DB da saqlanmaydi (`message_truncated`) — maxfiylikni ta'minlaydi
- `device_hash` qurilmani anonim tarzda identifikatsiya qiladi
- Parollar bcrypt bilan xeshlanadi

### 6.3 Arxitektura Afzalliklari

**Nima uchun bu arxitektura to'g'ri tanlov?**

**1. Qurilmadagi ML → Kam kechikish va offline ishlash**
- Foydalanuvchi xabari kelishi bilan darhol (0.18ms) tahlil boshlanadi
- Internet uzilganda ham himoya davom etadi
- Maxfiy ma'lumotlar qurilmadan chiqmasligi mumkin

**2. Tarqatilgan Celery arxitekturasi → Kengaytirilishi**
- Har bir skaner turi mustaqil Celery navbatida ishlaydi
- `worker-url` (8 parallel), `worker-apk` (2 parallel), `worker-file` (4 parallel)
- Yuk ko'paysa, workers soni oshiriladi — asosiy API ta'sirlanmaydi
- Backend skanerlar (domain, phishing, social) ham alohida Celery navbatlarida

**3. Ko'p provayder AI → Moslashuvchanlik**
- `AI_PROVIDER=gemini` yoki `AI_PROVIDER=claude` — istalgan vaqt o'zgartirish mumkin
- Bir provayderda muammo bo'lsa, fallback mavjud

**4. Sandbox izolyatsiyasi → Kiberxavfsizlik**
- Zararli APK yoki EXE fayllar hech qachon host tizimida ishlamaydi
- Docker konteyneri tahlildan keyin yo'q qilinadi
- Network egress monitoring — zararli fayl internet bilan muloqotini kuzatadi

**5. Mikroxizmatlar → Mustaqil deployment**
- Backend, Sandbox va Web bir-biridan mustaqil deploy qilinadi
- Sandbox ishlamasa ham Backend ishlaydi
- Versiyalarni mustaqil yangilash mumkin

**6. Proaktiv skanerlash → Oldindan aniqlash**
- 5 ta Celery skaneri nafaqat mobil ilovadan kelgan tahdidlarni qayta ishlaydi, balki internetdagi yangi tahdidlarni ham topadi
- Fishing URL lari ma'lumotlar bazasiga tushishidan oldin aniqlash mumkin

**7. Hisobot generatsiyasi → Tartibga soluvchi muvofiqlik**
- Markaziy bank uchun professional PDF hisobotlar avtomatik generatsiya qilinadi
- `ReportLab` orqali strukturalangan, audit-ready hujjatlar

---

## 7. Ma'lumotlar Oqimining Vizual Ko'rinishi

Quyidagi Mermaid.js diagrammasi foydalanuvchi interfeysi (veb yoki mobil) dan boshlab DRP backend orqali Sandbox tahlil xizmatigacha bo'lgan to'liq ma'lumotlar oqimini ko'rsatadi.

```mermaid
flowchart TD
    subgraph USER["Foydalanuvchi Qatlami"]
        SMS["📱 SMS / Telegram xabari"]
        APP["SafeTalk Android Ilova"]
    end

    subgraph MOBILE_ML["Qurilmadagi ML Qatlam (< 1ms)"]
        PREPROC["TextPreprocessor\n(matnni standartlashtirish)"]
        TFIDF["TF-IDF Vectorizer V10\n(9,000 n-gramm)"]
        ONNX["ONNX Model\n(Logistic Regression)"]
        PATTERN["PatternEngine\n(kombinatsion qoidalar)"]
        FUSION["RiskFusion\n0.4×qoidalar + 0.6×ML"]
        REASONS["HumanReasons\n(O'zbek tili izohi)"]
        RESULT["Natija: SAFE/SUSPICIOUS/DANGEROUS\n+ skor 0-100"]
    end

    subgraph SYNC["Sinxronizatsiya"]
        SYNCMGR["SyncManager\n(batch to'plash)"]
    end

    subgraph BACKEND["Backend DRP (FastAPI)"]
        RATELIMIT["Rate Limiter\n(Redis: 120/daq)"]
        INGEST["POST /threats/bulk\n(ingest.py)"]
        THREATDB["PostgreSQL\nthreats jadvali"]
        AUTOTAG["AutoTagging Service\n(teglash)"]

        subgraph SCANNERS["Celery Skanerlar (Fon)"]
            BEAT["Celery Beat\n(jadvalchi)"]
            DOMAIN["domain_scanner\n(har 30 daqiqa)"]
            PHISH["phishing_scanner\n(har 15 daqiqa)"]
            SOCIAL["social_scanner\n(har 1 soat)"]
            APPSTORE["app_store_scanner\n(har 2 soat)"]
            PASTE["paste_scanner\n(har 3 soat)"]
        end

        AI_SVC["AI Service\n(ai_service.py)"]
        AUDIT["Audit Log\n(audit_service.py)"]
    end

    subgraph AI["Sun'iy Intellekt"]
        GEMINI["Google Gemini\nFlash (REST)"]
        CLAUDE["Anthropic Claude\n(fallback)"]
    end

    subgraph SANDBOX["Sandbox Xizmati (FastAPI :8080)"]
        JOBSVC["Job Service\n(job_service.py)"]
        URL_W["worker-url\n(8 parallel)"]
        APK_W["worker-apk\n(2 parallel)"]
        FILE_W["worker-file\n(4 parallel)"]
        DOCKER["Docker Konteyner\n(izolyatsiya)"]

        subgraph INTEL["Tahdid Razvedkasi"]
            VT["VirusTotal API"]
            URLHAUS["URLhaus"]
            THREATFOX["ThreatFox"]
            OTX["AlienVault OTX"]
        end

        SANDBOX_DB["Sandbox PostgreSQL\n(natijalar)"]
    end

    subgraph WEB["Veb Administrator Paneli (React :5173)"]
        DASHBOARD["Dashboard\n(KPI, grafik, trendlar)"]
        THREATS_PAGE["Tahdidlar ro'yxati\n(filtrlash, teglash)"]
        AI_PANEL["AI Tahlil Paneli\n(IOC, tavsiyalar)"]
        REPORT["PDF Hisobot\n(Markaziy bank uchun)"]
        AUDITLOG["Audit Logi\n(harakatlar tarixi)"]
    end

    %% Ma'lumotlar oqimi
    SMS --> APP
    APP --> PREPROC
    PREPROC --> TFIDF
    TFIDF --> ONNX
    ONNX --> PATTERN
    PATTERN --> FUSION
    FUSION --> REASONS
    REASONS --> RESULT
    RESULT --> APP

    APP --> SYNCMGR
    SYNCMGR -->|"POST /api/v1/threats/bulk\nX-Device-Id"| RATELIMIT
    RATELIMIT --> INGEST
    INGEST --> THREATDB
    INGEST --> AUTOTAG
    AUTOTAG --> THREATDB

    BEAT --> DOMAIN
    BEAT --> PHISH
    BEAT --> SOCIAL
    BEAT --> APPSTORE
    BEAT --> PASTE
    DOMAIN & PHISH & SOCIAL & APPSTORE & PASTE --> THREATDB

    THREATDB -->|"Tahlil so'rovi"| AI_SVC
    AI_SVC -->|"AI_PROVIDER=gemini"| GEMINI
    AI_SVC -->|"fallback"| CLAUDE
    GEMINI & CLAUDE -->|"IOC + tavsiyalar"| AI_SVC
    AI_SVC --> THREATDB
    AI_SVC --> AUDIT

    THREATDB -->|"URL/fayl aniqlansa"| JOBSVC
    JOBSVC --> URL_W
    JOBSVC --> APK_W
    JOBSVC --> FILE_W
    URL_W & APK_W & FILE_W --> DOCKER
    DOCKER --> VT & URLHAUS & THREATFOX & OTX
    VT & URLHAUS & THREATFOX & OTX --> SANDBOX_DB

    THREATDB -->|"React Query"| DASHBOARD
    THREATDB -->|"React Query"| THREATS_PAGE
    AI_SVC -->|"Natija"| AI_PANEL
    THREATDB -->|"Hisobot"| REPORT
    AUDIT -->|"Logi"| AUDITLOG

    %% Uslublar
    classDef mobileNode fill:#4CAF50,color:#fff,stroke:#388E3C
    classDef backendNode fill:#2196F3,color:#fff,stroke:#1565C0
    classDef sandboxNode fill:#FF9800,color:#fff,stroke:#E65100
    classDef webNode fill:#9C27B0,color:#fff,stroke:#6A1B9A
    classDef aiNode fill:#F44336,color:#fff,stroke:#B71C1C
    classDef dbNode fill:#607D8B,color:#fff,stroke:#37474F

    class APP,PREPROC,TFIDF,ONNX,PATTERN,FUSION,REASONS,RESULT mobileNode
    class RATELIMIT,INGEST,AUTOTAG,AI_SVC,AUDIT,BEAT,DOMAIN,PHISH,SOCIAL,APPSTORE,PASTE backendNode
    class JOBSVC,URL_W,APK_W,FILE_W,DOCKER,VT,URLHAUS,THREATFOX,OTX sandboxNode
    class DASHBOARD,THREATS_PAGE,AI_PANEL,REPORT,AUDITLOG webNode
    class GEMINI,CLAUDE aiNode
    class THREATDB,SANDBOX_DB dbNode
```

---

## Qo'shimcha Ma'lumot

### Muhit O'zgaruvchilari Jadvali (Backend)

| O'zgaruvchi | Majburiy | Tavif |
|---|---|---|
| `DATABASE_URL` | Ha | PostgreSQL async ulanish URL |
| `JWT_SECRET` | Ha | JWT imzolash kaliti (min 32 belgi) |
| `INGEST_API_KEY` | Tavsiya | Mobil ilovadan ingest uchun API kalit |
| `INITIAL_ADMIN_EMAIL` | Ha | Dastlabki admin emaili |
| `INITIAL_ADMIN_PASSWORD` | Ha | Dastlabki admin paroli |
| `AI_PROVIDER` | Ha | `gemini` yoki `claude` |
| `GEMINI_API_KEY` | Ha* | Google AI Studio dan kaliti |
| `ANTHROPIC_API_KEY` | Ha* | Anthropic kaliti (claude uchun) |
| `REDIS_URL` | Ha | Redis ulanish URL |
| `MINIO_ENDPOINT` | Ha | MinIO server manzili |
| `MINIO_ACCESS_KEY` | Ha | MinIO kirish kaliti |
| `MINIO_SECRET_KEY` | Ha | MinIO maxfiy kaliti |
| `SMTP_HOST` | Yo'q | Elektron pochta serveri (hisobot uchun) |
| `CB_EMAIL` | Yo'q | Markaziy bank elektron pochtasi |

> *`GEMINI_API_KEY` yoki `ANTHROPIC_API_KEY` dan biri majburiy (`AI_PROVIDER` sozlamasiga qarab)

### Muammo va Yechimlar

| Muammo | Sabab | Yechim |
|---|---|---|
| `Connection refused :8000` | Backend ishlamayapti | `docker compose ps` va `docker compose logs api` tekshiring |
| `401 Unauthorized` | JWT eskirgan yoki noto'g'ri | Login qayta bajaring yoki `JWT_SECRET` ni tekshiring |
| `429 Too Many Requests` | Tezlik cheklovi ishga tushdi | 1 daqiqa kuting yoki `RATE_LIMIT_*` sozlamalarini oshiring |
| Sandbox Docker xatosi | Docker daemon ishlamayapti | `docker info` tekshiring, `DOCKER_ENABLED=false` qo'ying |
| ML modeli topilmaydi | Assets papkasida model yo'q | `assets/ml/v10_model.onnx` faylini tekshiring |

---

*Hujjat SafeTalk DRP kodi tahlili asosida avtomatik yaratildi. Versiya: 1.0 | Sana: 2026-05-03*
