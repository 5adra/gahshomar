# راهنمای ساخت فایل نصبی اندروید (APK) گاه‌شمار

این پروژه به صورت کامل به **Capacitor Android** و افزونه بومی **`@capacitor/local-notifications`** متصل شده است تا اعلان‌های یادآوری رویدادها، تسک‌های تکراری، تولدها و خلاصه روزانه صبحگاهی حتی زمانی که **برنامه کاملاً بسته است** و گوشی **آفلاین** است از طریق **Android AlarmManager** ارسال شوند (به همراه دکمه‌های تعویق ۵ دقیقه، ۱۵ دقیقه و ۱ ساعت در خود نوتیفیکیشن اندروید).

---

## روش ۱: ساخت خودکار APK بدون نیاز به نصب Android Studio (با GitHub Actions)

1. پروژه را در یک مخزن (Repository) گیت‌هاب آپلود / Push کنید.
2. وارد تب **Actions** در گیت‌هاب شوید و ورک‌فلو **`Build Gahshomar Android APK`** را اجرا کنید (یا با هر Push روی `main` خودکار اجرا می‌شود).
3. پس از پایان ساخت، از بخش **Artifacts** فایل **`gahshomar-android-apk`** (`app-debug.apk`) را دانلود و مستقیماً روی گوشی اندرویدی خود نصب کنید.

---

## روش ۲: ساخت APK روی کامپیوتر خودتان (با Android Studio یا خط فرمان)

پیش‌نیازها: **Node.js 20+**، **Java 21 (JDK 21)** و **Android SDK / Android Studio**.

```bash
# ۱. نصب پکیج‌ها
npm install

# ۲. بیلد نسخه وب و همگام‌سازی خودکار با پروژه بومی اندروید
npm run android:sync

# ۳. ساخت فایل APK (حالت Debug آماده نصب روی گوشی)
cd android
./gradlew assembleDebug
```

فایل نصبی در مسیر زیر ساخته می‌شود:
`android/app/build/outputs/apk/debug/app-debug.apk`

برای باز کردن مستقیم پروژه در Android Studio (مثلاً جهت ساخت نسخه امضاشده Release برای انتشار):
```bash
npm run android:open
```

---

## مجوزهای بومی تنظیم‌شده برای اعلان آفلاین و در حالت بسته
در فایل `android/app/src/main/AndroidManifest.xml` مجوزهای زیر به‌صورت پیش‌فرض اضافه شده‌اند:
- `POST_NOTIFICATIONS` (نمایش اعلان در اندروید ۱۳ به بالا)
- `SCHEDULE_EXACT_ALARM` و `USE_EXACT_ALARM` (ارسال دقیق یادآور در حالت Doze و صفحه خاموش)
- `RECEIVE_BOOT_COMPLETED` (حفظ زمان‌بندی اعلان‌ها پس از راه‌اندازی مجدد گوشی)
- `WAKE_LOCK` و `VIBRATE`
