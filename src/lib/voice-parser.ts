/**
 * Local voice-to-order parser. Zero API cost.
 * Fuzzy-matches spoken items (Hindi + Telugu + Hinglish + Tenglish + English)
 * against a product catalog using Unicode normalization and phonetic matching.
 */

const NATIVE_DIGIT_MAP: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
  "౦": "0", "౧": "1", "౨": "2", "౩": "3", "౪": "4",
  "౫": "5", "౬": "6", "౭": "7", "౮": "8", "౯": "9",
};

function normalizeDigits(str: string): string {
  return str.replace(/[०-९౦-౯]/g, (d) => NATIVE_DIGIT_MAP[d] ?? d);
}

const HINDI_NUMBERS: Record<string, number> = {
  // Hindi & Hinglish
  ek: 1, ik: 1, एक: 1, इक: 1, वन: 1,
  do: 2, दो: 2, टू: 2,
  teen: 3, तीन: 3, थ्री: 3,
  char: 4, chaar: 4, चार: 4, फोर: 4,
  paanch: 5, panch: 5, पांच: 5, पाँच: 5, फाइव: 5,
  chhe: 6, cheh: 6, छह: 6, छः: 6, सिक्स: 6,
  saat: 7, sat: 7, सात: 7, सेवन: 7,
  aath: 8, ath: 8, आठ: 8, एट: 8,
  nau: 9, नौ: 9, नाइन: 9,
  das: 10, दस: 10, टेन: 10,
  gyarah: 11, ग्यारह: 11,
  barah: 12, बारह: 12,
  terah: 13, तेरह: 13,
  chaudah: 14, चौदह: 14,
  pandrah: 15, पंद्रह: 15,
  solah: 16, सोलह: 16,
  satrah: 17, सत्रह: 17,
  atharah: 18, अठारह: 18,
  unnis: 19, उन्नीस: 19,
  bees: 20, बीस: 20,
  pachees: 25, पच्चीस: 25,
  tees: 30, तीस: 30,
  chalis: 40, चालीस: 40,
  pachas: 50, पचास: 50,
  saath: 60, साठ: 60,
  sattar: 70, सत्तर: 70,
  assi: 80, अस्सी: 80,
  nabbe: 90, नब्बे: 90,
  sau: 100, सौ: 100,
  dedh: 150, डेढ़: 150,
  dhai: 250, ढाई: 250,
  hazaar: 1000, hazar: 1000, हजार: 1000, हज़ार: 1000,
  // Telugu & Tenglish (including English numbers written in Telugu script)
  oka: 1, okati: 1, okate: 1, okka: 1, okkati: 1, okkate: 1, vaka: 1,
  ఒక: 1, ఒకటి: 1, ఒకటే: 1, ఒకటె: 1, ఒక్క: 1, ఒక్కటి: 1, ఒక్కటే: 1, వన్: 1,
  rendu: 2, rendo: 2, rendoo: 2, రెండు: 2, రెండో: 2, రెండూ: 2, టూ: 2, టు: 2,
  moodu: 3, mudu: 3, moodo: 3, మూడు: 3, మూడూ: 3, మూడో: 3, త్రీ: 3,
  naalugu: 4, nalugu: 4, నాలుగు: 4, నాలుగూ: 4, నాల్గు: 4, ఫోర్: 4,
  aidu: 5, ayidu: 5, ఐదు: 5, అయిదు: 5, ఐదూ: 5, ఫైవ్: 5,
  aaru: 6, aru: 6, ఆరు: 6, ఆరూ: 6, సిక్స్: 6,
  edu: 7, yedu: 7, ఏడు: 7, ఏడూ: 7, సెవెన్: 7,
  enimidi: 8, yenimidi: 8, ఎనిమిది: 8, ఎనమిది: 8, ఎయిట్: 8,
  tommidi: 9, thommidi: 9, తొమ్మిది: 9, నైన్: 9,
  padi: 10, పది: 10, టెన్: 10,
  padakondu: 11, పదకొండు: 11,
  pannendu: 12, పన్నెండు: 12,
  padihenu: 15, పదిహేను: 15,
  iravai: 20, ఇరవై: 20,
  muppai: 30, ముప్పై: 30,
  nalabhai: 40, నలభై: 40,
  yabhai: 50, యాభై: 50,
  aravai: 60, అరవై: 60,
  debbai: 70, డెబ్బై: 70,
  enabhai: 80, ఎనభై: 80,
  tombhai: 90, తొంభై: 90,
  vanda: 100, vandalu: 100, nooru: 100, noota: 100, వంద: 100, వందలు: 100, నూరు: 100, నూట: 100,
  veyyi: 1000, veyi: 1000, velu: 1000, వెయ్యి: 1000, వేయి: 1000, వేలు: 1000,
};

const ENGLISH_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  hundred: 100, thousand: 1000,
};

const CURRENCY_AND_FILLER_FOR_AMOUNT = new Set([
  "rupees", "rupee", "rs", "paisa", "paise", "only", "cash", "given", "paid", "received",
  "रुपये", "रुपए", "रुपया", "पैसे", "दिए", "दिया", "कैश", "नकद",
  "రూపాయలు", "రూపాయి", "రూపాయల", "ఇచ్చారు", "ఇచ్చాడు", "క్యాష్", "నగదు",
]);

// ── Stop words: common filler words that should NOT be treated as product names ──

const STOP_WORDS = new Set([
  // Hindi filler (note: "एक", "इक", "दो" live in HINDI_NUMBERS; multi-word "दे दो"/"कर दो" stripped separately)
  "मुझे", "मुझको", "हमें", "हमको", "चाहिए", "दे", "दीजिए", "दीजिये",
  "लाओ", "लाना", "लगाओ", "लगा", "देना", "भेजो", "डालो", "ऐड",
  "का", "की", "के", "में", "से", "पर", "को", "ने", "है", "हैं", "था", "थी", "द",
  "यह", "वह", "कि", "जो", "तो", "भी", "ही", "अब", "या", "कैसे", "क्या",
  "करते", "करना", "करो", "कर", "हो", "होता", "वाला", "वाली",
  "मिलीलीटर", "मल", "लीटर", "ग्राम", "किलो", "पीस", "पैकेट", "पैक",
  "प्लेट", "कप", "गिलास", "बोतल", "कटोरी", "हाफ", "फुल",
  "रुपये", "रुपए", "रुपया", "पैसे",
  "जी", "हाँ", "ठीक", "अच्छा", "बस", "प्लीज", "भैया", "भाई", "यार",
  // Hindi transliterated filler
  "mujhe", "mujhko", "humein", "chahiye", "chahie", "dijiye", "dijie",
  "lao", "lana", "lagao", "dena", "bhejo", "daalo", "dalo",
  "ka", "ki", "ke", "mein", "se", "par", "ko", "hai", "hain",
  "yeh", "woh", "ye", "wo", "kaise", "kya", "karo", "kar", "karna",
  "milliliter", "ml", "litre", "liter", "gram", "grams", "kg", "kilo",
  "piece", "pieces", "packet", "pack", "pcs",
  "plate", "plates", "cup", "cups", "glass", "glasses", "bottle", "bottles", "box", "boxes", "bowl", "bowls", "half", "full",
  "rupees", "rupee", "rs", "paisa", "paise",
  "ji", "haan", "theek", "accha",
  // Telugu filler
  "నాకు", "మాకు", "కావాలి", "కావాలండి", "ఇవ్వండి", "ఇవ్వు", "తీసుకో", "యాడ్",
  "చెయ్యి", "చేయి", "చేయ్", "చేయండి", "చెయ్యండి", "ది",
  "పెట్టు", "పెట్టండి", "వేయండి", "వేయి", "దయచేసి", "ప్లీజ్", "ఒకసారి", "సరే", "అవును", "అన్నా", "బ్రో",
  "ప్లేట్", "కప్పు", "కప్", "గ్లాస్", "ప్యాకెట్", "ప్యాకెట్లు", "బాటిల్", "బాక్స్", "లీటర్", "గ్రామ్", "గ్రాములు", "కిలో", "కేజీ", "పీస్", "పీసులు",
  "రూపాయలు", "రూపాయి", "రూపాయల",
  "naaku", "maaku", "kavali", "kaavali", "ivvandi", "ivvu", "cheyi", "chey", "cheyyi", "cheyandi", "pettu", "dayachesi",
  "pyaket", "pyaketlu", "packetlu", "kappu", "roopayalu", "rupayalu",
  // English filler
  "i", "me", "my", "want", "need", "give", "get", "please", "plz", "pls", "can", "the",
  "a", "an", "is", "it", "this", "that", "also", "some", "more", "add",
  "paying", "customer", "from", "cart", "bill", "order",
]);

