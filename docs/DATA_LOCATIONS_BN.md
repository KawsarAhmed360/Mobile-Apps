# SmartShop-এর কোন তথ্য কোথায় থাকে

**৮ ডিসেম্বর ২০২৬ · Mac local server ও Android 1.15**

দোকানের account ও হিসাব Mac-এর **SQLite database**-এ, upload করা ছবি Mac-এর **local folder**-এ, আর email verification-এর identity **Firebase Authentication**-এ থাকে। Browser ও Android app একই Mac API ব্যবহার করে।

## Mac-এর database

Project folder-এর **`.data/smartshop.sqlite`**-এ মূল data থাকে। [ERD PDF](SmartShop_ERD.pdf) ও [schema notes](ERD.md)-এ ১৯টি table ও ২৫টি foreign key দেখানো আছে।

| তথ্য | SQLite-এর কোথায় থাকে |
| --- | --- |
| Owner, Staff ও Customer account | `users`-এ নাম, username, email, phone, address, role, verification status ও profile image link থাকে। Login form-এ email দিয়ে sign in করো। |
| Password ও session | `users.password_hash`-এ salt ও scrypt hash থাকে। `user_sessions`-এ refresh-token hash, মেয়াদ ও বাতিলের সময় থাকে। Browser/Android নিজস্ব session ধরে রাখে। |
| Shop profile | `shop`-এ নাম, public contact, address, opening hours, map coordinates এবং invoice logo-এর upload link। |
| Catalog ও stock | `products`, `purchases`, `stock_movements` ও `stock_alert_reads`। পণ্যের supplier/reference, stock ও reorder threshold-ও রাখা হয়। |
| বিক্রি ও customer-এর বাকি | `customers`, `sales`, `sale_items`, `customer_receipts` ও `receipt_allocations`। `customers.user_id` থাকলে ledger contact ওই login account-এর সঙ্গে যুক্ত হয়। |
| খরচ ও dashboard | `expenses`-এ তারিখসহ খরচ। Dashboard-এর sales, gross profit ও net profit সংশ্লিষ্ট records থেকে হিসাব হয়। টাকার অঙ্ক database-এ পূর্ণসংখ্যা পয়সায় রাখা হয়। |
| Reviews, replies ও reactions | `reviews`, `product_comments` ও `comment_reactions`। Reply-র `parent_id` সেটিকে মূল comment-এর সঙ্গে যুক্ত করে। |

Owner shop settings ও Staff access নিয়ন্ত্রণ করেন। Owner/Staff-এর private হিসাব ও customer ledger-এর permission server দেখে। Storefront-এর পণ্য, shop profile এবং product discussion দেখার জন্য প্রকাশ্য।

## ছবি, PDF ও APK

| ফাইল | কোথায় থাকে |
| --- | --- |
| Product photo, profile photo ও shop logo | বর্তমান `STORAGE_PROVIDER=local` setup-এ file Mac-এর **`.data/uploads/`**-এ থাকে। `uploads` table রাখে uploader, file path, format, size, purpose ও URL। App `/api/media/<id>` দিয়ে ছবি দেখায়। |
| Invoice, report ও customer history PDF | App records থেকে তৈরি করে। Mac browser-এ download হলে browser-এর download folder-এ যায়। Android-এ সেভ করার সময় file picker-এ যে folder বেছে নাও, সেখানে যায়। |
| Crystal Report export | SmartShop-এর **Download PDF** সাধারণ report PDF বানায়। Browser-এর **Download Crystal data** SAP template-এর জন্য XML দেয়। SAP renderer-এর PDF চালাতে Windows runtime ও `.rpt` template লাগবে। [SAP setup](../crystal/README.md) |
| APK ও QR | Mac-এর `output/`-এ `SmartShop-Latest.apk`, `SmartShop-Latest-QR.png`, অথবা build পদ্ধতি অনুযায়ী `SmartShop-USB.apk` বা `SmartShop-Phone.apk`। [ফোনে নেওয়ার গাইড](PHONE_INSTALL_BN.md) |

ছবি upload-এ JPG, PNG বা WebP এবং সর্বোচ্চ ৫ MB সমর্থিত। যে ছবি app-এ দেখাতে চাও সেটিই বেছে নাও।

## Firebase Console-এ কোথায় দেখবে

[Firebase Console](https://console.firebase.google.com/)-এ নিজের SmartShop project খোলো। **Authentication → Users**-এ email verification-এর Firebase identity, UID এবং সংশ্লিষ্ট sign-in provider দেখবে। **Authentication → Sign-in method**-এ Email/Password provider-এর setup থাকে। App-এর নিবন্ধন flow Firebase-এ email verify করার পর সেই UID ও verification status local `users` record-এ সংরক্ষণ করে।

বর্তমান setup-এ SMS বন্ধ। **Firestore Database** এবং **Storage** এই shop-এর account, হিসাব বা ছবির জন্য ব্যবহৃত হচ্ছে না। Remote image provider-এর option code-এ আছে, আর চালু setup local। [Service configuration](../server/services.ts) · [Signup verification](../server/signup-verification.ts)

## Gemini ও ছবি থেকে category suggestion

- **Gemini** Mac-এর server থেকে internet ব্যবহার করে। API key server-এর private `.env`-এ `GEMINI_API_KEY` হিসেবে থাকে। Product assistant ও লেখা তৈরির feature-এ request অনুযায়ী প্রাসঙ্গিক তথ্য যায়। Business Summary-তে server হিসাবের অঙ্ক নিজে বসায়। [Gemini integration](../server/shop-ai.ts)
- **LiteRT** Android-এর APK-তে থাকা model দিয়ে ছবি থেকেই category সাজেস্ট করে। Browser প্রথমবার local SmartShop থেকে model ও WebAssembly load করে। ছবি দিয়ে category যাচাই আর product photo upload আলাদা কাজ। [Android model files](../android/app/src/main/assets/models/) · [Browser classifier](../src/product-photo-browser.ts)

## সংরক্ষণ ও সংযোগ

Backup নেওয়ার সময় SmartShop server বন্ধ করে পুরো `.data/` folder ব্যক্তিগত জায়গায় কপি রাখো। `.env`, Firebase service-account key, password reset link/code এবং owner activation code ব্যক্তিগত রাখো। Mac বন্ধ থাকলে shared login, records ও ছবির API পাওয়া যাবে না। USB অথবা একই Wi-Fi-তে আবার Mac-এর API-তে যুক্ত হও। [USB ও Wi-Fi setup](PHONE_INSTALL_BN.md)
