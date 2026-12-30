# Privacy and security

Desklive 0.12 for Windows runs its wallpapers, games and calendars locally. It uses the screen rectangles of desktop icons to build the scene. The app does not need your file names, file contents, a cloud account or an API key.

- **Local settings** live in `%LOCALAPPDATA%\Desklive\scene-v3.json`. This is a plain JSON file. It can include notes, calendar entries, feed URLs, coordinates and a square JPEG copy of your chosen photo. Choosing a picture does not copy its original path into the settings.
- **Workshop** codes contain only a scene identifier, visual sliders, lighting, the companion toggle and applicable Beach choices. The app checks the format and ranges locally. The code is readable and contains no note, feed, photograph, desktop position or file name. Sharing opens a fixed GitHub page and requires manual submission. Screenshots attached by users can reveal personal details.
- **Life** uses the device clock for color and growth. Ambient effects are synthesized locally without microphone access.
- **Backups** can retain old values after you clear a photo or note. The installer preserves existing settings once in `scene-v3.json.pre-0.12.bak`. Earlier backups may also be present. Keep the whole Desklive profile, including WebView2 data, private. The demo uses separate browser storage.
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
- **کارگاه کاربران** فقط شناسهٔ تم، مقدار تنظیمات ظاهری، نور، وضعیت گربه و انتخاب‌های مربوط به ساحل را در کد می‌گذارد. برنامه کد را همان‌جا بررسی می‌کند. یادداشت‌ها، فیدها، عکس‌ها، نام فایل و محل آیکون‌ها وارد کد نمی‌شوند. ارسال به گیت‌هاب دستی و عمومی است. عکس‌هایی که خودتان ضمیمه می‌کنید ممکن است اطلاعات شخصی داشته باشند.
- **نور و رشد** به ساعت دستگاه وابسته‌اند. برنامه صدای محیط را روی دستگاه و بدون دسترسی به میکروفون می‌سازد.
- **نسخه‌های پشتیبان** می‌توانند اطلاعات قبلی را حتی بعد از حذف عکس یا یادداشت نگه دارند. هنگام ارتقا، نصب‌کننده یک‌بار نسخهٔ قبلی تنظیمات را در `scene-v3.json.pre-0.12.bak` نگه می‌دارد. فایل‌های پشتیبان قدیمی‌تر و داده‌های WebView2 را هم خصوصی نگه دارید. دمو از حافظهٔ جداگانهٔ مرورگر استفاده می‌کند.
- **ارتباط با اینترنت** برای دریافت خبر از منابعی است که خودتان تعیین می‌کنید. فقط نشانی مستقیم و مطمئن HTTPS وارد کنید. نشانی حاوی توکن یا اطلاعات خصوصی وارد نکنید. با کلیک روی خبر، پیوند آن در مرورگر باز می‌شود. تصویر زمینه و بازی با کامپیوتر آفلاین هم کار می‌کنند.
- **بررسی به‌روزرسانی** به درخواست شما به گیت‌هاب وصل می‌شود. اگر دسترسی عمومی به API محدود باشد، برنامه از فهرست هش‌های آخرین انتشار پایدار استفاده می‌کند. بعد از تأیید، برنامه فایل نصب را از انتشار همین مخزن و میزبان‌های گیت‌هاب با HTTPS دریافت می‌کند. اندازه و هش فایل با اطلاعات انتشار مقایسه می‌شود. یک نصب‌کننده در `%LOCALAPPDATA%\Desklive\Updates` می‌ماند. تنظیمات شما همراه درخواست ارسال نمی‌شوند. فایل و هش هر دو از یک حساب گیت‌هاب می‌آیند.
- **فایل‌های انتشار** در GitHub Actions ساخته می‌شوند و امضای دیجیتال ندارند. در پاورشل دستور `Get-FileHash .\Desklive-Setup.exe -Algorithm SHA256` را اجرا کنید. نتیجه را با ردیف همان فایل در [فهرست هش‌ها](https://github.com/maboox/desklive/releases/latest/download/SHA256SUMS.txt) مقایسه کنید. این کار یکسان بودن فایل با نسخهٔ منتشرشده را بررسی می‌کند و هویت ناشر را تأیید نمی‌کند.
- **گزارش مشکل امنیتی** را در صورت فعال بودن از [مسیر خصوصی گیت‌هاب](https://github.com/maboox/desklive/security/advisories/new) بفرستید. در غیر این صورت، اگر [مدیر پروژه](https://github.com/maboox) راه تماس خصوصی معرفی کرده، از همان روش استفاده کنید. نسخهٔ برنامه، نسخهٔ ویندوز و مراحل بازتولید را بدون اطلاعات خصوصی بنویسید. کلیدها، پوشهٔ تنظیمات و تصاویر شخصی را عمومی نکنید.

### نسخهٔ مک

تنظیمات مک در `~/Library/Application Support/Desklive` ذخیره می‌شود. در صورت فعال‌سازی ارتباط با Finder فقط موقعیت آیکون‌ها درخواست می‌شود. حرکت ماوس روی دسکتاپ هنگام فعال بودن Finder در حافظه پردازش می‌شود. خطوط دستی ذخیره نمی‌شوند. نسخهٔ مک امضای محلی دارد و اپل آن را تأیید نکرده است. خبرخوان و نصب خودکار به‌روزرسانی در این نسخه فعال نیستند.

</div>