const REMOVE_ALL_MODIFIERS = new Set([
  "all", "full", "entire", "whole", "completely",
  "सारा", "पूरा", "पूरी", "पूरे", "सब", "सारे", "सभी", "saara", "sara", "poora", "pura", "sab", "sabhi",
  "అన్నీ", "అన్ని", "మొత్తం", "పూర్తి", "పూర్తిగా", "anni", "motham", "mottam",
]);

// ── Voice command detection ──

export type VoiceCommandType =
  | "items"
  | "remove_items"
  | "checkout"
  | "complete_order"
  | "payment_cash"
  | "payment_upi"
  | "amount"
  | "hold_bill"
  | "discount"
  | "customer"
  | "table"
  | "print_receipt"
  | "cancel"
  | "clear"
  | "unknown";

export interface CartContextItem {
  productId: string;
  name: string;
  quantity: number;
}

export interface ParsedVoiceRemoveItem extends ParsedVoiceItem {
  all?: boolean;
}

export interface VoiceCommand {
  type: VoiceCommandType;
  items?: ParsedVoiceItem[];
  removeItems?: ParsedVoiceRemoveItem[];
  unmatched?: string[];
  amount?: number;
  paymentMethod?: "CASH" | "UPI";
  discount?: { type: "flat" | "percent"; value: number } | null;
  customerPhone?: string;
  tableNumber?: string;
}

const COMPLETE_ORDER_TRIGGERS = new Set([
  "order complete", "order completed", "bill complete", "bill completed",
  "complete order", "complete the order", "complete bill", "complete the bill",
  "finish order", "finish the order", "place order", "place the order",
  "place the bill", "confirm order", "confirm the order", "order confirm",
  "order done", "bill done", "order pettu", "order confirm chey",
  "ऑर्डर कंप्लीट", "बिल कंप्लीट", "ऑर्डर पूरा", "बिल पूरा", "ऑर्डर लगाओ", "ऑर्डर प्लेस",
  "ఆర్డర్ కంప్లీట్", "బిల్ కంప్లీట్", "బిల్లు కంప్లీట్", "ఆర్డర్ పెట్టు", "ఆర్డర్ పెట్టండి", "ఆర్డర్ కన్ఫర్మ్", "ప్లేస్ ఆర్డర్", "ఆర్డర్ అయింది",
]);

const CHECKOUT_TRIGGERS = new Set([
  "total bill", "total bill please", "bill please", "bill plz",
  "give me the bill", "give me bill", "give bill", "get bill",
  "make bill", "make the bill", "create bill", "generate bill",
  "need a bill", "i need a bill", "close bill", "final bill",
  "done", "bill", "billu", "checkout", "total", "bas", "ho gaya", "hogaya", "billing",
  "pay", "payment", "pay karo", "bill karo", "bill bana", "bill banao",
  "bill do", "bill dijiye", "entha ayindi", "motham entha", "mottam entha", "bill cheyi", "bill ivvandi",
  "kitna hua", "kitne hue", "kitna total",
  "बिल", "बिल प्लीज", "टोटल बिल", "बिल दीजिए", "बिल दो",
  "बस", "हो गया", "टोटल", "चेकआउट", "बिलिंग",
  "पे", "पेमेंट", "पे करो", "बिल करो", "बिल बनाओ", "बिल बना",
  "कितना हुआ", "कितने हुए", "कितना टोटल",
  "బిల్", "బిల్లు", "బిల్ ప్లీజ్", "బిల్లు ప్లీజ్", "టోటల్ బిల్", "టోటల్ బిల్లు", "టోటల్", "టొటల్", "చెకౌట్",
  "బిల్ చెయ్యి", "బిల్ చేయండి", "బిల్ ఇవ్వండి", "బిల్ ఇవ్వు", "ఎంత అయింది", "మొత్తం ఎంత", "పేమెంట్",
]);

const CASH_TRIGGERS = new Set([
  "cash", "cash liya", "cash le liya", "naqad", "naqd", "cash done",
  "cash payment", "cash pay", "cash me", "cash mein", "by cash", "in cash",
  "kaash", "kash", "csh", "kyash", "nagadu", "dabbulu",
  "कैश", "कैश लिया", "कैश ले लिया", "नकद", "नकदी", "काश",
  "कैश में", "कैश पेमेंट", "कैश पे",
  "క్యాష్", "నగదు", "క్యాష్ ఇవ్వు", "క్యాష్ తీసుకున్నా", "క్యాష్ పేమెంట్", "డబ్బులు",
]);

const UPI_TRIGGERS = new Set([
  "upi", "u p i", "up i", "you pi", "you pe i", "you pay i", "upi id", "upi qr",
  "upi done", "upi liya", "online", "gpay", "g pay", "phonepe", "phone pe", "phone pay",
  "upi payment", "upi pay", "upi me", "upi mein", "google pay",
  "paytm", "bhim", "qr", "yupiai", "fonepay",
  "यूपीआई", "ऑनलाइन", "गूगल पे", "जीपे", "फोन पे", "पेटीएम", "भीम",
  "యూపీఐ", "యుపిఐ", "ఆన్లైన్", "ఫోన్ పే", "ఫోన్పే", "గూగుల్ పే", "గూగుల్పే", "జీపే", "జిపే", "పేటీఎం", "భీమ్", "క్యూఆర్",
]);

const CANCEL_TRIGGERS = new Set([
  "cancel", "raddh", "cancel order", "cancel karo", "stop", "exit", "band", "band karo",
  "aapu", "aapey", "raddu", "kyansal",
  "कैंसल", "कैंसिल", "रद्द", "कैंसल करो", "कैंसिल करो", "ऑर्डर कैंसल", "ऑर्डर कैंसल करो", "बंद", "बंद करो", "रुकें",
  "క్యాన్సల్", "క్యాన్సిల్", "క్యాన్సల్ చెయ్యి", "క్యాన్సిల్ చెయ్యి", "రద్దు", "ఆపు", "ఆపేయ్", "ఆపండి", "బంద్", "వద్దు",
]);

const CLEAR_TRIGGERS = new Set([
  "clear", "clear cart", "clear all", "new order", "reset", "clear karo", "kotha order",
  "क्लियर", "नया ऑर्डर", "क्लियर करो", "कार्ट क्लियर", "क्लियर कर दो",
  "క్లియర్", "కొత్త ఆర్డర్", "రీసెట్", "అన్నీ తీసేయ్", "అన్నీ తీసేయి", "కార్ట్ క్లియర్", "క్లియర్ చెయ్యి",
]);

