# Tasdiq

منصة SaaS لتأكيد طلبيات الدفع عند الاستلام (COD) للتجار الإلكترونيين في الجزائر.

## المرحلة 1 (هذا الإصدار)

- تسجيل التجار والدخول، أدوار: مالك، مؤكِّد، Admin المنصة.
- استقبال الطلبيات: نموذج طلب عام لكل منتج (`/f/<slug>?p=<id>`)، Webhook WooCommerce وShopify موقّعة (HMAC)، وطلبيات يدوية.
- لوحة التأكيد: "الطلبية التالية" تلقائياً، اتصال وواتساب بضغطة، ما ردّش / مؤجلة / مؤكدة / ملغاة، سجل لكل طلبية.
- كشف الخطر: قائمة سوداء مشتركة بين التجار (الهاتف مخزّن كـ hash فقط) + تاريخ الزبون.
- الفريق: زيادة مؤكّدين وإحصائيات 7 أيام.
- الاشتراكات: 4 باقات، حدود الطلبيات والمؤكّدين والمتاجر، دفع يدوي BaridiMob/CCP يوافق عليه الـ Admin، وChargily Pay جاهز (يتفعّل بوضع `CHARGILY_SECRET_KEY`).
- لوحة Admin: الدفعات في الانتظار، التجار، المداخيل.

## التشغيل محلياً

```bash
cp .env.example .env        # عدّل القيم
npm install
npx prisma migrate dev
npm run db:seed             # admin@tasdiq.local / admin12345 و demo@tasdiq.local / demo12345
npm run dev
```

## الاختبارات

```bash
npm test          # منطق الهاتف، الولايات، الباقات، الخطر، الـ webhooks، التوقيعات
npm run typecheck
```

## النشر (VPS + Docker)

```bash
cp .env.example .env   # AUTH_SECRET و PHONE_PEPPER عشوائيين، APP_URL = النطاق
docker compose up -d --build
docker compose exec app node node_modules/prisma/build/index.js db seed   # أو أنشئ الـ admin يدوياً
```

ضع Caddy أو Coolify قدّام البورت 3000 باش يكون HTTPS. لا تبدّل `PHONE_PEPPER` بعد الإطلاق.

## المراحل القادمة

- المرحلة 2: الربط مع Yalidine وZR Express وEcoTrack (إرسال الطرود وتتبعها والمرتجعات تلقائياً).
- المرحلة 3: رسائل واتساب تلقائية، تقارير الربح، الفرنسية.
