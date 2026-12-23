# إدارة إعلانات المُدير — فريق همسة

يقرأ التطبيق الإعلانات من ملف `announcements.json` في هذا المستودع. التطبيق لا يحمل أي صلاحية نشر داخله؛ النشر والتعديل متاحان فقط عبر لوحة الإدارة أو للحسابات التي تملك صلاحية الكتابة على المستودع.

## نشر إعلان نصي

تضيف لوحة الإدارة الإعلان تلقائياً. البنية الأساسية المتوافقة مع التطبيق:

```json
{
  "id": "announcement-unique-id",
  "title": "عنوان الإعلان",
  "message": "نص الإعلان، ويمكن أن يحتوي على أكثر من سطر.",
  "imageUrl": "",
  "publishedAt": "2026-12-23",
  "isActive": true
}
```

- اجعل قيمة `id` فريدة لكل إعلان.
- غيّر `isActive` إلى `false` لإيقاف الإعلان دون حذف تاريخه.
- حدّث `updatedAt` في أعلى الملف عند كل نشر.
- الحد الأعلى 100 إعلان.

## الصور وGIF والفيديو

ارفع الوسائط داخل مجلد `announcements/`، واجعل رابطها من النطاق الخام لهذا المستودع فقط.

الحقول الجديدة الاختيارية:
- `mediaUrl`: رابط ملف الوسائط.
- `mediaType`: إحدى القيم `image` أو `gif` أو `video`.
- `imageUrl`: يبقى مدعوماً للتوافق مع الإعلانات القديمة، ويستخدم للصور الثابتة القديمة.

مثال GIF:
```json
{
  "id": "announcement-gif-01",
  "title": "عرض متحرك",
  "message": "تفاصيل الإعلان هنا.",
  "mediaUrl": "https://raw.githubusercontent.com/Abdulbasit-a/AlMudir-Releases/main/announcements/example.gif",
  "mediaType": "gif",
  "imageUrl": "",
  "publishedAt": "2026-12-23",
  "isActive": true
}
```

مثال فيديو:
```json
{
  "id": "announcement-video-01",
  "title": "شرح الميزة",
  "message": "اضغط تشغيل لمشاهدة الفيديو.",
  "mediaUrl": "https://raw.githubusercontent.com/Abdulbasit-a/AlMudir-Releases/main/announcements/example.mp4",
  "mediaType": "video",
  "imageUrl": "",
  "publishedAt": "2026-12-23",
  "isActive": true
}
```

حدود لوحة الإدارة:
- PNG / JPG / JPEG / WEBP: حتى 5 MB.
- GIF متحرك: حتى 5 MB.
- MP4: حتى 15 MB، ويفضل ترميزه H.264 مع صوت AAC.

عرض GIF والفيديو يتطلب إصدار تطبيق المُدير الذي يتضمن دعم الوسائط المتحركة والفيديو. الإصدارات الأقدم تتجاهل الحقول الجديدة وتواصل عرض الإعلانات النصية والصور الثابتة المدعومة سابقاً.

## الصلاحيات

لا تضع رموز وصول أو كلمات مرور داخل ملف الإعلانات أو التطبيق. لوحة الإدارة تستخدم رمز GitHub محدود الصلاحيات عند تشغيلها؛ راجع `ADMIN_SETUP_AR.md` لإعداد مشروع Apps Script ونشر لوحة الإدارة.