const REMOVE_TRIGGERS = new Set([
  // English
  "delete item", "remove item", "cancel item",
  "delete", "remove", "drop", "minus", "reduce", "decrease", "less", "cut",
  // Hinglish (multi-word verb suffixes listed explicitly so trailing "do"/"kar do" never leaks as qty 2!)
  "delete kar do", "delete kar de", "delete karna", "delete karo", "delete kar",
  "remove kar do", "remove kar de", "remove karna", "remove karo", "remove kar",
  "hata do", "hata de", "hata dijiye", "hata dena", "hatana hai", "hatana", "hatao", "hatado", "hata",
  "nikal do", "nikal de", "nikal dijiye", "nikalna", "nikalo", "nikal",
  "kam kar do", "kam kar de", "kam karo", "kam kar", "kam",
  "cut kar do", "cut kar de", "cut karo", "kaat do", "kaat de", "kato", "kaat",
  "minus kar do", "minus kar de", "minus karo", "minus kar",
  "cancel kar do", "cancel kar de", "cancel karo",
  "nahi chahiye", "nhi chahiye", "mat do", "mat dalo",
  // Hindi Devanagari
  "डिलीट कर दो", "डिलीट कर दे", "डिलीट कर दीजिए", "डिलीट कीजिए", "डिलीट करना", "डिलीट करो", "डिलीट कर", "डिलीट",
  "रिमूव कर दो", "रिमूव कर दे", "रिमूव कर दीजिए", "रिमूव कीजिए", "रिमूव करना", "रिमूव करो", "रिमूव कर", "रिमूव",
  "हटा दो", "हटा दे", "हटा दीजिए", "हटा दीजिये", "हटा देना", "हटाना है", "हटाना", "हटाइए", "हटाओ", "हटा",
  "निकाल दो", "निकाल दे", "निकाल दीजिए", "निकाल दीजिये", "निकाल देना", "निकालना है", "निकालना", "निकालो", "निकाल",
  "निकल दो", "निकल दे", "निकलो",
  "कम कर दो", "कम कर दे", "कम कर दीजिए", "कम कीजिए", "कम करो", "कम कर", "कम",
  "काट दो", "काट दे", "काटो", "काट", "कट कर दो", "कट कर दे", "कट करो", "कट कर", "कट",
  "माइनस कर दो", "माइनस कर दे", "माइनस करो", "माइनस कर", "माइनस",
  "कैंसल कर दो", "कैंसल कर दे", "कैंसल करो", "कैंसल",
  "कैंसिल कर दो", "कैंसिल कर दे", "कैंसिल करो", "कैंसिल",
  "रद्द कर दो", "रद्द करो", "रद्द",
  "नहीं चाहिए", "नही चाहिए", "मत दो", "मत डालो", "मत करो",
  // Tenglish
  "delete cheyi", "delete chey", "delete cheyyi", "delete cheyandi",
  "remove cheyi", "remove chey", "remove cheyyi", "remove cheyandi",
  "cancel cheyi", "cancel chey", "cancel cheyyi", "cancel cheyandi",
  "tiseyi", "teeseyi", "teesey", "teesi", "teeseyandi", "teeseyyi", "tiseyyi",
  "teeyi", "teeyyi", "teeyandi", "tholaginchu", "tholaginchandi", "dilit", "vaddu", "vaddandi",
  // Telugu Script
  "తీసేయండి", "తీసెయ్యండి", "తీసేయి", "తీసెయ్యి", "తీసేయ్యి", "తీసేయ్", "తీసెయ్", "తీసివేయండి", "తీసివేయి", "తీసివేయ్", "తీసేసి", "తీసి",
  "తీయండి", "తియ్యండి", "తీయి", "తియ్యి", "తీయ్",
  "తొలగించండి", "తొలగించు", "తొలగించేయి",
  "డిలీట్ చెయ్యండి", "డిలీట్ చేయండి", "డిలీట్ చెయ్యి", "డిలీట్ చేయి", "డిలీట్ చేయ్", "డిలీట్", "డిలిట్", "డెలిట్",
  "రిమూవ్ చేయండి", "రిమూవ్ చెయ్యి", "రిమూవ్ చేయి", "రిమూవ్ చేయ్", "రిమూవ్", "రిమువ్",
  "క్యాన్సల్ చేయండి", "క్యాన్సల్ చెయ్యి", "క్యాన్సల్ చేయి", "క్యాన్సల్",
  "క్యాన్సిల్ చేయండి", "క్యాన్సిల్ చెయ్యి", "క్యాన్సిల్ చేయి", "క్యాన్సిల్",
  "రద్దు చెయ్యి", "రద్దు చేయండి", "రద్దు",
  "మైనస్ చెయ్యి", "మైనస్ చేయండి", "మైనస్",
  "తగ్గించు", "తగ్గించండి", "కట్ చెయ్యి", "కట్ చేయండి", "కట్ చేయ్", "కట్",
  "వద్దండి", "వద్దు", "అవసరం లేదు",
]);

const HOLD_TRIGGERS = new Set([
  "hold", "hold bill", "hold order", "park bill", "park order", "bill hold", "hold cheyi", "pakkana pettu",
  "होल्ड", "बिल होल्ड", "होल्ड करो",
  "హోల్డ్", "బిల్ హోल्ड", "బిల్ హోల్డ్", "హోల్డ్ చెయ్యి", "పక్కన పెట్టు",
]);

const PRINT_TRIGGERS = new Set([
  "print", "print bill", "print receipt", "bill print", "receipt print", "print cheyi",
  "प्रिंट", "बिल प्रिंट", "रसीद प्रिंट",
  "ప్రింట్", "బిల్ ప్రింట్", "ప్రింట్ చెయ్యి", "రసీదు ప్రింట్",
]);

