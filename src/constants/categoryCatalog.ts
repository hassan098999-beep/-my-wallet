import { Category } from '../types';

export type CategoryType = 'need' | 'want' | 'saving';

export interface CatalogIcon {
  name: string;
  label: string;
  keywords: string[];
  group: string;
}

export interface IconGroup {
  id: string;
  label: string;
  icons: CatalogIcon[];
}

export interface CategoryTemplate {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  description: string;
  subcategories: string[];
  tags: string[];
}

export interface ColorSwatch {
  hex: string;
  label: string;
}

type IconTuple = [name: string, label: string, keywords?: string];

const RAW_ICON_GROUPS: { id: string; label: string; items: IconTuple[] }[] = [
  {
    id: 'food',
    label: 'طعام وشراب',
    items: [
      ['Utensils', 'مطعم وأكل', 'طعام اكل غداء عشاء فطور وجبة'],
      ['UtensilsCrossed', 'وجبات', 'طعام مطاعم اكل'],
      ['Coffee', 'قهوة ومقهى', 'كافي شاي تاي نسكافيه كابتشينو'],
      ['CupSoda', 'مشروبات', 'عصير غازي كولا شراب'],
      ['GlassWater', 'ماء', 'مياه معدنية قارورة'],
      ['Pizza', 'بيتزا', 'وجبات سريعة فاست فود'],
      ['Sandwich', 'سندويتش', 'فطور لمجة ملاوي كسكروت شاورما'],
      ['Croissant', 'مخبزة', 'خبز باقات كرواسون حلويات كوشة'],
      ['ChefHat', 'طبخ ومطبخ', 'طباخ وجبات منزلية'],
      ['Soup', 'أكلات دافئة', 'شوربة كسكسي طبخ تقليدي'],
      ['Salad', 'أكل صحي', 'سلطة خضار دايت'],
      ['Beef', 'لحوم', 'جزار لحم علوش بقري دجاج'],
      ['Fish', 'أسماك', 'حوت سمك بحر'],
      ['Milk', 'ألبان وحليب', 'ياغورت جبن لبن عطار'],
      ['Egg', 'بيض وفطور', 'عظم بيض صباح'],
      ['Wheat', 'مؤونة وحبوب', 'عولة سميد فرينة مقرونة كسكسي'],
      ['Apple', 'غلال وفواكه', 'تفاح فاكهة سوق'],
      ['Carrot', 'خضار', 'خضرة مرشي بطاطا طماطم'],
      ['Cherry', 'فواكه موسمية', 'غلال حب ملوك'],
      ['Citrus', 'حمضيات', 'برتقال قارص ليمون عصير'],
      ['Banana', 'موز وغلال', 'غلة فواكه'],
      ['Cookie', 'بسكويت ولمجة', 'حلويات سناك'],
      ['IceCreamCone', 'مثلجات', 'قلاص ايس كريم صيف'],
      ['CakeSlice', 'مرطبات', 'باتيسري قاطو حلو'],
      ['Cake', 'كعكة مناسبات', 'عيد ميلاد قاطو'],
      ['Donut', 'حلويات سريعة', 'دونات كعك'],
      ['Popcorn', 'تسالي', 'فشار سهرة سينما'],
    ],
  },
  {
    id: 'shopping',
    label: 'تسوق وملابس',
    items: [
      ['ShoppingBag', 'تسوق', 'شراء كيس مشتريات مول'],
      ['ShoppingCart', 'مغازة كبرى', 'سوبرماركت عربة قضية عزيزة كارفور'],
      ['ShoppingBasket', 'قفة السوق', 'قفة مرشي بقالة عطار'],
      ['Store', 'متجر وبقالة', 'حانون عطار محل دكان'],
      ['Shirt', 'ملابس', 'كسوة دبش قميص ازياء'],
      ['Handbag', 'حقائب', 'ساك حقيبة اكسسوارات'],
      ['Footprints', 'أحذية', 'صباط حذاء سبادري'],
      ['Glasses', 'نظارات', 'نظارة شمسية طبية'],
      ['Watch', 'ساعات', 'ساعة يد اكسسوار'],
      ['Gem', 'مجوهرات', 'ذهب فضة هدية'],
      ['Scissors', 'حلاقة وعناية', 'حلاق كوافور قص شعر تجميل'],
      ['SprayCan', 'عطور ومستحضرات', 'برفان عطر تجميل'],
      ['Gift', 'هدايا', 'هدية كادو مناسبة'],
      ['Ribbon', 'مناسبات', 'زينة خطوبة عرس'],
      ['Package', 'طلبات أونلاين', 'توصيل طرد ليفريزون شحن'],
      ['PackageCheck', 'استلام طلب', 'شحن توصيل مشتريات'],
      ['BadgePercent', 'تخفيضات', 'صولد عروض برومو'],
      ['Tag', 'بطاقة سعر', 'شراء منتج تسوق'],
      ['Tags', 'تصنيفات ومشتريات', 'وسوم سلع'],
      ['Backpack', 'حقيبة ظهر', 'كارتابل مدرسة سفر'],
      ['Umbrella', 'مستلزمات موسمية', 'مظلة شتاء تأمين'],
      ['Crown', 'كماليات', 'رفاهية فاخر'],
    ],
  },
  {
    id: 'home',
    label: 'منزل وفواتير',
    items: [
      ['Home', 'منزل وسكن', 'دار بيت عائلة'],
      ['Building2', 'شقة وإقامة', 'سانديك عمارة كراء'],
      ['KeyRound', 'إيجار ومفاتيح', 'كراء مفتاح عقار'],
      ['Key', 'مفتاح وسكن', 'إيجار بيت'],
      ['Zap', 'كهرباء', 'ضوء ستاغ steg طاقة'],
      ['Droplets', 'ماء', 'صوناد sonede فاتورة مياه'],
      ['Flame', 'غاز وتدفئة', 'قارورة غاز ستاغ شتاء'],
      ['Wifi', 'إنترنت', 'ويفي ادسل فيبر adsl'],
      ['Router', 'اشتراك شبكة', 'مودام بوكس انترنت'],
      ['Lightbulb', 'إنارة', 'مصباح كهرباء ضوء'],
      ['Plug', 'أجهزة كهربائية', 'بريز طاقة شاحن'],
      ['Sofa', 'أثاث وصالون', 'موبيليا اريكة ديكور'],
      ['Armchair', 'مفروشات', 'كرسي صالون اثاث'],
      ['BedDouble', 'غرفة نوم', 'سرير فراش غطاء'],
      ['Lamp', 'إضاءة وديكور', 'أباجور ديكور'],
      ['Fan', 'مروحة وتهوية', 'هواء صيف'],
      ['AirVent', 'تكييف', 'كليماتيزور مبرد صيانة'],
      ['ShowerHead', 'حمام وسباكة', 'دوش ماء بلومبيي'],
      ['Bath', 'مستلزمات حمام', 'نظافة صابون شامبو'],
      ['WashingMachine', 'غسالة وتنظيف', 'ماكينة صابون أومو مسحوق'],
      ['Refrigerator', 'ثلاجة وتجهيز', 'فريجيدار كهرومنزلي'],
      ['Microwave', 'أجهزة مطبخ', 'فرن ميكروويف'],
      ['CookingPot', 'أواني منزلية', 'ماعون مطبخ طنجرة'],
      ['Wrench', 'صيانة وإصلاح', 'تصليح فني سبّاك'],
      ['Hammer', 'أشغال وأدوات', 'بناء براكولاج دهن'],
      ['Paintbrush', 'دهن وتجديد', 'دهينة ديكور بيت'],
      ['Flower2', 'نباتات وزهور', 'ورد حديقة ديكور'],
      ['Trees', 'حديقة', 'اشجار جردة عناية'],
      ['Sprout', 'زراعة منزلية', 'نبتة بذور نمو'],
      ['Trash2', 'نظافة وبلدية', 'اداءات بلدية تنظيف'],
      ['DoorOpen', 'مدخل المنزل', 'باب صيانة'],
    ],
  },
  {
    id: 'transport',
    label: 'نقل وسفر',
    items: [
      ['Car', 'سيارة', 'كرهبة كراهب نقل خصوصي'],
      ['CarFront', 'صيانة سيارة', 'ميكانيك فحص فني فيزيت'],
      ['CarTaxiFront', 'تاكسي', 'أجرة بولت bolt مشوار'],
      ['Fuel', 'وقود وبنزين', 'ايصونص مازوط قازوال شحن'],
      ['CircleParking', 'موقف سيارات', 'باركينغ ركن'],
      ['Cog', 'قطع غيار', 'ميكانيسيان تصليح عجلات'],
      ['Gauge', 'عداد وصيانة', 'تبديل زيت فيدونج'],
      ['Bus', 'حافلة ونقل عمومي', 'كار لوّاج تذكرة'],
      ['TrainFront', 'قطار ومترو', 'تران مترو خفيف tgm'],
      ['TramFront', 'ترام ومترو', 'نقل حضري'],
      ['Bike', 'دراجة', 'بسكليت سكوتر موطور'],
      ['Truck', 'نقل بضائع', 'رحيل كميون شحن'],
      ['Plane', 'طيران وسفر', 'طيارة تذكرة رحلة مطار'],
      ['PlaneTakeoff', 'رحلات جوية', 'سفر حجز عطلة'],
      ['Ship', 'سفر بحري', 'باخرة باطو رحلة'],
      ['Hotel', 'فندق وإقامة', 'اوتيل نزل مبيت عطلة'],
      ['Luggage', 'أمتعة وسفر', 'حقيبة فاليز رحلة'],
      ['TreePalm', 'عطلة وشاطئ', 'بحر صيف سياحة'],
      ['Mountain', 'رحلات جبلية', 'تخييم طبيعة جولة'],
      ['Tent', 'تخييم', 'كامبينغ خرجات طبيعة'],
      ['MapPin', 'موقع ومشوار', 'وجهة طريق خريطة'],
      ['Navigation', 'تنقل وطريق', 'طريق سيارة بيّاج'],
      ['Globe', 'سفر دولي', 'خارج فيزا جواز'],
    ],
  },
  {
    id: 'health',
    label: 'صحة ورياضة',
    items: [
      ['HeartPulse', 'صحة وطوارئ', 'طبيب قلب سبيطار'],
      ['Stethoscope', 'طبيب وعيادة', 'كشف فيزيت طبيب اطفال'],
      ['Pill', 'صيدلية ودواء', 'فرماسي أدوية دواء'],
      ['Tablets', 'فيتامينات ومكملات', 'اقراص علاج صيدلية'],
      ['Syringe', 'تلاقيح وتحاليل', 'تلقيح فاكسان حقنة'],
      ['Bandage', 'إسعافات', 'ضمادة جرح صيدلية'],
      ['Thermometer', 'حرارة وفحص', 'مرض سخونة'],
      ['Hospital', 'مستشفى ومصحة', 'كلينيك عملية سبيطار'],
      ['Microscope', 'مخبر تحاليل', 'تحليل دم فحص'],
      ['Eye', 'طب عيون', 'نظر عدسات نظارة'],
      ['Ear', 'أنف وأذن', 'سمع طبيب'],
      ['Brain', 'صحة نفسية', 'استشارة راحة'],
      ['Dna', 'فحوصات متخصصة', 'طب وراثة'],
      ['Dumbbell', 'رياضة وجيم', 'قاعة رياضة كمال اجسام فتنس'],
      ['Activity', 'لياقة ونشاط', 'جري حركة صحة'],
      ['Volleyball', 'ألعاب رياضية', 'كرة قدم نادي'],
      ['PersonStanding', 'تأهيل ويوغا', 'رياضة حركة'],
      ['HeartHandshake', 'رعاية وتأمين صحي', 'تأمين كنام cnam'],
    ],
  },
  {
    id: 'family',
    label: 'عائلة وأطفال',
    items: [
      ['Baby', 'رضيع وأطفال', 'بيبي كوش حفاضات حليب صغير'],
      ['Users', 'عائلة', 'أهل أسرة مصروف بيت'],
      ['UsersRound', 'الأقارب والضيوف', 'زيارات ضيافة عائلة'],
      ['ToyBrick', 'ألعاب أطفال', 'لعب جووي هدية صغير'],
      ['Puzzle', 'أنشطة تعليمية', 'ألعاب ذكاء أطفال'],
      ['Blocks', 'مكعبات وحضانة', 'روضة محضنة أطفال'],
      ['PartyPopper', 'احتفالات ومناسبات', 'عيد ميلاد عرس نجاح طهور'],
      ['Heart', 'شخصي ومودة', 'زوجة زوج والدين هدية'],
      ['HandHeart', 'صدقة وتبرعات', 'زكاة إحسان مساعدة خير'],
      ['Handshake', 'واجبات اجتماعية', 'زيارة مساهمة جمعية'],
      ['MoonStar', 'رمضان والأعياد', 'عيد الفطر الأضحى علوش مناسبة دينية'],
      ['User', 'مصروف شخصي', 'جيب ذاتي خاص'],
      ['UserCheck', 'التزامات شخصية', 'خدمات اوراق'],
      ['Smile', 'عناية وسعادة', 'رفاهية تجميل'],
      ['Dog', 'كلب وحيوان أليف', 'حيوانات أكل بيطري'],
      ['Cat', 'قط وحيوان أليف', 'قطوس أكل رمل بيطري'],
      ['PawPrint', 'حيوانات أليفة', 'بيطري عناية'],
      ['Bird', 'طيور', 'عصافير أكل'],
    ],
  },
  {
    id: 'work',
    label: 'عمل وتعليم وتقنية',
    items: [
      ['GraduationCap', 'تعليم وجامعة', 'دراسة قراية جامعة كلية'],
      ['School', 'مدرسة ومعهد', 'مكتب روضة تسجيل قسط'],
      ['BookOpen', 'كتب ومطالعة', 'كتاب قراءة ثقافة'],
      ['Book', 'قرطاسية وكراسات', 'مكتبة أدوات مدرسية'],
      ['BookMarked', 'دروس ودورات', 'اتود دعم فورماسيون'],
      ['NotebookPen', 'ملاحظات ومراجعة', 'كراس درس'],
      ['Pencil', 'أدوات مكتبية', 'أقلام مكتب مدرسة'],
      ['Ruler', 'لوازم دراسة', 'هندسة مدرسة'],
      ['Languages', 'لغات', 'فرنسية انجليزية درس'],
      ['Briefcase', 'عمل ومهنة', 'خدمة شغل مكتب'],
      ['BriefcaseBusiness', 'مشروع خاص', 'تجارة عمل حر'],
      ['Presentation', 'اجتماعات وتدريب', 'عرض تكوين'],
      ['Laptop', 'حاسوب محمول', 'بيسي pc بورتابل'],
      ['Monitor', 'شاشة ومكتب', 'كمبيوتر تجهيز'],
      ['Smartphone', 'هاتف وشحن رصيد', 'تليفون صولد شارج أوريدو أورونج اتصالات'],
      ['Phone', 'اتصالات', 'مكالمات هاتف قار'],
      ['Tablet', 'لوحة إلكترونية', 'تابلات ايباد'],
      ['Headset', 'سماعات واتصال', 'كاسك عمل عن بعد'],
      ['Keyboard', 'ملحقات تقنية', 'كلافيي فأرة'],
      ['Printer', 'طباعة ونسخ', 'فوتوكوبي أوراق حبر'],
      ['Cloud', 'خدمات سحابية', 'تخزين اشتراك رقمي تطبيقات'],
      ['Code2', 'برمجيات وأدوات', 'برامج تطبيق موقع'],
      ['Cpu', 'إلكترونيات وصيانة', 'قطع حاسوب'],
      ['Newspaper', 'صحف ومجلات', 'أخبار قراءة'],
    ],
  },
  {
    id: 'entertainment',
    label: 'ترفيه وهوايات',
    items: [
      ['Gamepad2', 'ألعاب فيديو', 'بلايستيشن قيمنغ لعب'],
      ['Ticket', 'تذاكر وعروض', 'سينما حفلة ملعب'],
      ['Clapperboard', 'سينما وأفلام', 'فيلم قاعة عرض'],
      ['Tv', 'تلفاز وترفيه', 'تلفزة قنوات بين'],
      ['TvMinimalPlay', 'بث ومشاهدة', 'فيديو مسلسلات'],
      ['Music', 'موسيقى', 'أغاني حفل'],
      ['Headphones', 'صوتيات', 'بودكاست سماعة'],
      ['Camera', 'تصوير', 'كاميرا صور مناسبة'],
      ['Video', 'فيديو', 'تصوير مونتاج'],
      ['Mic', 'صوت وحفلات', 'ميكرو'],
      ['Theater', 'مسرح وثقافة', 'عرض مهرجان'],
      ['Dice5', 'ألعاب جماعية', 'سهرة أصدقاء'],
      ['Palette', 'رسم وفنون', 'هواية ألوان'],
      ['Guitar', 'آلات موسيقية', 'عزف هواية'],
      ['Trophy', 'مباريات ومسابقات', 'رياضة نادي'],
      ['Binoculars', 'رحلات واستكشاف', 'نزهة سياحة'],
    ],
  },
  {
    id: 'finance',
    label: 'مال وادخار ووثائق',
    items: [
      ['PiggyBank', 'ادخار وحصالة', 'توفير شقّاقة مستقبل'],
      ['Coins', 'فكة وعملات', 'صرف ادخار فلوس'],
      ['Banknote', 'نقد وسيولة', 'كاش ورق دينار'],
      ['Wallet', 'محفظة ومصروف', 'بورتفوي مال'],
      ['WalletCards', 'بطاقات', 'كارت بنك بوسطة'],
      ['CreditCard', 'بطاقة بنكية', 'دفع الكتروني edinar'],
      ['Landmark', 'بنك وقروض', 'مصرف قرض كمبيالة'],
      ['Vault', 'خزينة وطوارئ', 'صندوق طوارئ أمان'],
      ['HandCoins', 'ديون وسلف', 'تسديد سلف قرض'],
      ['TrendingUp', 'استثمار ونمو', 'بورصة ربح أسهم مشروع'],
      ['Receipt', 'فواتير وإيصالات', 'فاكتور خلاص وصل'],
      ['ReceiptText', 'كشف حساب', 'فاتورة خلاص'],
      ['FileText', 'وثائق وأوراق', 'مضمون بطاقة تعريف إدارة'],
      ['FileCheck', 'تأمين وعقود', 'اسيرونص عقد تصديق'],
      ['Stamp', 'معاليم وطوابع', 'تنبر بلدية إداري'],
      ['Gavel', 'قانون ومحامي', 'محكمة عدل منفذ'],
      ['Scale', 'ميزانية وتوازن', 'حساب ضريبة'],
      ['Percent', 'ضرائب وعمولات', 'اداءات عمولة بنكية'],
      ['Calculator', 'محاسبة', 'حسابات ميزانية'],
      ['ArrowLeftRight', 'تحويلات', 'فيرمون إرسال مال'],
      ['ShieldCheck', 'حماية وتأمين', 'تأمين أمان'],
      ['ChartPie', 'حصص وتوزيع', 'ميزانية تحليل'],
    ],
  },
  {
    id: 'general',
    label: 'عام ومتنوع',
    items: [
      ['Circle', 'افتراضي', 'عام أخرى دائرة'],
      ['Star', 'مفضل ومميز', 'مهم نجمة'],
      ['Sparkles', 'متنوع وجديد', 'خاص نظافة'],
      ['Target', 'هدف', 'غاية تخطيط'],
      ['Award', 'مكافأة', 'نجاح جائزة'],
      ['Bell', 'تنبيه والتزام', 'تذكير موعد'],
      ['Calendar', 'مواعيد', 'شهري سنوي'],
      ['Clock', 'طوارئ وسريع', 'وقت عاجل'],
      ['Mail', 'بريد وبوسطة', 'بوسطة تونسية رسالة'],
      ['Compass', 'توجيه', 'أخرى عام'],
      ['Flag', 'أولوية', 'مهم علامة'],
      ['Bookmark', 'محفوظ', 'ملاحظة'],
      ['Layers', 'عام', 'أقسام أخرى'],
      ['ShieldAlert', 'مصاريف غير متوقعة', 'طارئ فجئي'],
      ['Lock', 'خاص', 'سري محمي'],
      ['Info', 'معلومات وأخرى', 'متفرقات'],
    ],
  },
];

