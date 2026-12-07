# Android ফোনে SmartShop ইনস্টল

**৮ ডিসেম্বর ২০২৬ · SmartShop Android 1.15**

এই গাইডে Huawei P10 (Android 9)-সহ physical Android ফোনে **QR**, **USB** ও **একই Wi-Fi** দিয়ে চালানোর ধাপ আছে। APK-তে SmartShop-এর interface থাকে। Login, পণ্য, হিসাব এবং upload করা ছবির জন্য Mac-এর local server চালু রাখো।

## আগে যা লাগবে

- Mac-এ **Node.js 24**, **Java 21**, Android SDK-এর **Android 16 / API 36** ও **Platform-Tools**। VS Code-এ project folder খুলে `npm ci` চালাও। `npm run doctor` দিয়ে setup দেখে নিতে পারো। [Android Platform-Tools ও ADB](https://developer.android.com/tools/adb#Enabling)
- USB ব্যবহার করলে Huawei P10-এ **Settings → System → About phone → Build number**-এ ৭ বার চাপো। তারপর **System → Developer options → USB debugging** চালু করো। Data cable লাগিয়ে ফোন unlock রাখো। প্রয়োজন হলে **File transfer** বেছে নিজের Mac-এর debugging prompt-এ **Allow** চাপো।
- আগে SmartShop server চালু থাকলে একই port-এ দ্বিতীয় server চালানোর আগে আগের Terminal-এ **Control+C** চাপো। Browser-এর address `http://localhost:5173`, API-এর port `3001`।

## ১. QR দিয়ে সর্বশেষ APK নাও

USB ব্যবহার করলে আগে ফোন লাগিয়ে অনুমতি দাও। Wi-Fi ব্যবহার করলে Mac ও ফোন একই network-এ রাখো। এরপর project Terminal-এ চালাও।

```bash
npm run dev:phone
```

1. Terminal-এ **SmartShop latest APK** ও QR আসা পর্যন্ত অপেক্ষা করো। Server APK তৈরি করে download address যাচাই করার পর QR দেখায়।
2. ফোন দিয়ে QR scan করে `SmartShop-Latest.apk` download ও install করো। QR ছবি `output/SmartShop-Latest-QR.png`-এ আর download address `output/latest-phone-connection.txt`-এ পাওয়া যাবে।
3. Terminal-এ USB address দেখালে cable লাগিয়ে রাখো। LAN address দেখালে একই Wi-Fi-তে থাকো। App-এ আগের API address সেভ থাকলে **Shop connection settings → Test connection → Save and reconnect** দিয়ে বর্তমান address বেছে নাও। Address-এ শুধু host ও port দাও। যেমন `http://127.0.0.1:3001`।

Server শুরুর সময় একটি অনুমোদিত physical USB ফোন পেলে USB connection আগে চেষ্টা করে। তা পাওয়া না গেলে Mac-এর private LAN IP দিয়ে QR বানানোর চেষ্টা করে। USB QR ফোনে scan করেও link খোলা না গেলে সেই ফোনের browser-এ `http://127.0.0.1:3001/downloads/latest.apk` খোলো।

## ২. Cable দিয়ে সরাসরি build ও install

ফোন অনুমোদিত অবস্থায় Mac-এ যুক্ত রাখো। শুধু এই পদ্ধতি ব্যবহার করলে প্রথম Terminal-এ QR build বন্ধ রেখে server চালাও।

```bash
SMARTSHOP_STARTUP_APK=0 npm run dev:phone
```

দ্বিতীয় project Terminal-এ চালাও।

```bash
npm run android:usb
```

এতে `output/SmartShop-USB.apk` তৈরি হয়, `adb reverse` দিয়ে Mac-এর API যুক্ত হয়, তারপর নির্বাচিত physical ফোনে SmartShop install ও open হয়। একাধিক ফোন থাকলে `SMARTSHOP_PHONE_SERIAL` দিয়ে সঠিক device বেছে নিতে পারো।

### APK আবার না বানিয়ে USB connection ফেরাও

Cable খুললে বা ফোন restart হলে reverse connection চলে যেতে পারে। একটি অনুমোদিত physical USB ফোন লাগিয়ে Terminal-এ চালাও।

```bash
ADB="${SMARTSHOP_ADB:-${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb}"
"$ADB" devices -l
"$ADB" -d reverse tcp:3001 tcp:3001
```

একাধিক ফোন থাকলে `-d`-এর বদলে `-s SERIAL` ব্যবহার করো। ফোনে **Shop connection settings**-এ `http://127.0.0.1:3001` দিয়ে **Test connection** করো। USB reverse চললে Mac আর ফোন আলাদা Wi-Fi-তেও local API ব্যবহার করতে পারে। [Android Debug Bridge](https://developer.android.com/tools/adb)

## ৩. একই Wi-Fi-তে cable ছাড়া ব্যবহার

1. Mac ও ফোন একই Wi-Fi-তে রেখে Mac-এ `npm run dev:phone` চালু রাখো। Terminal-এ দেখানো Mac-এর LAN address নাও।
2. ফোনে SmartShop আগে থেকে থাকলে **Shop connection settings**-এ `http://MAC_IP:3001` দাও। `MAC_IP`-এর জায়গায় Terminal-এ দেখানো IP বসিয়ে **Test connection → Save and reconnect** চাপো।
3. নতুন APK চাইলে QR scan করো। QR ছাড়াও APK বানাতে দ্বিতীয় Terminal-এ `npm run android:phone` চালাও। QR-এর build চললে সেটি শেষ হওয়া পর্যন্ত অপেক্ষা করো। LAN APK `output/SmartShop-Phone.apk`-এ তৈরি হবে। Download address Terminal ও `output/phone-connection.txt`-এ থাকবে।

## সাধারণ সমস্যা

| যা দেখছ | যা করবে |
| --- | --- |
| QR দেখা যাচ্ছে না | QR workflow-এর জন্য `npm run dev:phone` চালাও এবং `SMARTSHOP_STARTUP_APK=0` দিয়ে চালানো থাকলে server restart করো। Build output-এ Java, SDK বা network error আছে কি না দেখো। |
| `unauthorized` বা ফাঁকা device list | ফোন unlock করো, data cable ও USB port পরীক্ষা করো, তারপর নিজের Mac-এর USB debugging prompt-এ **Allow** দাও। |
| App খোলে, কিন্তু data বা ছবি আসে না | Mac-এ `curl -fsS http://localhost:3001/api/health` চালাও। Phone connection settings-এ address মিলিয়ে USB reverse অথবা Wi-Fi connection যাচাই করো। |
| `Port 5173 is already in use` | [চলতি SmartShop browser](http://localhost:5173) বা health endpoint পরীক্ষা করো। Restart করতে আগের SmartShop Terminal থেকে server বন্ধ করো। |
| Wi-Fi বদলের পরে connection কেটে যায় | Mac-এর বর্তমান LAN IP দিয়ে **Test connection → Save and reconnect** করো। Guest Wi-Fi-তে Mac ও ফোন একে অন্যের সঙ্গে সংযোগ করতে না-ও পারে। |
| PDF নামাতে চাও | Invoice, **Reports & PDFs** বা **Crystal Report → Preview report → Download PDF** থেকে download চাপো। Android-এর file picker এলে filename ও folder বেছে **Save** দাও। |

[শুরু করার গাইড](../START_HERE_BN.md) · [কোন data কোথায় থাকে](DATA_LOCATIONS_BN.md) · [ক্লাসে দেখানোর গাইড](CLASS_DEMO_BN.md)