const REMOVE_HELPERS = new Set([
  "कर", "करो", "करना", "कीजिए", "दीजिए", "दे", "दो", "है",
  "kar", "karo", "do", "de", "please", "plz", "pls",
  "చెయ్యి", "చేయి", "చేయ్", "చేయండి", "చెయ్యండి", "కరో",
  "cheyi", "chey", "cheyyi", "cheyandi",
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesPhrase(haystack: string, phrase: string): boolean {
  if (!phrase) return false;
  const re = new RegExp(`(?:^|\\s)${escapeRegex(phrase)}(?=\\s|$)`, "u");
  return re.test(haystack);
}

/**
 * Strips known Hindi verb-auxiliary "दो"/"do" ("एक समोसा दे दो", "चाय कर दो") so it
 * never acts as a trailing quantity 2, while preserving genuine quantities ("chai do").
 */
function stripHindiVerbAuxiliaries(text: string): string {
  return text.replace(
    /(^|\s)(दे|लगा|कर|बना|पैक कर|पैकिंग कर|डाल|ऐड कर|जोड़|ला|हटा|निकाल|कम कर|काट|कट कर|डिलीट कर|रिमूव कर|कैंसल कर|कैंसिल कर|माइनस कर|de|laga|kar|bana|pack kar|dalo|daal|add kar|jod|la|hata|nikal|kam kar|kaat|cut kar|delete kar|remove kar|cancel kar|minus kar)\s+(दो|दे|do|de)(?=\s|$)/giu,
    "$1$2",
  );
}

function stripMatchedPhrases(text: string, sets: Set<string>[]): string {
  const all = sets
    .flatMap((s) => Array.from(s))
    .map((p) => normalize(p))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  let cleaned = ` ${normalize(text)} `;
  for (const phrase of all) {
    const re = new RegExp(`\\s${escapeRegex(phrase)}(?=\\s)`, "gu");
    cleaned = cleaned.replace(re, " ");
  }

  // Also remove single-token phonetic matches (e.g. "తీసేయ్" matching "తీసెయ్" or "డిలిట్" matching "డిలీట్")
  const phoneticTriggerSet = new Set<string>();
  for (const p of all) {
    if (!p.includes(" ") && p.length >= 2) {
      const latin = transliterateToLatin(p);
      if (latin) phoneticTriggerSet.add(latin);
      const canon = phoneticCanonical(p);
      if (canon.length >= 4) phoneticTriggerSet.add(canon);
    }
  }

  const remaining = cleaned.trim().split(/\s+/).filter(Boolean);
  const filtered: string[] = [];
  for (const tok of remaining) {
    const tLatin = transliterateToLatin(tok);
    const tCanon = phoneticCanonical(tok);
    if (phoneticTriggerSet.has(tLatin) || (tCanon.length >= 4 && phoneticTriggerSet.has(tCanon))) {
      continue;
    }
    filtered.push(tok);
  }

  // Drop dangling command helper verbs left over after stripping triggers (e.g. "कर दो", "చెయ్యి")
  while (filtered.length > 0 && REMOVE_HELPERS.has(filtered[filtered.length - 1])) {
    filtered.pop();
  }
  return filtered.join(" ");
}

function triggerMatchesTranscript(
  triggerSet: Set<string>,
  norm: string,
  lower: string,
  phoneticNorm: string,
  canonNorm: string,
  fuzzyMinLen = 0,
): boolean {
  for (const t of triggerSet) {
    const tn = normalize(t);
    if (matchesPhrase(norm, tn) || matchesPhrase(lower, t)) return true;
    if (fuzzyMinLen > 0 && tn.length >= fuzzyMinLen && fuzzyContains(norm, tn)) return true;
    if (phoneticNorm && tn.length >= 2) {
      const tp = transliterateToLatin(tn);
      if (tp && tp !== tn && matchesPhrase(phoneticNorm, tp)) return true;
    }
    if (canonNorm && tn.length >= 4) {
      const tc = phoneticCanonical(tn);
      if (tc.length >= 4 && matchesPhrase(canonNorm, tc)) return true;
    }
  }
  return false;
}

/**
 * Shared single-source check for remove/delete intent across parser and AI NLU guard.
 */
export function hasRemoveIntent(transcript: string): boolean {
  const lower = normalizeDigits(transcript).normalize("NFC").toLowerCase().trim();
  const norm = normalize(lower);
  const phoneticNorm = transliterateToLatin(norm);
  const canonNorm = phoneticCanonical(norm);
  for (const t of CANCEL_TRIGGERS) {
    const tn = normalize(t);
    if (norm === tn || lower === t || (phoneticNorm && phoneticNorm === transliterateToLatin(tn))) {
      return false;
    }
  }
  return triggerMatchesTranscript(REMOVE_TRIGGERS, norm, lower, phoneticNorm, canonNorm);
}

function detectCommandDetails(transcript: string): {
  type: VoiceCommandType | null;
  paymentMethod?: "CASH" | "UPI";
} {
  const lower = normalizeDigits(transcript).normalize("NFC").toLowerCase().trim();
  const norm = normalize(lower);
  const phoneticNorm = transliterateToLatin(norm);
  const canonNorm = phoneticCanonical(norm);

  const hasExactOrPhonetic = (triggerSet: Set<string>, fuzzyMinLen = 0): boolean =>
    triggerMatchesTranscript(triggerSet, norm, lower, phoneticNorm, canonNorm, fuzzyMinLen);

  for (const t of CLEAR_TRIGGERS) {
    const tn = normalize(t);
    if (norm === tn || lower === t || (phoneticNorm && phoneticNorm === transliterateToLatin(tn))) return { type: "clear" };
  }
  for (const t of CANCEL_TRIGGERS) {
    const tn = normalize(t);
    if (norm === tn || lower === t || (phoneticNorm && phoneticNorm === transliterateToLatin(tn))) return { type: "cancel" };
  }
  if (hasExactOrPhonetic(HOLD_TRIGGERS)) return { type: "hold_bill" };
  if (hasExactOrPhonetic(PRINT_TRIGGERS)) return { type: "print_receipt" };
  if (hasExactOrPhonetic(REMOVE_TRIGGERS)) return { type: "remove_items" };

  let paymentMethod: "CASH" | "UPI" | undefined;
  if (hasExactOrPhonetic(CASH_TRIGGERS, 3)) {
    paymentMethod = "CASH";
  } else if (hasExactOrPhonetic(UPI_TRIGGERS)) {
    paymentMethod = "UPI";
  }

  // Order-completion ("order complete", "bill completed", "place order") beats "cash"/"upi"/"bill"
  if (hasExactOrPhonetic(COMPLETE_ORDER_TRIGGERS)) {
    return { type: "complete_order", paymentMethod };
  }

  if (paymentMethod === "CASH") return { type: "payment_cash", paymentMethod: "CASH" };
  if (paymentMethod === "UPI") return { type: "payment_upi", paymentMethod: "UPI" };

  // Checkout ("total bill", "bill please", "bill", "checkout")
  if (hasExactOrPhonetic(CHECKOUT_TRIGGERS)) {
    return { type: "checkout" };
  }

  return { type: null };
}

function fuzzyContains(haystack: string, needle: string): boolean {
  const words = haystack.split(/\s+/);
  for (const word of words) {
    if (word.length >= 3 && similarity(word, needle) >= 0.75) return true;
  }
  return false;
}

export function parseAmount(transcript: string): number | null {
  const cleaned = normalizeDigits(transcript).replace(/[₹,।.!?]/g, " ").trim();

  const directNum = parseInt(cleaned.replace(/\D/g, ""), 10);
  if (!isNaN(directNum) && directNum > 0 && directNum <= 100000) return directNum;

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  let total = 0;
  let current = 0;
  let found = false;

  for (const token of tokens) {
    const lower = token.toLowerCase();
    const val = HINDI_NUMBERS[lower] ?? HINDI_NUMBERS[token] ?? ENGLISH_NUMBERS[lower] ?? null;
    if (val !== null) {
      found = true;
      if (val === 100) {
        current = (current || 1) * 100;
      } else if (val === 1000) {
        current = (current || 1) * 1000;
        total += current;
        current = 0;
      } else if (current >= 1 && current <= 9 && val >= 10 && val < 100) {
        // Indian shorthand like "two fifty" -> 250, "five fifty" -> 550
        current = current * 100 + val;
      } else {
        current += val;
      }
    }
  }
  total += current;
  return found && total > 0 ? total : null;
}

function isPureAmountTranscript(transcript: string): boolean {
  const tokens = normalize(normalizeDigits(transcript)).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  let hasNum = false;
  for (const tok of tokens) {
    if (parseQuantity(tok) !== null || HINDI_NUMBERS[tok] !== undefined || ENGLISH_NUMBERS[tok] !== undefined || /^\d+$/.test(tok)) {
      hasNum = true;
      continue;
    }
    if (CURRENCY_AND_FILLER_FOR_AMOUNT.has(tok) || STOP_WORDS.has(tok)) continue;
    return false;
  }
  return hasNum;
}

export function parseVoiceCommand(
  transcript: string,
  catalog: CatalogProduct[],
  cart?: CartContextItem[],
): VoiceCommand {
  const normalizedTranscript = normalizeDigits(transcript);
  const { type: cmd, paymentMethod } = detectCommandDetails(normalizedTranscript);

  if (cmd === "clear") return { type: "clear" };
  if (cmd === "cancel") return { type: "cancel" };
  if (cmd === "hold_bill") return { type: "hold_bill" };
  if (cmd === "print_receipt") return { type: "print_receipt" };

  if (cmd === "remove_items") {
    const remainderRaw = stripMatchedPhrases(normalizedTranscript, [REMOVE_TRIGGERS]);
    const remainderTokens = stripHindiVerbAuxiliaries(remainderRaw)
      .split(/\s+/)
      .filter(Boolean);
    const hasAllModifier = remainderTokens.some((t) => REMOVE_ALL_MODIFIERS.has(t.toLowerCase()));
    const cleanedTokens = remainderTokens.filter((t) => !REMOVE_ALL_MODIFIERS.has(t.toLowerCase()));
    const hasExplicitQty = !hasAllModifier && cleanedTokens.some((t) => parseQuantity(t) !== null);
    const remainder = cleanedTokens.join(" ");

    // When removing items, match against active cart SKUs first so generic phrases like "delete milk"
    // resolve unambiguously to the SKU actually sitting in the cart.
    const cartCatalog: CatalogProduct[] = cart && cart.length > 0
      ? cart.map((c) => {
          const full = catalog.find((p) => p.id === c.productId);
          return full ?? { id: c.productId, name: c.name };
        })
      : [];
    const primaryCatalog = cartCatalog.length > 0 ? cartCatalog : catalog;
    let itemResult = remainder && primaryCatalog.length > 0
      ? parseVoiceOrder(remainder, primaryCatalog)
      : { items: [], unmatched: [] };
    if (itemResult.items.length === 0 && cartCatalog.length > 0 && catalog.length > 0 && remainder) {
      itemResult = parseVoiceOrder(remainder, catalog);
    }
    return {
      type: "remove_items",
      removeItems: itemResult.items.map((item) => ({
        ...item,
        all: hasAllModifier || !hasExplicitQty,
      })),
      ...(itemResult.unmatched.length > 0 ? { unmatched: itemResult.unmatched } : {}),
    };
  }

  // Discount phrases: "10% discount", "10 percent discount", "50 rupees discount", "remove discount"
  const lower = normalizedTranscript.normalize("NFC").toLowerCase();
  if (/\b(remove|clear|no)\s+discount\b/i.test(lower)) {
    return { type: "discount", discount: null };
  }
  const pctDiscount = lower.match(/(?:(\d+(?:\.\d+)?)\s*(?:%|percent|per\s*cent)\s*(?:discount|off|डिस्काउंट|డిస్కౌంట్)|(?:discount|off|डिस्काउंट|డిస్కౌంట్)\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(?:%|percent|per\s*cent))/i);
  if (pctDiscount) {
    const val = Number(pctDiscount[1] || pctDiscount[2]);
    if (Number.isFinite(val) && val > 0 && val <= 100) {
      return { type: "discount", discount: { type: "percent", value: val } };
    }
  }
  const flatDiscount = lower.match(/(?:(\d+(?:\.\d+)?)\s*(?:rupees|rs|₹|रुपये|రూపాయలు)?\s*(?:discount|डिस्काउंट|డిస్కౌంట్)|(?:discount|डिस्काउंट|డిస్కౌంట్)\s*(?:of\s*)?(?:rupees|rs|₹|रुपये|రూపాయలు)?\s*(\d+(?:\.\d+)?))/i);
  if (flatDiscount) {
    const val = Number(flatDiscount[1] || flatDiscount[2]);
    if (Number.isFinite(val) && val > 0 && val <= 100000) {
      return { type: "discount", discount: { type: "flat", value: val } };
    }
  }

  // Customer mobile: "phone 9876543210" / "customer 9876543210"
  const phoneMatch = normalizedTranscript.match(/\b([6-9]\d{9})\b/);
  if (phoneMatch && /(?:phone|mobile|number|customer|cust|फोन|फोन नंबर|नंबर|ఫోన్|నంబర్)/i.test(lower)) {
    return { type: "customer", customerPhone: phoneMatch[1] };
  }

  // Table number: "table 4" / "table number 12"
  const tableMatch = lower.match(/(?:table|टेबल|టేబుల్)\s*(?:number|no\.?)?\s*([a-z0-9-]+)\b/i);
  if (tableMatch && !cmd) {
    return { type: "table", tableNumber: tableMatch[1].toUpperCase() };
  }

  if (cmd) {
    // Also extract any items spoken before a trailing command (e.g. "1 milk packet 2 salt packet bill cash place order")
    const remainder = catalog.length > 0
      ? stripMatchedPhrases(normalizedTranscript, [COMPLETE_ORDER_TRIGGERS, CHECKOUT_TRIGGERS, CASH_TRIGGERS, UPI_TRIGGERS])
      : "";
    const itemResult = remainder && catalog.length > 0
      ? parseVoiceOrder(remainder, catalog)
      : { items: [], unmatched: [] };
    return {
      type: cmd,
      paymentMethod,
      ...(itemResult.items.length > 0 ? { items: itemResult.items } : {}),
      ...(itemResult.unmatched.length > 0 ? { unmatched: itemResult.unmatched } : {}),
    };
  }

  const amount = parseAmount(normalizedTranscript);
  if (amount !== null && catalog.length === 0) {
    return { type: "amount", amount };
  }

  const result = parseVoiceOrder(normalizedTranscript, catalog);
  if (result.items.length > 0) {
    return { type: "items", items: result.items, unmatched: result.unmatched };
  }

  // During item ordering, only emit "amount" if the utterance is actually a pure number/currency phrase
  if (amount !== null && isPureAmountTranscript(normalizedTranscript)) {
    return { type: "amount", amount };
  }

  return { type: "unknown", unmatched: result.unmatched };
}

const CONJUNCTIONS = new Set([
  "and", "aur", "और", "or", "with", "plus", "bhi", "भी", "ke", "saath", "साथ",
  "మరియు", "ఇంకా", "అలాగే", "mariyu", "inka", "inkaa",
]);

function normalize(str: string): string {
  return normalizeDigits(str)
    .normalize("NFC")
    .toLowerCase()
    .replace(/[-_/&]+/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SKU_PACKAGING_PATTERN = /\(\d+\)|\b\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|litres|g|gm|gms|gram|grams|kg|kgs|pcs|pc|pack|packs|packet|packets)\b/gi;
const SKU_NOISE_WORD_PATTERN = /\b(?:packet|pack|can|bottle|pouch|sachet|box)\b/gi;

/**
 * Strips retail pack weights/codes ("Tata Salt 1kg" -> "tata salt",
 * "Maggi 2-Minute noodles (420)" -> "maggi 2 minute noodles") for clean root matching.
 */
export function stripSkuPackaging(name: string): string {
  const withoutSize = normalize(name.replace(SKU_PACKAGING_PATTERN, " "));
  if (!withoutSize) return normalize(name);
  const withoutTrailingPack = withoutSize.replace(SKU_NOISE_WORD_PATTERN, " ").replace(/\s+/g, " ").trim();
  return withoutTrailingPack.length >= 2 ? withoutTrailingPack : withoutSize;
}

/**
 * Extracts high-signal SKU terms for streaming STT keyterm boosting without sending pack noise.
 */
export function extractVoiceKeyterms(catalog: CatalogProduct[], limit = 25): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const product of catalog) {
    const clean = product.name
      .replace(/\(\d+\)/g, " ")
      .replace(/\b\d+(?:\.\d+)?\s*(?:ml|l|g|gm|kg|pcs)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const candidate = clean.split(/\s+/).slice(0, 3).join(" ").trim();
    if (candidate.length >= 3 && !seen.has(candidate.toLowerCase())) {
      seen.add(candidate.toLowerCase());
      terms.push(candidate);
      if (terms.length >= limit) break;
    }
  }
  return terms;
}

const DEVA_INDEP_VOWELS: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o", ॲ: "a",
};
const DEVA_MATRAS: Record<string, string> = {
  "\u093e": "aa", "\u093f": "i", "\u0940": "ee", "\u0941": "u", "\u0942": "oo", "\u0943": "ri",
  "\u0947": "e", "\u0948": "ai", "\u094b": "o", "\u094c": "au", "\u0949": "o", "\u0945": "a",
  "\u0902": "n", "\u0901": "n", "\u0903": "h",
};
const DEVA_NUKTA: Record<string, string> = {
  "क़": "k", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f", "य़": "y",
};
const DEVA_CONS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "ng",
  च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "ny",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "f", ब: "b", भ: "bh", म: "m",
  य: "y", र: "r", ल: "l", व: "v",
  श: "sh", ष: "sh", स: "s", ह: "h", ळ: "l",
};

