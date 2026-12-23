// Long-form page text. All of it is written for this site and trusted as HTML.

export const ARTICLES = {
  'stop-spam': {
    image: 'img/spam.webp',
    en: {
      title: 'How to stop spam before it starts',
      intro: 'Most spam begins with one form you filled in once. Here is how to keep your real address out of it.',
      body: `
<p>Filters catch a lot of junk, but they work after your address has already spread. The easier fix is to give it to fewer places.</p>
<h2>Sort sites into two groups</h2>
<p>Use your real address for anything you will need next year: your bank, your job, your doctor, shops you have paid. Use a temporary address for one-time downloads, discount pop-ups, and forums you only want to read.</p>
<h2>Find out who shared your address</h2>
<p>Give each site its own temporary address. If junk turns up in one of them, you know exactly which site passed it on.</p>
<h2>Never click “unsubscribe” in obvious spam</h2>
<p>With a company you know, unsubscribing works. With a stranger, the click only confirms that somebody reads the mailbox. Delete it instead.</p>`,
    },
    bn: {
      title: 'স্প্যাম শুরু হওয়ার আগেই থামান',
      intro: 'বেশিরভাগ স্প্যাম শুরু হয় একবার পূরণ করা কোনো একটা ফর্ম থেকে। আসল ঠিকানা কীভাবে বাঁচাবেন দেখুন।',
      body: `
<p>ফিল্টার অনেক জাঙ্ক মেইল আটকায়, কিন্তু ততক্ষণে আপনার ঠিকানা ছড়িয়ে গেছে। সহজ সমাধান হলো কম জায়গায় ঠিকানা দেওয়া।</p>
<h2>সাইটগুলোকে দুই ভাগে ভাগ করুন</h2>
<p>যেগুলো আগামী বছরও লাগবে, যেমন ব্যাংক, চাকরি, ডাক্তার, যে দোকানে টাকা দিয়েছেন, সেখানে আসল ঠিকানা দিন। একবারের ডাউনলোড, ডিসকাউন্ট পপ-আপ বা শুধু পড়ার ফোরামে অস্থায়ী ঠিকানা দিন।</p>
<h2>কে আপনার ঠিকানা দিয়েছে খুঁজে বের করুন</h2>
<p>প্রতিটি সাইটে আলাদা অস্থায়ী ঠিকানা দিন। কোনো একটাতে জাঙ্ক মেইল এলে বুঝবেন ঠিক কোন সাইট ঠিকানাটি অন্যকে দিয়েছে।</p>
<h2>স্পষ্ট স্প্যামে “unsubscribe” চাপবেন না</h2>
<p>পরিচিত কোম্পানির ক্ষেত্রে এটি কাজ করে। অচেনা প্রেরকের ক্ষেত্রে ক্লিক করলে শুধু নিশ্চিত হয় যে কেউ মেইলটি পড়ছে। তাই মুছে ফেলুন।</p>`,
    },
  },
  'public-wifi': {
    image: 'img/wifi.webp',
    en: {
      title: 'Public Wi-Fi that asks for your email',
      intro: 'Cafés and airports often want an address before you get online. You can stay connected without joining a mailing list.',
      body: `
<p>The sign-in page of a public network usually collects addresses for marketing. A temporary address gets you through the form.</p>
<h2>Get the address first</h2>
<p>If the network needs you to click a link in an email, open FAST EMAIL on mobile data before you join, and copy the address. Many networks give you a few minutes online to confirm.</p>
<h2>What it doesn’t protect</h2>
<p>A temporary address hides your email, nothing else. On an open network, check for the padlock in the address bar, and leave banking for a connection you trust.</p>`,
    },
    bn: {
      title: 'পাবলিক Wi-Fi যখন ইমেইল চায়',
      intro: 'ক্যাফে বা এয়ারপোর্টে ইন্টারনেট পেতে প্রায়ই ইমেইল দিতে হয়। মেইলিং লিস্টে না ঢুকেও সংযোগ পাওয়া যায়।',
      body: `
<p>পাবলিক নেটওয়ার্কের সাইন-ইন পাতা সাধারণত মার্কেটিংয়ের জন্য ঠিকানা সংগ্রহ করে। অস্থায়ী ঠিকানা দিয়েই ফর্মটি পার হওয়া যায়।</p>
<h2>আগে ঠিকানা নিয়ে নিন</h2>
<p>নেটওয়ার্ক যদি ইমেইলের লিংকে ক্লিক করতে বলে, তাহলে যুক্ত হওয়ার আগে মোবাইল ডেটায় FAST EMAIL খুলে ঠিকানা কপি করুন। অনেক নেটওয়ার্ক নিশ্চিত করার জন্য কয়েক মিনিট ইন্টারনেট দেয়।</p>
<h2>যা এটি রক্ষা করে না</h2>
<p>অস্থায়ী ঠিকানা শুধু আপনার ইমেইল লুকায়। খোলা নেটওয়ার্কে ঠিকানা বারে তালা চিহ্ন দেখুন, আর ব্যাংকের কাজ বিশ্বস্ত সংযোগে করুন।</p>`,
    },
  },
  'test-signup-emails': {
    image: 'img/testing.webp',
    en: {
      title: 'Test your own app’s sign-up emails',
      intro: 'Building a website? Check your welcome and password-reset emails with fresh inboxes.',
      body: `
<p>Your own mailbox is a poor test. It already trusts you, and it fills up with near-identical messages. A clean inbox shows what a new user gets.</p>
<h2>A short test run</h2>
<ol>
<li>Create an address here and sign up on your app with it.</li>
<li>Check the sender name, the subject and how long delivery took.</li>
<li>Read the email before you show images. Can you still find the main button?</li>
<li>Open the link, then try it a second time. It should fail politely.</li>
<li>Repeat with a new address for the password reset.</li>
</ol>
<h2>Keep test data fake</h2>
<p>Don’t send real customer details to a temporary inbox. Some of them can be opened by anyone who knows the name.</p>`,
    },
    bn: {
      title: 'নিজের অ্যাপের সাইন-আপ ইমেইল পরীক্ষা করুন',
      intro: 'ওয়েবসাইট বানাচ্ছেন? নতুন ইনবক্সে ওয়েলকাম আর পাসওয়ার্ড রিসেট ইমেইল দেখে নিন।',
      body: `
<p>নিজের মেইলবক্সে পরীক্ষা ঠিকমতো হয় না। সেটি আপনাকে আগে থেকেই চেনে, আর প্রায় একই রকম মেইলে ভরে যায়। খালি ইনবক্সে দেখা যায় নতুন ব্যবহারকারী কী পায়।</p>
<h2>ছোট একটি পরীক্ষা</h2>
<ol>
<li>এখানে একটি ঠিকানা বানিয়ে আপনার অ্যাপে সাইন আপ করুন।</li>
<li>প্রেরকের নাম, বিষয় আর পৌঁছাতে কত সময় লাগল দেখুন।</li>
<li>ছবি দেখানোর আগে ইমেইলটি পড়ুন। মূল বাটনটি কি খুঁজে পান?</li>
<li>লিংকটি খুলুন, তারপর আবার চেষ্টা করুন। দ্বিতীয়বার ভদ্রভাবে ব্যর্থ হওয়া উচিত।</li>
<li>নতুন ঠিকানা দিয়ে পাসওয়ার্ড রিসেট পরীক্ষা করুন।</li>
</ol>
<h2>আসল তথ্য দেবেন না</h2>
<p>অস্থায়ী ইনবক্সে গ্রাহকের আসল তথ্য পাঠাবেন না। কিছু ইনবক্স নাম জানলেই যে কেউ খুলতে পারে।</p>`,
    },
  },
  'spot-phishing': {
    image: 'img/phishing.webp',
    en: {
      title: 'Five signs an email is phishing',
      intro: 'Fake emails copy the look of real companies. These checks take less than a minute.',
      body: `
<p>Phishing works by hurrying you. Slow down and look at these five things.</p>
<ol>
<li><strong>The address after the @.</strong> A display name can say anything. The domain is harder to fake.</li>
<li><strong>A deadline.</strong> “Your account closes today” is there to stop you thinking.</li>
<li><strong>The real link.</strong> On a computer, hover over it. On a phone, press and hold. Does it go where the text says?</li>
<li><strong>A request for a code.</strong> No real company asks you to send back a login code.</li>
<li><strong>An attachment you didn’t expect.</strong> Ask the sender another way before you open it.</li>
</ol>
<p>Not sure? Don’t use the link. Type the company’s address into your browser and sign in there.</p>`,
    },
    bn: {
      title: 'ফিশিং ইমেইল চেনার পাঁচটি উপায়',
      intro: 'ভুয়া ইমেইল দেখতে আসল কোম্পানির মতোই হয়। এক মিনিটেরও কম সময়ে যাচাই করুন।',
      body: `
<p>ফিশিং কাজ করে আপনাকে তাড়াহুড়ো করিয়ে। থামুন, আর এই পাঁচটি জিনিস দেখুন।</p>
<ol>
<li><strong>@ চিহ্নের পরের অংশ।</strong> প্রেরকের নামে যা খুশি লেখা যায়, কিন্তু ডোমেইন নকল করা কঠিন।</li>
<li><strong>সময়ের চাপ।</strong> “আজই আপনার অ্যাকাউন্ট বন্ধ হবে” লেখা হয় যেন আপনি ভাবার সময় না পান।</li>
<li><strong>আসল লিংক।</strong> কম্পিউটারে লিংকের উপর মাউস রাখুন, ফোনে চেপে ধরে রাখুন। লেখায় যা বলা আছে সেখানেই যাচ্ছে তো?</li>
<li><strong>কোড চাওয়া।</strong> কোনো আসল কোম্পানি লগইন কোড ফেরত পাঠাতে বলে না।</li>
<li><strong>অপ্রত্যাশিত ফাইল।</strong> খোলার আগে অন্য উপায়ে প্রেরককে জিজ্ঞেস করুন।</li>
</ol>
<p>নিশ্চিত নন? লিংকে যাবেন না। ব্রাউজারে কোম্পানির ঠিকানা নিজে লিখে সেখানে সাইন ইন করুন।</p>`,
    },
  },
};

