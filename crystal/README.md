# SmartShop Crystal Report

Mac ও ফোনে Owner হিসেবে **Overview → Crystal Report → Preview report** খুললে দোকানের তথ্য, নির্দিষ্ট সময়ের হিসাব ও বর্তমান স্টক দেখা যায়। **Download PDF** থেকে ওই SmartShop রিপোর্ট সরাসরি PDF হিসেবে সেভ করা যায়। Android-এ বোতামটি চাপলে ফাইল কোথায় রাখবে তা বেছে নেওয়ার স্ক্রিন আসে। ব্রাউজারের **Print preview** দিয়ে রিপোর্ট প্রিন্ট করা যায়। **Download Crystal data** একই হিসাব SAP টেমপ্লেটের জন্য XML আকারে দেয়। দুটি তারিখ Asia/Dhaka অনুযায়ী অন্তর্ভুক্ত।

## Windows-এ SAP টেমপ্লেট তৈরি

1. Windows x64-এ [SAP Crystal Reports for Visual Studio-এর Designer ও মিল থাকা runtime](https://help.sap.com/docs/support_content/crystalreports/3354091173.html) ব্যবহার করো। Visual Studio-তে একটি .NET Framework project-এ এই ফোল্ডারের `SmartShopCrystalReport.xsd` যোগ করো, যাতে Project Data-তে ADO.NET DataSet পাওয়া যায়। Crystal Reports Designer-এ `ShopReportRows` টেবিল দিয়ে একটি রিপোর্ট তৈরি করে `SmartShop.rpt` নামে সেভ করো।
2. রিপোর্টকে A4 landscape করো। **Report Header**-এ গাঢ় সবুজ (`#103D35`) ব্যান্ড, সোনালি রেখা (`#CFAA66`), বাম পাশে **Logo** blob, `ShopName`, `Tagline` ও `Period` রাখো। নিচে হালকা সবুজ (`#F1F6EF`) প্যানেলে `OwnerName`, `Address`, `Phone`, `Email`, `OpeningHours` ও `MapCoordinates` বসাও। এসব header field প্রথম detail record-এ আসে। `Logo`-তে লোকাল JPEG বা PNG shop logo থাকে। বাংলা নাম ও ঠিকানার জন্য Windows-এ বাংলা সমর্থিত ফন্ট বেছে নাও।
3. `SectionOrder` অনুযায়ী ascending group এবং `RowOrder` অনুযায়ী ascending record sort করো। Group Header-এ `SectionTitle`, `SectionNote` ও `Heading1` থেকে `Heading7` রাখো। প্রতি পৃষ্ঠায় Group Header repeat করতে পারো। Details-এ একই ক্রমে `Cell1` থেকে `Cell7` রাখো। নাম ও supplier/reference field-এ **Can Grow** দাও, খালি cells রেখেই একই layout ব্যবহার করো। প্রথম group-এ period summary এবং পরের group-গুলোতে লেনদেন, পণ্য, বকেয়া ও স্টক থাকবে। Page Footer-এ পৃষ্ঠা নম্বর রাখো। Report Header-এ `GeneratedAt` দেখালে তার পাশে Dhaka time লিখো।
4. SmartShop থেকে ডাউনলোড করা XML দিয়ে একবার SAP-তে PDF যাচাই করো। এই কমান্ড Windows PowerShell থেকে চালানো যায়।

```powershell
.\crystal\Export-CrystalReport.ps1 -Template .\crystal\SmartShop.rpt -DataFile .\SmartShop-Crystal.xml -PdfFile .\SmartShop-Crystal.pdf
```

5. Windows-এ একই SmartShop সার্ভার চালালে সার্ভার শুরু করার আগে `SMARTSHOP_CRYSTAL_TEMPLATE`-এ যাচাই করা `.rpt` ফাইলের পূর্ণ path দাও। তখন **Download SAP Crystal PDF** অ্যাপ থেকেই SAP renderer-এর PDF দেবে। Mac-এর SmartShop চালু রেখেও Windows-এ শুধু XML নিয়ে উপরকার কমান্ড চালানো যায়। এতে Windows-এ SmartShop database চালাতে হয় না।

SAP renderer দিয়ে **Download SAP Crystal PDF** চালাতে Windows-এ runtime ও `.rpt` টেমপ্লেট লাগে। SmartShop-এর **Download PDF** Mac ও Android-এ ব্যবহার করা যায়।