const TELUGU_INDEP_VOWELS: Record<string, string> = {
  అ: "a", ఆ: "aa", ఇ: "i", ఈ: "ee", ఉ: "u", ఊ: "oo", ఋ: "ru", ఎ: "e", ఏ: "e", ఐ: "ai", ఒ: "o", ఓ: "o", ఔ: "au",
};
const TELUGU_MATRAS: Record<string, string> = {
  "\u0c3e": "aa", "\u0c3f": "i", "\u0c40": "ee", "\u0c41": "u", "\u0c42": "oo", "\u0c43": "ru",
  "\u0c46": "e", "\u0c47": "e", "\u0c48": "ai", "\u0c4a": "o", "\u0c4b": "o", "\u0c4c": "au",
  "\u0c02": "n", "\u0c01": "n", "\u0c03": "h",
};
const TELUGU_CONS: Record<string, string> = {
  క: "k", ఖ: "kh", గ: "g", ఘ: "gh", ఙ: "ng",
  చ: "ch", ఛ: "chh", జ: "j", ఝ: "jh", ఞ: "ny",
  ట: "t", ఠ: "th", డ: "d", ఢ: "dh", ణ: "n",
  త: "t", ద: "d", ధ: "dh", న: "n",
  ప: "p", ఫ: "f", బ: "b", భ: "bh", మ: "m",
  య: "y", ర: "r", ఱ: "r", ల: "l", ళ: "l", వ: "v",
  శ: "sh", ష: "sh", స: "s", హ: "h",
};
const TELUGU_EXTRA_CONS: Record<string, string> = {
  థ: "th",
};
const TELUGU_LABIALS = new Set(["ప", "ఫ", "బ", "భ", "మ"]);

