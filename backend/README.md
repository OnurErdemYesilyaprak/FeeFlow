# FeeFlow Backend

Express.js API katmani.

## Kurulum

```bash
copy .env.example .env
npm install
npm run dev
```

`JWT_SECRET` alanini canli ortamda mutlaka guclu bir degerle degistirin.

## Hatirlatmalar

`src/jobs/reminderJob.js` her gun 09:00'da calisir. SMTP bilgileri `.env` icinde yoksa hatirlatmalar `skipped` olarak kaydedilir; boylece gelistirme ortaminda e-posta sunucusu olmadan da akış test edilebilir.
