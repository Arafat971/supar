// English text is the key. Each line: English | Arabic | Bangla.
// `node fast-pos/tests/i18n.test.mjs` fails when a string used in the app is missing here.
const TEXT = `
15 digits, starting and ending with 3.|15 رقمًا، تبدأ وتنتهي بالرقم 3.|১৫ সংখ্যার, শুরু ও শেষ 3 দিয়ে।
30 days|30 يومًا|৩০ দিন
4 to 8 digits.|من 4 إلى 8 أرقام.|৪ থেকে ৮ সংখ্যা।
4 to 8 digits. You need it to sign in.|من 4 إلى 8 أرقام. تحتاجه لتسجيل الدخول.|৪ থেকে ৮ সংখ্যা। ঢোকার সময় লাগবে।
7 days|7 أيام|৭ দিন
Add|إضافة|যোগ করুন
Add another payment|إضافة دفعة أخرى|আরেকটি পেমেন্ট যোগ করুন
Add at least one product.|أضف منتجًا واحدًا على الأقل.|অন্তত একটি পণ্য যোগ করুন।
Add customer|إضافة عميل|কাস্টমার যোগ করুন
Add expense|إضافة مصروف|খরচ যোগ করুন
Add product|إضافة منتج|পণ্য যোগ করুন
Add purchase|إضافة مشتريات|ক্রয় যোগ করুন
Add staff|إضافة موظف|কর্মী যোগ করুন
Add the scanned product, or complete the payment|إضافة المنتج الممسوح أو إتمام الدفع|স্ক্যান করা পণ্য যোগ, অথবা পেমেন্ট শেষ করা
Add your first product|أضف أول منتج|প্রথম পণ্য যোগ করুন
Add your products first.|أضف منتجاتك أولًا.|আগে আপনার পণ্যগুলো যোগ করুন।
Added by|أضافه|যোগ করেছেন
Address|العنوان|ঠিকানা
Admin|مدير|অ্যাডমিন
All|الكل|সব
All brands|كل الماركات|সব ব্র্যান্ড
All categories|كل الأقسام|সব ক্যাটাগরি
All customers|كل العملاء|সব কাস্টমার
All items will be removed from the cart.|ستُحذف كل الأصناف من السلة.|কার্টের সব পণ্য মুছে যাবে।
All products are above their warning level.|كل المنتجات فوق حد التنبيه.|সব পণ্যের স্টক ঠিক আছে।
All products, sales and customers on this device will be deleted. Download a backup first if you may need them.|ستُحذف كل المنتجات والمبيعات والعملاء من هذا الجهاز. نزّل نسخة احتياطية أولًا إن كنت قد تحتاجها.|এই ডিভাইসের সব পণ্য, বিক্রি ও কাস্টমার মুছে যাবে। পরে লাগতে পারে মনে হলে আগে ব্যাকআপ ডাউনলোড করুন।
Allow selling more than the stock|السماح بالبيع بأكثر من المخزون|স্টকের বেশি বিক্রি করতে দিন
Amount|المبلغ|পরিমাণ
Amount received|المبلغ المستلم|যত টাকা পেলেন
Apply|تطبيق|প্রয়োগ করুন
Arabic name|الاسم بالعربية|আরবি নাম
At the end of the day, count the drawer and close the shift.|في نهاية اليوم عُدّ الدرج وأغلق الوردية.|দিন শেষে ড্রয়ারের টাকা গুনে শিফট বন্ধ করুন।
Backup downloaded. Keep a copy off this device.|تم تنزيل النسخة. احتفظ بنسخة خارج هذا الجهاز.|ব্যাকআপ ডাউনলোড হয়েছে। একটি কপি অন্য কোথাও রাখুন।
Balance due|المتبقي|বাকি
Bank transfer|تحويل بنكي|ব্যাংক ট্রান্সফার
Barcode / SKU|الباركود|বারকোড / SKU
Blue|أزرق|নীল
Bought|المشتريات|মোট কিনেছেন
Brand|الماركة|ব্র্যান্ড
Browse products|تصفح المنتجات|সব পণ্য দেখুন
By|بواسطة|কে
By cashier|حسب الكاشير|ক্যাশিয়ার অনুযায়ী
Calculator|حاسبة|ক্যালকু­লেটর
Card|بطاقة|কার্ড
Card (mada)|بطاقة (مدى)|কার্ড (mada)
Card and transfer cannot be more than the total.|لا يمكن أن تتجاوز البطاقة والتحويل الإجمالي.|কার্ড ও ট্রান্সফার মোটের বেশি হতে পারবে না।
Cash|نقدي|ক্যাশ
Cash comes out of the open shift.|يُخصم النقد من الوردية المفتوحة.|ক্যাশ হলে খোলা শিফট থেকে কাটা হবে।
Cash counted|النقد بعد العد|গুনে পাওয়া ক্যাশ
Cash expected in drawer|النقد المتوقع في الدرج|ড্রয়ারে যত ক্যাশ থাকার কথা
Cash expenses|مصروفات نقدية|ক্যাশে খরচ
Cash in drawer|النقد في الدرج|ড্রয়ারের ক্যাশ
Cash refunds|مرتجعات نقدية|ক্যাশ ফেরত
Cashier|الكاشير|ক্যাশিয়ার
Category|القسم|ক্যাটাগরি
Change to give|الباقي للعميل|ফেরত দিতে হবে
Check the VAT number: 15 digits, starting and ending with 3.|راجع الرقم الضريبي: 15 رقمًا تبدأ وتنتهي بالرقم 3.|VAT নম্বর দেখুন: ১৫ সংখ্যা, শুরু ও শেষ 3 দিয়ে।
Check the VAT rate.|راجع نسبة الضريبة.|VAT হার দেখুন।
Check the mobile number.|راجع رقم الجوال.|মোবাইল নম্বরটি দেখুন।
Check the quantity of {x}.|راجع كمية {x}.|{x}-এর পরিমাণ দেখুন।
Choose a customer for a credit sale.|اختر عميلًا للبيع الآجل.|বাকিতে বিক্রির জন্য কাস্টমার বাছুন।
Choose customer|اختيار العميل|কাস্টমার বাছুন
Choose logo|اختر الشعار|লোগো বাছুন
Choose photo|اختر صورة|ছবি বাছুন
Clear|مسح|মুছুন
Clear sale|مسح الفاتورة|বিক্রি মুছুন
Clear this sale?|مسح هذه الفاتورة؟|এই বিক্রি মুছবেন?
Click here and scan. Leave empty to create one.|انقر هنا وامسح الباركود. اتركه فارغًا لإنشاء واحد.|এখানে ক্লিক করে স্ক্যান করুন। খালি রাখলে নতুন কোড তৈরি হবে।
Close|إغلاق|বন্ধ করুন
Close shift|إغلاق الوردية|শিফট বন্ধ
Closed|مغلق|বন্ধ
Complete sale|إتمام البيع|বিক্রি সম্পন্ন করুন
Complete with {x} on credit|إتمام مع {x} آجل|{x} বাকি রেখে সম্পন্ন করুন
Cost|التكلفة|কেনা দাম
Cost of goods|تكلفة البضاعة|পণ্যের কেনা দাম
Could not save. Nothing was changed. Try again.|تعذّر الحفظ. لم يتغير شيء. حاول مرة أخرى.|সেভ হয়নি। কিছু বদলায়নি। আবার চেষ্টা করুন।
Count the cash in the drawer before the first sale. It is used to check the drawer when you close.|عُدّ النقد في الدرج قبل أول بيع. يُستخدم لمطابقة الدرج عند الإغلاق.|প্রথম বিক্রির আগে ড্রয়ারের ক্যাশ গুনুন। বন্ধ করার সময় হিসাব মেলাতে লাগবে।
Create shop|إنشاء المتجر|দোকান তৈরি করুন
Credit sale|بيع آجل|বাকিতে বিক্রি
Currency|العملة|মুদ্রা
Current sale|الفاتورة الحالية|চলতি বিক্রি
Customer|العميل|কাস্টমার
Customer saved|تم حفظ العميل|কাস্টমার সেভ হয়েছে
Customers|العملاء|কাস্টমার
Dashboard|لوحة التحكم|ড্যাশবোর্ড
Data|البيانات|ডেটা
Date|التاريخ|তারিখ
Delete|حذف|মুছুন
Delete {no}?|حذف {no}؟|{no} মুছবেন?
Delivery|التوصيل|ডেলিভারি
Delivery charge|رسوم التوصيل|ডেলিভারি চার্জ
Demo PINs: Admin 1234, Cashier 1111|أرقام التجربة: Admin 1234، Cashier 1111|ডেমো PIN: Admin 1234, Cashier 1111
Details|التفاصيل|বিস্তারিত
Difference|الفرق|পার্থক্য
Discount|الخصم|ছাড়
Download backup|تنزيل نسخة احتياطية|ব্যাকআপ ডাউনলোড
Draft|مسودة|ড্রাফট
Drafts|المسودات|ড্রাফট
Edit|تعديل|এডিট
Edit customer|تعديل العميل|কাস্টমার এডিট
Edit expense|تعديل المصروف|খরচ এডিট
Edit product|تعديل المنتج|পণ্য এডিট
Edit staff|تعديل الموظف|কর্মী এডিট
Enter a name.|أدخل الاسم.|নাম লিখুন।
Enter a quantity above zero.|أدخل كمية أكبر من صفر.|শূন্যের বেশি পরিমাণ লিখুন।
Enter a valid amount.|أدخل مبلغًا صحيحًا.|সঠিক টাকার পরিমাণ লিখুন।
Enter a valid amount: {x}|أدخل مبلغًا صحيحًا: {x}|সঠিক টাকার পরিমাণ লিখুন: {x}
Enter a valid discount.|أدخل خصمًا صحيحًا.|সঠিক ছাড় লিখুন।
Enter a valid number: {x}|أدخل رقمًا صحيحًا: {x}|সঠিক সংখ্যা লিখুন: {x}
Enter a valid quantity.|أدخل كمية صحيحة.|সঠিক পরিমাণ লিখুন।
Enter the quantity to return.|أدخل الكمية المرتجعة.|কতটি ফেরত হবে লিখুন।
Erase everything|مسح كل شيء|সব মুছে ফেলুন
Erase everything?|مسح كل شيء؟|সব মুছে ফেলবেন?
Everything is stored in this browser on this device. It is not copied to a server. If the browser data is cleared, only a backup file can bring it back.|كل شيء محفوظ في هذا المتصفح على هذا الجهاز ولا يُنسخ إلى خادم. إذا مُسحت بيانات المتصفح فلا يعيدها إلا ملف نسخة احتياطية.|সব তথ্য এই ডিভাইসের এই ব্রাউজারে থাকে, কোনো সার্ভারে যায় না। ব্রাউজারের ডেটা মুছে গেলে শুধু ব্যাকআপ ফাইল থেকেই ফেরত আনা যাবে।
Exact|المبلغ بالضبط|সমান টাকা
Expense saved|تم حفظ المصروف|খরচ সেভ হয়েছে
Expenses|المصروفات|খরচ
Export|تصدير|এক্সপোর্ট
FAST POS cannot start here|لا يمكن تشغيل FAST POS هنا|FAST POS এখানে চালু করা যাচ্ছে না
For example a serial number or size.|مثل الرقم التسلسلي أو المقاس.|যেমন সিরিয়াল নম্বর বা সাইজ।
From|من|থেকে
Full screen|ملء الشاشة|ফুল স্ক্রিন
Go back|رجوع|ফিরে যান
Gross profit|إجمالي الربح|মোট লাভ
Held sales|الفواتير المعلقة|হোল্ড করা বিক্রি
Help|مساعدة|সাহায্য
Hidden|مخفي|লুকানো
Hide from POS|إخفاء من نقطة البيع|POS থেকে লুকান
Hold|تعليق|হোল্ড
Hold keeps a sale for later. Find it again in Held sales.|التعليق يحفظ البيع لوقت لاحق. تجده في المبيعات المعلقة.|হোল্ড দিলে বিক্রি পরে করার জন্য থাকে। পাবেন “হোল্ড করা বিক্রি”-তে।
Hold sale|تعليق الفاتورة|বিক্রি হোল্ড করুন
Import|استيراد|ইমপোর্ট
Invoice number or customer|رقم الفاتورة أو العميل|ইনভয়েস নম্বর বা কাস্টমার
Invoices|الفواتير|ইনভয়েস
It has {a} products and {b} sales. Everything now on this device will be replaced.|فيها {a} منتج و{b} عملية بيع. سيُستبدل كل ما على هذا الجهاز الآن.|এতে {a}টি পণ্য ও {b}টি বিক্রি আছে। এই ডিভাইসের এখনকার সব তথ্য বদলে যাবে।
It needs a secure address (https) and a browser that allows saving data. Private windows may block this.|يحتاج إلى عنوان آمن (https) ومتصفح يسمح بحفظ البيانات. قد تمنع النوافذ الخاصة ذلك.|নিরাপদ ঠিকানা (https) এবং ডেটা সেভ করতে দেয় এমন ব্রাউজার দরকার। প্রাইভেট উইন্ডোতে নাও চলতে পারে।
Items|الأصناف|আইটেম
Just looking?|تريد التجربة فقط؟|শুধু দেখতে চান?
Keep at least one admin.|يجب بقاء مدير واحد على الأقل.|অন্তত একজন অ্যাডমিন রাখতে হবে।
Language|اللغة|ভাষা
Last 14 days|آخر 14 يومًا|গত ১৪ দিন
Last backup: {x}|آخر نسخة احتياطية: {x}|সর্বশেষ ব্যাকআপ: {x}
Last month|الشهر الماضي|গত মাস
Leave empty to keep the current PIN.|اتركه فارغًا للإبقاء على الرقم الحالي.|আগের PIN রাখতে খালি রাখুন।
Leave this off if you have no VAT number. You may not charge VAT without one.|اتركه مغلقًا إن لم يكن لديك رقم ضريبي. لا يجوز تحصيل الضريبة بدونه.|VAT নম্বর না থাকলে বন্ধ রাখুন। নম্বর ছাড়া VAT নেওয়া যায় না।
Less|أقل|কমান
Location|الموقع|দোকান
Low stock only|المخزون المنخفض فقط|শুধু কম স্টক
Margin|الهامش|মার্জিন
Matches the expected cash|مطابق للنقد المتوقع|হিসাব মিলে গেছে
Menu|القائمة|মেনু
Message at the bottom|رسالة أسفل الإيصال|নিচের বার্তা
Mobile number|رقم الجوال|মোবাইল নম্বর
Money received|المبالغ المستلمة|টাকা এসেছে
More|أكثر|বাড়ান
Name|الاسم|নাম
Name or mobile|الاسم أو الجوال|নাম বা মোবাইল
Name or note to find it later|اسم أو ملاحظة للعثور عليها لاحقًا|পরে খুঁজে পেতে নাম বা নোট
Name, barcode or brand|الاسم أو الباركود أو الماركة|নাম, বারকোড বা ব্র্যান্ড
Net profit|صافي الربح|নিট লাভ
Net sales|صافي المبيعات|নিট বিক্রি
Net sales without VAT|صافي المبيعات بدون الضريبة|VAT বাদে নিট বিক্রি
New PIN|رقم سري جديد|নতুন PIN
Next customer|العميل التالي|পরের কাস্টমার
Night|ليلي|রাত
No backup yet.|لا توجد نسخة احتياطية بعد.|এখনো কোনো ব্যাকআপ নেই।
No customer found.|لم يُعثر على عميل.|কাস্টমার পাওয়া যায়নি।
No customers yet. Add the people who buy on credit.|لا يوجد عملاء بعد. أضف من يشترون بالآجل.|এখনো কাস্টমার নেই। যারা বাকিতে কেনেন তাদের যোগ করুন।
No drafts yet.|لا توجد مسودات بعد.|এখনো ড্রাফট নেই।
No expenses yet.|لا توجد مصروفات بعد.|এখনো খরচ নেই।
No invoice found.|لا توجد فاتورة مطابقة.|কোনো ইনভয়েস পাওয়া যায়নি।
No payments in these dates.|لا توجد مدفوعات في هذه الفترة.|এই তারিখে কোনো পেমেন্ট নেই।
No product matches your search.|لا يوجد منتج مطابق.|কোনো পণ্য মেলেনি।
No product matches “{x}”|لا يوجد منتج مطابق لـ “{x}”|“{x}” নামে কোনো পণ্য নেই
No products yet.|لا توجد منتجات بعد.|এখনো কোনো পণ্য নেই।
No purchases yet. Add one when goods arrive: stock and cost are updated for you.|لا توجد مشتريات بعد. أضفها عند وصول البضاعة ليُحدّث المخزون والتكلفة تلقائيًا.|এখনো ক্রয় নেই। মাল এলে যোগ করুন, স্টক ও কেনা দাম নিজে থেকেই আপডেট হবে।
No quotations yet.|لا توجد عروض أسعار بعد.|এখনো কোটেশন নেই।
No returns yet. Open an invoice to return items from it.|لا توجد مرتجعات بعد. افتح فاتورة لإرجاع أصناف منها.|এখনো ফেরত নেই। পণ্য ফেরত নিতে ইনভয়েস খুলুন।
No sales in these dates.|لا توجد مبيعات في هذه الفترة.|এই তারিখে কোনো বিক্রি নেই।
No sales yet.|لا توجد مبيعات بعد.|এখনো কোনো বিক্রি নেই।
No shifts in these dates.|لا توجد ورديات في هذه الفترة.|এই তারিখে কোনো শিফট নেই।
No.|الرقم|নং
Nobody owes you money.|لا أحد مدين لك.|কারও কাছে টাকা বাকি নেই।
Note|ملاحظة|নোট
Nothing is on hold.|لا توجد فواتير معلقة.|কিছু হোল্ডে নেই।
Nothing is on hold. Use Hold to serve the next customer and come back to a sale later.|لا توجد فواتير معلقة. استخدم تعليق لخدمة العميل التالي ثم العودة للفاتورة.|কিছু হোল্ডে নেই। পরের কাস্টমারকে আগে দিতে হোল্ড করুন, পরে এই বিক্রিতে ফিরুন।
Nothing matches these filters.|لا توجد نتائج مطابقة.|এই ফিল্টারে কিছু মেলেনি।
On hold|معلقة|হোল্ডে
Only an admin can do this.|هذا للمدير فقط.|শুধু অ্যাডমিন এটি করতে পারে।
Only for business customers.|للعملاء من الشركات فقط.|শুধু ব্যবসায়ী কাস্টমারের জন্য।
Only if you are registered: 15 digits, starting and ending with 3.|إن كنت مسجلًا فقط: 15 رقمًا تبدأ وتنتهي بالرقم 3.|নিবন্ধিত হলে তবেই: ১৫ সংখ্যা, শুরু ও শেষ 3 দিয়ে।
Only {n} left of {x}|بقي {n} فقط من {x}|{x} মাত্র {n}টি আছে
Open|مفتوح|খোলা
Open a shift first.|افتح وردية أولًا.|আগে শিফট খুলুন।
Open a shift to refund cash.|افتح وردية لرد النقد.|ক্যাশ ফেরত দিতে শিফট খুলুন।
Open shift|فتح وردية|শিফট খুলুন
Open WhatsApp|فتح واتساب|WhatsApp খুলুন
Open in POS|فتح في نقطة البيع|POS-এ খুলুন
Opened|الفتح|খোলা হয়েছে
Opening cash|رصيد الافتتاح|শুরুর ক্যাশ
Owed to you|مستحق لك|আপনার পাওনা
Owes {x}|عليه {x}|বাকি {x}
PIN|الرقم السري|PIN
PINs keep staff on their own screens. They do not protect the data from someone with full access to this computer.|الرقم السري يفصل شاشات الموظفين، لكنه لا يحمي البيانات ممن يملك وصولًا كاملًا لهذا الجهاز.|PIN দিয়ে কর্মীরা যার যার স্ক্রিনে থাকে। তবে এই কম্পিউটারে যার পুরো নিয়ন্ত্রণ আছে তার কাছ থেকে ডেটা সুরক্ষিত রাখে না।
POS|نقطة البيع|POS
Paid by|طريقة الدفع|যেভাবে দেওয়া
Paper|الورق|কাগজ
Pay by card|الدفع بالبطاقة|কার্ডে পেমেন্ট
Pay by cash|الدفع نقدًا|ক্যাশে পেমেন্ট
Payment|الدفع|পেমেন্ট
Payment method|طريقة الدفع|পেমেন্টের ধরন
Payment saved|تم حفظ الدفعة|পেমেন্ট সেভ হয়েছে
Phone|الهاتف|ফোন
Price|السعر|দাম
Print|طباعة|প্রিন্ট
Print automatically after each sale|طباعة تلقائية بعد كل بيع|প্রতি বিক্রির পর নিজে থেকে প্রিন্ট
Printed on the receipt|تُطبع على الإيصال|রসিদে ছাপা হবে
Printed on the receipt.|يُطبع على الإيصال.|রসিদে ছাপা হবে।
Product|المنتج|পণ্য
Product saved|تم حفظ المنتج|পণ্য সেভ হয়েছে
Products|المنتجات|পণ্য
Products sold|المنتجات المباعة|বিক্রি হওয়া পণ্য
Profit|الربح|লাভ
Purchase saved and stock updated|تم حفظ المشتريات وتحديث المخزون|ক্রয় সেভ ও স্টক আপডেট হয়েছে
Purchases|المشتريات|ক্রয়
Put items back in stock|إعادة الأصناف للمخزون|পণ্য স্টকে ফেরত নিন
Quantity|الكمية|পরিমাণ
Quotation|عرض سعر|কোটেশন
Quotations|عروض الأسعار|কোটেশন
Receipt|الإيصال|রসিদ
Receive payment|استلام دفعة|টাকা গ্রহণ
Recent sales|آخر المبيعات|সাম্প্রতিক বিক্রি
Refund by|طريقة رد المبلغ|যেভাবে ফেরত
Refund total|إجمالي المرتجع|মোট ফেরত
Remove|إزالة|সরান
Remove {x}?|إزالة {x}؟|{x}-কে সরাবেন?
Replace|استبدال|বদলে দিন
Replace the current sale?|استبدال الفاتورة الحالية؟|চলতি বিক্রি বদলে দেবেন?
Reports|التقارير|রিপোর্ট
Rest|الباقي|বাকিটা
Restore|استعادة|ফিরিয়ে আনুন
Restore backup|استعادة نسخة احتياطية|ব্যাকআপ ফিরিয়ে আনুন
Restore this backup?|استعادة هذه النسخة؟|এই ব্যাকআপ ফিরিয়ে আনবেন?
Return|إرجاع|ফেরত
Return items|إرجاع أصناف|পণ্য ফেরত
Return saved|تم حفظ المرتجع|ফেরত সেভ হয়েছে
Returned|مرتجع|ফেরত হয়েছে
Returns|المرتجعات|ফেরত
Role|الدور|দায়িত্ব
Rose|وردي|গোলাপি
Row {n}: check {c}. Nothing was imported.|السطر {n}: راجع {c}. لم يُستورد شيء.|সারি {n}: {c} দেখুন। কিছুই ইমপোর্ট হয়নি।
Running low|أوشك على النفاد|স্টক শেষের পথে
Sale return|مرتجع بيع|বিক্রি ফেরত
Sand|رملي|বালি
Scan a barcode or search products|امسح الباركود أو ابحث عن منتج|বারকোড স্ক্যান বা পণ্য খুঁজুন
Scan a barcode, or type part of the product name and tap it.|امسح الباركود، أو اكتب جزءًا من اسم المنتج ثم اضغطه.|বারকোড স্ক্যান করুন, অথবা নামের কিছু অংশ লিখে পণ্যে চাপ দিন।
Search by barcode|البحث بالباركود|বারকোড দিয়ে খুঁজুন
Search by product name|البحث باسم المنتج|পণ্যের নাম দিয়ে খুঁজুন
Shift|الوردية|শিফট
Shift closed|تم إغلاق الوردية|শিফট বন্ধ হয়েছে
Shift details|تفاصيل الوردية|শিফটের হিসাব
Shift is open|الوردية مفتوحة|শিফট খোলা হয়েছে
Shifts|الورديات|শিফট
Sign out|خروج|সাইন আউট
STC Pay|STC Pay|STC Pay
Sale complete|تم البيع|বিক্রি সম্পন্ন
Sales|المبيعات|বিক্রি
Sales today|مبيعات اليوم|আজকের বিক্রি
Sales, {n} invoices|المبيعات، {n} فاتورة|বিক্রি, {n}টি ইনভয়েস
Saudi numbers can start with 05. For other countries include the country code.|الأرقام السعودية تبدأ بـ 05. للدول الأخرى أضف رمز الدولة.|সৌদি নম্বর 05 দিয়ে লেখা যাবে। অন্য দেশের জন্য কান্ট্রি কোড দিন।
Save|حفظ|সেভ করুন
Save and add to stock|حفظ وإضافة للمخزون|সেভ করে স্টকে যোগ করুন
Save payment|حفظ الدفعة|পেমেন্ট সেভ করুন
Save product|حفظ المنتج|পণ্য সেভ করুন
Save return|حفظ المرتجع|ফেরত সেভ করুন
Save settings|حفظ الإعدادات|সেটিংস সেভ করুন
Saved as {no}|تم الحفظ برقم {no}|{no} নামে সেভ হয়েছে
Scan or tap a product to start the sale.|امسح أو اختر منتجًا لبدء البيع.|বিক্রি শুরু করতে পণ্য স্ক্যান বা ট্যাপ করুন।
Search above to add the goods that arrived.|ابحث أعلاه لإضافة البضاعة الواصلة.|যে মাল এসেছে তা উপরে খুঁজে যোগ করুন।
Search products|بحث عن منتج|পণ্য খুঁজুন
See all {n}|عرض الكل ({n})|সব {n}টি দেখুন
Selling|البيع|বিক্রির নিয়ম
Selling price|سعر البيع|বিক্রি দাম
Selling prices already include VAT|أسعار البيع شاملة الضريبة|বিক্রি দামের মধ্যে VAT ধরা আছে
Send by WhatsApp|إرسال عبر واتساب|WhatsApp-এ পাঠান
Set up your shop|جهّز متجرك|আপনার দোকান সেটআপ করুন
Settings|الإعدادات|সেটিংস
Settings saved|تم حفظ الإعدادات|সেটিংস সেভ হয়েছে
Shop|المتجر|দোকান
Shop name|اسم المتجر|দোকানের নাম
Show all products|عرض كل المنتجات|সব পণ্য দেখুন
Showing {a} of {b}. Search to find the rest.|يظهر {a} من {b}. ابحث للعثور على الباقي.|{b}টির মধ্যে {a}টি দেখানো হচ্ছে। বাকিগুলো খুঁজে নিন।
Sign in|دخول|ঢুকুন
Sold|المباع|বিক্রি
Sold on credit|بيع آجل|বাকিতে বিক্রি
Sold out|نفد|শেষ
Split|تقسيم|ভাগ করে
Split payment|دفع مقسّم|ভাগ করে পেমেন্ট
Staff|الموظفون|কর্মী
Staff saved|تم حفظ الموظف|কর্মী সেভ হয়েছে
Start with sample products and two weeks of sales. You can erase it later in Settings.|ابدأ بمنتجات ومبيعات تجريبية لأسبوعين. يمكنك مسحها لاحقًا من الإعدادات.|নমুনা পণ্য ও দুই সপ্তাহের বিক্রি দিয়ে শুরু করুন। পরে সেটিংস থেকে মুছতে পারবেন।
Still open|ما زال مفتوحًا|এখনো খোলা
Still to pay|المتبقي للدفع|আরও দিতে হবে
Stock|المخزون|স্টক
Stock value at cost|قيمة المخزون بالتكلفة|কেনা দামে স্টকের মূল্য
Subtotal|المجموع الفرعي|সাবটোটাল
Supplier|المورّد|সাপ্লায়ার
Supplier invoice|فاتورة المورّد|সাপ্লায়ারের ইনভয়েস
Take the money with Cash or Card. Split takes both.|استلم المبلغ نقدًا أو بالبطاقة. التقسيم يجمع بينهما.|ক্যাশ বা কার্ডে টাকা নিন। দুটোই হলে “ভাগ করে” চাপুন।
Tap a product name to change its price, discount or note.|اضغط اسم المنتج لتغيير سعره أو خصمه أو ملاحظته.|দাম, ছাড় বা নোট বদলাতে পণ্যের নামে চাপ দিন।
That file is not a picture we can read.|لا يمكن قراءة هذا الملف كصورة.|এই ফাইল থেকে ছবি পড়া যাচ্ছে না।
That is more than the balance due.|هذا أكثر من المبلغ المتبقي.|এটি বাকি টাকার চেয়ে বেশি।
The boxes button at the top opens all products with pictures.|زر الصناديق في الأعلى يفتح كل المنتجات بالصور.|উপরের বাক্সের বাটনে চাপ দিলে ছবিসহ সব পণ্য আসবে।
The PIN must be 4 to 8 digits.|يجب أن يكون الرقم السري من 4 إلى 8 أرقام.|PIN ৪ থেকে ৮ সংখ্যার হতে হবে।
The cart already has items. They will be removed.|في السلة أصناف وستُحذف.|কার্টে পণ্য আছে, সেগুলো মুছে যাবে।
The file has no products.|لا توجد منتجات في الملف.|ফাইলে কোনো পণ্য নেই।
The file needs at least the columns name and price. Use Export to get a sample.|يجب أن يحتوي الملف على العمودين name و price على الأقل. استخدم تصدير للحصول على نموذج.|ফাইলে অন্তত name ও price কলাম লাগবে। নমুনা পেতে এক্সপোর্ট করুন।
The total changed. Check the payment again.|تغيّر الإجمالي. راجع الدفع.|মোট বদলে গেছে। পেমেন্ট আবার দেখুন।
Their past sales stay in the reports.|تبقى مبيعاته السابقة في التقارير.|তার আগের বিক্রি রিপোর্টে থাকবে।
Theme|المظهر|থিম
This cannot be undone.|لا يمكن التراجع عن هذا.|এটি আর ফেরানো যাবে না।
This expense belongs to a closed shift and cannot be changed.|هذا المصروف ضمن وردية مغلقة ولا يمكن تعديله.|এই খরচ বন্ধ হওয়া শিফটের, তাই বদলানো যাবে না।
This is not a FAST POS backup file.|هذا ليس ملف نسخة احتياطية من FAST POS.|এটি FAST POS-এর ব্যাকআপ ফাইল নয়।
This month|هذا الشهر|এই মাস
This shop is registered for VAT|المتجر مسجل في ضريبة القيمة المضافة|দোকানটি VAT-এ নিবন্ধিত
To|إلى|পর্যন্ত
Today|اليوم|আজ
Too many wrong PINs. Wait 30 seconds.|محاولات خاطئة كثيرة. انتظر 30 ثانية.|অনেকবার ভুল PIN। ৩০ সেকেন্ড অপেক্ষা করুন।
Tools|الأدوات|টুল
Total|الإجمالي|মোট
Total owed to you|إجمالي المستحق لك|মোট পাওনা
Total payable|المبلغ المستحق|মোট দিতে হবে
Total without VAT|الإجمالي بدون الضريبة|VAT বাদে মোট
Track stock|تتبع المخزون|স্টকের হিসাব রাখুন
Try the demo shop|جرّب المتجر التجريبي|ডেমো দোকান দেখুন
Turn off for services.|أوقفه للخدمات.|সার্ভিস হলে বন্ধ রাখুন।
Type|النوع|ধরন
Unit cost|تكلفة الوحدة|প্রতিটির কেনা দাম
Unit price|سعر الوحدة|প্রতিটির দাম
Unpaid only|غير المدفوعة فقط|শুধু বাকি আছে এমন
Untick for damaged goods.|ألغِ التحديد للبضاعة التالفة.|নষ্ট পণ্য হলে টিক তুলে দিন।
VAT|الضريبة|VAT
VAT collected|الضريبة المحصلة|আদায় করা VAT
VAT included|شامل الضريبة|VAT সহ
VAT number|الرقم الضريبي|VAT নম্বর
VAT rate %|نسبة الضريبة %|VAT হার %
Walk-in customer|عميل نقدي|সাধারণ কাস্টমার
Warn when stock reaches|نبّهني عند وصول المخزون إلى|স্টক কত হলে সতর্ক করবে
What for|سبب الصرف|কিসের জন্য
What you pay, without VAT. Used for profit.|ما تدفعه بدون الضريبة. يُستخدم لحساب الربح.|VAT বাদে আপনার কেনা দাম। লাভ হিসাবে লাগে।
Wrong PIN. Try again.|رقم سري خاطئ. حاول مرة أخرى.|ভুল PIN। আবার চেষ্টা করুন।
You cannot return more than was sold.|لا يمكن إرجاع أكثر مما بيع.|যত বিক্রি হয়েছে তার বেশি ফেরত নেওয়া যাবে না।
Your account cannot give discounts.|حسابك لا يسمح بالخصم.|আপনার অ্যাকাউন্ট থেকে ছাড় দেওয়া যাবে না।
Your name|اسمك|আপনার নাম
Zero-rated (no VAT)|نسبة صفرية (بدون ضريبة)|VAT শূন্য
{c} will owe|سيبقى على {c}|{c}-এর বাকি থাকবে
{no} is on hold|تم تعليق {no}|{no} হোল্ডে আছে
{n} in total|الإجمالي {n}|মোট {n}টি
{n} invoices. Yesterday: {x}|{n} فاتورة. أمس: {x}|{n}টি ইনভয়েস। গতকাল: {x}
{n} items|{n} صنف|{n}টি আইটেম
{n} left|متبقي {n}|{n}টি আছে
{n} products imported|تم استيراد {n} منتج|{n}টি পণ্য ইমপোর্ট হয়েছে
{x} already uses this barcode.|{x} يستخدم هذا الباركود.|{x} এই বারকোড ব্যবহার করছে।
{x} comes off the balance. Pay back|يُخصم {x} من الرصيد. ادفع للعميل|{x} বাকি থেকে কমবে। ফেরত দিন
{x} is due|المتبقي {x}|{x} বাকি
{x} over|زيادة {x}|{x} বেশি
{x} short|نقص {x}|{x} কম
Active|نشط|চালু
Free trial|تجربة مجانية|ফ্রি ট্রায়াল
Ends within 7 days|ينتهي خلال 7 أيام|৭ দিনের মধ্যে শেষ
Ended|منتهٍ|শেষ
Blocked|موقوف|বন্ধ করা
Shops|المتاجر|দোকানগুলো
The online database is not connected yet|قاعدة البيانات غير متصلة بعد|অনলাইন ডাটাবেস এখনো যুক্ত হয়নি
This panel starts to work once it is.|ستعمل هذه اللوحة بعد توصيلها.|যুক্ত হলেই এই প্যানেল কাজ করবে।
FAST POS admin|إدارة FAST POS|FAST POS অ্যাডমিন
Prices|الأسعار|দাম
Refresh|تحديث|রিফ্রেশ
Received in 30 days|المستلم خلال 30 يوماً|৩০ দিনে পাওয়া টাকা
Database size|حجم قاعدة البيانات|ডাটাবেসের আকার
No prices yet. Shops are told to contact you.|لم تُحدد الأسعار بعد. يُطلب من المتاجر التواصل معك.|এখনো দাম দেওয়া হয়নি। দোকানগুলোকে আপনার সাথে যোগাযোগ করতে বলা হচ্ছে।
Set prices|حدد الأسعار|দাম দিন
Search shop or email|ابحث عن متجر أو بريد|দোকান বা ইমেইল খুঁজুন
Status|الحالة|অবস্থা
Subscription ends|نهاية الاشتراك|মেয়াদ শেষ
Devices|الأجهزة|ডিভাইস
Sales in 30 days|مبيعات 30 يوماً|৩০ দিনের বিক্রি
Last seen|آخر ظهور|শেষ দেখা
No shop has signed up yet.|لم يسجل أي متجر بعد.|এখনো কোনো দোকান সাইন আপ করেনি।
Signed up on {x}|سجّل في {x}|সাইন আপ করেছে {x}
Record a payment and extend|سجّل دفعة ومدّد الاشتراك|পেমেন্ট লিখে মেয়াদ বাড়ান
Extend by|مدة التمديد|কত বাড়াবেন
One month|شهر واحد|এক মাস
{n} months|{n} أشهر|{n} মাস
One year|سنة واحدة|এক বছর
Amount received (SAR)|المبلغ المستلم (ريال)|পাওয়া টাকা (রিয়াল)
For example the bank transfer number.|مثل رقم الحوالة البنكية.|যেমন ব্যাংক ট্রান্সফারের নম্বর।
Extend|تمديد|মেয়াদ বাড়ান
Correct the end date|تصحيح تاريخ النهاية|শেষ তারিখ ঠিক করুন
Payments|الدفعات|পেমেন্ট
Extended by|مدة التمديد|কত বেড়েছে
Until|حتى|পর্যন্ত
Date corrected|تصحيح التاريخ|তারিখ ঠিক করা
No payments yet.|لا توجد دفعات بعد.|এখনো কোনো পেমেন্ট নেই।
Unblock|إلغاء الإيقاف|আবার চালু করুন
Block this shop|إيقاف هذا المتجر|দোকানটি বন্ধ করুন
The subscription was extended|تم تمديد الاشتراك|মেয়াদ বাড়ানো হয়েছে
Choose a date.|اختر تاريخاً.|একটি তারিখ দিন।
Saved|تم الحفظ|সেভ হয়েছে
Block {x}?|إيقاف {x}؟|{x} বন্ধ করবেন?
It can no longer sell or save online until you unblock it.|لن يتمكن من البيع أو الحفظ عبر الإنترنت حتى تلغي الإيقاف.|আবার চালু না করা পর্যন্ত সে বিক্রি বা অনলাইনে সেভ করতে পারবে না।
One month (SAR)|شهر واحد (ريال)|এক মাস (রিয়াল)
One year (SAR)|سنة واحدة (ريال)|এক বছর (রিয়াল)
Free trial, days|التجربة المجانية بالأيام|ফ্রি ট্রায়াল কত দিন
For new shops.|للمتاجر الجديدة.|নতুন দোকানের জন্য।
WhatsApp number for payments|رقم واتساب للدفع|পেমেন্টের জন্য WhatsApp নম্বর
With the country code, for example 966500000000. Shops see it when they renew.|مع رمز الدولة، مثل 966500000000. يظهر للمتاجر عند التجديد.|দেশের কোডসহ, যেমন 966500000000। মেয়াদ বাড়ানোর সময় দোকান এটি দেখবে।
Wrong email or password.|البريد أو كلمة المرور غير صحيحة.|ইমেইল বা পাসওয়ার্ড ভুল।
This email already has an account. Sign in.|لهذا البريد حساب بالفعل. سجّل الدخول.|এই ইমেইলে আগেই অ্যাকাউন্ট আছে। সাইন ইন করুন।
Choose a stronger password.|اختر كلمة مرور أقوى.|আরও শক্ত পাসওয়ার্ড দিন।
Open the link in the email we sent you, then sign in.|افتح الرابط في البريد الذي أرسلناه إليك ثم سجّل الدخول.|আমাদের পাঠানো ইমেইলের লিংকটি খুলুন, তারপর সাইন ইন করুন।
Too many emails were sent. Try again in an hour.|أُرسلت رسائل كثيرة. حاول بعد ساعة.|অনেক ইমেইল পাঠানো হয়েছে। এক ঘণ্টা পর চেষ্টা করুন।
Too many tries. Wait a few minutes.|محاولات كثيرة. انتظر بضع دقائق.|অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট অপেক্ষা করুন।
Check the email address.|تحقق من البريد الإلكتروني.|ইমেইল ঠিকানাটি দেখুন।
This account is not the admin of FAST POS.|هذا الحساب ليس مدير FAST POS.|এই অ্যাকাউন্ট FAST POS-এর অ্যাডমিন নয়।
One account can have at most 10 shops.|الحد الأقصى للحساب الواحد 10 متاجر.|এক অ্যাকাউন্টে সর্বোচ্চ ১০টি দোকান।
Choose a password that is different from the old one.|اختر كلمة مرور مختلفة عن القديمة.|আগেরটির থেকে আলাদা পাসওয়ার্ড দিন।
New accounts are closed at the moment.|إنشاء الحسابات مغلق حالياً.|এখন নতুন অ্যাকাউন্ট খোলা বন্ধ আছে।
Your sign-in has ended. Sign in again.|انتهت جلستك. سجّل الدخول مرة أخرى.|সাইন ইনের মেয়াদ শেষ। আবার সাইন ইন করুন।
The server did not accept this. Try again.|لم يقبل الخادم هذا الطلب. حاول مرة أخرى.|সার্ভার এটি নেয়নি। আবার চেষ্টা করুন।
The server could not be reached. Check the internet and try again.|تعذر الوصول إلى الخادم. تحقق من الإنترنت وحاول مرة أخرى.|সার্ভারে পৌঁছানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।
Add supplier|إضافة مورد|সাপ্লায়ার যোগ করুন
Suppliers|الموردون|সাপ্লায়ার
You owe|المستحق عليك|আপনার দেনা
No suppliers yet. They are added when you save a purchase.|لا يوجد موردون بعد. يُضافون عند حفظ عملية شراء.|এখনো কোনো সাপ্লায়ার নেই। ক্রয় সেভ করলে যোগ হয়ে যাবে।
Total you owe|إجمالي المستحق عليك|মোট দেনা
Edit supplier|تعديل المورد|সাপ্লায়ার এডিট
There is already a supplier with this name.|يوجد مورد بهذا الاسم.|এই নামে একজন সাপ্লায়ার আছে।
Supplier saved|تم حفظ المورد|সাপ্লায়ার সেভ হয়েছে
No purchases from this supplier yet.|لا مشتريات من هذا المورد بعد.|এই সাপ্লায়ারের কাছ থেকে এখনো কিছু কেনা হয়নি।
Pay supplier|الدفع للمورد|সাপ্লায়ারকে টাকা দিন
Amount paid|المبلغ المدفوع|কত দিলেন
VAT on this invoice|الضريبة في هذه الفاتورة|এই ইনভয়েসের ভ্যাট
Copy it from the supplier invoice. Leave empty if there is none.|انقلها من فاتورة المورد. اتركها فارغة إن لم توجد.|সাপ্লায়ারের ইনভয়েস দেখে লিখুন। না থাকলে খালি রাখুন।
Choose|اختر|বেছে নিন
Paid in full|مدفوع بالكامل|পুরো টাকা দেওয়া হয়েছে
Paid part of it|مدفوع جزئياً|কিছু টাকা দেওয়া হয়েছে
Pay later|الدفع لاحقاً|পরে দেব
Enter unit costs without VAT.|أدخل تكلفة الوحدة بدون الضريبة.|প্রতিটির কেনা দাম ভ্যাট ছাড়া লিখুন।
Scan with the camera|المسح بالكاميرا|ক্যামেরা দিয়ে স্ক্যান
Starting the camera…|جارٍ تشغيل الكاميرا…|ক্যামেরা চালু হচ্ছে…
Done|تم|শেষ
The camera is blocked. Allow it for this site in the browser settings, then try again.|الكاميرا محظورة. اسمح بها لهذا الموقع من إعدادات المتصفح ثم حاول مرة أخرى.|ক্যামেরা বন্ধ করা আছে। ব্রাউজারের সেটিংসে এই সাইটের জন্য অনুমতি দিয়ে আবার চেষ্টা করুন।
No camera was found on this device.|لم يتم العثور على كاميرا في هذا الجهاز.|এই ডিভাইসে ক্যামেরা পাওয়া যায়নি।
The barcode reader could not be loaded. Check the internet and try again.|تعذر تحميل قارئ الباركود. تحقق من الإنترنت وحاول مرة أخرى.|বারকোড রিডার লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।
Hold the barcode inside the frame.|ضع الباركود داخل الإطار.|বারকোডটি ফ্রেমের ভেতরে ধরুন।
This device was removed from the shop account. Connect it again in Settings.|أُزيل هذا الجهاز من حساب المتجر. أعد توصيله من الإعدادات.|এই ডিভাইসটি দোকানের অ্যাকাউন্ট থেকে বাদ দেওয়া হয়েছে। সেটিংস থেকে আবার যুক্ত করুন।
This shop is blocked. Contact FAST POS.|هذا المتجر موقوف. تواصل مع FAST POS.|এই দোকান বন্ধ করা আছে। FAST POS-এর সাথে যোগাযোগ করুন।
The subscription ended on {x}. Renew it to sell again.|انتهى الاشتراك في {x}. جدده لتتمكن من البيع.|সাবস্ক্রিপশনের মেয়াদ {x} তারিখে শেষ হয়েছে। আবার বিক্রি করতে মেয়াদ বাড়ান।
The subscription has ended. Selling stops on {x}.|انتهى الاشتراك. سيتوقف البيع في {x}.|মেয়াদ শেষ হয়েছে। {x} তারিখে বিক্রি বন্ধ হবে।
The free trial ends on {x}.|تنتهي التجربة المجانية في {x}.|ফ্রি ট্রায়াল {x} তারিখে শেষ হবে।
The subscription ends on {x}.|ينتهي الاشتراك في {x}.|সাবস্ক্রিপশন {x} তারিখে শেষ হবে।
This device has not reached the server since {x}. Check the internet.|لم يتصل هذا الجهاز بالخادم منذ {x}. تحقق من الإنترنت.|{x} থেকে এই ডিভাইস সার্ভারে পৌঁছায়নি। ইন্টারনেট দেখুন।
Offline. {n} changes are waiting.|غير متصل. {n} تغييرات بانتظار الإرسال.|অফলাইন। {n}টি পরিবর্তন অপেক্ষায় আছে।
Sending {n} changes|جارٍ إرسال {n} تغييرات|{n}টি পরিবর্তন পাঠানো হচ্ছে
Everything is saved online|كل شيء محفوظ عبر الإنترنت|সবকিছু অনলাইনে সেভ আছে
Email|البريد الإلكتروني|ইমেইল
Password|كلمة المرور|পাসওয়ার্ড
At least 8 characters.|8 أحرف على الأقل.|অন্তত ৮টি অক্ষর।
I already have an account|لدي حساب بالفعل|আমার অ্যাকাউন্ট আছে
Create account|إنشاء حساب|অ্যাকাউন্ট খুলুন
Forgot password?|نسيت كلمة المرور؟|পাসওয়ার্ড ভুলে গেছেন?
Check your email|تحقق من بريدك|আপনার ইমেইল দেখুন
We sent a link to {x}. Open it to finish making the account.|أرسلنا رابطاً إلى {x}. افتحه لإكمال إنشاء الحساب.|{x} ঠিকানায় একটি লিংক পাঠানো হয়েছে। অ্যাকাউন্ট শেষ করতে সেটি খুলুন।
Send the link|إرسال الرابط|লিংক পাঠান
If this email has an account, a link is on its way.|إن كان لهذا البريد حساب فسيصلك رابط.|এই ইমেইলে অ্যাকাউন্ট থাকলে একটি লিংক যাচ্ছে।
New password|كلمة مرور جديدة|নতুন পাসওয়ার্ড
The password was changed|تم تغيير كلمة المرور|পাসওয়ার্ড বদলানো হয়েছে
This shop has no data yet. Finish setting it up on the first device.|لا توجد بيانات لهذا المتجر بعد. أكمل إعداده على الجهاز الأول.|এই দোকানে এখনো কোনো ডাটা নেই। প্রথম ডিভাইসে সেটআপ শেষ করুন।
Until {x}|حتى {x}|{x} পর্যন্ত
Ended on {x}|انتهى في {x}|{x} তারিখে শেষ
Paid|مدفوع|পেইড
Online account|الحساب عبر الإنترنت|অনলাইন অ্যাকাউন্ট
The demo shop stays on this device. Erase it to make your own shop.|المتجر التجريبي يبقى على هذا الجهاز. امسحه لإنشاء متجرك.|ডেমো দোকান শুধু এই ডিভাইসে থাকে। নিজের দোকান খুলতে এটি মুছে ফেলুন।
Keep the shop on the server too, and sell from more than one device.|احفظ المتجر على الخادم أيضاً وبِع من أكثر من جهاز.|দোকানের ডাটা সার্ভারেও রাখুন, একাধিক ডিভাইস থেকে বিক্রি করুন।
Put this shop online|انقل هذا المتجر إلى الإنترنت|এই দোকান অনলাইনে নিন
This device|هذا الجهاز|এই ডিভাইস
Till {n}|الصندوق {n}|কাউন্টার {n}
Last saved online|آخر حفظ عبر الإنترنت|শেষ অনলাইনে সেভ
Waiting to be sent|بانتظار الإرسال|পাঠানো বাকি
Subscription|الاشتراك|সাবস্ক্রিপশন
Renew|تجديد|মেয়াদ বাড়ান
Send now|أرسل الآن|এখন পাঠান
The shop is online. The rest is being sent.|المتجر متصل الآن. يجري إرسال الباقي.|দোকান অনলাইনে। বাকিটা পাঠানো হচ্ছে।
Send a message to pay. Your subscription is extended as soon as the payment is confirmed.|أرسل رسالة للدفع. يُمدد اشتراكك فور تأكيد الدفع.|টাকা দিতে মেসেজ পাঠান। পেমেন্ট নিশ্চিত হলেই মেয়াদ বাড়ানো হবে।
Contact FAST POS to pay. Your subscription is extended as soon as the payment is confirmed.|تواصل مع FAST POS للدفع. يُمدد اشتراكك فور تأكيد الدفع.|টাকা দিতে FAST POS-এর সাথে যোগাযোগ করুন। পেমেন্ট নিশ্চিত হলেই মেয়াদ বাড়ানো হবে।
This account does not own this shop. Sign in with the account that made it.|هذا الحساب لا يملك هذا المتجر. ادخل بالحساب الذي أنشأه.|এই অ্যাকাউন্টের দোকান এটি নয়। যে অ্যাকাউন্টে খোলা হয়েছে সেটি দিয়ে সাইন ইন করুন।
Till|الصندوق|কাউন্টার
Device|الجهاز|ডিভাইস
To add a device, open FAST POS on it and sign in with {x}.|لإضافة جهاز، افتح FAST POS عليه وادخل بحساب {x}.|নতুন ডিভাইস যোগ করতে সেখানে FAST POS খুলে {x} দিয়ে সাইন ইন করুন।
Remove till {n}?|إزالة الصندوق {n}؟|কাউন্টার {n} বাদ দেবেন?
It can no longer sell or see new data. Sales it has not sent yet will be lost, so let it finish first.|لن يتمكن من البيع أو رؤية بيانات جديدة. المبيعات التي لم يرسلها ستُفقد، فدعه يكمل الإرسال أولاً.|এটি আর বিক্রি করতে বা নতুন ডাটা দেখতে পারবে না। না পাঠানো বিক্রি হারিয়ে যাবে, তাই আগে পাঠানো শেষ হতে দিন।
Damaged|تالف|নষ্ট
Expired|منتهي الصلاحية|মেয়াদোত্তীর্ণ
Lost or stolen|مفقود أو مسروق|হারানো বা চুরি
Used in the shop|مستخدم في المتجر|দোকানে ব্যবহার
Given away free|أُعطي مجاناً|বিনামূল্যে দেওয়া
Stock count|جرد المخزون|স্টক গণনা
Stock check|الجرد|স্টক যাচাই
Damaged or lost goods|بضاعة تالفة أو مفقودة|নষ্ট বা হারানো পণ্য
Count stock|ابدأ الجرد|স্টক গুনুন
Value at cost|القيمة بالتكلفة|কেনা দামে মূল্য
Nothing recorded yet. Count a shelf to correct the stock, or write off goods that cannot be sold.|لا يوجد شيء مسجل بعد. اجرد رفاً لتصحيح المخزون أو اشطب البضاعة التي لا يمكن بيعها.|এখনো কিছু লেখা হয়নি। তাক গুনে স্টক ঠিক করুন, অথবা যা বিক্রি করা যাবে না তা বাদ দিন।
Before|قبل|আগে
After|بعد|পরে
Scan each piece, or search a product and type how many are on the shelf. Products you do not add stay as they are.|امسح كل قطعة، أو ابحث عن المنتج واكتب العدد الموجود على الرف. المنتجات التي لا تضيفها تبقى كما هي.|প্রতিটি পণ্য স্ক্যান করুন, অথবা পণ্য খুঁজে তাকে কয়টি আছে লিখুন। যা যোগ করবেন না তা আগের মতোই থাকবে।
These goods leave the stock without a sale. Their cost is shown as a loss in Reports.|تخرج هذه البضاعة من المخزون بدون بيع. وتظهر تكلفتها كخسارة في التقارير.|এই পণ্য বিক্রি ছাড়াই স্টক থেকে বের হবে। রিপোর্টে কেনা দাম ক্ষতি হিসেবে দেখাবে।
Reason|السبب|কারণ
Add a whole category|أضف قسماً كاملاً|পুরো ক্যাটাগরি যোগ করুন
All products|كل المنتجات|সব পণ্য
Save count|حفظ الجرد|গণনা সেভ করুন
Take out of stock|إخراج من المخزون|স্টক থেকে বাদ দিন
In the system|في النظام|সিস্টেমে আছে
Counted|المعدود|গোনা হয়েছে
Scan or search above to start.|امسح أو ابحث أعلاه للبدء.|শুরু করতে উপরে স্ক্যান করুন বা খুঁজুন।
Save this count?|حفظ هذا الجرد؟|এই গণনা সেভ করবেন?
{a} products counted, {b} different from the system. Their stock will be changed.|تم جرد {a} منتجات، منها {b} تختلف عن النظام. سيُعدل مخزونها.|{a}টি পণ্য গোনা হয়েছে, {b}টি সিস্টেমের সাথে মেলেনি। সেগুলোর স্টক বদলে যাবে।
Stock updated|تم تحديث المخزون|স্টক আপডেট হয়েছে
Street|الشارع|রাস্তা
Building number|رقم المبنى|বিল্ডিং নম্বর
District|الحي|এলাকা
City|المدينة|শহর
Postal code|الرمز البريدي|পোস্টাল কোড
Check the VAT number of {x}: 15 digits, starting and ending with 3.|تحقق من الرقم الضريبي لـ {x}: 15 رقماً يبدأ وينتهي بالرقم 3.|{x}-এর ভ্যাট নম্বর দেখুন: ১৫ সংখ্যা, শুরু ও শেষ 3 দিয়ে।
ZATCA needs the full address of {x}. Open the customer and fill it in.|تطلب الهيئة العنوان الكامل لـ {x}. افتح بيانات العميل وأكمله.|ZATCA-র জন্য {x}-এর পুরো ঠিকানা লাগবে। কাস্টমারের তথ্য খুলে লিখুন।
The building number has 4 digits and the postal code 5.|رقم المبنى 4 أرقام والرمز البريدي 5 أرقام.|বিল্ডিং নম্বর ৪ সংখ্যার, পোস্টাল কোড ৫ সংখ্যার।
The VAT number of the shop has changed. Connect this till to ZATCA again.|تغيّر الرقم الضريبي للمتجر. أعد ربط هذا الصندوق بالهيئة.|দোকানের ভ্যাট নম্বর বদলেছে। এই কাউন্টার আবার ZATCA-র সাথে যুক্ত করুন।
The ZATCA certificate of this till has ended. Connect it again in Settings.|انتهت شهادة الهيئة لهذا الصندوق. أعد ربطه من الإعدادات.|এই কাউন্টারের ZATCA সার্টিফিকেটের মেয়াদ শেষ। সেটিংস থেকে আবার যুক্ত করুন।
Choose the reason for zero VAT of {x} in Products.|اختر سبب الضريبة الصفرية لـ {x} من المنتجات.|পণ্যের পাতায় {x}-এর শূন্য ভ্যাটের কারণ বেছে নিন।
ZATCA|هيئة الزكاة والضريبة والجمارك|ZATCA
Asking ZATCA to approve the tax invoice…|جارٍ طلب اعتماد الفاتورة الضريبية من الهيئة…|ZATCA থেকে ট্যাক্স ইনভয়েসের অনুমোদন নেওয়া হচ্ছে…
This till is not connected to ZATCA.|هذا الصندوق غير مرتبط بالهيئة.|এই কাউন্টার ZATCA-র সাথে যুক্ত নয়।
This document belongs to another till. Send it from there.|هذا المستند يخص صندوقاً آخر. أرسله من هناك.|এই ডকুমেন্ট অন্য কাউন্টারের। সেখান থেকে পাঠান।
ZATCA has accepted {no}|قبلت الهيئة {no}|ZATCA {no} গ্রহণ করেছে
ZATCA did not accept {no}|لم تقبل الهيئة {no}|ZATCA {no} গ্রহণ করেনি
ZATCA could not be reached. It will be sent again by itself.|تعذر الوصول إلى الهيئة. ستُعاد المحاولة تلقائياً.|ZATCA-তে পৌঁছানো যায়নি। নিজে থেকেই আবার পাঠানো হবে।
Waiting for ZATCA|بانتظار الهيئة|ZATCA-র অপেক্ষায়
Sent to ZATCA|أُرسلت إلى الهيئة|ZATCA-তে পাঠানো হয়েছে
Approved by ZATCA|معتمدة من الهيئة|ZATCA অনুমোদিত
Refused by ZATCA|رفضتها الهيئة|ZATCA গ্রহণ করেনি
ZATCA no longer accepts this till. Connect it again in Settings.|لم تعد الهيئة تقبل هذا الصندوق. أعد ربطه من الإعدادات.|ZATCA এই কাউন্টার আর নিচ্ছে না। সেটিংস থেকে আবার যুক্ত করুন।
ZATCA refused {n} documents. Open them in Sales to see why.|رفضت الهيئة {n} مستندات. افتحها من المبيعات لمعرفة السبب.|ZATCA {n}টি ডকুমেন্ট নেয়নি। কারণ দেখতে বিক্রির পাতায় খুলুন।
{n} invoices have not reached ZATCA. They must be sent within 24 hours: check the internet.|{n} فواتير لم تصل إلى الهيئة. يجب إرسالها خلال 24 ساعة: تحقق من الإنترنت.|{n}টি ইনভয়েস ZATCA-তে পৌঁছায়নি। ২৪ ঘণ্টার মধ্যে পাঠাতে হবে: ইন্টারনেট দেখুন।
The ZATCA certificate of this till ends on {x}. Connect it again in Settings.|تنتهي شهادة الهيئة لهذا الصندوق في {x}. أعد ربطه من الإعدادات.|এই কাউন্টারের ZATCA সার্টিফিকেট {x} তারিখে শেষ হবে। সেটিংস থেকে আবার যুক্ত করুন।
Practice (ZATCA sandbox)|تدريب (بيئة المطورين)|অনুশীলন (ZATCA স্যান্ডবক্স)
Test (simulation portal)|اختبار (بوابة المحاكاة)|পরীক্ষা (সিমুলেশন পোর্টাল)
Real invoices|فواتير حقيقية|আসল ইনভয়েস
ZATCA e-invoicing|الفوترة الإلكترونية (الهيئة)|ZATCA ই-ইনভয়েস
Needs to be connected again|يحتاج إلى إعادة الربط|আবার যুক্ত করতে হবে
Connected|مرتبط|যুক্ত আছে
Used for|الاستخدام|ব্যবহার
Documents signed|المستندات الموقعة|সই করা ডকুমেন্ট
Certificate ends|انتهاء الشهادة|সার্টিফিকেট শেষ
Phase 2 sends every invoice to ZATCA. You need it from the date in the notice ZATCA sent to your shop.|في المرحلة الثانية تُرسل كل فاتورة إلى الهيئة. تحتاجها من التاريخ المذكور في إشعار الهيئة لمتجرك.|ফেজ ২-তে প্রতিটি ইনভয়েস ZATCA-তে যায়। ZATCA আপনার দোকানকে পাঠানো নোটিশে যে তারিখ দিয়েছে, সেদিন থেকে এটি লাগবে।
Connect again|إعادة الربط|আবার যুক্ত করুন
Disconnect|إلغاء الربط|সংযোগ বন্ধ করুন
Connect this till to ZATCA|ربط هذا الصندوق بالهيئة|এই কাউন্টার ZATCA-র সাথে যুক্ত করুন
Nothing is waiting.|لا يوجد شيء بالانتظار.|কিছুই অপেক্ষায় নেই।
{n} documents are still waiting for ZATCA. Send them first.|لا يزال {n} مستندات بانتظار الهيئة. أرسلها أولاً.|{n}টি ডকুমেন্ট এখনো ZATCA-র অপেক্ষায়। আগে সেগুলো পাঠান।
Disconnect from ZATCA?|إلغاء الربط مع الهيئة؟|ZATCA-র সংযোগ বন্ধ করবেন?
New invoices will not be sent. Do this only if ZATCA does not require it for your shop, or before changing the VAT number.|لن تُرسل الفواتير الجديدة. افعل ذلك فقط إن كانت الهيئة لا تلزم متجرك، أو قبل تغيير الرقم الضريبي.|নতুন ইনভয়েস পাঠানো হবে না। ZATCA আপনার দোকানের জন্য বাধ্যতামূলক না করলে, অথবা ভ্যাট নম্বর বদলানোর আগে, তবেই এটি করুন।
E-invoices are only for shops that sell in SAR.|الفواتير الإلكترونية للمتاجر التي تبيع بالريال السعودي فقط.|ই-ইনভয়েস শুধু রিয়ালে বিক্রি করা দোকানের জন্য।
In the demo shop, first set the VAT number to {x}.|في المتجر التجريبي، اجعل الرقم الضريبي أولاً {x}.|ডেমো দোকানে আগে ভ্যাট নম্বর {x} দিন।
Sign in to the Fatoora portal with the tax account of the shop.|ادخل بوابة فاتورة بحساب المتجر الضريبي.|দোকানের ট্যাক্স অ্যাকাউন্ট দিয়ে Fatoora পোর্টালে ঢুকুন।
Choose to add a new device and create one code (OTP). It works for one hour.|اختر إضافة جهاز جديد وأنشئ رمزاً واحداً (OTP). يعمل لمدة ساعة.|নতুন ডিভাইস যোগ করা বেছে নিয়ে একটি কোড (OTP) তৈরি করুন। এটি এক ঘণ্টা কাজ করে।
Write the code here. Each till needs its own code.|اكتب الرمز هنا. لكل صندوق رمز خاص به.|কোডটি এখানে লিখুন। প্রতিটি কাউন্টারের আলাদা কোড লাগবে।
Code from the portal (OTP)|رمز البوابة (OTP)|পোর্টালের কোড (OTP)
Commercial registration number|رقم السجل التجاري|কমার্শিয়াল রেজিস্ট্রেশন (CR) নম্বর
Kind of business|نوع النشاط|ব্যবসার ধরন
National address of the shop|العنوان الوطني للمتجر|দোকানের ন্যাশনাল অ্যাড্রেস
Connect|ربط|যুক্ত করুন
The code has 6 digits.|الرمز 6 أرقام.|কোডটি ৬ সংখ্যার।
The commercial registration number has 10 digits.|رقم السجل التجاري 10 أرقام.|CR নম্বর ১০ সংখ্যার।
Fill in the whole address.|أكمل العنوان كاملاً.|পুরো ঠিকানা লিখুন।
ZATCA could not be reached. Check the internet and try again.|تعذر الوصول إلى الهيئة. تحقق من الإنترنت وحاول مرة أخرى.|ZATCA-তে পৌঁছানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।
ZATCA refused the request.|رفضت الهيئة الطلب.|ZATCA অনুরোধটি নেয়নি।
Asking for a certificate…|جارٍ طلب الشهادة…|সার্টিফিকেট চাওয়া হচ্ছে…
Checking sample invoices {a} of {b}…|جارٍ فحص الفواتير التجريبية {a} من {b}…|নমুনা ইনভয়েস যাচাই হচ্ছে {a}/{b}…
Getting the final certificate…|جارٍ استلام الشهادة النهائية…|চূড়ান্ত সার্টিফিকেট নেওয়া হচ্ছে…
This till is connected to ZATCA|تم ربط هذا الصندوق بالهيئة|এই কাউন্টার ZATCA-র সাথে যুক্ত হয়েছে
A4 sheet, {n} labels|ورقة A4، {n} ملصقاً|A4 শিট, {n}টি স্টিকার
Print barcode labels|طباعة ملصقات الباركود|বারকোড স্টিকার প্রিন্ট
Label size|مقاس الملصق|স্টিকারের মাপ
Choose the same size in the printer settings, with margins set to none.|اختر المقاس نفسه في إعدادات الطابعة وبدون هوامش.|প্রিন্টার সেটিংসে একই মাপ দিন, মার্জিন None রাখুন।
Show the price|إظهار السعر|দাম দেখান
Always with VAT, as customers pay it.|دائماً شامل الضريبة كما يدفعه العميل.|সব সময় ভ্যাটসহ, কাস্টমার যা দেবে।
Show the shop name|إظهار اسم المتجر|দোকানের নাম দেখান
Labels|الملصقات|স্টিকার
This barcode has letters that cannot be printed as bars.|يحتوي هذا الباركود على حروف لا يمكن طباعتها.|এই বারকোডে এমন অক্ষর আছে যা বার হিসেবে প্রিন্ট করা যায় না।
Search above to add the products that need a label.|ابحث أعلاه لإضافة المنتجات التي تحتاج إلى ملصق.|যে পণ্যের স্টিকার লাগবে উপরে খুঁজে যোগ করুন।
One label for each piece in stock|ملصق لكل قطعة في المخزون|স্টকের প্রতিটির জন্য একটি স্টিকার
Print at most {n} labels at a time.|اطبع {n} ملصق كحد أقصى في المرة.|একবারে সর্বোচ্চ {n}টি স্টিকার প্রিন্ট করুন।
Make your shop, or open it here|أنشئ متجرك أو افتحه هنا|নতুন দোকান খুলুন, অথবা আপনার দোকান এখানে চালু করুন
Which shop?|أي متجر؟|কোন দোকান?
Add another shop|إضافة متجر آخر|আরেকটি দোকান যোগ করুন
This link has expired. Ask for a new one.|انتهت صلاحية هذا الرابط. اطلب رابطاً جديداً.|এই লিংকের মেয়াদ শেষ। নতুন লিংক নিন।
Offers|العروض|অফার
{n}% off|خصم {n}%|{n}% ছাড়
{x} off|خصم {x}|{x} ছাড়
Buy {a}, get {b} free|اشترِ {a} واحصل على {b} مجاناً|{a}টি কিনলে {b}টি ফ্রি
Every product|كل المنتجات|প্রতিটি পণ্য
The whole bill|كامل الفاتورة|পুরো বিল
Off|متوقف|বন্ধ
Not started|لم يبدأ|শুরু হয়নি
Used up|استُنفد|শেষ হয়ে গেছে
Running|سارٍ|চলছে
Add offer|إضافة عرض|অফার যোগ করুন
Offer|العرض|অফার
On|على|কিসের উপর
Coupon code|رمز القسيمة|কুপন কোড
Used|الاستخدام|ব্যবহার হয়েছে
From {x}|من {x}|{x} থেকে
No offers yet. An offer without a code applies by itself at the till; one with a code needs the coupon.|لا توجد عروض بعد. العرض بدون رمز يُطبق تلقائياً، والعرض برمز يحتاج إلى القسيمة.|এখনো কোনো অফার নেই। কোড ছাড়া অফার নিজে থেকেই বসে; কোড থাকলে কুপন লাগে।
Each product gets its best offer, and the bill gets its best offer. A discount typed by the cashier replaces the offer on that product.|يحصل كل منتج على أفضل عرض له، والفاتورة على أفضل عرض لها. الخصم الذي يكتبه الكاشير يحل محل العرض على ذلك المنتج.|প্রতিটি পণ্যে তার সেরা অফার এবং বিলে সেরা অফার বসে। ক্যাশিয়ার হাতে ছাড় দিলে ওই পণ্যের অফার বাদ যায়।
Edit offer|تعديل العرض|অফার এডিট
Percent off|خصم بالنسبة|শতাংশ ছাড়
Amount off|خصم بمبلغ|নির্দিষ্ট টাকা ছাড়
Buy some, get some free|اشترِ واحصل على مجاني|কিনলে ফ্রি
How much|المقدار|কত
Customer buys|يشتري العميل|কাস্টমার কিনবে
Gets free|يحصل مجاناً على|ফ্রি পাবে
Of the same product.|من المنتج نفسه.|একই পণ্যের।
Everything|كل شيء|সবকিছু
One category|قسم واحد|একটি ক্যাটাগরি
One product|منتج واحد|একটি পণ্য
Only for bills from|للفواتير ابتداءً من|কমপক্ষে কত টাকার বিলে
First day|أول يوم|প্রথম দিন
Last day|آخر يوم|শেষ দিন
Leave empty to apply the offer without a code.|اتركه فارغاً لتطبيق العرض بدون رمز.|কোড ছাড়া অফার দিতে খালি রাখুন।
How many times it can be used|عدد مرات الاستخدام|কতবার ব্যবহার করা যাবে
Leave empty for no limit.|اتركه فارغاً بدون حد.|সীমা না চাইলে খালি রাখুন।
This offer is on|هذا العرض مفعل|এই অফার চালু
Choose what the offer is on.|اختر على ماذا يسري العرض.|অফারটি কিসের উপর তা বেছে নিন।
The last day is before the first day.|آخر يوم يسبق أول يوم.|শেষ দিন প্রথম দিনের আগে।
Another offer already uses this code.|عرض آخر يستخدم هذا الرمز.|অন্য একটি অফারে এই কোড আছে।
Offer saved|تم حفظ العرض|অফার সেভ হয়েছে
Delete this offer?|حذف هذا العرض؟|এই অফার মুছবেন?
Past sales keep their discount.|تحتفظ المبيعات السابقة بخصمها.|আগের বিক্রির ছাড় ঠিকই থাকবে।
Your account can give at most {n}% discount.|يمكن لحسابك منح خصم {n}% كحد أقصى.|আপনার অ্যাকাউন্ট সর্বোচ্চ {n}% ছাড় দিতে পারে।
{n} kinds|{n} أنواع|{n} রকম
Coupon|القسيمة|কুপন
Leave empty to remove the coupon.|اتركه فارغاً لإزالة القسيمة.|কুপন বাদ দিতে খালি রাখুন।
There is no coupon with this code.|لا توجد قسيمة بهذا الرمز.|এই কোডে কোনো কুপন নেই।
This coupon is not valid any more, or not yet.|هذه القسيمة غير سارية الآن.|এই কুপন এখন চালু নেই।
Coupon added. Nothing in this sale gets the discount yet.|أُضيفت القسيمة. لا شيء في هذه الفاتورة يستحق الخصم بعد.|কুপন যোগ হয়েছে। এই বিলে এখনো কিছুতে ছাড় বসেনি।
At most {n}% of the sale.|{n}% من الفاتورة كحد أقصى.|বিলের সর্বোচ্চ {n}%।
Address for ZATCA tax invoices|عنوان الفواتير الضريبية للهيئة|ZATCA ট্যাক্স ইনভয়েসের ঠিকানা
Needed when the customer has a VAT number.|مطلوب إن كان للعميل رقم ضريبي.|কাস্টমারের ভ্যাট নম্বর থাকলে লাগবে।
Your account cannot sell on credit.|لا يمكن لحسابك البيع بالآجل.|আপনার অ্যাকাউন্ট বাকিতে বিক্রি করতে পারে না।
ZATCA has not approved this yet. Do not hand it over as a tax invoice: open it again in Sales when the internet is back.|لم تعتمدها الهيئة بعد. لا تسلّمها كفاتورة ضريبية: افتحها من المبيعات عند عودة الإنترنت.|ZATCA এখনো অনুমোদন দেয়নি। এটি ট্যাক্স ইনভয়েস হিসেবে দেবেন না: ইন্টারনেট এলে বিক্রির পাতা থেকে আবার খুলুন।
Cash paid to suppliers|نقد مدفوع للموردين|সাপ্লায়ারকে দেওয়া নগদ
Damaged, lost or missing goods|بضاعة تالفة أو مفقودة أو ناقصة|নষ্ট, হারানো বা কম পাওয়া পণ্য
Extra stock found|مخزون زائد وُجد|বাড়তি পাওয়া স্টক
VAT on sales|ضريبة المبيعات|বিক্রির ভ্যাট
VAT on purchases|ضريبة المشتريات|কেনার ভ্যাট
For your own check. The VAT return itself is made with your accountant.|للمراجعة فقط. الإقرار الضريبي يُعد مع محاسبك.|নিজের হিসাব মেলানোর জন্য। ভ্যাট রিটার্ন হিসাবরক্ষকের সাথে করবেন।
Send to ZATCA|إرسال إلى الهيئة|ZATCA-তে পাঠান
Your account cannot do this. Ask an admin.|لا يمكن لحسابك فعل هذا. اطلب من المدير.|আপনার অ্যাকাউন্ট এটি করতে পারে না। অ্যাডমিনকে বলুন।
Returned goods|بضاعة مرتجعة|পণ্য ফেরত
The data is on this device and on the server. A backup file is an extra copy that you keep yourself.|البيانات على هذا الجهاز وعلى الخادم. ملف النسخة الاحتياطية نسخة إضافية تحتفظ بها بنفسك.|ডাটা এই ডিভাইসে ও সার্ভারে আছে। ব্যাকআপ ফাইল হলো নিজের কাছে রাখার বাড়তি কপি।
Remove the shop from this device|إزالة المتجر من هذا الجهاز|এই ডিভাইস থেকে দোকান সরান
Change prices while selling|تغيير الأسعار أثناء البيع|বিক্রির সময় দাম বদলানো
Sell on credit|البيع بالآجل|বাকিতে বিক্রি
Take returns|استلام المرتجعات|পণ্য ফেরত নেওয়া
See the sales of everyone|رؤية مبيعات الجميع|সবার বিক্রি দেখা
Record expenses|تسجيل المصروفات|খরচ লেখা
Manage products, purchases and stock|إدارة المنتجات والمشتريات والمخزون|পণ্য, ক্রয় ও স্টক দেখাশোনা
See reports and profit|رؤية التقارير والأرباح|রিপোর্ট ও লাভ দেখা
Admins can do everything.|المدير يمكنه فعل كل شيء.|অ্যাডমিন সবকিছু করতে পারেন।
This cashier may|يُسمح لهذا الكاشير بـ|এই ক্যাশিয়ার যা করতে পারবে
Highest discount %|أعلى خصم %|সর্বোচ্চ ছাড় %
0 means no discounts. It counts the discounts on products and on the bill together.|الرقم 0 يعني بدون خصم. يُحسب خصم المنتجات والفاتورة معاً.|০ মানে ছাড় দিতে পারবে না। পণ্য ও বিলের ছাড় একসাথে ধরা হয়।
The highest discount is a number from 0 to 100.|أعلى خصم رقم من 0 إلى 100.|সর্বোচ্চ ছাড় ০ থেকে ১০০-র মধ্যে একটি সংখ্যা।
{n} changes are not on the server yet. Connect to the internet first.|{n} تغييرات لم تصل إلى الخادم بعد. اتصل بالإنترنت أولاً.|{n}টি পরিবর্তন এখনো সার্ভারে যায়নি। আগে ইন্টারনেট চালু করুন।
Remove the shop from this device?|إزالة المتجر من هذا الجهاز؟|এই ডিভাইস থেকে দোকান সরাবেন?
The shop stays online. Sign in with the shop account to use it here again.|يبقى المتجر على الإنترنت. ادخل بحساب المتجر لاستخدامه هنا مجدداً.|দোকান অনলাইনে থাকবে। এখানে আবার ব্যবহার করতে দোকানের অ্যাকাউন্টে সাইন ইন করুন।
Print labels|طباعة الملصقات|স্টিকার প্রিন্ট
Medicines and medical equipment|أدوية ومعدات طبية|ওষুধ ও চিকিৎসা সরঞ্জাম
Export of goods|تصدير سلع|পণ্য রপ্তানি
Export of services|تصدير خدمات|সেবা রপ্তানি
Investment gold, silver or platinum|ذهب أو فضة أو بلاتين للاستثمار|বিনিয়োগের সোনা, রুপা বা প্লাটিনাম
Private education for citizens|تعليم خاص للمواطنين|সৌদি নাগরিকদের বেসরকারি শিক্ষা
Private healthcare for citizens|رعاية صحية خاصة للمواطنين|সৌদি নাগরিকদের বেসরকারি চিকিৎসা
Reason for zero VAT|سبب الضريبة الصفرية|শূন্য ভ্যাটের কারণ
Needed for ZATCA e-invoices.|مطلوب للفواتير الإلكترونية.|ZATCA ই-ইনভয়েসের জন্য লাগে।
It has sizes or colours|له مقاسات أو ألوان|এর সাইজ বা রং আছে
Product with sizes or colours|منتج بمقاسات أو ألوان|সাইজ বা রংসহ পণ্য
Colours|الألوان|রং
Separate with commas: Red, Blue, Black|افصل بفاصلة: أحمر، أزرق، أسود|কমা দিয়ে লিখুন: লাল, নীল, কালো
Sizes|المقاسات|সাইজ
Separate with commas: S, M, L|افصل بفاصلة: S, M, L|কমা দিয়ে লিখুন: S, M, L
You can change it for each kind below.|يمكنك تغييره لكل نوع أدناه.|নিচে প্রতিটির জন্য আলাদা দাম দিতে পারবেন।
At most {n} kinds for one product.|{n} نوع كحد أقصى للمنتج الواحد.|এক পণ্যে সর্বোচ্চ {n} রকম।
Kind|النوع|ধরন
Automatic|تلقائي|নিজে তৈরি হবে
Write the colours or sizes above.|اكتب الألوان أو المقاسات أعلاه.|উপরে রং বা সাইজ লিখুন।
`;
export const DICT = Object.fromEntries(TEXT.trim().split('\n').map(l => { const [en, ar, bn] = l.split('|'); return [en, { ar, bn }]; }));
export const LANGS = [['en', 'EN'], ['ar', 'ع'], ['bn', 'বাং']];
const KEY = 'fp-lang', ok = l => LANGS.some(x => x[0] === l);
let current = 'en';
if (typeof document !== 'undefined') {
  const saved = localStorage.getItem(KEY), nav = (navigator.language || '').slice(0, 2);
  apply(ok(saved) ? saved : ok(nav) ? nav : 'en');
}
function apply(l) { current = l; document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; }
export const lang = () => current;
export function setLang(l) { if (ok(l)) { localStorage.setItem(KEY, l); apply(l); } }
export const t = (en, v) => {
  const s = (current !== 'en' && DICT[en]?.[current]) || en;
  return v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s;
};
