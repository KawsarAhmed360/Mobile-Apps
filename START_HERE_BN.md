# SmartShop শুরু করার সহজ গাইড

**৮ ডিসেম্বর ২০২৬ · Android 1.15 ও Mac browser**

SmartShop-এ এক দোকানের পণ্য, কেনাকাটা, বিক্রি, খরচ, customer-এর বাকি ও পেমেন্ট রাখা যায়। Customer storefront থেকে পণ্য, review, discussion ও shop location দেখা যায়। Browser ও ফোনে একই data পেতে Mac-এর server চালু রাখো।

## ১. Mac-এ প্রথমবার চালাও

VS Code-এ `Mobile Apps` project folder খোলো। **Terminal → New Terminal** থেকে Node.js 24 আছে কি না দেখে প্রথমবার নিচের commandগুলো চালাও। `.env` আগে থেকে থাকলে দ্বিতীয় command সেটি রেখে দেবে।

```bash
node -v
npm ci
[ -f .env ] || cp .env.example .env
SMARTSHOP_STARTUP_APK=0 npm run dev
```

[SmartShop](http://localhost:5173) খোলো। `SMARTSHOP_STARTUP_APK=0` browser-only কাজের জন্য APK ও QR তৈরির ধাপ বাদ দেয়। [API health check](http://localhost:3001/api/health)-এ `"ok": true` দেখা গেলে local API চলছে। একই port-এ নতুন server শুরুর আগে আগেরটির Terminal-এ **Control+C** চাপো।

## ২. Android ফোনে নাও

QR দিয়ে install করতে Mac-এ Java 21 ও Android SDK সেট করে project Terminal-এ `npm run dev:phone` চালাও। **SmartShop latest APK** QR এলে ফোন দিয়ে scan করে APK download ও install করো। QR USB connection বা একই Wi-Fi ব্যবহারের ঠিকানা দেখাবে। সরাসরি cable দিয়ে install করতে `npm run android:usb` ব্যবহার করা যায়। [QR, USB ও Wi-Fi-এর ধাপে ধাপে গাইড](docs/PHONE_INSTALL_BN.md)

## ৩. Account তৈরি ও sign in

1. **Sign in → Create an account** থেকে নাম, unique username, email ও password দাও। Phone number-ও যোগ করা যায়। সাধারণ signup-এ Customer account হয়। Sign in করার সময় email ব্যবহার করো।
2. Firebase email verification চালু থাকলে **Send verification email** চাপো। Inbox-এর link খুলে SmartShop-এ ফিরে **Check email verification → Create account** চাপো। বর্তমান setup-এ SMS বন্ধ। নতুন clone-এ Firebase configuration ছাড়া local signup করা যায়।
3. Password ভুলে গেলে **Forgot password? → Send reset email** চাপো। Inbox থেকে পুরো reset link বা তার একবারের code কপি করে SmartShop-এ **I have a reset link** খুলে বসাও। নতুন password দুবার দিয়ে **Reset password** চাপো। Email recovery-র জন্য Firebase setup লাগবে।

**প্রথম Owner।** Owner setup-এর জন্য Mac Terminal-এ `npm run owner:code` চালাও। প্রথম signup-এ **Account type → Shop owner** পাওয়া গেলে সেখানে code দাও। নিজের Customer account আগে তৈরি থাকলে সেই account-এ sign in করে account panel-এর **Activate your shop owner** ব্যবহার করো। Code ব্যক্তিগত রাখো।

**Staff access।** Owner হিসেবে **Shop settings → Staff access**-এ আগে নিবন্ধিত account খুঁজে **Make staff** চাপো। Staff stock, sales, expenses ও customer balance সামলাতে পারে। Shop settings ও staff permissions Owner নিয়ন্ত্রণ করেন।

**Profile ও login।** Account panel-এর **Your profile** থেকে নিজের ছবি, নাম ও contact বদলাও। Owner ও Customer-কে আলাদা browser window-তে sign in করিয়ে demo দেখাতে পারো। Refresh-এর পর একই window-র session থাকে। Android app নিজের session মনে রাখে। Signup-এ email verify করা থাকলে profile-এ আলাদা email verification ধাপ শেষ করতে হয় না।

## ৪. দোকানের দৈনন্দিন কাজ

| কাজ | অ্যাপে কোথায় করবে |
| --- | --- |
| দোকানের তথ্য ও invoice logo | **Shop settings** থেকে shop name, public contact, address, opening hours, logo ও map location সেট করো। |
| নতুন পণ্য, ছবি ও stock | **Products & stock → Add product**। Category, sale price, cost, unit, opening stock ও alert threshold দাও। Supplier/reference ও product photo যোগ করতে পারো। |
| ছবি থেকে category সাজেশন | **Add product → Suggest category from photo**। যেমন, পরিষ্কার কলার ছবি দিয়ে **Use Produce** পাওয়া গেলে category-তে বসাও। Android-এ **Stock** থেকে শুরু করো। পরে form save করো। |
| Stock purchase ও expense | **Products & stock → Add purchase** থেকে supplier/reference-সহ stock যোগ করো। **Overview → Add expense** থেকে বিবরণ, amount ও date দিয়ে খরচ রেকর্ড করো। |
| আজকের বা আগের তারিখে বিক্রি | **New sale**-এ product বেছে **Sale date** দেখো। আজকের তারিখ default থাকে। আগের date বেছে customer, quantity ও amount received দিয়ে sale নিশ্চিত করো। |
| আগের বাকি ও পরের payment | **Customers → Add customer** থেকে contact ও প্রয়োজনে **Opening due** দাও। **New sale**-এ ওই customer বাছলে আগের বাকি দেখাবে। **Customers → History & payments** থেকে পরে বাকি আদায় ও payment history দেখো। |
| PDF invoice ও report | Sale শেষে invoice, purchase-এর পরে purchase bill, আর **History & payments** থেকে history ও payment invoice নামাও। **Reports & PDFs** থেকে report type ও date range বেছে report download করো। |
| Crystal Report | Owner হিসেবে **Overview → Crystal Report → Preview report → Download PDF**। এটি SmartShop-এর report PDF। Windows-এর SAP renderer ও `.rpt` template setup হলে SAP export পাওয়া যায়। [বিস্তারিত](crystal/README.md) |
| Stock alert | Owner/Staff হিসেবে উপরের bell থেকে কম মজুত বা stock শেষ হওয়া পণ্য দেখো। Alerts SmartShop খোলা অবস্থায় update হয়। |

**পেমেন্টের উদাহরণ।** আগের বাকি ৳১০০, নতুন বিল ৳২০০ এবং পাওয়া টাকা ৳২৫০ হলে প্রথম ৳১০০ পুরোনো বাকি মেটায়। বাকি ৳১৫০ নতুন বিলে বসে। নতুন বাকি হয় ৳৫০। পুরোনো বাকি আদায় আলাদা payment হিসেবে রেকর্ড হয়।

## ৫. Customer storefront ও Gemini

**Shop products**-এ search ও category filter দিয়ে পণ্য খোঁজো। Product detail-এ star rating, review ও **Product discussion** আছে। Comment-এর **Reply** দিলে উত্তর ওই comment-এর নিচে দেখাবে। Review, comment ও like/dislike count অন্য viewer-এর একই page-এ refresh ছাড়াই update হয়। **Visit our shop**-এ location ও directions, আর **Help**-এ embedded YouTube tutorial পাওয়া যায়।

Gemini ব্যবহার করতে [Google AI Studio](https://aistudio.google.com/api-keys) থেকে নিজের API key নিয়ে Mac-এর `.env`-এ `GEMINI_API_KEY` সেট করো। এরপর server restart করো। বাংলা বা English বেছে নিতে পারো।

| Gemini feature | কোথায় দেখবে |
| --- | --- |
| পণ্যের বিবরণ | **Products & stock → Add product / Edit → Write with AI** থেকে draft নিয়ে যাচাই করে save করো। |
| হিসাবের সারাংশ | **Overview → AI Business Summary** থেকে আজকের সারাংশ চাও। আজ ও গতকালের বিক্রি তুলনা করতেও প্রশ্ন করতে পারো। |
| Shopping assistant | Sign in করে **Shop products → Ask SmartShop**। যেমন, “২০০ টাকার মধ্যে কী নাস্তা আছে?” |
| প্রচারের caption | Owner হিসেবে **Products & stock → Promote** থেকে Facebook বা WhatsApp বেছে draft বানাও। |
| নির্দিষ্ট comment-এর reply | **Product discussion → Suggest reply → Draft reply**। **Use draft in this reply** চাপো, দরকার হলে edit করে **Post reply** দাও। |

YouTube, Google Maps ও Gemini-র জন্য internet লাগবে। Photo category suggestion Android-এ bundled LiteRT model দিয়ে চলে। Browser model প্রথমবার local SmartShop থেকে load হয়।

## ৬. পরীক্ষা বা সমস্যা হলে

| Command | কাজ |
| --- | --- |
| `npm run doctor` | Mac-এ Node.js ও Android setup দেখো। |
| `curl -fsS http://localhost:3001/api/health` | Local API response দেখো। |
| `npm run typecheck` | TypeScript error দেখো। |
| `npm run build` | Web interface compile করো। |
| `npm test` | SmartShop-এর automated tests চালাও। |

[README command list](README.md#useful-commands) · [Data ও Firebase guide](docs/DATA_LOCATIONS_BN.md) · [ম্যামের ২৪টি requirement-এর demo checklist](docs/CLASS_DEMO_BN.md)
