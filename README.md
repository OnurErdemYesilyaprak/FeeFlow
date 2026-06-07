# FeeFlow

FeeFlow, Spotify, Netflix, Amazon Prime, Disney Plus ve YouTube Premium gibi duzenli odeme gerektiren abonelikleri takip etmek icin hazirlanan Express.js + React + MySQL projesidir.

## Klasor Yapisi

```txt
FeeFlow/
  backend/      Express.js API, JWT auth, MySQL baglantisi, reminder job
  frontend/     React + Vite abonelik paneli
  database/     MySQL schema ve baslangic provider verileri
```

## Veritabani

MySQL icinde tabloları olusturmak icin:

```bash
mysql -u root -p < database/schema.sql
```

XAMPP/phpMyAdmin kullaniyorsaniz `database/schema.sql` dosyasini phpMyAdmin uzerinden **Import / Ice Aktar** sekmesiyle yukleyebilirsiniz.

Eger veritabanini daha once olusturduysaniz ve bu son dashboard/plan/ayar ozelliklerini eklemek istiyorsaniz sadece su dosyayi bir kere import edin:

```txt
database/migrations/001_add_dashboard_plans_settings.sql
```

Google OAuth girisi icin ayrica su migration dosyasini da bir kere import edin:

```txt
database/migrations/002_add_google_oauth_to_users.sql
```

Veritabani tasarimi dersi icin DCL, TCL, View, Aggregate Functions, Trigger ve Stored Procedure ornekleri su migration dosyasindadir:

```txt
database/migrations/003_database_course_features.sql
```

Bu dosyayi da phpMyAdmin uzerinden bir kere import edin. Import sirasi mevcut proje icin soyle olmali:

```txt
001_add_dashboard_plans_settings.sql
002_add_google_oauth_to_users.sql
003_database_course_features.sql
```

Sifirdan kurulum yapan biri once `database/schema.sql`, sonra sadece `database/migrations/003_database_course_features.sql` dosyasini import edebilir. Cunku `schema.sql` guncel tablo yapisini zaten icerir.

DCL komutlari icin phpMyAdmin'e root veya yetkili bir MySQL kullanicisiyle girmeniz gerekir. Yetki hatasi alirsaniz DCL bolumunu ayri calistirip kalan View/Trigger/Procedure kisimlarini yine import edebilirsiniz.

Olusan ana tablolar:

- `users`: kullanici hesaplari
- `providers`: Spotify, Netflix gibi servis sablonlari
- `provider_plans`: servislerin hazir odeme planlari
- `subscriptions`: kullanicinin takip ettigi abonelikler
- `payments`: odendi olarak isaretlenen odeme gecmisi
- `reminders`: gonderilen veya atlanan hatirlatma kayitlari
- `notification_preferences`: kullanici bildirim tercihleri
- `user_settings`: ana para birimi ve bildirim ayarlari

Veritabani import islemleri her calistirmada yapilmaz. Ilk kurulumda veya yeni migration geldiginde bir kere uygulanir.

## Veritabani Dersi Konulari

Projede ders kapsamindaki veritabani konulari su sekilde kullanildi:

- **DCL:** `003_database_course_features.sql` icinde `CREATE ROLE`, `CREATE USER`, `GRANT`, `SET DEFAULT ROLE` komutlari var.
- **TCL:** `sp_mark_subscription_paid` stored procedure icinde `START TRANSACTION`, `COMMIT`, `ROLLBACK` kullaniliyor.
- **View:** `v_subscription_overview`, `v_user_spending_summary`, `v_category_spending`, `v_payment_history_stats`.
- **Aggregate Functions:** view'lar icinde `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `GROUP BY` kullaniliyor.
- **Trigger:** yeni kullanici icin otomatik ayar olusturma, abonelik fiyat kontrolu, kategori varsayilani ve odeme sonrasi reminder log kaydi var.
- **Stored Procedure:** `sp_get_user_dashboard_summary` ve `sp_mark_subscription_paid`.

Backend tarafinda odeme "odendi" isaretleme akisi once `sp_mark_subscription_paid` procedure'unu cagirir. Procedure yoksa uygulama eski transaction koduna fallback yapar.

DCL bolumundeki kullanici sifreleri demo amaclidir. Teslim veya canli ortam icin mutlaka degistirilmelidir.

## ExchangeRate-API

Doviz donusumu icin backend `.env` dosyasina ExchangeRate-API anahtari ekleyebilirsiniz:

