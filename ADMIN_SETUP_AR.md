# إعداد لوحة إدارة إعلانات المُدير

## البنية الأمنية
اللوحة تعمل داخل Google Apps Script HTML Service. المتصفح لا يتصل بـ GitHub مباشرة ولا يستلم GitHub Personal Access Token. رمز GitHub محفوظ في **Script Properties** على الخادم، واللوحة تستخدم جلسة مؤقتة بعد التحقق من كلمة مرور الإدارة.

## إنشاء مشروع Apps Script
1. افتح https://script.google.com وأنشئ مشروعاً جديداً باسم `Al-Mudir Announcements Admin`.
2. أنشئ ملف Script باسم `Code.gs` والصق محتوى `admin-backend/Code.gs`.
3. أنشئ ملف HTML باسم `Index` والصق `admin-backend/Index.html`.
4. أنشئ ملف HTML باسم `Styles` والصق `admin-backend/Styles.html`.
5. أنشئ ملف HTML باسم `Client` والصق `admin-backend/Client.html`.

## إعداد الأسرار
من إعدادات المشروع **Project Settings → Script Properties** أضف:
- `GITHUB_TOKEN`: Fine-grained Personal Access Token مخصص لمستودع `AlMudir-Releases` فقط، بصلاحية **Contents: Read and write**، ومدة انتهاء قصيرة.
- `ADMIN_PASSWORD`: كلمة مرور طويلة وفريدة للوحة، لا تقل عن 20 حرفاً، ولا تستخدم كلمة مرور حساب GitHub أو بريدك.

لا تضع هذين السرّين في ملفات المشروع أو GitHub. لا تشارك رابط لوحة الإدارة مع غير المصرح لهم، وغيّر كلمة المرور أو ألغِ رمز GitHub عند الاشتباه بتسربه.

## النشر
1. اضغط **Deploy → New deployment**.
2. اختر النوع **Web app**.
3. اجعل **Execute as: Me**.
4. اختر نطاق الوصول المناسب. إذا اخترت الوصول لأي شخص، فحماية لوحة الإدارة تعتمد على كلمة المرور القوية وحد محاولات الدخول. إن كان حسابك يسمح بتقييد الوصول لحسابك أو نطاقك فاختر التقييد.
5. اضغط Deploy، وافق على الصلاحيات، ثم افتح رابط Web app الناتج.

## الوظائف
- إنشاء الإعلانات وتعديلها وإيقافها وإعادة نشرها.
- رفع PNG/JPG/WEBP حتى 5 MB، وGIF حتى 5 MB، وMP4 حتى 15 MB.
- حفظ ملف `announcements.json` ووسائطه في مستودع الإصدارات.
- الحفاظ على `schema: 1` و`imageUrl` للإعلانات القديمة.
- لا تحذف الإعلانات من السجل؛ إيقافها يحافظ على تاريخها.

## ملاحظة مهمة
تفعيل هذه اللوحة يتطلب إنشاء مشروع Apps Script وإضافة الأسرار ونشر Web App مرة واحدة يدوياً من حسابك. لم أنشئ أو أنشر مشروعاً داخل حساب Google نيابة عنك. دعم GIF والفيديو في برنامج Windows يحتاج أيضاً دمج وبناء إصدار WPF الجديد؛ الإصدارات القديمة لا تعرض هذه الوسائط الجديدة.