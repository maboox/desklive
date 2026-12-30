# Privacy and security

Desklive 0.15 for Windows runs its wallpapers, games and calendars locally. It uses the screen rectangles of desktop icons to build the scene. Icon tracking does not read desktop file names or contents. The app needs no account or API key.

- **Local settings** live in `%LOCALAPPDATA%\Desklive\scene-v3.json`. This is a plain JSON file. It can include notes, calendar entries, feed URLs, coordinates and a square JPEG copy of your chosen photo. Choosing a picture does not copy its original path into the settings.
- **Windows media** reads active media session metadata, artwork, timeline and available transport controls while a music widget is applied. These values are shown on the desktop and kept in memory. The app does not record audio or send the data to Workshop. Earlier Windows profiles and their backups may retain local song names and paths. Mac playlists remember selected file names and paths locally. The HTML demo keeps access only in memory until you close or reload the page.
- **Workshop** codes contain only a scene identifier, visual sliders, lighting and applicable Beach choices. The app checks the format and ranges locally. The code is readable and contains no note, feed, photograph, desktop position or file name. Sharing opens a fixed GitHub page and requires manual submission. Screenshots attached by users can reveal personal details.
- **Displays** uses screen geometry to route clicks and icons. Local settings keep the layout choices and names of saved looks. Workshop codes omit these settings and names. Mirroring or recording the primary display can still expose your widgets.
- **Life** uses the device clock for color and growth. Ambient effects are synthesized locally without microphone access.
- **Backups** can retain old values after you clear a photo or note. The installer preserves existing settings once in `scene-v3.json.pre-0.15.bak`. Earlier backups may also be present. Keep the whole Desklive profile, including WebView2 data, private. The demo uses separate browser storage.
- **Network requests** go to the RSS or Atom providers you configure. Use trusted direct HTTPS addresses without tokens or private query parameters. Opening a linked article passes the URL to your browser. The wallpaper and computer opponents work without a feed.
- **Check for updates** contacts the public GitHub release API when requested. If GitHub limits public API access, it reads the checksum manifest for the latest stable tag instead. After approval, Desklive downloads the Windows installer over HTTPS from this repository and GitHub asset hosts. It checks size and SHA-256 against the release metadata and keeps one installer under `%LOCALAPPDATA%\Desklive\Updates`. The update service never receives your settings. Both file and digest depend on the same GitHub account.
- **Distribution** uses GitHub Actions. Release downloads are unsigned. Compare the output of `Get-FileHash .\Desklive-Setup.exe -Algorithm SHA256` with the matching line in [SHA256SUMS.txt](https://github.com/maboox/desklive/releases/latest/download/SHA256SUMS.txt). This checks the bytes against the release. It does not authenticate the publisher.
- **Reporting** If the Security tab offers [private reporting](https://github.com/maboox/desklive/security/advisories/new), include the version, Windows build and sanitized reproduction steps. Otherwise use a private contact method listed on the [maintainer profile](https://github.com/maboox), if available. Keep secrets, profiles and personal screenshots out of public issues.

## Mac preview

The Mac app uses WebKit and stores preferences under `~/Library/Application Support/Desklive`. Optional Finder integration requests only desktop icon positions. Desktop mouse gestures are processed in memory when Finder is active. The app does not save strokes to the profile. The Mac build has an ad hoc signature without Developer ID or notarization. It does not install updates or fetch feeds automatically.

<div dir="rtl" lang="fa">

## حریم خصوصی و امنیت

تصویر زمینه، بازی‌ها و تقویم روی دستگاه شما اجرا می‌شوند. دسک‌لایو برای طراحی صحنه از محدودهٔ آیکون‌ها استفاده می‌کند و نیازی به نام یا محتوای فایل‌ها، حساب ابری یا کلید API ندارد.

- **تنظیمات محلی** در فایل متنی `%LOCALAPPDATA%\Desklive\scene-v3.json` ذخیره می‌شود. یادداشت‌ها، رویدادها، نشانی خبرخوان، مختصات و یک کپی مربعی JPEG از عکس قاب ممکن است در این فایل باشند. مسیر اصلی عکس در تنظیمات ثبت نمی‌شود.
- **پخش موسیقی** در ویندوز فقط هنگام فعال بودن ویجت، اطلاعات پخش، تصویر و کنترل‌های موجود را از ویندوز می‌گیرد و در حافظه نگه می‌دارد. نام قطعه و هنرمند روی دسکتاپ دیده می‌شود. صدا ضبط نمی‌شود و اطلاعات پخش وارد کارگاه نمی‌شود. تنظیمات قدیمی ویندوز و نسخه‌های پشتیبان ممکن است نام و مسیر فایل‌ها را داشته باشند. در مک مسیر فایل‌های انتخابی روی دستگاه می‌ماند و در مرورگر فقط تا زمان بستن یا بارگذاری مجدد صفحه در حافظه است.
- **کارگاه کاربران** فقط شناسهٔ تم، مقدار تنظیمات ظاهری، نور و انتخاب‌های مربوط به ساحل را در کد می‌گذارد. برنامه کد را همان‌جا بررسی می‌کند. یادداشت‌ها، فیدها، عکس‌ها، نام فایل و محل آیکون‌ها وارد کد نمی‌شوند. ارسال به گیت‌هاب دستی و عمومی است. عکس‌هایی که خودتان ضمیمه می‌کنید ممکن است اطلاعات شخصی داشته باشند.
- **نمایشگرها** با توجه به اندازه و جای هر صفحه، کلیک‌ها و آیکون‌ها را تشخیص می‌دهند. انتخاب نمایشگر و نام طرح‌های ذخیره‌شده فقط در تنظیمات محلی می‌مانند. هنگام ضبط یا تکثیر نمایشگر اصلی، ویجت‌ها هم دیده می‌شوند.
- **نور و رشد** به ساعت دستگاه وابسته‌اند. برنامه صدای محیط را روی دستگاه و بدون دسترسی به میکروفون می‌سازد.
- **نسخه‌های پشتیبان** می‌توانند اطلاعات قبلی را حتی بعد از حذف عکس یا یادداشت نگه دارند. هنگام ارتقا، نصب‌کننده یک‌بار نسخهٔ قبلی تنظیمات را در `scene-v3.json.pre-0.15.bak` نگه می‌دارد. فایل‌های پشتیبان قدیمی‌تر و داده‌های WebView2 را هم خصوصی نگه دارید. دمو از حافظهٔ جداگانهٔ مرورگر استفاده می‌کند.
- **ارتباط با اینترنت** برای دریافت خبر از منابعی است که خودتان تعیین می‌کنید. فقط نشانی مستقیم و مطمئن HTTPS وارد کنید. نشانی حاوی توکن یا اطلاعات خصوصی وارد نکنید. با کلیک روی خبر، پیوند آن در مرورگر باز می‌شود. تصویر زمینه و بازی با کامپیوتر آفلاین هم کار می‌کنند.
- **بررسی به‌روزرسانی** به درخواست شما به گیت‌هاب وصل می‌شود. اگر دسترسی عمومی به API محدود باشد، برنامه از فهرست هش‌های آخرین انتشار پایدار استفاده می‌کند. بعد از تأیید، برنامه فایل نصب را از انتشار همین مخزن و میزبان‌های گیت‌هاب با HTTPS دریافت می‌کند. اندازه و هش فایل با اطلاعات انتشار مقایسه می‌شود. یک نصب‌کننده در `%LOCALAPPDATA%\Desklive\Updates` می‌ماند. تنظیمات شما همراه درخواست ارسال نمی‌شوند. فایل و هش هر دو از یک حساب گیت‌هاب می‌آیند.
- **فایل‌های انتشار** در GitHub Actions ساخته می‌شوند و امضای دیجیتال ندارند. در پاورشل دستور `Get-FileHash .\Desklive-Setup.exe -Algorithm SHA256` را اجرا کنید. نتیجه را با ردیف همان فایل در [فهرست هش‌ها](https://github.com/maboox/desklive/releases/latest/download/SHA256SUMS.txt) مقایسه کنید. این کار یکسان بودن فایل با نسخهٔ منتشرشده را بررسی می‌کند و هویت ناشر را تأیید نمی‌کند.
- **گزارش مشکل امنیتی** را در صورت فعال بودن از [مسیر خصوصی گیت‌هاب](https://github.com/maboox/desklive/security/advisories/new) بفرستید. در غیر این صورت، اگر [مدیر پروژه](https://github.com/maboox) راه تماس خصوصی معرفی کرده، از همان روش استفاده کنید. نسخهٔ برنامه، نسخهٔ ویندوز و مراحل بازتولید را بدون اطلاعات خصوصی بنویسید. کلیدها، پوشهٔ تنظیمات و تصاویر شخصی را عمومی نکنید.

### نسخهٔ مک

تنظیمات مک در `~/Library/Application Support/Desklive` ذخیره می‌شود. در صورت فعال‌سازی ارتباط با Finder فقط موقعیت آیکون‌ها درخواست می‌شود. حرکت ماوس روی دسکتاپ هنگام فعال بودن Finder در حافظه پردازش می‌شود. خطوط دستی ذخیره نمی‌شوند. نسخهٔ مک امضای محلی دارد و اپل آن را تأیید نکرده است. خبرخوان و نصب خودکار به‌روزرسانی در این نسخه فعال نیستند.

</div>