```env
EXCHANGE_RATE_API_KEY=buraya-api-key
```

Bu alan bos kalirsa ayni para birimi hesaplari calisir, farkli para birimleri icin canli kur donusumu yapilmaz.

## Google OAuth

Google ile giris icin Google Cloud Console uzerinden OAuth Client olusturun ve backend `.env` dosyasina su alanlari ekleyin:

```env
GOOGLE_CLIENT_ID=google-client-id
GOOGLE_CLIENT_SECRET=google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
```

Google Cloud Console icinde **Authorized redirect URI** degeri su olmali:

```txt
http://localhost:5000/api/auth/google/callback
```

Bu alanlar bos kalirsa normal e-posta/sifre girisi calisir, Google girisi devreye girmez.

## Tek Porttan Calistirma

Backend, frontend build dosyalarini da servis edecek sekilde ayarlandi. Bu akista site ve API ayni porttan calisir:

```txt
http://localhost:5000
```

Ilk kurulumda paketleri yukleyin:

```bash
cd frontend
npm install
npm run build
```

```bash
cd ../backend
copy .env.example .env
npm install
npm run dev
```

Sonra tarayicida `http://localhost:5000` adresine gidin.

Frontend kodunda degisiklik yaptiginizda tekrar build alin:

```bash
cd frontend
npm run build
```

Backend calismaya devam ediyorsa sayfayi yenilemeniz yeterli olur.

## 3D Logo

Dashboard sidebar icinde `frontend/public/models/feeflow.glb` dosyasi Three.js ile render edilir.

Bu ozellik icin frontend paketleri arasinda `three`, `@react-three/fiber` ve `@react-three/drei` bulunur. Ilk kez ekledikten sonra frontend icinde tekrar kurulum ve build alin:

```bash
cd frontend
npm install
npm run build
```

## Backend

```bash
cd backend
copy .env.example .env
npm install
npm run dev
```

API ve build alinmis frontend varsayilan olarak `http://localhost:5000` adresinde calisir.

## Frontend

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Gelistirme sirasinda sadece frontend uzerinde hizli calismak isterseniz Vite `http://localhost:5173` adresinde calisir. Tek porttan kullanmak icin `npm run build` aldiktan sonra backend portu olan `http://localhost:5000` adresini kullanin.

## API Ozeti

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/google`
- `GET /api/auth/google/callback`
- `GET /api/auth/me`
- `GET /api/providers`
- `GET /api/providers/:id/plans`
- `GET /api/subscriptions`
- `GET /api/subscriptions/summary`
- `POST /api/subscriptions`
- `PUT /api/subscriptions/:id`
- `DELETE /api/subscriptions/:id`
- `POST /api/subscriptions/:id/pay`
- `GET /api/payments`
- `GET /api/settings`
- `PUT /api/settings`
- `GET /api/exchange/rates?base=TRY`
- `GET /api/integrations/gmail/subscription-scan`
- `POST /api/integrations/gmail/suggestions/:id/accept`
- `POST /api/integrations/gmail/suggestions/:id/dismiss`

## Gmail Abonelik Taramasi

Gmail tarama ozelligi kullanicinin izniyle fatura/odeme e-postalarini arar ve abonelik onerileri olusturur.

Veritabani icin phpMyAdmin uzerinden su migration dosyasini bir kere import edin:

```txt
database/migrations/005_add_gmail_subscription_scan.sql
```

Google Cloud Console'da **Gmail API** etkinlestirilmelidir. Google OAuth scope'lari:

```txt
profile
email
https://www.googleapis.com/auth/gmail.readonly
```

Yeni scope eklendigi icin kullanicinin Google ile tekrar giris yapmasi gerekir. Daha once Google ile giris yaptiysaniz cikis yapip tekrar **Google ile devam et** butonunu kullanin.

Not: Gmail `readonly` izni hassas/kisitli scope sayilabilir. Ders demosu icin kullanilabilir; canli yayin icin Google dogrulama ve gizlilik politikasi gerekebilir.

Google girisi iki asamaya ayrilmistir:

- **Google ile devam et:** sadece `profile` ve `email` ister. Genel giris icin kullanilir.
- **Gmail izni ver:** ayrica `https://www.googleapis.com/auth/gmail.readonly` ister. Sadece Gmail fatura taramasi icin kullanilir.

Bu sayede Google girisi herkese acik tutulabilir; Gmail taramasi ise kullanicinin ayrica verdigi hassas izinle calisir.