export function normalizeArabic(text: string): string {
  return (text || '')
    .toLowerCase()
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ');
}

export function normalizeCategoryName(text: string): string {
  return normalizeArabic(text).replace(/[^\p{L}\p{N}\s]/gu, '').trim();
}

export const ICON_GROUPS: IconGroup[] = RAW_ICON_GROUPS.map((group) => ({
  id: group.id,
  label: group.label,
  icons: group.items.map(([name, label, kw]) => ({
    name,
    label,
    group: group.id,
    keywords: kw ? kw.split(' ').filter(Boolean) : [],
  })),
}));

export const ALL_CATALOG_ICONS: CatalogIcon[] = ICON_GROUPS.flatMap((g) => g.icons);

const ICON_BY_NAME = new Map<string, CatalogIcon>(
  ALL_CATALOG_ICONS.map((icon) => [icon.name, icon])
);

export const ICON_NAME_ALIASES: Record<string, string> = {
  ShoppingCard: 'ShoppingCart',
  HelpCircle: 'Info',
  TrendingDown: 'TrendingUp',
};

export function resolveIconName(name?: string): string {
  if (!name) return 'Circle';
  return ICON_NAME_ALIASES[name] || name;
}

export function getIconLabel(name?: string): string {
  const resolved = resolveIconName(name);
  return ICON_BY_NAME.get(resolved)?.label || 'رمز مخصص';
}

