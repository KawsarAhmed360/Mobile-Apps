# SmartShop · ক্লাসে দেখানোর গাইড

**CSE 510 Mobile App Lab · ৭ ডিসেম্বর ২০২৬ · Android 1.15 ও browser**

[GitHub repository](https://github.com/KawsarAhmed360/Mobile-Apps) · [ERD PDF](SmartShop_ERD.pdf) · [ভিডিও ডেমো](https://www.youtube.com/watch?v=5wFzEnEWg_s) · [ফোনে চালানোর গাইড](PHONE_INSTALL_BN.md)

SmartShop এক দোকানের পণ্য, স্টক, বিক্রি, খরচ, গ্রাহকের বাকি ও পেমেন্ট সামলায়। Customer storefront থেকে পণ্য, রিভিউ, আলোচনা আর দোকানের লোকেশন দেখা যায়।

## ক্লাসের আগে প্রস্তুতি

1. Mac-এ project folder থেকে `npm run dev:phone` চালাও। Browser-এ [SmartShop](http://localhost:5173) আর [REST health check](http://localhost:3001/api/health) খোলো। ফোনের পাশাপাশি Mac-এর server চালু রাখো।
2. USB দিয়ে ফোনে দেখালে আগে ফোনে APK install করে connection যাচাই করো। দুইটি আলাদা browser window-এ Owner ও Customer account খুলে একই পণ্যের detail page প্রস্তুত রাখো। Live update দেখাতে এক window-তে কাজ করো আর অন্যটিতে ফল দেখো।
3. Demo-তে নমুনা পণ্য ও customer তথ্য ব্যবহার করো। YouTube, Google Maps ও Gemini দেখাতে internet লাগবে। Gemini চালাতে server-এ `GEMINI_API_KEY` সেট থাকতে হবে।

## ম্যামের PDF-এর ২৪টি requirement

ক্রম ও নম্বর কোর্সের **Mobile Apps Requrement.pdf** অনুযায়ী। কোডের লিংকগুলো GitHub ও VS Code দুটো জায়গা থেকেই খোলা যায়।

| # | Requirement | অবস্থা | অ্যাপ বা GitHub-এ কী দেখাবে | কোড বা ফাইল |
| --- | --- | --- | --- | --- |
| 1 | Scalable ERD PDF | সম্পন্ন | PDF zoom করে `sales` থেকে `sale_items`-এর PK/FK দেখাও। পৃষ্ঠা ২-এ comment reply আর পৃষ্ঠা ৩-এ payment allocation দেখাও। | [ERD PDF](SmartShop_ERD.pdf), [Schema notes](ERD.md) |
| 2 | Database-backed real-time commenting | সম্পন্ন | Customer হিসেবে **Shop products → পণ্য → Product discussion**-এ comment করো। Owner-এর window-তে refresh ছাড়াই সেটি দেখাও। **Reply** দিয়ে parent comment-এর নিচে উত্তর দেখাও। | [Discussion UI](../src/community.tsx), [API ও SQLite](../server/community.ts), [Live updates](../src/live-updates.ts) |
| 3 | Live like/dislike count | সম্পন্ন | একই পণ্যের comment-এ Like চাপো, তারপর Dislike-এ বদলাও। অন্য window-তে দুই count-এর পরিবর্তন দেখাও। | [Reaction UI](../src/community.tsx), [Reaction API](../server/community.ts) |
| 4 | Real-time unique username check | সম্পন্ন | **Create your account**-এ আগে নেওয়া username আর নতুন username লিখে একই form-এ availability বদলানো দেখাও। | [Signup form](../src/AuthDialog.tsx), [Username endpoint](../server/core.ts#L602) |
| 5 | Email ও phone verification | আংশিক | **Create your account**-এ email verify করে signup চালিয়ে যাও। বর্তমান Firebase setup-এ SMS বন্ধ, তাই phone OTP অংশ বাকি। | [Signup form](../src/AuthDialog.tsx), [Server verification](../server/signup-verification.ts) |
| 6 | Multiple text boxes ও dropdowns | সম্পন্ন | **New sale**-এ customer dropdown ও amount field দেখাও। **Reports & PDFs**-এ report type বদলে From ও To date বেছে দেখাও। | [Sale form](../src/SalesPage.tsx), [Report form](../src/ReportsDialog.tsx) |
| 7 | Interactive real-time rating | সম্পন্ন | **Shop products → পণ্য → Write a review** থেকে star rating দাও। অন্য window-তে rating average ও review count বদলানো দেখাও। | [Product detail ও rating UI](../src/App.tsx#L259), [Review API](../server/core.ts#L714) |
| 8 | Pagination | সম্পন্ন | যথেষ্ট পণ্যসহ **Shop products** খুলে **Next** ও **Previous** দিয়ে page বদলাও। Product discussion-এও pagination আছে। | [Catalog UI](../src/App.tsx), [Catalog query](../src/catalog-api.ts), [Discussion API](../server/community.ts) |
| 9 | বাইরের উৎসের embedded video | সম্পন্ন | **Help → SmartShop quick tour**-এ YouTube ভিডিও অ্যাপের ভেতরে play করো। নিচে **ভিডিওর বিষয় ও সময়** খুলে chapter list দেখাও। | [YouTube iframe ও chapters](../src/HelpPage.tsx) |
| 10 | Google Maps | সম্পন্ন | **Visit our shop**-এ embedded Google Map এবং **Get directions** দেখাও। ম্যামের PDF-তে embedded map দিয়েই এই শর্ত পূরণের সুযোগ আছে। | [Map iframe](../src/App.tsx#L248), [Shop Settings](../src/ShopSettings.tsx) |
| 11 | Session বা JWT login/logout | সম্পন্ন | Owner ও Customer-এর আলাদা window refresh করে identity check করো। একটি window থেকে logout করে অন্যটি signed in আছে দেখাও। | [Client session](../src/api.ts), [Server auth](../server/core.ts) |
| 12 | TensorFlow Lite বা সমমানের on-device ML | সম্পন্ন | **Products & stock → Add product → Suggest category from photo**। Android-এ **Stock** থেকে শুরু করো। কলার পরিষ্কার ছবি দিয়ে **Produce** সাজেশন এলে **Use Produce** চাপো। | [Product form control](../src/ProductCategorySuggestion.tsx), [Android LiteRT](../android/app/src/main/java/com/smartshop/app/ProductPhotoClassifierPlugin.java), [Browser LiteRT.js](../src/product-photo-browser.ts) |
| 13 | Image/file upload ও cloud storage | আংশিক | **Add product → Product photo** বা **Your account → Your profile** থেকে ছবি upload ও display দেখাও। বর্তমান setup Mac-এ file রাখে। Firebase Storage বা Cloudinary দিয়ে cloud demo বাকি। | [Upload UI](../src/uploads.tsx), [Upload API](../server/uploads.ts), [Storage providers](../server/services.ts) |
| 14 | Datepicker | সম্পন্ন | **New sale → Sale date**-এ আজ default দেখাও। আগের দিন বেছে নেওয়া যায়। **Reports & PDFs**-এ date range-ও দেখাও। | [Sale date](../src/SalesPage.tsx#L66), [Report date range](../src/ReportsDialog.tsx#L33) |
| 15 | GSAP বা Framer Motion animations | সম্পন্ন | **Overview**, **Products & stock** ও **Customers** বদলে page transition দেখাও। | [Framer Motion transition](../src/App.tsx#L167) |
| 16 | Sass বা Tailwind CSS | সম্পন্ন | VS Code-এ Tailwind-এর stylesheet import ও Vite config দেখাও। Star rating-এর demo ৭ নম্বরে। | [Stylesheet](../src/styles.css), [Tailwind Vite config](../vite.config.ts) |
| 17 | Git বা modern workflow | সম্পন্ন | GitHub-এর **Commits** খুলে LiteRT feature ও Java 21 Gradle fix-এর আলাদা commits দেখাও। | [Commit history](https://github.com/KawsarAhmed360/Mobile-Apps/commits/main/), [Vite config](../vite.config.ts) |
| 18 | GraphQL বা tRPC | সম্পন্ন | **Shop products**-এ search বা page বদলাও। Browser DevTools-এর **Network**-এ `/api/trpc/catalog.products` request দেখাও। | [tRPC client](../src/catalog-api.ts), [tRPC router](../server/catalog-rpc.ts) |
| 19 | RESTful API বা SOAP | সম্পন্ন | Browser-এ [GET /api/health](http://localhost:3001/api/health) আর [GET /api/products](http://localhost:3001/api/products) খুলে JSON response দেখাও। | [Express routes](../server/core.ts#L415) |
| 20 | SAP Crystal Reports | আংশিক | Owner হিসেবে **Overview → Crystal Report → Preview report → Download PDF** দেখাও। Browser-এ **Download Crystal data** থেকে XML-ও পাওয়া যায়। SAP renderer দিয়ে export যাচাই করতে Windows runtime ও `.rpt` template বাকি। | [Report UI](../src/CrystalReportDialog.tsx), [Report API](../server/crystal-report.ts), [SAP setup](../crystal/README.md) |
| 21 | Modern frontend framework | সম্পন্ন | Browser বা Android-এ SmartShop খুলে VS Code-এ React component আর app-এর entry file দেখাও। | [React app](../src/App.tsx), [Entry point](../src/main.tsx), [Dependencies](../package.json) |
| 22 | Containerization বা CI/CD workflow | সম্পন্ন | GitHub-এর **Actions → SmartShop checks**-এ গিয়ে build ও test ধাপ দেখাও। Push বা pull request-এ workflow চলে। | [GitHub Actions](https://github.com/KawsarAhmed360/Mobile-Apps/actions), [Workflow file](../.github/workflows/check.yml) |
| 23 | Generative AI | সম্পন্ন | **Shop products**-এ SmartShop AI-কে জিজ্ঞেস করো দোকানে কোন ফল আছে ও সেগুলোর পুষ্টিগুণ কী। Owner হিসেবে product comment-এ AI reply draft-ও দেখাতে পারো। | [AI UI](../src/ShopAi.tsx), [AI endpoints](../server/shop-ai.ts), [Gemini client](../server/gemini.ts) |
| 24 | অতিরিক্ত task (TBD) | ঘোষণার অপেক্ষায় | PDF-এ নির্দিষ্ট feature দেওয়া হয়নি। Ma’am নতুন task জানালে এখানে যোগ করো। | কোর্স PDF-এর ২৪ নম্বর |

**এই PDF অনুযায়ী ২০টি সম্পন্ন, ৩টি আংশিক, ১টি TBD।**

## দোকানের কাজ একসঙ্গে দেখানোর ক্রম

1. **Overview** থেকে আজকের sales, gross profit, expenses, net profit ও low-stock alert দেখাও। **Products & stock**-এ পণ্য খুঁজে category, supplier ও reference দেখাও।
2. **New sale**-এ customer বেছে আগের বাকি ও নতুন বিল দেখাও। **Customers → History & payments** থেকে পণ্যের নাম, quantity, বিক্রির সময়ের payment, পরে আদায় ও বাকি দেখাও। নমুনা invoice-এ দোকানের logo ও **PAID** বা **DUE** seal দেখাও।
3. **Shop settings → Staff access** থেকে Owner কীভাবে একটি account-কে Staff করে দেখাও। তারপর Customer window-তে **Shop products**, **Visit our shop** আর **Help** দেখাও।

## যাচাই ও বর্তমান সেটআপ

- ৭ ডিসেম্বরের local যাচাইয়ে web build, **৮১টি automated test** ও Android debug APK build পাস করেছে। Android 1.15-এর ফোনে install/playback ক্লাসের আগে নিজে যাচাই করো।
- App ও phone একই local server-এর data ব্যবহার করে। App-এর ছবি, হিসাব ও user profiles Mac-এ থাকে। Firebase email verification-এর জন্য ব্যবহৃত হয়। [Data locations](DATA_LOCATIONS_BN.md)
- Android বা browser-এ LiteRT প্রথমে পণ্যের ছবি থেকে category সাজেস্ট করে। সাজেশন গ্রহণ ও product save দুটো আলাদা ধাপ।