export const PAGES = {
  about: {
    en: {
      title: 'What is Disposable Temporary Email?',
      body: `
<p><strong>Disposable email</strong> is an address you use for a short time and then forget. It receives real messages, but it isn’t linked to your name or your main mailbox. You may also know it as temp mail, throwaway email or burner mail.</p>
<p>Many websites, forums and Wi-Fi networks ask for an email before they let you read, comment or download. Give them a temporary address, and any newsletters that follow never reach you.</p>
<h2>How it works</h2>
<p>When you open this page, a new address is created for you. Copy it, paste it wherever an email is needed, and come back here. New messages appear in the inbox by themselves, usually within seconds. There is nothing to install and no account to make.</p>
<h2>When to use one</h2>
<ul>
<li><strong>One-time sign-ups.</strong> Read an article, download a file or join public Wi-Fi without getting newsletters afterwards.</li>
<li><strong>Testing your own app.</strong> Create several clean inboxes and check your confirmation emails.</li>
<li><strong>Loyalty cards and offers.</strong> If the shop’s customer list leaks, your real address isn’t in it.</li>
<li><strong>Forums and groups.</strong> Take part without showing your personal email.</li>
</ul>
<h2>When not to use one</h2>
<p>Don’t use a temporary address for banking, work, health, or any account you want to keep. If you lose the address, you can’t reset the password later. Some websites also refuse temporary domains.</p>
<h2>What makes a good temporary email service?</h2>
<ul>
<li>A new address with one click, and as many as you need.</li>
<li>No registration and no personal details.</li>
<li>Freedom to choose your own name.</li>
<li>Protection from tracking images inside emails.</li>
</ul>`,
    },
    bn: {
      title: 'অস্থায়ী ইমেইল কী?',
      body: `
<p><strong>অস্থায়ী ইমেইল</strong> হলো এমন একটি ঠিকানা যা অল্প সময় ব্যবহার করে ভুলে যেতে পারেন। এতে আসল মেইল আসে, কিন্তু আপনার নাম বা মূল মেইলবক্সের সাথে এর কোনো সম্পর্ক নেই। একে temp mail, throwaway email বা burner mail-ও বলা হয়।</p>
<p>অনেক ওয়েবসাইট, ফোরাম আর Wi-Fi কিছু পড়া, মন্তব্য করা বা ডাউনলোডের আগে ইমেইল চায়। সেখানে অস্থায়ী ঠিকানা দিন, পরের নিউজলেটারগুলো আর আপনার কাছে পৌঁছাবে না।</p>
<h2>কীভাবে কাজ করে</h2>
<p>এই পাতা খুললেই আপনার জন্য নতুন একটি ঠিকানা তৈরি হয়। কপি করে যেখানে দরকার সেখানে দিন, তারপর এখানে ফিরে আসুন। নতুন মেইল নিজে থেকেই ইনবক্সে দেখা যাবে, সাধারণত কয়েক সেকেন্ডে। কিছু ইনস্টল বা অ্যাকাউন্ট খোলার দরকার নেই।</p>
<h2>কখন ব্যবহার করবেন</h2>
<ul>
<li><strong>একবারের সাইন-আপ।</strong> লেখা পড়া, ফাইল ডাউনলোড বা পাবলিক Wi-Fi, পরে নিউজলেটার আসবে না।</li>
<li><strong>নিজের অ্যাপ পরীক্ষা।</strong> কয়েকটি নতুন ইনবক্স বানিয়ে কনফার্মেশন ইমেইল দেখে নিন।</li>
<li><strong>লয়্যালটি কার্ড আর অফার।</strong> দোকানের গ্রাহক তালিকা ফাঁস হলেও আপনার আসল ঠিকানা সেখানে থাকবে না।</li>
<li><strong>ফোরাম আর গ্রুপ।</strong> ব্যক্তিগত ইমেইল না দেখিয়েই অংশ নিন।</li>
</ul>
<h2>কখন ব্যবহার করবেন না</h2>
<p>ব্যাংক, চাকরি, স্বাস্থ্য বা যে অ্যাকাউন্ট রাখতে চান সেখানে অস্থায়ী ঠিকানা দেবেন না। ঠিকানা হারালে পরে পাসওয়ার্ড রিসেট করা যাবে না। কিছু ওয়েবসাইট অস্থায়ী ডোমেইন গ্রহণও করে না।</p>
<h2>ভালো অস্থায়ী ইমেইল সার্ভিস কেমন হয়?</h2>
<ul>
<li>এক ক্লিকে নতুন ঠিকানা, যতগুলো দরকার।</li>
<li>রেজিস্ট্রেশন বা ব্যক্তিগত তথ্য লাগে না।</li>
<li>নিজের পছন্দের নাম দেওয়া যায়।</li>
<li>ইমেইলের ভেতরের ট্র্যাকিং ছবি আটকানো থাকে।</li>
</ul>`,
    },
  },
  faq: {
    en: {
      title: 'Frequently asked questions',
      body: `
<h2>Do I need to register?</h2><p>No. An address is ready as soon as you open the page.</p>
<h2>How long are emails kept?</h2><p>About 1 hour on most domains, up to 7 days on password-protected ones, and 24 hours on new Gmail addresses. The line under your inbox shows the time for your current address. Copy anything important before then.</p>
<h2>How long does the address last?</h2><p>You can keep using it until you delete it or the mail service retires its domain. It is saved in this browser, so clearing your browser data removes it from the list.</p>
<h2>My email hasn’t arrived. What should I do?</h2><p>Press <strong>Refresh</strong>, check that you copied the whole address, and ask the website to send it again. If nothing comes after a few minutes, the website may block temporary domains. Press <strong>Change</strong> and try another domain. Some websites block every temporary domain. There you can use a <a href="#/gmail">version of your Gmail address</a>.</p>
<h2>Can I choose my own address?</h2><p>Yes. Press <strong>Change</strong>, type a name and choose a domain.</p>
<h2>Can other people read my emails?</h2><p>Most domains have no password, so anyone who types the same name sees the same inbox. Random names are hard to guess. The Change page tells you when a domain is protected with a password.</p>
<h2>Can I send emails?</h2><p>No. FAST EMAIL only receives.</p>
<h2>Can I open my inbox on my phone?</h2><p>Yes. Press the QR button next to your address and scan the code.</p>
<h2>Can I download attachments?</h2><p>On password-protected domains, yes. On the others you only see the file names.</p>`,
    },
    bn: {
      title: 'সাধারণ প্রশ্ন',
      body: `
<h2>রেজিস্ট্রেশন করতে হবে?</h2><p>না। পাতা খুললেই ঠিকানা প্রস্তুত।</p>
<h2>ইমেইল কতক্ষণ থাকে?</h2><p>বেশিরভাগ ডোমেইনে প্রায় ১ ঘণ্টা, পাসওয়ার্ড-সুরক্ষিত ডোমেইনে সর্বোচ্চ ৭ দিন, আর নতুন Gmail ঠিকানায় ২৪ ঘণ্টা। ইনবক্সের নিচে আপনার বর্তমান ঠিকানার সময় লেখা থাকে। দরকারি কিছু থাকলে আগেই কপি করে রাখুন।</p>
<h2>ঠিকানা কতদিন চলে?</h2><p>আপনি মুছে না ফেলা পর্যন্ত, অথবা মেইল সার্ভিস ডোমেইনটি বন্ধ না করা পর্যন্ত। ঠিকানা এই ব্রাউজারে সেভ থাকে, তাই ব্রাউজারের ডেটা মুছলে তালিকা থেকেও চলে যাবে।</p>
<h2>ইমেইল আসেনি, কী করব?</h2><p><strong>রিফ্রেশ</strong> চাপুন, পুরো ঠিকানা কপি হয়েছে কি না দেখুন, আর ওয়েবসাইটকে আবার পাঠাতে বলুন। কয়েক মিনিটেও না এলে হয়তো ওয়েবসাইটটি অস্থায়ী ডোমেইন ব্লক করে। <strong>পরিবর্তন</strong> চেপে অন্য ডোমেইন দিয়ে চেষ্টা করুন। কিছু ওয়েবসাইট সব অস্থায়ী ডোমেইন ব্লক করে, সেখানে <a href="#/gmail">আপনার Gmail ঠিকানার নতুন রূপ</a> দিতে পারেন।</p>
<h2>নিজের পছন্দের ঠিকানা নেওয়া যায়?</h2><p>হ্যাঁ। <strong>পরিবর্তন</strong> চেপে নাম লিখুন আর ডোমেইন বেছে নিন।</p>
<h2>অন্য কেউ আমার ইমেইল পড়তে পারবে?</h2><p>বেশিরভাগ ডোমেইনে পাসওয়ার্ড নেই, তাই কেউ একই নাম লিখলে একই ইনবক্স দেখবে। এলোমেলো নাম অনুমান করা কঠিন। কোনো ডোমেইন পাসওয়ার্ড দিয়ে সুরক্ষিত হলে পরিবর্তন পাতায় লেখা থাকে।</p>
<h2>ইমেইল পাঠানো যায়?</h2><p>না। FAST EMAIL শুধু ইমেইল গ্রহণ করে।</p>
<h2>ফোনে ইনবক্স খোলা যায়?</h2><p>হ্যাঁ। ঠিকানার পাশের QR বাটন চেপে কোডটি স্ক্যান করুন।</p>
<h2>সংযুক্ত ফাইল ডাউনলোড করা যায়?</h2><p>পাসওয়ার্ড-সুরক্ষিত ডোমেইনে যায়। অন্যগুলোতে শুধু ফাইলের নাম দেখা যায়।</p>`,
    },
  },
  privacy: {
    en: {
      title: 'Privacy',
      body: `
<h2>What FAST EMAIL stores</h2><p>Nothing on a server of its own, except for new Gmail addresses, described below. Your addresses, their passwords, your language, the Gmail address you typed and which emails you have read are saved in this browser. Clearing your browser data removes all of it.</p>
<h2>Who receives your email</h2><p>Your browser connects directly to Guerrilla Mail or Mail.gw, which receive and hold the messages. They can see your IP address and the emails sent to your temporary address. Their own privacy rules apply.</p>
<h2>New Gmail addresses</h2><p>These addresses, when offered, all belong to one Gmail mailbox run by the owner of FAST EMAIL. Other visitors can’t see your emails, but the owner and Google can, and the emails stay in that mailbox after your 24 hours end unless you delete them. For two weeks the mailbox also keeps the address you got and a scrambled mark of your IP address, to stop the same address going to someone else and to limit misuse.</p>
<h2>Images and links</h2><p>Images in emails stay hidden until you choose to show them. Scripts in emails never run. Links open in a new tab, and the website you visit can see your visit as usual.</p>
<h2>Cookies and tracking</h2><p>FAST EMAIL sets no cookies and has no ads or analytics. The company that hosts the website may keep ordinary access logs.</p>`,
    },
    bn: {
      title: 'গোপনীয়তা',
      body: `
<h2>FAST EMAIL কী সেভ করে</h2><p>নিচে বলা নতুন Gmail ঠিকানা ছাড়া নিজস্ব কোনো সার্ভারে কিছুই না। আপনার ঠিকানা, পাসওয়ার্ড, ভাষা, আপনার লেখা Gmail ঠিকানা আর কোন ইমেইল পড়েছেন, সব এই ব্রাউজারে সেভ থাকে। ব্রাউজারের ডেটা মুছলে সবই চলে যায়।</p>
<h2>আপনার ইমেইল কে গ্রহণ করে</h2><p>আপনার ব্রাউজার সরাসরি Guerrilla Mail বা Mail.gw-এর সাথে যুক্ত হয়। তারাই ইমেইল গ্রহণ করে ও রাখে। তারা আপনার IP ঠিকানা আর অস্থায়ী ঠিকানায় আসা ইমেইল দেখতে পারে। তাদের নিজস্ব গোপনীয়তা নীতি প্রযোজ্য।</p>
<h2>নতুন Gmail ঠিকানা</h2><p>এই ঠিকানাগুলো চালু থাকলে সবগুলোই FAST EMAIL-এর মালিকের একটি Gmail মেইলবক্সের। অন্য ব্যবহারকারীরা আপনার ইমেইল দেখতে পান না, তবে মালিক আর Google দেখতে পারেন। আপনি না মুছলে ২৪ ঘণ্টা পরেও ইমেইল সেই মেইলবক্সে থেকে যায়। একই ঠিকানা যেন অন্য কেউ না পান আর অপব্যবহার কমে, সেজন্য আপনার ঠিকানা আর আপনার IP-র একটি সাংকেতিক চিহ্ন দুই সপ্তাহ সেখানে রাখা হয়।</p>
<h2>ছবি আর লিংক</h2><p>আপনি না চাওয়া পর্যন্ত ইমেইলের ছবি লুকানো থাকে। ইমেইলের ভেতরের স্ক্রিপ্ট কখনো চলে না। লিংক নতুন ট্যাবে খোলে, আর সেই ওয়েবসাইট স্বাভাবিকভাবেই আপনার ভিজিট দেখতে পায়।</p>
<h2>কুকি আর ট্র্যাকিং</h2><p>FAST EMAIL কোনো কুকি ব্যবহার করে না, বিজ্ঞাপন বা অ্যানালিটিক্সও নেই। যে কোম্পানি ওয়েবসাইট হোস্ট করে তারা সাধারণ অ্যাক্সেস লগ রাখতে পারে।</p>`,
    },
  },
  terms: {
    en: {
      title: 'Terms of use',
      body: `
<h2>Fair use</h2><p>Use FAST EMAIL for lawful purposes only. Don’t use it for fraud, harassment, abuse of other services, or automated bulk sign-ups.</p>
<h2>No guarantee</h2><p>The service is free and provided as it is. Emails can arrive late, be lost, or be deleted. Domains can change without notice.</p>
<h2>Not for sensitive data</h2><p>Don’t receive passwords, medical, financial or identity information here. Some inboxes can be read by anyone who knows the address.</p>
<h2>Mail services</h2><p>Email is received by Guerrilla Mail and Mail.gw. Their terms apply to your use of their addresses.</p>`,
    },
    bn: {
      title: 'ব্যবহারের শর্তাবলি',
      body: `
<h2>সঠিক ব্যবহার</h2><p>FAST EMAIL শুধু বৈধ কাজে ব্যবহার করুন। প্রতারণা, হয়রানি, অন্য সার্ভিসের অপব্যবহার বা স্বয়ংক্রিয়ভাবে অনেক অ্যাকাউন্ট খোলার জন্য ব্যবহার করবেন না।</p>
<h2>কোনো নিশ্চয়তা নেই</h2><p>সার্ভিসটি বিনামূল্যে, যেমন আছে তেমনই দেওয়া হচ্ছে। ইমেইল দেরিতে আসতে পারে, হারিয়ে যেতে পারে বা মুছে যেতে পারে। ডোমেইন আগে না জানিয়েই বদলাতে পারে।</p>
<h2>সংবেদনশীল তথ্যের জন্য নয়</h2><p>এখানে পাসওয়ার্ড, চিকিৎসা, আর্থিক বা পরিচয় সংক্রান্ত তথ্য নেবেন না। কিছু ইনবক্স ঠিকানা জানলেই যে কেউ পড়তে পারে।</p>
<h2>মেইল সার্ভিস</h2><p>ইমেইল গ্রহণ করে Guerrilla Mail আর Mail.gw। তাদের ঠিকানা ব্যবহারে তাদের শর্তও প্রযোজ্য।</p>`,
    },
  },
};