export function searchCatalogIcons(query: string): CatalogIcon[] {
  const clean = normalizeArabic(query);
  if (!clean) return ALL_CATALOG_ICONS;
  const tokens = clean.split(' ').filter(Boolean);

  return ALL_CATALOG_ICONS.filter((icon) => {
    const haystack = normalizeArabic(
      `${icon.name} ${icon.label} ${icon.keywords.join(' ')}`
    );
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export function suggestIconForName(categoryName: string): string | null {
  const clean = normalizeCategoryName(categoryName);
  if (clean.length < 2) return null;

  const words = clean.split(' ').filter((w) => w.length >= 2);
  let bestIcon: string | null = null;
  let bestScore = 0;

  for (const icon of ALL_CATALOG_ICONS) {
    let score = 0;
    const normLabel = normalizeArabic(icon.label);
    if (normLabel === clean) score += 10;
    else if (clean.includes(normLabel) && normLabel.length >= 3) score += 6;

    for (const kw of icon.keywords) {
      const normKw = normalizeArabic(kw);
      if (!normKw || normKw.length < 2) continue;
      if (words.includes(normKw)) score += 7;
      else if (clean.includes(normKw) && normKw.length >= 3) score += 4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIcon = icon.name;
    }
  }

  return bestScore >= 4 ? bestIcon : null;
}

export const COLOR_PALETTE: ColorSwatch[] = [
  { hex: '#10b981', label: 'زمردي' },
  { hex: '#059669', label: 'أخضر داكن' },
  { hex: '#22c55e', label: 'أخضر مشرق' },
  { hex: '#84cc16', label: 'ليموني' },
  { hex: '#14b8a6', label: 'فيروزي' },
  { hex: '#06b6d4', label: 'سماوي' },
  { hex: '#0ea5e9', label: 'أزرق فاتح' },
  { hex: '#3b82f6', label: 'أزرق' },
  { hex: '#2563eb', label: 'أزرق ملكي' },
  { hex: '#6366f1', label: 'نيلي' },
  { hex: '#8b5cf6', label: 'بنفسجي' },
  { hex: '#a855f7', label: 'أرجواني' },
  { hex: '#d946ef', label: 'فوشيا' },
  { hex: '#ec4899', label: 'وردي' },
  { hex: '#f43f5e', label: 'وردي قرمزي' },
  { hex: '#ef4444', label: 'أحمر' },
  { hex: '#dc2626', label: 'ياقوتي' },
  { hex: '#f97316', label: 'برتقالي' },
  { hex: '#ea580c', label: 'نحاسي' },
  { hex: '#f59e0b', label: 'عنبري' },
  { hex: '#eab308', label: 'ذهبي' },
  { hex: '#78716c', label: 'رمادي دافئ' },
  { hex: '#64748b', label: 'رمادي أردوازي' },
  { hex: '#0f172a', label: 'كحلي داكن' },
];

export const CATEGORY_TYPE_META: Record<
  CategoryType,
  {
    id: CategoryType;
    label: string;
    shortLabel: string;
    ratioHint: string;
    description: string;
    dotClass: string;
    badgeClass: string;
    borderActiveClass: string;
    barClass: string;
    textClass: string;
  }
> = {
  need: {
    id: 'need',
    label: 'الاحتياجات والأساسيات',
    shortLabel: 'احتياجات',
    ratioHint: '50%',
    description: 'المصاريف الضرورية للمعيشة مثل السكن، القفة، الفواتير، الصحة، والنقل.',
    dotClass: 'bg-indigo-500',
    badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60',
    borderActiveClass: 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30',
    barClass: 'bg-indigo-500',
    textClass: 'text-indigo-600 dark:text-indigo-400',
  },
  want: {
    id: 'want',
    label: 'الرغبات ونمط الحياة',
    shortLabel: 'رغبات',
    ratioHint: '30%',
    description: 'المصاريف الاختيارية والترويحية مثل المقاهي، الترفيه، التسوق، والسفر.',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
    borderActiveClass: 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30',
    barClass: 'bg-amber-500',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  saving: {
    id: 'saving',
    label: 'الادخار والاستثمار',
    shortLabel: 'ادخار',
    ratioHint: '20%',
    description: 'المبالغ المخصصة للمستقبل، صندوق الطوارئ، الاستثمار، وسداد الديون.',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
    borderActiveClass: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
};

export const CATEGORY_TEMPLATES: CategoryTemplate[] = [
  {
    id: 'tpl-groceries',
    name: 'القفة والمؤونة',
    icon: 'ShoppingBasket',
    color: '#06b6d4',
    type: 'need',
    description: 'مقاضي السوق الأسبوعية والعطار والمغازات.',
    subcategories: ['خضار وغلال', 'لحوم ودواجن', 'أسماك', 'خبز ومخبزة', 'ألبان وأجبان', 'بقالة وعطار', 'مواد تنظيف', 'مياه معدنية'],
    tags: ['قفة', 'مؤونة', 'سوق', 'مرشي', 'بقالة', 'تموين', 'groceries'],
  },
  {
    id: 'tpl-food',
    name: 'الطعام والمطاعم',
    icon: 'Utensils',
    color: '#10b981',
    type: 'want',
    description: 'الأكل خارج البيت، الوجبات السريعة، والتوصيل.',
    subcategories: ['مطاعم', 'وجبات سريعة', 'سندويتشات', 'فطور صباح', 'توصيل طلبات', 'حلويات ومرطبات'],
    tags: ['طعام', 'اكل', 'مطاعم', 'مطعم', 'وجبات', 'food'],
  },
  {
    id: 'tpl-coffee',
    name: 'القهوة والمقهى',
    icon: 'Coffee',
    color: '#ea580c',
    type: 'want',
    description: 'جلسات المقهى، القهوة اليومية، والشاي.',
    subcategories: ['مقهى', 'قهوة الصباح', 'قهوة العمل', 'شاي وعصائر', 'بن ومشروبات للمنزل'],
    tags: ['قهوة', 'مقهى', 'كافي', 'شاي', 'تاي', 'coffee'],
  },
  {
    id: 'tpl-housing',
    name: 'السكن والفواتير',
    icon: 'Home',
    color: '#f59e0b',
    type: 'need',
    description: 'الإيجار، الكهرباء، الماء، الغاز، والسانديك.',
    subcategories: ['إيجار المنزل', 'فاتورة الستاغ (كهرباء وغاز)', 'فاتورة الصوناد (ماء)', 'قارورة غاز', 'معاليم السانديك', 'أداءات بلدية'],
    tags: ['سكن', 'بيت', 'دار', 'كراء', 'ايجار', 'فواتير', 'ستاغ', 'صوناد', 'كهرباء', 'ماء', 'housing', 'bills'],
  },
  {
    id: 'tpl-telecom',
    name: 'الاتصالات والإنترنت',
    icon: 'Wifi',
    color: '#6366f1',
    type: 'need',
    description: 'الإنترنت المنزلي وشحن رصيد الهاتف والبيانات.',
    subcategories: ['إنترنت منزلي', 'شحن رصيد هاتف', 'باقات بيانات', 'فاتورة هاتف قار'],
    tags: ['انترنت', 'اتصالات', 'هاتف', 'تليفون', 'رصيد', 'ويفي'],
  },
  {
    id: 'tpl-baby',
    name: 'لوازم الرضيع والأطفال',
    icon: 'Baby',
    color: '#8b5cf6',
    type: 'need',
    description: 'الحفاضات، الحليب، الروضة، ومستلزمات الصغار.',
    subcategories: ['حفاضات (كوش)', 'حليب وطعام رضيع', 'مستلزمات عناية', 'ملابس أطفال', 'روضة ومحضنة', 'ألعاب أطفال'],
    tags: ['رضيع', 'بيبي', 'اطفال', 'طفل', 'كوش', 'حفاضات', 'baby'],
  },
  {
    id: 'tpl-health',
    name: 'الصحة والدواء',
    icon: 'HeartPulse',
    color: '#ef4444',
    type: 'need',
    description: 'العيادات الطبية، الصيدلية، التحاليل، والنظارات.',
    subcategories: ['صيدلية وأدوية', 'كشف طبيب', 'طبيب أطفال', 'طبيب أسنان', 'تحاليل ومخبر', 'نظارات وعيون', 'فيتامينات ومكملات'],
    tags: ['صحة', 'دواء', 'طبيب', 'صيدلية', 'علاج', 'سبيطار', 'health'],
  },
  {
    id: 'tpl-car',
    name: 'السيارة والوقود',
    icon: 'CarFront',
    color: '#2563eb',
    type: 'need',
    description: 'البنزين، الصيانة، التأمين، وغسيل السيارة.',
    subcategories: ['وقود وبنزين', 'تبديل زيت وصيانة', 'قطع غيار', 'تأمين السيارة', 'فحص فني ومعاليم', 'غسيل سيارة', 'موقف وطريق سيارة'],
    tags: ['سيارة', 'كرهبة', 'وقود', 'بنزين', 'مازوط', 'صيانة'],
  },
  {
    id: 'tpl-transport',
    name: 'النقل والمواصلات',
    icon: 'CarTaxiFront',
    color: '#3b82f6',
    type: 'need',
    description: 'التاكسي، تطبيقات التوصيل، والنقل العمومي.',
    subcategories: ['تاكسي', 'نقل بالتطبيقات', 'حافلة ومترو', 'قطار', 'لواج وسفر داخلي'],
    tags: ['نقل', 'مواصلات', 'تاكسي', 'حافلة', 'مترو', 'قطار', 'transport'],
  },
  {
    id: 'tpl-education',
    name: 'التعليم والدراسة',
    icon: 'GraduationCap',
    color: '#0ea5e9',
    type: 'need',
    description: 'الأقساط المدرسية، الدروس الخصوصية، والكتب.',
    subcategories: ['تسجيل وأقساط', 'دروس دعم', 'كتب ومراجع', 'قرطاسية وأدوات', 'دورات وتكوين', 'لغات'],
    tags: ['تعليم', 'دراسة', 'مدرسة', 'قراية', 'جامعة', 'دورات', 'كتب'],
  },
  {
    id: 'tpl-home-maint',
    name: 'صيانة وتجهيز المنزل',
    icon: 'Wrench',
    color: '#78716c',
    type: 'need',
    description: 'الإصلاحات، الأثاث، الأواني، والأجهزة المنزلية.',
    subcategories: ['سباكة وكهرباء', 'تكييف وتبريد', 'أثاث وديكور', 'أجهزة كهرومنزلية', 'أواني مطبخ', 'دهن وأشغال'],
    tags: ['صيانة', 'تصليح', 'اثاث', 'تجهيز', 'ديكور', 'اشغال'],
  },
  {
    id: 'tpl-shopping',
    name: 'الملابس والتسوق',
    icon: 'Shirt',
    color: '#ec4899',
    type: 'want',
    description: 'الأزياء، الأحذية، الحقائب، والمشتريات الشخصية.',
    subcategories: ['ملابس يومية', 'أحذية', 'حقائب وإكسسوارات', 'ملابس شتوية وصيفية', 'مشتريات أونلاين'],
    tags: ['ملابس', 'تسوق', 'كسوة', 'دبش', 'احذية', 'ازياء', 'shopping'],
  },
  {
    id: 'tpl-personal-care',
    name: 'العناية الشخصية والحلاقة',
    icon: 'Scissors',
    color: '#d946ef',
    type: 'want',
    description: 'الحلاقة، التجميل، العطور، ومستحضرات العناية.',
    subcategories: ['حلاقة وكوافور', 'عطور', 'العناية بالبشرة والشعر', 'مستحضرات تجميل', 'حمام وسبا'],
    tags: ['عناية', 'حلاقة', 'حلاق', 'كوافور', 'تجميل', 'عطر', 'شخصي'],
  },
  {
    id: 'tpl-sports',
    name: 'الرياضة واللياقة',
    icon: 'Dumbbell',
    color: '#22c55e',
    type: 'want',
    description: 'قاعة الرياضة، الملاعب، والمعدات الرياضية.',
    subcategories: ['قاعة رياضة (جيم)', 'ملابس ومعدات رياضية', 'حجز ملعب', 'مكملات غذائية'],
    tags: ['رياضة', 'جيم', 'لياقة', 'فتنس', 'نادي'],
  },
  {
    id: 'tpl-entertainment',
    name: 'الترفيه والخرجات',
    icon: 'Gamepad2',
    color: '#a855f7',
    type: 'want',
    description: 'السينما، الألعاب، النزهات، والمهرجانات.',
    subcategories: ['سينما ومهرجانات', 'ألعاب فيديو', 'خرجات عائلية', 'مثلجات وتسالي', 'هوايات وفنون'],
    tags: ['ترفيه', 'خرجت', 'لعب', 'سينما', 'نزهة', 'هوايات'],
  },
  {
    id: 'tpl-travel',
    name: 'السفر والعطل',
    icon: 'Plane',
    color: '#14b8a6',
    type: 'want',
    description: 'التذاكر، الفنادق، الإجازات، والرحلات.',
    subcategories: ['تذاكر سفر', 'حجز فندق وإقامة', 'رحلات وتخييم', 'مصروف عطلة', 'أوراق وتأشيرة'],
    tags: ['سفر', 'عطلة', 'رحلة', 'فندق', 'سياحة', 'طيران'],
  },
  {
    id: 'tpl-gifts',
    name: 'الهدايا والمناسبات',
    icon: 'Gift',
    color: '#f43f5e',
    type: 'want',
    description: 'هدايا الأعياد، الأفراح، والزيارات العائلية.',
    subcategories: ['هدايا أعياد ميلاد', 'مناسبات وأفراح', 'زيارات وضيافة', 'الأعياد الدينية', 'مساعدة الوالدين'],
    tags: ['هدايا', 'هدية', 'مناسبات', 'زيارات', 'ضيافة', 'عيد', 'عرس'],
  },
  {
    id: 'tpl-charity',
    name: 'التبرعات والصدقة',
    icon: 'HandHeart',
    color: '#059669',
    type: 'want',
    description: 'الصدقة، الزكاة، والمساهمات الخيرية.',
    subcategories: ['صدقة', 'زكاة', 'مساعدات عائلية', 'تبرعات خيرية'],
    tags: ['صدقة', 'زكاة', 'تبرع', 'تبرعات', 'خير', 'احسان'],
  },
  {
    id: 'tpl-tech',
    name: 'التقنية والأجهزة',
    icon: 'Laptop',
    color: '#0f172a',
    type: 'want',
    description: 'الهواتف، الحواسيب، الملحقات، والتطبيقات.',
    subcategories: ['ملحقات وشواحن', 'صيانة أجهزة', 'أجهزة إلكترونية', 'تطبيقات وخدمات رقمية'],
    tags: ['تقنية', 'تكنولوجيا', 'اجهزة', 'حاسوب', 'الكترونيات'],
  },
  {
    id: 'tpl-pets',
    name: 'الحيوانات الأليفة',
    icon: 'PawPrint',
    color: '#f97316',
    type: 'want',
    description: 'طعام الحيوانات، الرمل، والطبيب البيطري.',
    subcategories: ['طعام', 'رمل ولوازم نظافة', 'طبيب بيطري', 'تلاقيح وإكسسوارات'],
    tags: ['حيوانات', 'قط', 'قطوس', 'كلب', 'عصافير', 'بيطري'],
  },
  {
    id: 'tpl-savings',
    name: 'الادخار والطوارئ',
    icon: 'PiggyBank',
    color: '#10b981',
    type: 'saving',
    description: 'التوفير الشهري، صندوق الطوارئ، والحصالة.',
    subcategories: ['صندوق الطوارئ', 'حصالة شخصية', 'توفير شهري', 'ادخار هدف مستقبلي', 'جمعية (قرعة)'],
    tags: ['ادخار', 'توفير', 'طوارئ', 'حصالة', 'استثمار', 'savings'],
  },
  {
    id: 'tpl-debts',
    name: 'سداد الديون والأقساط',
    icon: 'HandCoins',
    color: '#0d9488',
    type: 'saving',
    description: 'أقساط القروض، الكمبيالات، وسداد السلف.',
    subcategories: ['قسط قرض بنكي', 'كمبيالة', 'سداد سلف شخصي', 'تسوية بطاقة'],
    tags: ['ديون', 'دين', 'قرض', 'قروض', 'اقساط', 'كمبيالة', 'سلف'],
  },
];

export function getSuggestedSubcategories(
  categoryName: string,
  existingSubcategories: string[] = []
): string[] {
  const cleanName = normalizeCategoryName(categoryName);
  const existingNorm = new Set(existingSubcategories.map((s) => normalizeArabic(s)));
  if (!cleanName) return [];

  const words = cleanName.split(' ').filter((w) => w.length >= 2);
  const scored: { tpl: CategoryTemplate; score: number }[] = [];

  for (const tpl of CATEGORY_TEMPLATES) {
    let score = 0;
    const normTplName = normalizeCategoryName(tpl.name);
    if (normTplName === cleanName) score += 20;
    else if (cleanName.includes(normTplName) || normTplName.includes(cleanName)) score += 10;

    for (const tag of tpl.tags) {
      const normTag = normalizeArabic(tag);
      if (words.includes(normTag)) score += 8;
      else if (cleanName.includes(normTag) && normTag.length >= 3) score += 5;
    }

    if (score > 0) scored.push({ tpl, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const suggestions: string[] = [];
  const seen = new Set<string>(existingNorm);

  for (const { tpl } of scored.slice(0, 2)) {
    for (const sub of tpl.subcategories) {
      const normSub = normalizeArabic(sub);
      if (!seen.has(normSub)) {
        seen.add(normSub);
        suggestions.push(sub);
      }
    }
  }

  return suggestions;
}

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-food',
    name: 'الطعام والمطاعم',
    color: '#10b981',
    icon: 'Utensils',
    type: 'need',
    order: 0,
    subcategories: ['مطاعم', 'وجبات سريعة', 'فطور صباح', 'مقهى وقهوة', 'حلويات ومرطبات'],
  },
  {
    id: 'cat-groceries',
    name: 'القفة والمؤونة',
    color: '#06b6d4',
    icon: 'ShoppingBasket',
    type: 'need',
    order: 1,
    subcategories: ['خضار وغلال', 'لحوم ودواجن', 'خبز ومخبزة', 'ألبان وأجبان', 'بقالة وعطار', 'مواد تنظيف'],
  },
  {
    id: 'cat-baby',
    name: 'لوازم الرضيع',
    color: '#8b5cf6',
    icon: 'Baby',
    type: 'need',
    order: 2,
    subcategories: ['حفاضات (كوش)', 'حليب وطعام رضيع', 'مستلزمات عناية', 'روضة ومحضنة', 'ملابس أطفال'],
  },
  {
    id: 'cat-bills',
    name: 'الفواتير والخدمات',
    color: '#f59e0b',
    icon: 'Zap',
    type: 'need',
    order: 3,
    subcategories: ['إيجار المنزل', 'فاتورة الستاغ (كهرباء)', 'فاتورة الصوناد (ماء)', 'إنترنت وهاتف', 'قارورة غاز'],
  },
  {
    id: 'cat-transport',
    name: 'النقل والمواصلات',
    color: '#3b82f6',
    icon: 'Car',
    type: 'need',
    order: 4,
    subcategories: ['وقود وبنزين', 'تاكسي', 'نقل عمومي', 'صيانة السيارة', 'موقف سيارات'],
  },
  {
    id: 'cat-health',
    name: 'الصحة والدواء',
    color: '#ef4444',
    icon: 'HeartPulse',
    type: 'need',
    order: 5,
    subcategories: ['صيدلية وأدوية', 'كشف طبيب', 'طبيب أطفال', 'تحاليل ومخبر'],
  },
  {
    id: 'cat-savings',
    name: 'الادخار والاستثمار',
    color: '#059669',
    icon: 'PiggyBank',
    type: 'saving',
    order: 6,
    subcategories: ['صندوق الطوارئ', 'توفير شهري', 'حصالة شخصية', 'استثمار'],
  },
];

export const TUNISIAN_FAMILY_TEMPLATE_CATEGORIES: Category[] = [
  {
    id: 'cat-tun-food',
    name: 'قفة السوق التونسي',
    color: '#10b981',
    icon: 'ShoppingBasket',
    type: 'need',
    subcategories: ['خضار وغلال', 'لحوم ودواجن', 'أسماك', 'خبز ومخبزة', 'ألبان وأجبان', 'عطار ومؤونة', 'مواد تنظيف'],
  },
  {
    id: 'cat-tun-baby',
    name: 'كوش وحليب البيبي',
    color: '#8b5cf6',
    icon: 'Baby',
    type: 'need',
    subcategories: ['حفاضات (كوش)', 'حليب رضيع', 'مناديل وعناية', 'ألعاب وملابس'],
  },
  {
    id: 'cat-tun-pediatrician',
    name: 'طبيب الأطفال والصيدلية',
    color: '#ef4444',
    icon: 'Stethoscope',
    type: 'need',
    subcategories: ['طبيب أطفال', 'صيدلية وأدوية', 'تلاقيح', 'تحاليل'],
  },
  {
    id: 'cat-tun-steg',
    name: 'فواتير STEG & SONEDE',
    color: '#f59e0b',
    icon: 'Zap',
    type: 'need',
    subcategories: ['فاتورة الستاغ (STEG)', 'فاتورة الصوناد (SONEDE)', 'قارورة غاز', 'إنترنت منزلي', 'شحن رصيد هاتف'],
  },
  {
    id: 'cat-tun-transport',
    name: 'النقل والتاكسي',
    color: '#3b82f6',
    icon: 'CarTaxiFront',
    type: 'need',
    subcategories: ['تاكسي', 'وقود', 'نقل عمومي', 'لواج'],
  },
  {
    id: 'cat-tun-coffee',
    name: 'القهوة والخرجات العائلية',
    color: '#f97316',
    icon: 'Coffee',
    type: 'want',
    subcategories: ['مقهى', 'مطعم عائلي', 'مثلجات وحلويات', 'نزهة'],
  },
  {
    id: 'cat-tun-savings',
    name: 'الادخار العائلي',
    color: '#059669',
    icon: 'PiggyBank',
    type: 'saving',
    subcategories: ['صندوق الطوارئ', 'توفير للطفل', 'جمعية (قرعة)', 'مصاريف الأعياد'],
  },
];
