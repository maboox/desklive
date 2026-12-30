## Desklive 0.11.1

[Windows setup](https://github.com/maboox/desklive/releases/download/v0.11.1/Desklive-Setup.exe) · [Windows portable](https://github.com/maboox/desklive/releases/download/v0.11.1/Desklive-win-x64.zip) · [Mac preview](https://github.com/maboox/desklive/releases/download/v0.11.1/Desklive-macOS-universal.zip) · [Browser demo](https://github.com/maboox/desklive/releases/download/v0.11.1/Desklive.html)

### Meadow rendering fix and changes since 0.10

- **Ball Pit** uses the visible edge of each ball for collisions, even during a toss. White balls recoil slightly while your icons stay in place. Nearby groups share a white ball when separate ones would overlap. In tight clusters, the colored balls can compress briefly to fit.
- **Meadow** now groups nearby grass in small batches to avoid slow, screen-sized paths on software renderers. Each stem still bends independently. Small shrubs reuse prefiltered copies of all three moving foliage layers. A 240-frame test with 1,260 stems averaged 382 Canvas paint calls per frame, down from 3,088 in 0.10. Frame rates depend on the device.
- Across all eleven scenes, the renderer reuses scenery and carries frame timing forward on high refresh rate displays. Water updates start near each splash and spread with the ripples. On supported GPUs, Beach, Meadow and Forest reuse the static parts of their shaders at full working precision.

On Windows, choose **Settings → Check for updates**. The installer keeps your layout and backs up the previous settings once. The Mac preview requires macOS 13 or later and updates manually.

The Windows builds are unsigned. The Mac preview has an ad hoc signature and no Apple notarization. macOS may block it. Verify the downloads against SHA256SUMS.txt.

<div dir="rtl" lang="fa">

## دسک‌لایو ۰٫۱۱٫۱

- **استخر توپ** اکنون برخورد را بر اساس لبهٔ قابل‌مشاهدهٔ هر توپ محاسبه می‌کند، حتی هنگام پرتاب. ضربه‌ها توپ سفید را کمی تکان می‌دهند و آیکون سر جایش می‌ماند. اگر دو توپ سفید کنار هم جا نشوند، یک توپ مشترک زیر آیکون‌ها شکل می‌گیرد. توپ‌های رنگی هم در ازدحام کمی فشرده می‌شوند.
- در **چمنزار**، ساقه‌های نزدیک به هم در گروه‌های کوچک رسم می‌شوند تا پردازش روی سیستم‌های بدون شتاب گرافیکی سبک‌تر شود. هر ساقه مستقل از بقیه خم می‌شود و هر سه لایهٔ متحرک بوته‌ها حفظ شده‌اند. در آزمایش ۲۴۰ فریمی با ۱۲۶۰ ساقه، میانگین دستورهای رسم در هر فریم از ۳۰۸۸ در نسخهٔ ۰٫۱۰ به ۳۸۲ رسید. نرخ فریم به دستگاه بستگی دارد.
- هر ۱۱ تم از زمان‌بندی تازهٔ فریم‌ها و استفادهٔ دوباره از بخش‌های ثابت تصویر بهره می‌برند. محاسبهٔ موج آب از محل کلیک شروع می‌شود و همراه موج گسترش پیدا می‌کند.

برای ارتقا در ویندوز، در بخش تنظیمات گزینهٔ **Check for updates** را انتخاب کنید. نصب‌کننده از تنظیمات قبلی نسخهٔ پشتیبان می‌گیرد. نسخهٔ آزمایشی مک به macOS 13 یا بالاتر نیاز دارد و به‌صورت دستی به‌روز می‌شود.

نسخهٔ ویندوز امضای دیجیتال ندارد. نسخهٔ مک امضای محلی دارد و تأیید اپل را نگرفته است. ممکن است مک اجازهٔ اجرا ندهد. هش فایل‌ها را با SHA256SUMS.txt مقایسه کنید.

</div>