function isVowelSignOrVirama(ch: string | undefined): boolean {
  if (!ch) return false;
  if (
    ch === "\u0902" || ch === "\u0901" || ch === "\u0903" ||
    ch === "\u0c02" || ch === "\u0c01" || ch === "\u0c03"
  ) {
    return false;
  }
  return (
    ch === "\u094d" ||
    ch === "\u0c4d" ||
    ch in DEVA_MATRAS ||
    ch in TELUGU_MATRAS
  );
}

/**
 * Transliterates Devanagari and Telugu script words into ASCII phonetic approximations
 * so Whisper / browser STT in regional scripts still matches English POS catalogs & commands.
 */
export function transliterateToLatin(input: string): string {
  const s = input.normalize("NFC").toLowerCase();
  if (!/[\u0900-\u097f\u0c00-\u0c7f]/.test(s)) return s;

  let out = "";
  let i = 0;
  while (i < s.length) {
    const two = s.slice(i, i + 2);
    if (two in DEVA_NUKTA) {
      const next = s[i + 2];
      out += DEVA_NUKTA[two];
      if (!isVowelSignOrVirama(next) && next !== undefined && !/\s/.test(next)) {
        out += "a";
      }
      i += 2;
      continue;
    }

    const ch = s[i];
    if (ch in DEVA_INDEP_VOWELS) {
      out += DEVA_INDEP_VOWELS[ch];
      i++;
      continue;
    }
    if (ch in TELUGU_INDEP_VOWELS) {
      out += TELUGU_INDEP_VOWELS[ch];
      i++;
      continue;
    }
    if (ch === "\u0c02") {
      // Telugu anusvara (ం) sounds like 'm' at word end or before labials ("బియ్యం" -> "biyyam", "లైం" -> "laim")
      const next = s[i + 1];
      out += next === undefined || /\s/.test(next) || TELUGU_LABIALS.has(next) ? "m" : "n";
      i++;
      continue;
    }
    if (ch in DEVA_MATRAS) {
      out += DEVA_MATRAS[ch];
      i++;
      continue;
    }
    if (ch in TELUGU_MATRAS) {
      out += TELUGU_MATRAS[ch];
      i++;
      continue;
    }
    if (ch === "\u094d" || ch === "\u0c4d") {
      i++;
      continue;
    }

    const devaCons = DEVA_CONS[ch];
    if (devaCons) {
      out += devaCons;
      const next = s[i + 1];
      if (!isVowelSignOrVirama(next) && next !== undefined && !/\s/.test(next)) {
        out += "a";
      }
      i++;
      continue;
    }

    const teluguCons = TELUGU_CONS[ch] ?? TELUGU_EXTRA_CONS[ch];
    if (teluguCons) {
      out += teluguCons;
      const next = s[i + 1];
      // Telugu is vowel-ending: pronounce inherent 'a' unless followed by virama or vowel sign
      if (!isVowelSignOrVirama(next)) {
        out += "a";
      }
      i++;
      continue;
    }

    out += ch;
    i++;
  }
  return out;
}

function phoneticCanonical(str: string): string {
  return transliterateToLatin(str)
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/([bcdfghjklmnpqrstvwxyz])ya/g, "$1a")
    .replace(/aa+/g, "a")
    .replace(/ee+|ii+/g, "i")
    .replace(/oo+|uu+/g, "u")
    .replace(/ai|ae|ey/g, "e")
    .replace(/au|aw/g, "o")
    .replace(/ph/g, "f")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/[cq]/g, "k")
    .replace(/z/g, "j")
    .replace(/w/g, "v")
    .replace(/([a-z])\1+/g, "$1")
    .trim();
}

const BILINGUAL_PRODUCT_ALIASES: Record<string, string[]> = {
  paalu: ["milk"], paala: ["milk"], palu: ["milk"], doodh: ["milk"], dudh: ["milk"],
  perugu: ["curd", "yogurt"], dahi: ["curd", "yogurt"],
  uppu: ["salt"], namak: ["salt"],
  panchadara: ["sugar"], chakkera: ["sugar"], cheeni: ["sugar"], chini: ["sugar"], shakar: ["sugar"],
  noone: ["oil"], tel: ["oil"],
  biyyam: ["rice"], chawal: ["rice"],
  guddu: ["egg"], gudlu: ["egg", "eggs"], anda: ["egg"], ande: ["egg", "eggs"],
  neellu: ["water"], manchineellu: ["water"], pani: ["water"], paani: ["water"],
  teneeru: ["chai", "tea"], tea: ["chai", "tea"], tee: ["chai", "tea"], ti: ["chai", "tea"],
  chai: ["chai", "tea"], chay: ["chai", "tea"], chaye: ["chai", "tea"],
  kafi: ["coffee"], kaapi: ["coffee"], kofi: ["coffee"],
  venna: ["butter"], makkhan: ["butter"],
  neyyi: ["ghee"], ghee: ["ghee"],
  pappu: ["dal"], daal: ["dal"],
  pindi: ["atta", "flour"], atta: ["flour"],
  sabbu: ["soap"], sabun: ["soap"],
  roti: ["bread", "roti"], rotte: ["bread", "roti"],
  bisket: ["biscuit", "biscuits"], biskit: ["biscuit", "biscuits"],
  coke: ["coca cola"], kok: ["coca cola"], koka: ["coca"], cocacola: ["coca cola"],
  thumsup: ["thums up"], thumbs: ["thums up"], thumbsup: ["thums up"], thams: ["thums"],
  frooti: ["frooti"], maggi: ["maggi"], maggie: ["maggi"],
  parleg: ["parle g"], parle: ["parle g"],
  samose: ["samosa"],
  majjiga: ["buttermilk"], majiga: ["buttermilk"], chaas: ["buttermilk"], chaach: ["buttermilk"], chhaachh: ["buttermilk"], chach: ["buttermilk"],
  nimma: ["lime"], nimmakaya: ["lime"], nimbu: ["lime"], lain: ["lime"], line: ["lime"],
  pakodi: ["pakora"], pakoda: ["pakora"],
  jilebi: ["jalebi"], jilebee: ["jalebi"],
  biriyani: ["biryani"],
};

const PHRASE_ALIASES: Record<string, string[]> = {
  "butter milk": ["buttermilk"],
  "batar milk": ["buttermilk"],
  "battar milk": ["buttermilk"],
  "parle ji": ["parle g"],
  "parle jee": ["parle g"],
  "fresh lain": ["fresh lime", "fresh lime soda"],
  "fresh line": ["fresh lime", "fresh lime soda"],
  "nimma soda": ["fresh lime soda"],
  "nimbu soda": ["fresh lime soda"],
  "old coffee": ["cold coffee"],
  "old kafi": ["cold coffee"],
  "ole kafi": ["cold coffee"],
  "ollee kafi": ["cold coffee"],
  "oli kafi": ["cold coffee"],
  "nalla kafi": ["black coffee"],
  "nalla coffee": ["black coffee"],
  "thams ap": ["thums up"],
  "tams ap": ["thums up"],
};

