<img src="public/favicon.svg" alt="SmartShop app icon" width="56" height="56">

# SmartShop

**Inventory, sales and a customer storefront for one shop.**

SmartShop helps owners and staff track stock, record sales and purchases, collect customer dues, and export invoices and reports. Customers can browse available products, join live product discussions and find the shop. The Android app and browser share the same local shop server.

**CSE 510 Mobile App Lab · Android 1.15 and browser**

[Watch the demo](https://www.youtube.com/watch?v=KAczcMI9UZg) · [Class demo guide](docs/CLASS_DEMO_BN.md) · [Database ERD](docs/SmartShop_ERD.pdf) · [Run locally](#run-locally)

[![SmartShop customer storefront with product photos, search and category filters](docs/screenshots/storefront.webp)](docs/screenshots/storefront.webp)

## What you can do

| Role | What SmartShop supports |
| --- | --- |
| **Owner** | See sales, profit, expenses and low-stock alerts. Manage products, shop settings and staff access. Export reports and use Gemini for business summaries. |
| **Staff** | Record sales and purchases, track stock and expenses, manage customer balances and download invoices. |
| **Customer** | Browse a searchable, paginated catalog. Rate products, reply in discussions, see live reactions, and find the shop on an embedded Google Map. |

- **Checkout and records.** Record a sale for today or an earlier date. See previous dues at checkout, collect outstanding payments, and download invoices and customer history as PDFs.
- **Photo category suggestions.** On **Add product**, choose a photo and let LiteRT suggest a category. The Android app runs the bundled model, and the browser uses LiteRT.js to classify the image locally.
- **Gemini features.** Ask about products and budgets in the storefront, compare sales in the owner dashboard, and draft product descriptions, promotional captions and comment replies for review.

## Screenshots

Select a screenshot to open it at full size. The storefront preview above is part of this gallery.

| Owner dashboard | Products and stock |
| --- | --- |
| [![Owner dashboard with sales, profit and reorder information](docs/screenshots/owner-overview.webp)](docs/screenshots/owner-overview.webp) | [![Inventory with product categories, prices and stock levels](docs/screenshots/products-and-stock.webp)](docs/screenshots/products-and-stock.webp) |

| Sale checkout | Stock alerts |
| --- | --- |
| [![New Sale page with product picker, sale date and customer selector](docs/screenshots/sale-checkout.webp)](docs/screenshots/sale-checkout.webp) | [<img src="docs/screenshots/stock-alerts.webp" width="280" alt="In-app stock alerts and reorder thresholds">](docs/screenshots/stock-alerts.webp) |

<details>
<summary><strong>Customers, shop settings and staff access</strong></summary>

| Customer directory | Shop settings |
| --- | --- |
| [![Customer directory with purchase and payment history controls](docs/screenshots/customers.webp)](docs/screenshots/customers.webp) | [![Shop settings for owner profile, storefront details and map location](docs/screenshots/shop-settings.webp)](docs/screenshots/shop-settings.webp) |

**Staff access**

[<img src="docs/screenshots/staff-access.webp" width="720" alt="Staff access page with Owner, Staff and Customer roles">](docs/screenshots/staff-access.webp)

</details>

<details>
<summary><strong>Reports, product reviews, map and help video</strong></summary>

| Report date range | Product reviews and discussion |
| --- | --- |
| [![Crystal Report dialog with From and To date selectors](docs/screenshots/crystal-report.webp)](docs/screenshots/crystal-report.webp) | [<img src="docs/screenshots/product-reviews.webp" width="360" alt="Product details with live star ratings and discussion">](docs/screenshots/product-reviews.webp) |

| Shop location | Embedded tutorial |
| --- | --- |
| [![Visit our shop page with a Google Map and directions button](docs/screenshots/shop-map.webp)](docs/screenshots/shop-map.webp) | [![SmartShop Help page with the YouTube quick tour embedded in the app](docs/screenshots/embedded-tutorial.webp)](docs/screenshots/embedded-tutorial.webp) |

</details>

<details>
<summary><strong>Gemini in the storefront and owner tools</strong></summary>

| Shopping assistant | Business summary |
| --- | --- |
| [<img src="docs/screenshots/ai-shopping-assistant.webp" width="360" alt="Ask SmartShop gives budget-based suggestions in Bangla">](docs/screenshots/ai-shopping-assistant.webp) | [<img src="docs/screenshots/ai-business-summary.webp" width="360" alt="Gemini compares two days of sales in Bangla">](docs/screenshots/ai-business-summary.webp) |

| Promotional caption | Comment reply draft |
| --- | --- |
| [<img src="docs/screenshots/ai-promotion.webp" width="360" alt="Gemini drafts an editable promotional caption in Bangla">](docs/screenshots/ai-promotion.webp) | [<img src="docs/screenshots/ai-comment-reply.webp" width="360" alt="Gemini drafts a reply to a specific product comment">](docs/screenshots/ai-comment-reply.webp) |

</details>

## Class evaluation

The [24-item class demo guide](docs/CLASS_DEMO_BN.md) maps each course requirement to a screen, an action to demonstrate and the corresponding source file. **20 items are complete, 3 are partial and 1 is awaiting announcement.**

| Evidence | What to open |
| --- | --- |
| **Video walkthrough** | [SmartShop quick tour](https://www.youtube.com/watch?v=KAczcMI9UZg), also available under **Help** in the app. |
| **Database design** | [Three-page ERD](docs/SmartShop_ERD.pdf) and [schema notes](docs/ERD.md) covering 19 SQLite tables and 25 foreign keys. |
| **Development workflow** | [Commit history](https://github.com/KawsarAhmed360/Mobile-Apps/commits/main/) and [GitHub Actions](https://github.com/KawsarAhmed360/Mobile-Apps/actions). |
| **Local validation** | Web build and all 81 automated tests passed on 8 December 2026. The Android debug APK build passed on 7 December. |

The three partial items are **email and phone verification** (email configured, SMS disabled), **cloud uploads** (local image upload and display work), and **SAP Crystal Reports** (SmartShop PDF and XML export work, and SAP rendering requires a Windows runtime and `.rpt` template). [SAP export setup](crystal/README.md)

## Run locally

Install **Node.js 24**, then open the SmartShop folder in a terminal on your Mac. On first setup, install the locked dependencies and create `.env` from the example if needed.

```bash
npm ci
[ -f .env ] || cp .env.example .env
SMARTSHOP_STARTUP_APK=0 npm run dev
```

Open [SmartShop](http://localhost:5173). The [REST health endpoint](http://localhost:3001/api/health) runs on port `3001`. Browser-only startup skips building a phone APK. To configure Firebase email verification or Gemini, see the settings and comments in [.env.example](.env.example).

### Use a physical Android phone

Install **Java 21** and the **Android SDK** on the Mac. Enable USB debugging on the phone, connect it with a data cable, and approve the Mac when prompted. Stop a previous SmartShop server before switching to this setup.

**Download by QR**

Run `npm run dev:phone` and wait for **SmartShop latest APK** in the terminal. Scan the QR with the phone, then download and install the APK. The QR image is also saved as `output/SmartShop-Latest-QR.png`.

**Build and install directly over USB**

In the first terminal, run `SMARTSHOP_STARTUP_APK=0 npm run dev:phone` and leave it running. In a second terminal, run `npm run android:usb`. This builds the APK, installs it on the connected physical phone and connects the phone to the Mac's local API over USB.

Keep the Mac server running during the demo. For Wi-Fi instead of USB, connect both devices to the same network and follow the LAN instructions in the phone guide.

[বাংলায় শুরু করার গাইড](START_HERE_BN.md) · [USB, Wi-Fi ও APK QR নির্দেশনা](docs/PHONE_INSTALL_BN.md)

### Useful commands

| Command | When to use it |
| --- | --- |
| `npm run doctor` | Check Node.js, project dependencies, Java 21 and the Android SDK. |
| `npm run dev` | Start the Mac browser interface and local API. Startup also attempts the APK QR build when enabled. |
| `SMARTSHOP_STARTUP_APK=0 npm run dev` | Start the browser and API while skipping Android preparation. |
| `npm run dev:phone` | Start the server for USB or Wi-Fi use and prepare the latest APK QR. |
| `npm run android:phone` | Build a Wi-Fi APK as `output/SmartShop-Phone.apk` and print its local download URL. |
| `npm run android:usb` | Build, connect, install and open SmartShop on an authorized USB phone. |
| `npm run android:sync` | Build the web interface and copy it into the Capacitor Android project. |
| `npm run android:build` | Build a debug APK from the currently synced Android project. |
| `npm run owner:code` | Read the private one-time activation code for the first shop owner. |
| `npm run typecheck` · `npm run build` · `npm test` | Check TypeScript, build the web interface and run the automated suite. |
| `curl -fsS http://localhost:3001/api/health` | Check whether the local API is responding. |

### Accounts and shop data

Public signup creates a customer account. On a fresh setup, run `npm run owner:code` to get the private activation code for the first owner. The owner can grant or revoke staff access under **Shop settings → Staff access**. Separate browser windows can hold independent sessions, and Android remembers its selected session across app restarts.

The local database stores shop records, accounts and upload metadata. Images in this setup are stored under `.data/uploads`. [Where SmartShop stores its data](docs/DATA_LOCATIONS_BN.md)

## Code and technology

| Area | Implementation | Source |
| --- | --- | --- |
| Interface | React, TypeScript, Tailwind CSS, Framer Motion and Vite | [`src/`](src/), [`vite.config.ts`](vite.config.ts) |
| Android | Capacitor, native PDF saving and LiteRT photo classification | [`android/`](android/), [`scripts/`](scripts/) |
| Server | Node.js, Express REST API, tRPC catalog queries and server-sent events for live updates | [`server/`](server/), [`shared/`](shared/) |
| Data and integrations | SQLite, JWT sessions, Firebase email verification, Gemini and LiteRT.js | [Database notes](docs/ERD.md), [Integration settings](.env.example) |
| Checks | TypeScript, Node test runner and GitHub Actions | [`tests/`](tests/), [Workflow](.github/workflows/check.yml) |

[Course requirements](docs/SMARTSHOP_REQUIREMENTS.md) · [Implementation notes](docs/IMPLEMENTATION_STATUS.md)
