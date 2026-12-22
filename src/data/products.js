// أصناف المنيو وأسعارها: الموقع يقرأها من هنا مباشرة، وهي أيضًا بيانات الإدخال الأولي لقاعدة البيانات.
export const products = [
  // بروست عائلي
  { id: 'wjbh-aaylyh-12-qtah', name: 'وجبة عائلية 15 قطعة', description: '15 قطعة من الدجاج المقرمش شامل السلطات والخبز والصوصات والكولا', price: 120, image: '/images/menu/wjbh-aaylyh-12-qtah.webp', categoryId: 'brwst', isAvailable: true, isFeatured: false },
  { id: 'wjbh-aaylyh-10-qta', name: 'وجبة عائلية 12 قطعة', description: '12 قطعة من الدجاج المقرمش شامل السلطات والخبز والصوصات والكولا', price: 100, image: '/images/menu/wjbh-aaylyh-10-qta.webp', categoryId: 'brwst', isAvailable: true, isFeatured: false },
  { id: 'wjbh-aaylyh-8-qta', name: 'وجبة عائلية 10 قطع', description: '10 قطع من الدجاج المقرمش شامل الخبز والسلطات والكولا', price: 85, image: '/images/menu/wjbh-aaylyh-8-qta.webp', categoryId: 'brwst', isAvailable: true, isFeatured: false },
  { id: 'brwst-6-qta', name: 'بروست 8 قطع', description: '8 قطع من الدجاج المقرمش شامل السلطات والخبز والصوصات والكولا', price: 65, image: '/images/menu/brwst-6-qta.webp', categoryId: 'brwst', isAvailable: true, isFeatured: true },
  { id: 'wjbh-aaylyh-5-qta', name: 'وجبة عائلية 6 قطع', description: '6 قطع من الدجاج المقرمش شامل السلطات والخبز والصوصات والكولا', price: 50, image: '/images/menu/wjbh-aaylyh-5-qta.webp', categoryId: 'brwst', isAvailable: true, isFeatured: false },
  { id: 'wjbh-aaylyh-15-qtah', name: 'وجبة عائلية 5 قطع', description: '5 قطع من الدجاج المقرمش شامل السلطات والخبز والصوصات', price: 45, image: '/images/menu/wjbh-aaylyh-15-qtah.webp', categoryId: 'brwst', isAvailable: true, isFeatured: false },

  // بروست فردي
  { id: 'wjbh-brwst-frdyh-4-qta', name: 'وجبة بروست فردية 4 قطع', description: '4 قطع من الدجاج المقرمش شامل السلطات والخبز والصوصات', price: 35, image: '/images/menu/wjbh-brwst-frdyh-4-qta.webp', categoryId: 'brwst-frdy', isAvailable: true, isFeatured: false },
  { id: 'wjbh-brwst-frdyh-3-qta', name: 'وجبة بروست فردية 3 قطع', description: '3 قطع من الدجاج المقرمش شامل السلطات والخبز والصوصات', price: 27, image: '/images/menu/wjbh-brwst-frdyh-3-qta.webp', categoryId: 'brwst-frdy', isAvailable: true, isFeatured: false },
  { id: 'wjbh-brwst-frdyh-qtatyn', name: 'وجبة بروست فردية قطعتين', description: 'قطعتين من الدجاج المقرمش شامل السلطات والخبز والصوصات', price: 20, image: '/images/menu/wjbh-brwst-frdyh-qtatyn.webp', categoryId: 'brwst-frdy', isAvailable: true, isFeatured: false },

  // كريسبي
  { id: 'krysby-aayly-20-qtah', name: 'كريسبي عائلي 20 قطعة', description: '20 قطعة دجاج كريسبي مقرمشة شامل الخبز والسلطات والصوصات والكولا', price: 90, image: '/images/menu/krysby-aayly-20-qtah.webp', categoryId: 'krysby', isAvailable: true, isFeatured: false },
  { id: 'krysby-aayly-15-qtah', name: 'كريسبي عائلي 15 قطعة', description: '15 قطعة دجاج كريسبي مقرمشة شامل الخبز والسلطات والصوصات والكولا', price: 70, image: '/images/menu/krysby-aayly-15-qtah.webp', categoryId: 'krysby', isAvailable: true, isFeatured: false },
  { id: 'krysby-aayly-10-qta', name: 'كريسبي عائلي 10 قطع', description: '10 قطع دجاج كريسبي مقرمشة شامل الخبز والسلطات والصوصات والكولا', price: 47, image: '/images/menu/krysby-aayly-10-qta.webp', categoryId: 'krysby', isAvailable: true, isFeatured: false },
  { id: 'wjbh-krysby-frdyh-5-qta', name: 'وجبة كريسبي فردية 5 قطع', description: '5 قطع دجاج كريسبي مقرمشة شامل الخبز والسلطات والصوصات', price: 25, image: '/images/menu/wjbh-krysby-frdyh-5-qta.webp', categoryId: 'krysby', isAvailable: true, isFeatured: true },
  { id: 'wjbh-krysby-frdyh-4-qta', name: 'وجبة كريسبي فردية 4 قطع', description: '4 قطع دجاج كريسبي مقرمشة شامل الخبز والسلطات والصوصات', price: 20, image: '/images/menu/wjbh-krysby-frdyh-4-qta.webp', categoryId: 'krysby', isAvailable: true, isFeatured: false },

  // جنحان
  { id: 'wjbh-jnhan-aaylyh-30-jnah', name: 'وجبة جنحان عائلية 30 جناح', description: '30 جناح مقرمش شامل الخبز والسلطات والصوصات والكولا', price: 70, image: '/images/menu/wjbh-jnhan-aaylyh-30-jnah.webp', categoryId: 'jnhan', isAvailable: true, isFeatured: false },
  { id: 'wjbh-jnhan-aaylyh-40-jnah', name: 'وجبة جنحان عائلية 40 جناح', description: '40 جناح مقرمش شامل الخبز والسلطات والصوصات والكولا', price: 95, image: '/images/menu/wjbh-jnhan-aaylyh-40-jnah.webp', categoryId: 'jnhan', isAvailable: true, isFeatured: false },
  { id: 'wjbh-jnhan-aaylyh-50-jnah', name: 'وجبة جنحان عائلية 50 جناح', description: '50 جناح مقرمش شامل الخبز والسلطات والصوصات والكولا', price: 115, image: '/images/menu/wjbh-jnhan-aaylyh-50-jnah.webp', categoryId: 'jnhan', isAvailable: true, isFeatured: false },
  { id: 'wjbh-jnhan-frdyh-10-ajnhh', name: 'وجبة جنحان فردية 10 أجنحة', description: '10 أجنحة مقرمشة شامل الخبز والسلطات والصوصات', price: 25, image: '/images/menu/wjbh-jnhan-frdyh-10-ajnhh.webp', categoryId: 'jnhan', isAvailable: true, isFeatured: true },
  { id: 'wjbh-jnhan-frdyh-15-jnah', name: 'وجبة جنحان فردية 15 جناح', description: '15 جناح مقرمش شامل الخبز والسلطات والصوصات', price: 35, image: '/images/menu/wjbh-jnhan-frdyh-15-jnah.webp', categoryId: 'jnhan', isAvailable: true, isFeatured: false },

  // إضافات
  { id: 'khbz', name: 'خبز', description: '', price: 1, image: '/images/menu/khbz.webp', categoryId: 'adafat', isAvailable: true, isFeatured: false },
  { id: 'albh-sws-barbkyw', name: 'علبة صوص باربكيو', description: '2 أونصة', price: 1, image: '/images/menu/albh-sws-barbkyw.webp', categoryId: 'adafat', isAvailable: true, isFeatured: false },
  { id: 'albh-sws-swyt-tshyly', name: 'علبة صوص سويت تشيلي', description: '2 أونصة', price: 1, image: '/images/menu/albh-sws-swyt-tshyly.webp', categoryId: 'adafat', isAvailable: true, isFeatured: false },
  { id: 'albh-sws-tshyly-har', name: 'علبة صوص تشيلي حار', description: '2 أونصة', price: 1, image: '/images/menu/albh-sws-tshyly-har.webp', categoryId: 'adafat', isAvailable: true, isFeatured: false },
  { id: 'albh-sws-jbnh-tshydr', name: 'علبة صوص جبنة تشيدر', description: '2 أونصة', price: 2, image: '/images/menu/albh-sws-jbnh-tshydr.webp', categoryId: 'adafat', isAvailable: true, isFeatured: false },
  { id: 'golden-fries', name: 'بطاطا ذهبية', description: 'بطاطا ساخنة ومقرمشة مع صوص الكاتشب.', price: 10, image: '/images/fries.webp', categoryId: 'adafat', isAvailable: true, isFeatured: false },

  // مشروبات
  { id: 'kwkakwla330m', name: 'كوكاكولا 330 مل', description: '', price: 3, image: '/images/menu/kwkakwla330m.webp', categoryId: 'thlajh', isAvailable: true, isFeatured: false },
  { id: 'kwkakwla-ltr-wrba', name: 'كوكاكولا لتر وربع', description: '', price: 5, image: '/images/menu/kwkakwla-ltr-wrba.webp', categoryId: 'thlajh', isAvailable: true, isFeatured: false },
  { id: 'tshat-kwla', name: 'تشات كولا', description: '', price: 2, image: '/images/menu/tshat-kwla.webp', categoryId: 'thlajh', isAvailable: true, isFeatured: false },
  { id: 'tshat-zyrw', name: 'تشات زيرو', description: '', price: 2, image: '/images/menu/tshat-zyrw.webp', categoryId: 'thlajh', isAvailable: true, isFeatured: false },
  { id: 'tshat-lymwn-wnana', name: 'تشات ليمون ونعنع', description: '', price: 2, image: '/images/menu/tshat-lymwn-wnana.webp', categoryId: 'thlajh', isAvailable: true, isFeatured: false },
  { id: 'kwkakwla-zyrw-330m', name: 'كوكاكولا زيرو 330 مل', description: '', price: 3, image: '/images/menu/kwkakwla-zyrw-330m.webp', categoryId: 'thlajh', isAvailable: true, isFeatured: false },

  // ساندويشات
  { id: 'chicken-sandwich', name: 'ساندويش دجاج', description: 'دجاج مقرمش، خس وصوص العائلة في خبز طري.', price: 22, image: '/images/sandwich.webp', categoryId: 'sandwiches', isAvailable: true, isFeatured: false },
];