function expandAliasVariants(latinPhrase: string): string[] {
  const variants = new Set<string>([latinPhrase]);
  const canonPhrase = phoneticCanonical(latinPhrase);

  for (const key of [latinPhrase, canonPhrase]) {
    const pAliases = PHRASE_ALIASES[key];
    if (pAliases) {
      for (const a of pAliases) variants.add(a);
    }
  }

  const tokens = latinPhrase.split(/\s+/).filter(Boolean);
  // Primary token replacement + secondary alternative expansion (e.g. ["tea", "chai"])
  const perTokenOptions = tokens.map((t) => {
    const c = phoneticCanonical(t);
    const aliases = BILINGUAL_PRODUCT_ALIASES[t] ?? BILINGUAL_PRODUCT_ALIASES[c];
    return aliases && aliases.length > 0 ? aliases : [t];
  });

  if (perTokenOptions.length === 1) {
    for (const opt of perTokenOptions[0]) variants.add(opt);
  } else {
    variants.add(perTokenOptions.map((opts) => opts[0]).join(" "));
    // Expand secondary option if e.g. last token is "tee" -> ["tea", "chai"]
    for (let idx = 0; idx < perTokenOptions.length; idx++) {
      for (const alt of perTokenOptions[idx].slice(1, 3)) {
        const combo = perTokenOptions.map((opts, j) => (j === idx ? alt : opts[0])).join(" ");
        variants.add(combo);
      }
    }
  }

  return Array.from(variants);
}

/**
 * Ranks up to `limit` most plausible catalog candidates for a spoken transcript
 * so the LLM fallback only sees relevant items instead of 200 entries.
 */
