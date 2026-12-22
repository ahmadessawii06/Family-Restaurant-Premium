<div dir="rtl">

![الصفحة الرئيسية لموقع مطعم ومطبخ العائلة](docs/images/home.webp)

# 🍗 مطعم ومطبخ العائلة

### 🌐 [افتح الموقع المباشر](https://ahmadessawii06.github.io/family-restaurant-premium/)

[![React](https://img.shields.io/badge/React-19-1A1E5A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-1A1E5A?style=for-the-badge&logo=vite&logoColor=FFD45C)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-1A1E5A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-5-D42A1A?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-D42A1A?style=for-the-badge&logo=mongodb&logoColor=white)](https://mongoosejs.com/)
[![Playwright](https://img.shields.io/badge/Playwright-1.64-D42A1A?style=for-the-badge)](https://playwright.dev/)

> **صحتين وعافية.** 🍽️

موقع عربي لتصفّح منيو المطعم وتجهيز الطلب، من الموبايل أو الكمبيوتر. فكرة التصميم سفرة العيلة: غطا طاولة مربّعات، وصحون، وسفرة حمرا بتلفّها لتختار القسم.

> ⚠️ المنيو حاليًا **بيانات ثابتة بدون قاعدة بيانات**، والطلب من الموقع **تجريبي وما بيوصل المطعم**. كود الخادم ولوحة الإدارة موجودين وجاهزين للتشغيل مع MongoDB.

| 🍗&nbsp;الأصناف | 🗂️&nbsp;الأقسام | 📱&nbsp;أصغر&nbsp;شاشة&nbsp;مفحوصة | ✅&nbsp;الاختبارات&nbsp;الناجحة |
| :---: | :---: | :---: | :---: |
| **32** | **7** | **320px** | **187** |

---

## 🎡 السفرة اللي بتلف

![العجل بيلف لفّتين عند فتح الموقع وبيوقف على أول قسم](docs/images/turning-table.webp)

أول ما يفتح الموقع، السفرة بتلف لفّتين وبتوقف على أول قسم. بعدها بتلفّها بإصبعك أو بالماوس أو بأسهم الكيبورد، وكبسة على أي صحن بتنزّلك على قسمه.

## ✨ المميزات

- 🍽️ **منيو كامل** بالأسعار والصور، مقسّم على 7 أقسام.
- 🔎 **بحث بيفهم العربي**: «بطاطه» و«بطاطا» نفس النتيجة، ومع التشكيل أو بدونه.
- 🛒 **سلة محفوظة** بتضل موجودة حتى لو سكّرت الصفحة، وبتعدّل الكميات منها مباشرة.
- 🧾 **طلب بدون حساب**: استلام من المطعم أو توصيل، مع فحص البيانات قبل الإرسال.
- 📱 **متجاوب** من أصغر موبايل لأكبر شاشة.
- ♿ **سهل الوصول**: بيشتغل بالكيبورد، وبيوقف الحركة للي مفعّل خيار تقليلها.
- 🖼️ **صور ما بتخرّب الشكل**: إذا صورة ناقصة، بيطلع مكانها بديل مرتّب.

## 🖥️ جولة بالموقع

### المنيو

![قسم الكريسبي في المنيو](docs/images/menu.webp)

### تفاصيل الصنف

![نافذة تفاصيل بروست 8 قطع](docs/images/dish.webp)

### السلة

![سلة المشتريات وفيها أربع أصناف](docs/images/cart.webp)

### إتمام الطلب

![صفحة إتمام الطلب مع تنبيه إن الطلب تجريبي](docs/images/checkout.webp)

### على الموبايل

![الرئيسية والبحث والسلة وإتمام الطلب على الموبايل](docs/images/mobile.webp)

---

## 🚀 التشغيل

**المتطلبات:** Node.js 22.12 أو أحدث، وGit.

<div dir="ltr">

```bash
git clone https://github.com/ahmadessawii06/family-restaurant-premium.git
cd family-restaurant-premium
npm ci
npm run dev:client
```

</div>

🌐 افتح **[localhost:5173](http://localhost:5173)**. ما بدك قاعدة بيانات ولا أي إعدادات.

## ✏️ تعديل المنيو

| شو بدك تعدّل | الملف |
| --- | --- |
| 🍗 الأصناف والأسعار | [`src/data/products.js`](src/data/products.js) |
| 🗂️ الأقسام | [`src/data/categories.js`](src/data/categories.js) |
| 🏷️ العروض | [`src/data/offers.js`](src/data/offers.js) |
| 🏪 فتح وإغلاق المطعم ورقم الهاتف | [`src/data/store.js`](src/data/store.js) |
| 🖼️ صور الأصناف | [`public/images/menu`](public/images/menu) |

## 🔌 التشغيل مع قاعدة البيانات

مع الخادم وMongoDB بتصير الطلبات حقيقية، وبتشتغل لوحة الإدارة على <code dir="ltr">/admin</code>:

- 📦 إدارة الأصناف والأقسام والعروض والصور.
- 🔔 متابعة الطلبات مع إشعارات فورية: جديد، ثم تم الاستلام، ثم تم التجهيز.
- ⚙️ فتح وإغلاق المطعم، وتفعيل التوصيل أو الاستلام.
- 📲 تثبيت لوحة الإدارة كتطبيق على iPhone وiPad.

جهّز إعدادات الخادم، وحط هالسطر في ملف <code dir="ltr">.env</code> بالمجلد الرئيسي:

<div dir="ltr">

```bash
VITE_DATA_SOURCE=api
```

</div>

📖 الخطوات الكاملة: [التشغيل والإعدادات](docs/development.md) · [النشر على Render](docs/render-authentication.md) · [رفع الصور](docs/image-uploads.md)

## 🛠️ التقنيات المستخدمة

| الجزء | التقنيات |
| --- | --- |
| 🎨 الواجهة | React 19، وReact Router 8، وVite 8، وTailwind CSS 4، وخط Cairo، وأيقونات Lucide |
| ⚙️ الخادم | Node.js، وExpress 5، وMongoose 9، وZod، وHelmet |
| 🗄️ البيانات والصور | MongoDB، وCloudinary |
| 🔔 الإشعارات | Web Push وService Worker |
| 🧪 الاختبارات | Node Test Runner، وPlaywright، وSupertest |

## 📁 هيكلية المشروع

<div dir="ltr">

```text
family-restaurant-premium/
├── src/
│   ├── data/          # Static menu
│   ├── pages/         # Customer and admin pages
│   ├── components/    # React components
│   ├── context/       # Menu, cart and admin state
│   ├── services/      # Data source, orders and API
│   ├── styles/        # Styles
│   └── utils/         # Search, offers and formatting
├── public/            # Images, icons and service worker
├── server/            # Express API and MongoDB models
├── tests/             # Unit and browser tests
├── docs/              # Documentation and screenshots
└── scripts/           # Helper scripts
```

</div>

## 🧪 الاختبارات

<div dir="ltr">

```bash
npm test
npm run test:ui
npm run build
```

</div>

اختبارات المتصفح بدها Google Chrome. وإذا فشل `npm test` لأن MongoDB ما لحق يشتغل، شغّله هيك:

<div dir="ltr">

```bash
node --test --test-concurrency=2 tests/*.test.js server/tests/*.test.js
```

</div>

---

## 👥 المشروع والمطوّرين

| | |
| --- | --- |
| 🎨 **تعديل وتطوير** | <a href="https://github.com/ahmadessawii06" dir="ltr">@ahmadessawii06</a> |
| 🌱 **المشروع الأصلي** | [jawadshahen28/family-restaurant-menu](https://github.com/jawadshahen28/family-restaurant-menu) |

عجبك المشروع؟ حط ⭐ [للريبو](https://github.com/ahmadessawii06/family-restaurant-premium)، أو [احكيلنا عن مشكلة أو فكرة](https://github.com/ahmadessawii06/family-restaurant-premium/issues).

**من عيلتنا… لعيلتكم.** ❤️

</div>
