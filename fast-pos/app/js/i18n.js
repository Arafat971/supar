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
Cashiers can change prices and give discounts|يمكن للكاشير تغيير الأسعار ومنح الخصم|ক্যাশিয়ার দাম বদলাতে ও ছাড় দিতে পারবে
Cashiers can sell and see their own sales. Admins can do everything.|الكاشير يبيع ويرى مبيعاته فقط. المدير يفعل كل شيء.|ক্যাশিয়ার বিক্রি করতে ও নিজের বিক্রি দেখতে পারে। অ্যাডমিন সব পারে।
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