export function rankCatalogCandidates<T extends CatalogProduct>(
  transcript: string,
  catalog: T[],
  limit = 45,
): T[] {
  if (catalog.length <= limit) return catalog;
  const words = normalize(transcript)
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !isStopWord(w));
  if (words.length === 0) return catalog.slice(0, limit);

  const queryForms = new Set<string>();
  for (const w of words) {
    queryForms.add(phoneticCanonical(w));
    for (const v of expandAliasVariants(transliterateToLatin(w))) {
      queryForms.add(phoneticCanonical(v));
    }
  }

  const scored = catalog.map((p, idx) => {
    const namePhon = phoneticCanonical(p.name);
    const hiParts = p.nameHi
      ? p.nameHi.split(/[\/|,]+/).map((s) => phoneticCanonical(s)).filter(Boolean)
      : [];
    let best = 0;
    for (const q of queryForms) {
      if (q.length < 2) continue;
      if (namePhon.includes(q) || q.includes(namePhon)) best = Math.max(best, 0.95);
      else if (hiParts.some((h) => h.includes(q) || q.includes(h))) best = Math.max(best, 0.95);
      else {
        best = Math.max(best, similarity(q, namePhon));
        for (const pw of namePhon.split(/\s+/)) {
          if (pw.length >= 2) best = Math.max(best, similarity(q, pw));
        }
      }
    }
    return { product: p, score: best, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.slice(0, limit).map((s) => s.product);
}

function isStopWord(token: string): boolean {
  const lower = token.toLowerCase();
  return STOP_WORDS.has(lower) || STOP_WORDS.has(token) || CONJUNCTIONS.has(lower) || CONJUNCTIONS.has(token);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

export interface CatalogProduct {
  id: string;
  name: string;
  nameHi?: string | null;
  price?: number | string | null;
}

export interface ParsedVoiceItem {
  productId: string;
  name: string;
  quantity: number;
  confidence: number;
}

export interface VoiceParseResult {
  items: ParsedVoiceItem[];
  unmatched: string[];
}

function matchProduct(token: string, catalog: CatalogProduct[]): { product: CatalogProduct; score: number } | null {
  const norm = normalize(token);
  if (!norm || norm.length < 2) return null;

  const rawWords = norm.split(/\s+/).filter(Boolean);
  const latinTranslit = normalize(transliterateToLatin(norm));
  const aliasCandidates = expandAliasVariants(latinTranslit || norm);
  const stripTeluguPlural = (w: string) => w.replace(/(?:lu|la)$/i, "");
  const queryPhons = Array.from(
    new Set(
      aliasCandidates
        .map((c) => phoneticCanonical(c))
        .concat([phoneticCanonical(norm)])
        .filter((s) => s.length >= 2),
    ),
  );
  const queryPhonAlt = stripTeluguPlural(queryPhons[0] ?? phoneticCanonical(norm));
  const queryWordCount = rawWords.length;

  let bestMatch: CatalogProduct | null = null;
  let bestScore = 0;

  for (const p of catalog) {
    const nameNorm = normalize(p.name);
    const rootNorm = stripSkuPackaging(p.name);
    const namePhon = phoneticCanonical(rootNorm || p.name);
    const fullNamePhon = phoneticCanonical(p.name);
    const namePhonCompact = namePhon.replace(/\s+/g, "");
    const namePhonWords = namePhon.split(/\s+/).filter(Boolean);
    const hiSegments = p.nameHi
      ? p.nameHi.split(/[\/|,]+/).map((s) => s.trim()).filter(Boolean)
      : [];
    const hiNorms = hiSegments.map(normalize).filter(Boolean);
    const hiPhons = hiSegments.map(phoneticCanonical).filter(Boolean);
    const explicitSizeBoost = /\d+\s*(?:ml|l|g|gm|kg)/i.test(norm) && nameNorm.includes(norm) ? 0.04 : 0;

    // 1. Exact equality on English name, root name, or any regional name segment
    if (nameNorm === norm || rootNorm === norm || hiNorms.some((h) => h === norm)) {
      bestScore = 1;
      bestMatch = p;
      continue;
    }

    // 2. Direct substring containment on raw text or root name
    if (nameNorm.includes(norm) || (norm.includes(nameNorm) && (queryWordCount === 1 || nameNorm.split(/\s+/).length >= queryWordCount))) {
      const score = Math.min(0.96, 0.90 + explicitSizeBoost + 0.06 * (Math.min(norm.length, nameNorm.length) / Math.max(norm.length, nameNorm.length)));
      if (score > bestScore) { bestScore = score; bestMatch = p; }
    }
    if (rootNorm && rootNorm !== nameNorm && (rootNorm.includes(norm) || (norm.includes(rootNorm) && (queryWordCount === 1 || rootNorm.split(/\s+/).length >= queryWordCount)))) {
      const score = 0.91 + 0.07 * (Math.min(norm.length, rootNorm.length) / Math.max(norm.length, rootNorm.length));
      if (score > bestScore) { bestScore = score; bestMatch = p; }
    }
    for (const hiNorm of hiNorms) {
      if (hiNorm.includes(norm) || (norm.includes(hiNorm) && (queryWordCount === 1 || hiNorm.split(/\s+/).length >= queryWordCount))) {
        const score = 0.92 + 0.08 * (Math.min(norm.length, hiNorm.length) / Math.max(norm.length, hiNorm.length));
        if (score > bestScore) { bestScore = score; bestMatch = p; }
      }
    }

    // 3. Phonetic & alias matching
    for (const qPhon of queryPhons) {
      const qCompact = qPhon.replace(/\s+/g, "");
      if (qCompact.length >= 3 && namePhonCompact && qCompact === namePhonCompact) {
        const score = 0.98;
        if (score > bestScore) { bestScore = score; bestMatch = p; }
      }

      if (qPhon.length >= 3 && namePhon) {
        if (namePhon.includes(qPhon)) {
          const score = 0.88 + 0.09 * (Math.min(qPhon.length, namePhon.length) / Math.max(qPhon.length, namePhon.length));
          if (score > bestScore) { bestScore = score; bestMatch = p; }
        } else if (qPhon.includes(namePhon)) {
          // Only grant high score when the catalog name covers most of the spoken phrase (prevents "butter milk" -> "milk")
          const ratio = namePhon.length / qPhon.length;
          const score = ratio >= 0.65 ? 0.88 + 0.09 * ratio : 0.78 + 0.08 * ratio;
          if (score > bestScore) { bestScore = score; bestMatch = p; }
        }
      } else if (qPhon.length >= 3 && fullNamePhon) {
        if (fullNamePhon.includes(qPhon)) {
          const score = 0.87 + 0.09 * (Math.min(qPhon.length, fullNamePhon.length) / Math.max(qPhon.length, fullNamePhon.length));
          if (score > bestScore) { bestScore = score; bestMatch = p; }
        }
      }

      for (const hiPhon of hiPhons) {
        if (qPhon.length >= 3 && (hiPhon.includes(qPhon) || (qPhon.includes(hiPhon) && hiPhon.length / qPhon.length >= 0.6))) {
          const score = 0.88 + 0.09 * (Math.min(qPhon.length, hiPhon.length) / Math.max(qPhon.length, hiPhon.length));
          if (score > bestScore) { bestScore = score; bestMatch = p; }
        } else if (hiPhon.length >= 2 && hiPhon === qPhon) {
          if (0.97 > bestScore) { bestScore = 0.97; bestMatch = p; }
        }
      }

      // Leading N-word prefix phonetic fuzzy match (e.g. "fres lain" vs "fres laim" in "fres laim soda")
      let prefixPhonSim = 0;
      if (queryWordCount >= 2 && namePhonWords.length >= queryWordCount) {
        const prefix = namePhonWords.slice(0, queryWordCount).join(" ");
        prefixPhonSim = similarity(qPhon, prefix) * 0.94;
      }

      const sim = Math.max(
        similarity(norm, nameNorm),
        rootNorm ? similarity(norm, rootNorm) : 0,
        qPhon && namePhon ? similarity(qPhon, namePhon) * 0.96 : 0,
        qCompact.length >= 5 && namePhonCompact ? similarity(qCompact, namePhonCompact) * 0.95 : 0,
        prefixPhonSim,
      );
      if (sim > bestScore && sim >= 0.5) { bestScore = sim; bestMatch = p; }
    }

    if (queryPhonAlt.length >= 3 && namePhon && (namePhon.includes(queryPhonAlt) || (queryPhonAlt.includes(namePhon) && namePhon.length / queryPhonAlt.length >= 0.65))) {
      const score = 0.86 + 0.09 * (Math.min(queryPhonAlt.length, namePhon.length) / Math.max(queryPhonAlt.length, namePhon.length));
      if (score > bestScore) { bestScore = score; bestMatch = p; }
    }

    // 4. Fuzzy match on each Hindi/Telugu regional segment
    for (let hIdx = 0; hIdx < hiNorms.length; hIdx++) {
      const hiNorm = hiNorms[hIdx];
      const hiPhon = hiPhons[hIdx] ?? "";
      for (const qPhon of queryPhons) {
        const hiSim = Math.max(similarity(norm, hiNorm), qPhon && hiPhon ? similarity(qPhon, hiPhon) * 0.96 : 0);
        if (hiSim > bestScore && hiSim >= 0.5) { bestScore = hiSim; bestMatch = p; }
      }
    }

    // 5. Single-word overlap: capped <= 0.89 so multi-word phrase spans ("thums up", "parle g") always win cleanly
    const primaryQPhon = queryPhons[0] ?? "";
    for (const word of nameNorm.split(/\s+/)) {
      if (word.length < 3) continue;
      const wordPhon = phoneticCanonical(word);
      const rawWordSim = Math.max(
        similarity(norm, word),
        primaryQPhon && wordPhon ? similarity(primaryQPhon, wordPhon) * 0.95 : 0,
        rawWords.length === 1 && queryPhonAlt.length >= 3 && wordPhon ? similarity(queryPhonAlt, wordPhon) * 0.93 : 0,
      );
      if (rawWordSim >= 0.65) {
        const capped = Math.min(0.89, rawWordSim * 0.89);
        if (capped > bestScore) { bestScore = capped; bestMatch = p; }
      }
    }

    // 6. Regional segment words (capped <= 0.89 so multi-word spans stay intact)
    for (const hiNorm of hiNorms) {
      for (const word of hiNorm.split(/\s+/)) {
        if (word.length < 2) continue;
        const wordPhon = phoneticCanonical(word);
        for (const qPhon of queryPhons) {
          const rawWordSim = Math.max(
            similarity(norm, word),
            qPhon && wordPhon ? similarity(qPhon, wordPhon) * 0.95 : 0,
          );
          if (rawWordSim >= 0.65) {
            const capped = Math.min(0.89, rawWordSim * 0.89);
            if (capped > bestScore) { bestScore = capped; bestMatch = p; }
          }
        }
      }
    }
  }

  return bestMatch ? { product: bestMatch, score: bestScore } : null;
}

function parseQuantity(token: string): number | null {
  const normalized = normalizeDigits(token);
  if (/^\d+$/.test(normalized)) {
    const num = parseInt(normalized, 10);
    if (!isNaN(num) && num > 0 && num <= 100) return num;
  }

  const lower = normalized.toLowerCase();
  if (HINDI_NUMBERS[lower] !== undefined) return HINDI_NUMBERS[lower];
  if (HINDI_NUMBERS[normalized] !== undefined) return HINDI_NUMBERS[normalized];
  if (ENGLISH_NUMBERS[lower] !== undefined) return ENGLISH_NUMBERS[lower];

  return null;
}

export function parseVoiceOrder(transcript: string, catalog: CatalogProduct[]): VoiceParseResult {
  if (!transcript.trim() || catalog.length === 0) {
    return { items: [], unmatched: [] };
  }

  const preprocessed = stripHindiVerbAuxiliaries(normalizeDigits(transcript));
  const tokens = preprocessed
    .replace(/[,।.!?]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const items: ParsedVoiceItem[] = [];
  const unmatched: string[] = [];
  let pendingQuantity: number | null = null;

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];

    // Skip stop words and conjunctions
    if (isStopWord(token)) {
      i++;
      continue;
    }

    const qty = parseQuantity(token);
    if (qty !== null) {
      // Support trailing quantity ("samosa 2", "chai do") when at end or before conjunction
      const prev = items.length > 0 ? items[items.length - 1] : null;
      const nextToken = tokens[i + 1];
      const atBoundary = !nextToken || CONJUNCTIONS.has(nextToken.toLowerCase()) || CONJUNCTIONS.has(nextToken);
      if (pendingQuantity === null && prev && prev.quantity === 1 && atBoundary) {
        prev.quantity = qty;
      } else {
        pendingQuantity = qty;
      }
      i++;
      continue;
    }

    // Try matching progressively wider spans up to next quantity or conjunction boundary
    let bestResult: { product: CatalogProduct; score: number; span: number } | null = null;

    let boundedMaxSpan = 1;
    while (boundedMaxSpan < Math.min(5, tokens.length - i)) {
      const nextTok = tokens[i + boundedMaxSpan];
      if (
        CONJUNCTIONS.has(nextTok.toLowerCase()) ||
        CONJUNCTIONS.has(nextTok) ||
        parseQuantity(nextTok) !== null
      ) {
        break;
      }
      boundedMaxSpan++;
    }

    for (let span = boundedMaxSpan; span >= 1; span--) {
      // Build phrase from non-stop-word tokens in this span
      const phraseTokens: string[] = [];
      for (let j = i; j < i + span; j++) {
        if (!isStopWord(tokens[j])) phraseTokens.push(tokens[j]);
      }
      if (phraseTokens.length === 0) continue;

      const phrase = phraseTokens.join(" ");
      const match = matchProduct(phrase, catalog);
      if (match && (!bestResult || match.score > bestResult.score)) {
        bestResult = { ...match, span };
      }
    }

    if (bestResult && bestResult.score >= 0.5) {
      const existing = items.find((it) => it.productId === bestResult!.product.id);
      const quantity = pendingQuantity ?? 1;
      if (existing) {
        existing.quantity += quantity;
      } else {
        items.push({
          productId: bestResult.product.id,
          name: bestResult.product.name,
          quantity,
          confidence: bestResult.score,
        });
      }
      pendingQuantity = null;
      i += bestResult.span;
    } else {
      const isIndic = /[\u0900-\u097f\u0c00-\u0c7f]/.test(token);
      if ((token.length > 3 || (isIndic && token.length >= 2)) && !isStopWord(token)) {
        unmatched.push(token);
      }
      pendingQuantity = null;
      i++;
    }
  }

  return { items, unmatched };
}
