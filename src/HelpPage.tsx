import { PlaySquare } from 'lucide-react';
import './tutorial.css';

const tutorialVideoId = 'KAczcMI9UZg';
const tutorialEmbed = `https://www.youtube.com/embed/${tutorialVideoId}?playsinline=1`;
const tutorialWatch = `https://www.youtube.com/watch?v=${tutorialVideoId}`;

const tourChapters = [
  { time: '0:03', title: 'Overview', description: 'আজকের বিক্রি, লাভ, খরচ ও কম স্টকের সতর্কতা দেখো।' },
  { time: '0:08', title: 'Products & stock', description: 'পণ্য খুঁজে দাম, মজুত ও স্টকের অবস্থা দেখো।' },
  { time: '0:13', title: 'Add product', description: 'নাম, ক্যাটাগরি, দাম ও শুরুর স্টক দিয়ে নতুন পণ্য যোগ করো।' },
  { time: '0:18', title: 'Add purchase', description: 'পণ্য, পরিমাণ ও একক দাম দিয়ে কেনাকাটা রেকর্ড করো।' },
  { time: '0:23', title: 'New sale', description: 'পণ্য বেছে পরিমাণ, গ্রাহক ও পেমেন্টের তথ্য দিয়ে বিক্রি নিশ্চিত করো।' },
  { time: '0:28', title: 'Record expense', description: 'খরচের বিবরণ, পরিমাণ ও তারিখ দিয়ে খরচ রেকর্ড করো।' },
  { time: '0:32', title: 'Reports & PDFs', description: 'রিপোর্টের ধরন ও তারিখ বেছে PDF ডাউনলোড করো।' },
  { time: '0:37', title: 'Crystal Report', description: 'শুরু ও শেষের তারিখ বেছে দোকানের রিপোর্ট প্রিভিউ করো।' },
  { time: '0:44', title: 'AI Business Summary', description: 'বিক্রি, লাভ ও বাকি টাকার হিসাব নিয়ে প্রশ্ন করে AI সারাংশ দেখো।' },
  { time: '0:51', title: 'Promotional Caption', description: 'Facebook বা WhatsApp-এর জন্য পণ্যের প্রচারণার ক্যাপশন তৈরি ও কপি করো।' },
  { time: '0:58', title: 'AI Comment Reply', description: 'পণ্যের মন্তব্যের উত্তর AI দিয়ে খসড়া করো, তারপর দেখে পোস্ট করো।' },
  { time: '1:05', title: 'Ask SmartShop', description: 'বাজেটের মধ্যে কী কী পণ্য পাওয়া যায়, SmartShop-কে প্রশ্ন করো।' },
  { time: '1:12', title: 'Customers', description: 'গ্রাহক খুঁজে বাকি টাকা, কেনাকাটার ইতিহাস ও পেমেন্ট দেখো।' },
  { time: '1:17', title: 'Staff access', description: 'দোকানের মালিক হিসেবে নিবন্ধিত অ্যাকাউন্টে স্টাফের অনুমতি দাও বা সরাও।' },
  { time: '1:22', title: 'Shop products', description: 'নাম বা ক্যাটাগরি দিয়ে দোকানের পণ্য খুঁজে দাম ও স্টক দেখো।' },
  { time: '1:27', title: 'Reviews & comments', description: 'পণ্যের রিভিউ পড়ো এবং সাইন ইন করে রিভিউ বা মন্তব্য যোগ করো।' },
  { time: '1:32', title: 'Visit our shop', description: 'দোকানের ঠিকানা, খোলার সময় ও ম্যাপ দেখো।' },
];

export function HelpPage() {
  return <section className="panel tutorial-panel" aria-labelledby="tutorial-title">
    <div className="tutorial-heading">
      <span className="tutorial-icon"><PlaySquare size={22} aria-hidden="true" /></span>
      <div>
        <h2 id="tutorial-title">SmartShop quick tour</h2>
        <p lang="bn">SmartShop-এ পণ্য, স্টক, বিক্রি, গ্রাহক, রিপোর্ট ও AI ফিচার কীভাবে ব্যবহার করতে হয় দেখো।</p>
      </div>
    </div>
    <iframe className="tutorial-video" title="SmartShop quick tour on YouTube" src={tutorialEmbed}
      referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture" allowFullScreen />
    <details className="tutorial-steps" lang="bn">
      <summary>ভিডিওর বিষয় ও সময়</summary>
      <ol>
        {tourChapters.map(({ time, title, description }) => <li key={time}>
          <strong lang="en">{time} {title}</strong> — {description}
        </li>)}
      </ol>
    </details>
    <a className="tutorial-watch-link" href={tutorialWatch} target="_blank" rel="noopener">Watch on YouTube</a>
  </section>;
}
