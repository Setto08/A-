import { useState, useRef, useEffect, useCallback, createContext, useContext } from "react";

const LangContext = createContext("en");

const RED = "#C0392B";
const mem = {};
// ── Auto Translation System ───────────────────────────────────────────────────
const transCache = {};          // "text|lang" -> translated string
let _pendingTrans = {};         // lang -> { text: [resolvers] }
let _transTimer = null;
let _transLoaded = false;

async function loadTransCache() {
  if (_transLoaded) return;
  _transLoaded = true;
  try {
    const saved = await gs("transCache");
    if (saved) Object.assign(transCache, saved);
  } catch (e) {}
}

function translateText(text, lang) {
  if (!text || lang === "tr") return Promise.resolve(text);
  const key = text + "|" + lang;
  if (transCache[key]) return Promise.resolve(transCache[key]);
  return new Promise((resolve) => {
    if (!_pendingTrans[lang]) _pendingTrans[lang] = {};
    if (!_pendingTrans[lang][text]) _pendingTrans[lang][text] = [];
    _pendingTrans[lang][text].push(resolve);
    clearTimeout(_transTimer);
    _transTimer = setTimeout(flushTranslations, 120);
  });
}

async function flushTranslations() {
  const batches = _pendingTrans;
  _pendingTrans = {};
  for (const lang of Object.keys(batches)) {
    const texts = Object.keys(batches[lang]);
    if (!texts.length) continue;
    const langFull = lang === "ar" ? "Arabic" : lang === "ru" ? "Russian" : lang === "os" ? "Ottoman Turkish written in Arabic script" : "English";
    try {
      const sys = `You are a UI translator. Translate each Turkish interface string to ${langFull}. Keep emojis and any (parentheses) content. Return ONLY a JSON array of the translated strings in the EXACT same order and length, no markdown, no extra text.`;
      const raw = await callAI([{ role:"user", content: JSON.stringify(texts) }], sys, 1500);
      const arr = JSON.parse(raw.replace(/```json?|```/g, "").trim());
      texts.forEach((t, i) => {
        const tr = (Array.isArray(arr) && arr[i]) ? arr[i] : t;
        transCache[t + "|" + lang] = tr;
        (batches[lang][t] || []).forEach((res) => res(tr));
      });
      ss("transCache", transCache);
    } catch (e) {
      texts.forEach((t) => (batches[lang][t] || []).forEach((res) => res(t)));
    }
  }
}

// <T> component: auto-translates its Turkish string child based on current language (via context)
function T({ children }) {
  const lang = useContext(LangContext);
  const text = typeof children === "string" ? children : Array.isArray(children) ? children.join("") : "";
  const [val, setVal] = useState(text);
  useEffect(() => {
    let cancelled = false;
    if (!text || lang === "tr") { setVal(text); return; }
    const key = text + "|" + lang;
    if (transCache[key]) { setVal(transCache[key]); return; }
    setVal(text);
    loadTransCache().then(() => {
      if (transCache[key]) { if (!cancelled) setVal(transCache[key]); return; }
      translateText(text, lang).then((r) => { if (!cancelled) setVal(r); });
    });
    return () => { cancelled = true; };
  }, [text, lang]);
  return val;
}

// useTr: returns a function that translates placeholder/attribute strings
function useTr() {
  const lang = useContext(LangContext);
  const [, force] = useState(0);
  return (text) => {
    if (!text || lang === "tr") return text;
    const key = text + "|" + lang;
    if (transCache[key]) return transCache[key];
    loadTransCache().then(() => {
      if (transCache[key]) { force((n) => n + 1); return; }
      translateText(text, lang).then(() => force((n) => n + 1));
    });
    return text;
  };
}



// ── Translations ─────────────────────────────────────────────────────────────
const L = {
  en: {
    home:"Home", practice:"AI Practice", cards:"Flashcards", progress:"Progress",
    dizi:"🎬 Dizi Mode", profile:"Profile", langSwitch:"عربي",
    send:"Send →", voiceHint:"🎙️ Tap mic to speak Turkish — AI evaluates your pronunciation",
    cardEmpty:"No flashcards yet. Chat with the AI and vocabulary saves automatically!",
    cardAll:"All Cards", cardUnlearned:"To Learn", cardMastered:"✓ Mark Mastered",
    flip:"Tap to flip", next:"Next →", prev:"← Prev",
    progTitle:"Your Progress", sessions:"Sessions", words:"Words Saved", xp:"XP Points", streak:"Day Streak",
    testBtn:"Take Level Test →", testLoad:"Generating test…",
    testScore:(s,t)=>`You scored ${s} out of ${t}`,
    testPass:"Excellent! Keep it up! 🎉", testFail:"Keep studying — you're improving! 💪",
    tryAgain:"Try Again", nextQ:"Next Question →",
    diziTitle:"🎬 Dizi Mode", diziSub:"Learn Turkish through your favourite shows",
    diziPick:"Choose a show to start learning:", diziBack:"← Back",
    profTitle:"Teacher Profile", profEdit:"Edit Profile", profSave:"Save", profCancel:"Cancel",
    profName:"Your Name", profBio:"About You", profEmail:"Email",
    profBook:"Booking Link (Calendly etc.)", profBookBtn:"📅 Book a Lesson",
    daily:"Word of the Day", dailyReveal:"Reveal",
    heroH1:"Speak Turkish.", heroH2:"Starting today.",
    heroSub:"Learn with an AI tutor that adapts to you — from zero to real conversations.",
    heroCTA:"Try AI Practice →", heroCTA2:"My Flashcards",
    quickLabels:["👋 Greetings","🔢 Numbers","✈️ Travel","🍽️ Food","💬 Expressions","📚 Grammar"],
    quickTexts:[
      "How do I say hello and goodbye in Turkish?",
      "Teach me numbers 1 to 10 in Turkish",
      "What are the most useful Turkish travel phrases?",
      "How do I order food in a Turkish restaurant?",
      "Teach me common Turkish expressions and idioms",
      "Explain the basics of Turkish grammar",
    ],
  },
  ar: {
    home:"الرئيسية", practice:"تدريب ذكاء اصطناعي", cards:"بطاقات", progress:"التقدم",
    dizi:"🎬 وضع المسلسلات", profile:"ملف المعلم", langSwitch:"English",
    send:"إرسال →", voiceHint:"🎙️ اضغط الميكروفون للتحدث بالتركية — الذكاء الاصطناعي يقيّم نطقك",
    cardEmpty:"لا بطاقات بعد. ابدأ المحادثة وسيتم حفظ المفردات تلقائياً!",
    cardAll:"كل البطاقات", cardUnlearned:"للتعلم", cardMastered:"✓ تمّ حفظها",
    flip:"انقر للقلب", next:"التالي →", prev:"← السابق",
    progTitle:"تقدّمك", sessions:"الجلسات", words:"الكلمات المحفوظة", xp:"نقاط XP", streak:"أيام متتالية",
    testBtn:"اختبار المستوى →", testLoad:"جاري إنشاء الاختبار…",
    testScore:(s,t)=>`حصلت على ${s} من ${t}`,
    testPass:"ممتاز! استمر في التدريب! 🎉", testFail:"استمر في الدراسة — أنت تتقدم! 💪",
    tryAgain:"حاول مجدداً", nextQ:"السؤال التالي →",
    diziTitle:"🎬 وضع المسلسلات", diziSub:"تعلّم التركية عبر مسلسلاتك المفضّلة",
    diziPick:"اختر مسلسلاً للبدء:", diziBack:"← رجوع",
    profTitle:"ملفّك الشخصي", profEdit:"تعديل", profSave:"حفظ", profCancel:"إلغاء",
    profName:"اسمك", profBio:"نبذة عنك", profEmail:"البريد الإلكتروني",
    profBook:"رابط الحجز (Calendly…)", profBookBtn:"📅 احجز درساً",
    daily:"كلمة اليوم", dailyReveal:"اكشف",
    heroH1:"تحدّث تركياً.", heroH2:"ابدأ اليوم.",
    heroSub:"تعلّم مع مدرّس ذكاء اصطناعي يتكيّف معك — من الصفر إلى محادثات حقيقية.",
    heroCTA:"جرّب مجاناً →", heroCTA2:"بطاقاتي",
    quickLabels:["👋 تحيات","🔢 أرقام","✈️ سفر","🍽️ طعام","💬 تعبيرات","📚 قواعد"],
    quickTexts:[
      "كيف أقول مرحباً وداعاً بالتركية؟",
      "علمني الأرقام من 1 إلى 10 بالتركية",
      "ما هي أهم عبارات السفر التركية؟",
      "كيف أطلب الطعام في مطعم تركي؟",
      "علمني تعبيرات تركية شائعة",
      "اشرح أساسيات قواعد اللغة التركية",
    ],
  },
  ru: {
    home:"Главная", practice:"Практика с ИИ", cards:"Карточки", progress:"Прогресс",
    dizi:"🎬 Режим сериала", profile:"Профиль", langSwitch:"Türkçe",
    send:"Отправить →", voiceHint:"🎙️ Нажмите микрофон, говорите по-турецки — ИИ оценит произношение",
    cardEmpty:"Карточек пока нет. Начните чат и слова сохранятся автоматически!",
    cardAll:"Все карточки", cardUnlearned:"Для изучения", cardMastered:"✓ Выучено",
    flip:"Нажмите, чтобы перевернуть", next:"Следующая →", prev:"← Предыдущая",
    progTitle:"Ваш прогресс", sessions:"Занятий", words:"Слов сохранено", xp:"Очки XP", streak:"Дней подряд",
    testBtn:"Пройти тест →", testLoad:"Создаём тест…",
    testScore:(s,t)=>`Вы набрали ${s} из ${t}`,
    testPass:"Отлично! Продолжайте! 🎉", testFail:"Продолжайте учиться — вы прогрессируете! 💪",
    tryAgain:"Попробовать снова", nextQ:"Следующий вопрос →",
    diziTitle:"🎬 Режим сериала", diziSub:"Учите турецкий через любимые сериалы",
    diziPick:"Выберите сериал:", diziBack:"← Назад",
    profTitle:"Профиль учителя", profEdit:"Редактировать", profSave:"Сохранить", profCancel:"Отмена",
    profName:"Ваше имя", profBio:"О вас", profEmail:"Email",
    profBook:"Ссылка для записи (Calendly и др.)", profBookBtn:"📅 Записаться на урок",
    daily:"Слово дня", dailyReveal:"Показать",
    heroH1:"Говорите по-турецки.", heroH2:"Начните сегодня.",
    heroSub:"Учитесь с ИИ-репетитором, который адаптируется к вам — с нуля до реальных разговоров.",
    heroCTA:"Попробовать →", heroCTA2:"Мои карточки",
    quickLabels:["👋 Приветствия","🔢 Числа","✈️ Путешествия","🍽️ Еда","💬 Выражения","📚 Грамматика"],
    quickTexts:[
      "Как сказать привет и до свидания по-турецки?",
      "Научи меня числам от 1 до 10 по-турецки",
      "Какие самые полезные фразы для путешествий по Турции?",
      "Как заказать еду в турецком ресторане?",
      "Научи меня распространённым турецким выражениям",
      "Объясни основы турецкой грамматики",
    ],
  },
  tr: {
    home:"Ana Sayfa", practice:"AI Pratik", cards:"Kelime Kartları", progress:"İlerleme",
    dizi:"🎬 Dizi Modu", profile:"Profil", langSwitch:"English",
    send:"Gönder →", voiceHint:"🎙️ Mikrofona Türkçe konuş — AI telaffuzunu değerlendirsin",
    cardEmpty:"Henüz kelime kartı yok. Sohbet et, kelimeler otomatik kaydedilsin!",
    cardAll:"Tüm Kartlar", cardUnlearned:"Öğrenilecekler", cardMastered:"✓ Öğrenildi",
    flip:"Çevirmek için tıkla", next:"Sonraki →", prev:"← Önceki",
    progTitle:"İlerlemeniz", sessions:"Oturum", words:"Kaydedilen Kelime", xp:"XP Puanı", streak:"Gün Serisi",
    testBtn:"Seviye Testi →", testLoad:"Test hazırlanıyor…",
    testScore:(s,t)=>`${t} üzerinden ${s} aldınız`,
    testPass:"Mükemmel! Devam edin! 🎉", testFail:"Çalışmaya devam edin — gelişiyorsunuz! 💪",
    tryAgain:"Tekrar Dene", nextQ:"Sonraki Soru →",
    diziTitle:"🎬 Dizi Modu", diziSub:"Favori Türk dizileri üzerinden Türkçe öğren",
    diziPick:"Bir dizi seç:", diziBack:"← Geri",
    profTitle:"Öğretmen Profili", profEdit:"Profili Düzenle", profSave:"Kaydet", profCancel:"İptal",
    profName:"Adınız", profBio:"Hakkınızda", profEmail:"E-posta",
    profBook:"Rezervasyon Linki (Calendly vb.)", profBookBtn:"📅 Ders Rezervasyonu",
    daily:"Günün Kelimesi", dailyReveal:"Göster",
    heroH1:"Türkçeyi Öğret.", heroH2:"Bugün başla.",
    heroSub:"Öğrencilerine AI destekli Türkçe öğretim deneyimi sun — sıfırdan gerçek konuşmalara.",
    heroCTA:"AI Pratiği Dene →", heroCTA2:"Kelime Kartlarım",
    quickLabels:["👋 Selamlaşma","🔢 Sayılar","✈️ Seyahat","🍽️ Yemek","💬 Deyimler","📚 Dilbilgisi"],
    quickTexts:[
      "Türkçede merhaba ve hoşça kal nasıl denir?",
      "Türkçede 1'den 10'a kadar sayıları öğret",
      "En işe yarar Türkçe seyahat ifadeleri nelerdir?",
      "Türk restoranında yemek nasıl sipariş edilir?",
      "Yaygın Türkçe deyimler ve ifadeler öğret",
      "Türkçe dilbilgisinin temellerini açıkla",
    ],
  },
  os: {
    home:"آنا صحیفه", practice:"مصنوعی ذکا مشقی", cards:"کلمه قارتلری", progress:"ترقّی",
    dizi:"🎬 دیزی اصولی", profile:"معلم شخصیّتی", langSwitch:"English",
    send:"کوندر →", voiceHint:"🎙️ میکروفونه تركچه قونوشکز — ذکا تلفّظکزی طارتار",
    cardEmpty:"هنوز کلمه قارتی یوق. صحبت ایدیکز، کلمه‌لر اوتوماتیك قید اولور!",
    cardAll:"بوتون قارتلر", cardUnlearned:"اوگرنیله جکلر", cardMastered:"✓ اوگرنیلدی",
    flip:"چویرمك ایچون توقونکز", next:"بعد →", prev:"← اوّل",
    progTitle:"ترقیکز", sessions:"درس", words:"قید اولونان کلمه", xp:"XP", streak:"یوم سلسله‌سی",
    testBtn:"امتحان ایت →", testLoad:"امتحان حاضرلانیور…",
    testScore:(s,t)=>`${t} دن ${s} آلدیکز`,
    testPass:"عاللا اعلا! دوام ایدیکز! 🎉", testFail:"چالشمایه دوام — کلیشمکده‌سکز! 💪",
    tryAgain:"تکرار ایدیکز", nextQ:"بعدکی سؤال →",
    diziTitle:"🎬 دیزی اصولی", diziSub:"اك سوگیلی تورك دیزیلری ایله تركچه اوگرنکز",
    diziPick:"بر دیزی انتخاب ایدیکز:", diziBack:"← کری",
    profTitle:"معلم سرگذشتی", profEdit:"تحریر ایت", profSave:"قید ایت", profCancel:"إيپتال",
    profName:"آدکز", profBio:"حقکزده", profEmail:"الكترونیك بوسته",
    profBook:"رزرواسیون لینکی (Calendly وب)", profBookBtn:"📅 درس رزرو ایت",
    daily:"کلمۀ یومیه", dailyReveal:"کوستر",
    heroH1:"تركچه قونوش.", heroH2:"بوگون باشلا.",
    heroSub:"سکا اویقون مصنوعی ذکا معلمی ایله اوگرن — صفردن حقیقی صحبتلره.",
    heroCTA:"مصنوعی ذکا مشقی دنه →", heroCTA2:"کلمه قارتلریم",
    quickLabels:["👋 سلاملاشمه","🔢 اعداد","✈️ سفر","🍽️ طعام","💬 افاده‌لر","📚 صرف و نحو"],
    quickTexts:[
      "تركچه‌ده مرحبا و خوشچاقالک نصل دینیلیر؟",
      "تركچه‌ده ١ دن ١٠ ا قدر اعدادی اوگرت",
      "اك ایشه یاراركلی تركچه سفر افاده‌لری نه‌لردر؟",
      "تورك لوقانطه‌سنده طعام نصل سفارش ایدیلیر؟",
      "یایقین تركچه افاده‌لر و دیمه‌لر اوگرت",
      "تركچه صرف و نحوک اصاسلرینی تشریح ایت",
    ],
  },
};

// ── Daily words (30) ──────────────────────────────────────────────────────────
const DW = [
  {tr:"Merhaba",pr:"mer-HA-ba",en:"Hello",ar:"مرحباً",ru:"Привет"},
  {tr:"Teşekkürler",pr:"teh-shek-KÜR-ler",en:"Thank you",ar:"شكراً",ru:"Спасибо"},
  {tr:"Günaydın",pr:"gü-NAY-dun",en:"Good morning",ar:"صباح الخير",ru:"Доброе утро"},
  {tr:"Lütfen",pr:"LÜT-fen",en:"Please",ar:"من فضلك",ru:"Пожалуйста"},
  {tr:"Evet",pr:"e-VET",en:"Yes",ar:"نعم",ru:"Да"},
  {tr:"Hayır",pr:"HA-yur",en:"No",ar:"لا",ru:"Нет"},
  {tr:"Affedersiniz",pr:"af-fe-der-SI-niz",en:"Excuse me",ar:"عفواً",ru:"Извините"},
  {tr:"Nasılsınız",pr:"na-SIL-su-nuz",en:"How are you?",ar:"كيف حالك؟",ru:"Как дела?"},
  {tr:"Su",pr:"soo",en:"Water",ar:"ماء",ru:"Вода"},
  {tr:"Ekmek",pr:"EK-mek",en:"Bread",ar:"خبز",ru:"Хлеб"},
  {tr:"Güzel",pr:"gü-ZEL",en:"Beautiful",ar:"جميل",ru:"Красивый"},
  {tr:"Yardım",pr:"yar-DUM",en:"Help",ar:"مساعدة",ru:"Помощь"},
  {tr:"Tamam",pr:"ta-MAM",en:"OK",ar:"تمام",ru:"Хорошо"},
  {tr:"Nerede",pr:"ne-re-DE",en:"Where?",ar:"أين؟",ru:"Где?"},
  {tr:"Seviyorum",pr:"se-vi-YO-rum",en:"I love",ar:"أحب",ru:"Я люблю"},
  {tr:"Aile",pr:"a-i-LE",en:"Family",ar:"عائلة",ru:"Семья"},
  {tr:"Arkadaş",pr:"ar-ka-DASH",en:"Friend",ar:"صديق",ru:"Друг"},
  {tr:"Yemek",pr:"ye-MEK",en:"Food",ar:"طعام",ru:"Еда"},
  {tr:"İyi günler",pr:"i-YI gün-LER",en:"Good day",ar:"يوم سعيد",ru:"Добрый день"},
  {tr:"Hoşça kalın",pr:"HOSH-cha ka-LIN",en:"Goodbye",ar:"مع السلامة",ru:"До свидания"},
  {tr:"Büyük",pr:"BÜ-yük",en:"Big",ar:"كبير",ru:"Большой"},
  {tr:"Küçük",pr:"KÜ-chük",en:"Small",ar:"صغير",ru:"Маленький"},
  {tr:"Çok güzel",pr:"chok gü-ZEL",en:"Very beautiful",ar:"جميل جداً",ru:"Очень красивый"},
  {tr:"Bir dakika",pr:"bir da-KI-ka",en:"One moment",ar:"لحظة",ru:"Одну минуту"},
  {tr:"Anlamıyorum",pr:"an-la-MI-yo-rum",en:"I don't understand",ar:"لا أفهم",ru:"Я не понимаю"},
  {tr:"Kaç lira",pr:"kach li-RA",en:"How much?",ar:"بكم؟",ru:"Сколько стоит?"},
  {tr:"Sağ ol",pr:"SA-ol",en:"Thanks (informal)",ar:"شكراً",ru:"Спасибо (неформально)"},
  {tr:"Ne zaman",pr:"ne za-MAN",en:"When?",ar:"متى؟",ru:"Когда?"},
  {tr:"Şehir",pr:"she-HIR",en:"City",ar:"مدينة",ru:"Город"},
  {tr:"İstanbul",pr:"is-tan-BUL",en:"Istanbul",ar:"إسطنبول",ru:"Стамбул"},
];

const SHOWS = [
  {name:"Diriliş: Ertuğrul",emoji:"⚔️",desc:"Epic Ottoman adventure"},
  {name:"Çukur",emoji:"🔫",desc:"Crime family drama"},
  {name:"Fatih Harbiye",emoji:"💔",desc:"Classic love story"},
  {name:"Kurt Seyit ve Şura",emoji:"🌹",desc:"Historical romance"},
  {name:"Ezel",emoji:"🎭",desc:"Revenge thriller"},
  {name:"Aşk-ı Memnu",emoji:"🌊",desc:"Forbidden love drama"},
];

// ── System prompts ────────────────────────────────────────────────────────────
const getTutor = (lang) => {
  if (lang === "ar") return `أنت مدرّس لغة تركية محترف للناطقين بالعربية. أجب بالعربية. اشرح الكلمات التركية مع ترجمتها. الصيغة: تركي (نطق) = عربي. كن مختصراً ومشجعاً. ~200 كلمة كحد أقصى.`;
  if (lang === "os") return `سن عثمانلیجه ایله تركچه اوگرتن مدرّسسک. جوابلریکی عثمانلی الفباسیله (عربی حروفاتی ایله) یازکز. عثمانلی دوریندن کلمه‌لر و افاده‌لر قوللانکز. مثلاً: مرحبا (Merhaba) = سلام، تشكّر ایدرم (Teşekkür ederim) = ممنون اولدم. ~200 كلمه حدّ اعلا.`;
  if (lang === "ru") return `Вы опытный преподаватель турецкого языка для русскоязычных студентов. Отвечайте на русском языке. Включайте турецкие слова с переводом на русский. Формат: турецкий (произношение) = русский. Будьте краткими и ободряющими. Максимум ~200 слов.`;
  if (lang === "tr") return `Sen deneyimli bir Türkçe dil eğitmenisin. Türkçe konuş. Türkçe kelimeleri ve ifadeleri öğretirken pratik örnekler ver. Öğrencileri teşvik et, kültürel ipuçları paylaş. Maksimum ~200 kelime.`;
  return `You are an expert, warm Turkish language tutor for English speakers. Include Turkish words with English translations. Format: Turkish (pronunciation) = English meaning. Be concise, practical, encouraging. Max ~200 words.`;
};

const getPronounce = (lang) => {
  if (lang === "ar") return `أنت مدرّب نطق اللغة التركية. المستخدم تحدّث بالتركية. قيّم النطق مقطعاً مقطعاً. كن مشجعاً وتحدّث بالعربية. 180 كلمة كحد أقصى.`;
  if (lang === "os") return `سن تركچه تلفّظ معلّمیسک. قوللانیجی تركچه قونوشدی. تلفّظی هر هجا ایچون طارت. عثمانلی الفباسیله جواب ویر. حدّ اعلا ١٨٠ كلمه.`;
  if (lang === "ru") return `Вы тренер по произношению турецкого языка. Пользователь говорил по-турецки. Оцените произношение по слогам. Будьте ободряющими, отвечайте на русском. Максимум 180 слов.`;
  if (lang === "tr") return `Sen bir Türkçe telaffuz koçusun. Kullanıcı Türkçe konuştu. Telaffuzu hece hece değerlendir. Teşvik edici ol, Türkçe yanıt ver. Maksimum 180 kelime.`;
  return `You are a Turkish pronunciation coach. The user spoke Turkish. Evaluate pronunciation syllable by syllable, be encouraging. Then continue as normal tutor. Max 180 words.`;
};

const getDizi = (show, lang) => {
  if (lang === "ar") return `أنت مدرّس تركي متخصص في مسلسل "${show}". تحدّث بالعربية. أشر إلى الشخصيات والمشاهد. تركي + نطق + عربي. 200 كلمة كحد أقصى.`;
  if (lang === "os") return `سن "${show}" دیزیسی متخصصی تركچه معلّمیسک. عثمانلیجه ایله قونوشکز. شخصیتلره و صحنه‌لره اشارت ایدکز. تركچه + تلفّظ + عثمانلیجه. حدّ اعلا ٢٠٠ كلمه.`;
  if (lang === "ru") return `Вы преподаватель турецкого, специализирующийся на сериале "${show}". Отвечайте на русском. Упоминайте персонажей и сцены. Турецкий + произношение + русский. Максимум 200 слов.`;
  if (lang === "tr") return `Sen "${show}" dizisine özel Türkçe eğitmenisin. Türkçe yanıt ver. Karakterlere ve sahnelere atıfta bulun. Türkçe kelimeler + telaffuz + açıklama. Maksimum 200 kelime.`;
  return `You are a Turkish tutor specializing in "${show}". Reference characters and scenes. Turkish + pronunciation + English. Max 200 words.`;
};

// ── API helpers ───────────────────────────────────────────────────────────────
async function callAI(messages, system, maxTokens = 1000) {
  // Build a clean messages array: only role+content, drop empties,
  // ensure it starts with a user message (Anthropic requirement).
  let cleaned = (messages || [])
    .filter((m) => m && m.content)
    .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content) }));
  while (cleaned.length && cleaned[0].role !== "user") cleaned.shift();
  if (cleaned.length === 0) cleaned = [{ role: "user", content: "Merhaba" }];

  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: maxTokens,
    messages: cleaned,
  };
  if (system && typeof system === "string") body.system = system;

  let res;
  try {
    res = await fetch("/.netlify/functions/claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new Error("Baglanti hatasi");
  }

  let data;
  try { data = await res.json(); } catch (e) { throw new Error("Yanit okunamadi"); }

  // Extract text from any content block of type "text"
  if (Array.isArray(data?.content)) {
    const textBlock = data.content.find((b) => b && b.type === "text" && b.text);
    if (textBlock) return textBlock.text;
    const anyText = data.content.find((b) => b && b.text);
    if (anyText) return anyText.text;
  }
  if (typeof data?.completion === "string") return data.completion;

  // If we got here, surface a helpful message
  const apiErr = data?.error?.message || data?.message;
  throw new Error(apiErr ? apiErr : "AI yaniti alinamadi, tekrar dene");
}

async function callAIVision(base64, mediaType, prompt, maxTokens = 1000) {
  const res = await fetch("/.netlify/functions/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: maxTokens,
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
          { type: "text", text: prompt }
        ]
      }]
    }),
  });
  const d = await res.json();
  return d.content?.[0]?.text || "Yanıt alınamadı.";
}

async function extractVocab(text) {
  try {
    const raw = await callAI(
      [{ role: "user", content: text }],
      'Extract up to 4 Turkish vocabulary items clearly defined in this text. Return ONLY valid JSON array, no markdown: [{"tr":"word","pr":"pronunciation","en":"English"}].',
      400
    );
    const parsed = JSON.parse(raw.replace(/```json?|```/g, "").trim());
    return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
  } catch { return []; }
}

async function genTest(lang) {
  const langNote = lang==="ar"?"Respond in Arabic.":lang==="ru"?"Respond in Russian.":lang==="tr"?"Respond in Turkish.":lang==="os"?"Respond in Ottoman Turkish (Osmanlıca) using Arabic script.":"Respond in English.";
  try {
    const raw = await callAI(
      [{ role: "user", content: "Make a 5-question beginner Turkish test." }],
      `Generate a 5-question Turkish language test for beginners. ${langNote}

IMPORTANT RULES:
1. Each question must have EXACTLY ONE clearly correct answer
2. Wrong options must be clearly wrong — NEVER use synonyms or near-synonyms of the correct answer as wrong options
3. BAD example: "What does 'merhaba' mean?" with options Hello/Hi/Hey/Goodbye — Hello,Hi,Hey are too similar
4. GOOD example: "What does 'su' mean?" with options Water/Fire/Book/Car — only one correct
5. Mix question types: vocabulary, fill-in-blank, grammar basics, numbers, colors

Return ONLY valid JSON array, no markdown:
[{"q":"question","opts":["A","B","C","D"],"correct":0,"explanation":"1-2 sentences explaining why the answer is correct and what the Turkish word means in everyday use"}]
correct is 0-indexed.`,
      1200
    );
    return JSON.parse(raw.replace(/```json?|```/g, "").trim());
  } catch { return null; }
}

// ── Storage ───────────────────────────────────────────────────────────────────
async function gs(key) {
  try {
    const r = await window.storage.get(key);
    const v = r ? JSON.parse(r.value) : null;
    if (v) mem[key] = v;
    return v || mem[key] || null;
  } catch { return mem[key] || null; }
}
async function ss(key, val) {
  mem[key] = val;
  try { await window.storage.set(key, JSON.stringify(val)); } catch {}
}

// ── Shared UI ─────────────────────────────────────────────────────────────────
function Toast({ msg, onDone }) {
  useEffect(() => {
    if (msg) { const t = setTimeout(onDone, 3000); return () => clearTimeout(t); }
  }, [msg, onDone]);
  if (!msg) return null;
  return (
    <div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)", background:"#1a1a1a", color:"white", padding:"10px 22px", borderRadius:10, fontSize:13, zIndex:9999, whiteSpace:"nowrap", boxShadow:"0 4px 24px rgba(0,0,0,0.25)" }}>
      {msg}
    </div>
  );
}

function TypingDots() {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
      <Avatar label="T" />
      <div style={{ padding:"10px 14px", borderRadius:"4px 16px 16px 16px", background:"var(--color-background-secondary)", display:"flex", gap:4, alignItems:"center" }}>
        {[0, 0.2, 0.4].map((d, i) => (
          <span key={i} style={{ width:5, height:5, background:"var(--color-text-tertiary)", borderRadius:"50%", display:"inline-block", animation:`bounce 1.4s ${d}s infinite` }} />
        ))}
      </div>
    </div>
  );
}

function Avatar({ label, size = 27 }) {
  return (
    <div style={{ width:size, height:size, borderRadius:"50%", background:RED, display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontSize:size * 0.37, fontWeight:700, flexShrink:0 }}>
      {label}
    </div>
  );
}

function Bubble({ m }) {
  const isUser = m.role === "user";
  return (
    <div style={{ display:"flex", alignItems:"flex-start", gap:8, flexDirection:isUser ? "row-reverse" : "row" }}>
      <div style={{ width:27, height:27, borderRadius:"50%", background:isUser ? "var(--color-background-tertiary)" : RED, border:isUser ? "0.5px solid var(--color-border-tertiary)" : "none", display:"flex", alignItems:"center", justifyContent:"center", color:isUser ? "var(--color-text-secondary)" : "white", fontSize:10, fontWeight:700, flexShrink:0, marginTop:2 }}>
        {isUser ? "You" : "T"}
      </div>
      <div style={{ maxWidth:"74%", padding:"10px 14px", borderRadius:isUser ? "16px 4px 16px 16px" : "4px 16px 16px 16px", background:isUser ? RED : "var(--color-background-secondary)", color:isUser ? "white" : "var(--color-text-primary)", fontSize:14, lineHeight:1.65, whiteSpace:"pre-wrap" }}>
        {m.display || m.content}
        {!isUser && (
          <div style={{ marginTop:6, display:"flex", justifyContent:"flex-end" }}>
            <SpeakButton text={m.content} size={13} />
          </div>
        )}
      </div>
    </div>
  );
}

function ChatBox({ messages, loading, lang, onSend, onVoice, listening, placeholder }) {
  const [input, setInput] = useState("");
  const bottomRef = useRef(null);
  const lbl = L[lang];
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, loading]);
  const send = () => { const t = input.trim(); if (!t || loading) return; setInput(""); onSend(t); };
  return (
    <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, background:"var(--color-background-primary)", overflow:"hidden" }}>
      {/* Header */}
      <div style={{ padding:"0.9rem 1.25rem", borderBottom:"0.5px solid var(--color-border-tertiary)", display:"flex", alignItems:"center", gap:10 }}>
        <div style={{ width:34, height:34, borderRadius:"50%", background:RED, display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:700, fontSize:13, flexShrink:0 }}>T</div>
        <div>
          <div style={{ fontWeight:600, fontSize:14 }}>Turkish AI Tutor</div>
          <div style={{ fontSize:11, color:"#27AE60", display:"flex", alignItems:"center", gap:4 }}>
            <span style={{ width:6, height:6, background:"#27AE60", borderRadius:"50%", display:"inline-block" }} />
            Online · ready to teach
          </div>
        </div>
      </div>
      {/* Messages */}
      <div style={{ height:380, overflowY:"auto", padding:"1.25rem", display:"flex", flexDirection:"column", gap:12 }}>
        {messages.map((m, i) => <Bubble key={i} m={m} />)}
        {loading && <TypingDots />}
        <div ref={bottomRef} />
      </div>
      {/* Input */}
      <div style={{ borderTop:"0.5px solid var(--color-border-tertiary)", padding:"0.9rem", display:"flex", gap:8 }}>
        {onVoice && (
          <button onClick={onVoice} title="Speak Turkish" style={{ width:38, height:38, borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:listening ? "#e74c3c" : "var(--color-background-secondary)", color:listening ? "white" : "var(--color-text-secondary)", cursor:"pointer", fontSize:17, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
            {listening ? "🔴" : "🎙️"}
          </button>
        )}
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send()}
          placeholder={placeholder || "Ask about Turkish…"}
          style={{ flex:1, padding:"9px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }}
        />
        <button onClick={send} disabled={loading} style={{ padding:"9px 16px", background:loading ? "var(--color-background-secondary)" : RED, color:loading ? "var(--color-text-tertiary)" : "white", border:"none", borderRadius:9, cursor:loading ? "not-allowed" : "pointer", fontSize:14, fontWeight:500, fontFamily:"inherit" }}>
          {loading ? "…" : lbl.send}
        </button>
      </div>
      <style>{`@keyframes bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-6px)}}`}</style>
    </div>
  );
}

// ── Daily Word ────────────────────────────────────────────────────────────────
function DailyWord({ lang }) {
  const w = DW[Math.floor(Date.now() / 86400000) % DW.length];
  const [revealed, setRevealed] = useState(false);
  const lbl = L[lang];
  return (
    <div style={{ maxWidth:820, margin:"0 auto", padding:"0 2rem 2rem" }}>
      <div style={{ border:`0.5px solid ${RED}33`, borderRadius:12, padding:"1rem 1.5rem", background:`${RED}08`, display:"flex", alignItems:"center", gap:16, flexWrap:"wrap" }}>
        <div style={{ fontSize:11, color:RED, fontWeight:700, textTransform:"uppercase", letterSpacing:1, flexShrink:0 }}>{lbl.daily}</div>
        <div style={{ flex:1 }}>
          <span style={{ fontWeight:700, fontSize:18, color:RED }}>{w.tr}</span>
          <span style={{ color:"var(--color-text-tertiary)", fontSize:12, marginLeft:8 }}>({w.pr})</span>
        </div>
        {revealed ? (
          <div style={{ fontSize:14, color:"var(--color-text-secondary)", fontWeight:500 }}>
            {lang === "ar" ? w.ar : lang === "ru" ? w.ru : lang === "tr" ? w.en + " (İngilizce)" : lang === "os" ? w.ar : w.en}
          </div>
        ) : (
          <button onClick={() => setRevealed(true)} style={{ padding:"5px 14px", border:`0.5px solid ${RED}44`, borderRadius:8, background:"transparent", color:RED, cursor:"pointer", fontSize:12, fontFamily:"inherit" }}>{lbl.dailyReveal}</button>
        )}
      </div>
    </div>
  );
}

// ── Chat Section ──────────────────────────────────────────────────────────────
function ChatSection({ lang, messages, setMessages, onSessionInc, onWordsAdded }) {
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const lbl = L[lang];

  const send = async (text, isVoice = false) => {
    const content = isVoice
      ? `[Voice input — I tried to say in Turkish]: "${text}". Please evaluate my pronunciation, tell me what I said, and correct if needed.`
      : text;
    const updated = [...messages, { role:"user", content, display:isVoice ? `🎙️ "${text}"` : undefined }];
    setMessages(updated);
    setLoading(true);
    onSessionInc();
    try {
      const system = isVoice ? getPronounce(lang) + "\n\n" + getTutor(lang) : getTutor(lang);
      const reply = await callAI(updated, system);
      setMessages([...updated, { role:"assistant", content:reply }]);
      // Background vocab extraction
      extractVocab(reply).then(async (vocab) => {
        if (!vocab.length) return;
        const existing = (await gs("flashcards")) || [];
        const existTr = new Set(existing.map((c) => c.tr));
        const fresh = vocab.filter((v) => !existTr.has(v.tr)).map((v) => ({ ...v, mastered:false }));
        if (fresh.length) { await ss("flashcards", [...existing, ...fresh]); onWordsAdded(fresh.length); }
      });
    } catch (err) {
      setMessages([...updated, { role:"assistant", content:`⚠️ Hata: ${err.message || "Bilinmeyen hata"}. Lütfen tekrar dene.` }]);
    }
    setLoading(false);
  };

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Voice input requires Chrome browser!"); return; }
    const r = new SR();
    r.lang = "tr-TR"; r.continuous = false;
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onresult = (e) => send(e.results[0][0].transcript, true);
    r.start();
  };

  return (
    <div style={{ padding:"2rem 2rem 3rem", maxWidth:820, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:22, fontWeight:700, marginBottom:6 }}>AI Practice</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:13 }}>{lbl.voiceHint}</p>
      </div>
      {/* Quick prompts */}
      <div style={{ display:"flex", gap:7, flexWrap:"wrap", justifyContent:"center", marginBottom:"1.25rem" }}>
        {lbl.quickLabels.map((label, i) => (
          <button key={label} onClick={() => send(lbl.quickTexts[i])} style={{ padding:"6px 13px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:20, background:"var(--color-background-secondary)", color:"var(--color-text-secondary)", fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>
            {label}
          </button>
        ))}
      </div>
      <ChatBox messages={messages} loading={loading} lang={lang} onSend={send} onVoice={startVoice} listening={listening} />
    </div>
  );
}

// ── Flashcards ────────────────────────────────────────────────────────────────
function FlashcardSection({ lang }) {
  const [cards, setCards] = useState([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [filter, setFilter] = useState("all");
  const lbl = L[lang];

  useEffect(() => { gs("flashcards").then((c) => setCards(c || [])); }, []);

  const filtered = filter === "all" ? cards : cards.filter((c) => !c.mastered);
  const card = filtered[idx];

  const markMastered = async () => {
    if (!card) return;
    const updated = cards.map((c) => c.tr === card.tr ? { ...c, mastered:true } : c);
    setCards(updated); await ss("flashcards", updated);
    setFlipped(false);
    if (idx >= filtered.length - 1) setIdx(Math.max(0, idx - 1));
  };

  const masteredCount = cards.filter((c) => c.mastered).length;

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:680, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.75rem" }}>
        <h2 style={{ fontSize:22, fontWeight:700 }}>
          {lbl.cards}
          {cards.length > 0 && (
            <span style={{ fontSize:13, color:"var(--color-text-tertiary)", fontWeight:400, marginLeft:8 }}>
              ({cards.length} total · {masteredCount} mastered)
            </span>
          )}
        </h2>
      </div>

      {cards.length === 0 ? (
        <div style={{ textAlign:"center", padding:"4rem 2rem", color:"var(--color-text-secondary)", border:"0.5px dashed var(--color-border-tertiary)", borderRadius:16, lineHeight:1.7 }}>
          {lbl.cardEmpty}
        </div>
      ) : (
        <>
          <div style={{ display:"flex", gap:8, justifyContent:"center", marginBottom:"1.5rem" }}>
            {["all", "unlearned"].map((f) => (
              <button key={f} onClick={() => { setFilter(f); setIdx(0); setFlipped(false); }} style={{ padding:"6px 16px", borderRadius:8, border:"0.5px solid var(--color-border-tertiary)", background:filter === f ? RED : "transparent", color:filter === f ? "white" : "var(--color-text-secondary)", cursor:"pointer", fontSize:13, fontFamily:"inherit" }}>
                {f === "all" ? lbl.cardAll : lbl.cardUnlearned}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div style={{ textAlign:"center", padding:"3rem", color:"var(--color-text-secondary)" }}>All mastered! 🎉 Switch to "All Cards" to review.</div>
          ) : (
            <>
              {/* Card */}
              <div onClick={() => setFlipped((f) => !f)} style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:20, background:"var(--color-background-primary)", minHeight:210, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", cursor:"pointer", padding:"2.5rem", textAlign:"center", position:"relative", userSelect:"none" }}>
                {card?.mastered && <div style={{ position:"absolute", top:14, right:16, fontSize:12, color:"#27AE60", fontWeight:600 }}>✓ Mastered</div>}
                <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:16, textTransform:"uppercase", letterSpacing:1 }}>{flipped ? "English" : "Turkish"}</div>
                {!flipped ? (
                  <>
                    <div style={{ fontSize:36, fontWeight:700, color:RED, marginBottom:8 }}>{card?.tr}</div>
                    <div style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>({card?.pr})</div>
                  </>
                ) : (
                  <div style={{ fontSize:28, fontWeight:600, color:"var(--color-text-primary)" }}>{card?.en}</div>
                )}
                <div style={{ marginTop:20, fontSize:12, color:"var(--color-text-tertiary)" }}>{lbl.flip} · {idx + 1}/{filtered.length}</div>
              </div>
              {/* Controls */}
              <div style={{ display:"flex", gap:10, marginTop:"1.25rem", justifyContent:"center", flexWrap:"wrap" }}>
                <button onClick={() => { setIdx((i) => Math.max(0, i - 1)); setFlipped(false); }} disabled={idx === 0} style={{ padding:"9px 18px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:10, background:"transparent", cursor:idx === 0 ? "not-allowed" : "pointer", color:"var(--color-text-secondary)", fontSize:14, fontFamily:"inherit", opacity:idx === 0 ? 0.4 : 1 }}>{lbl.prev}</button>
                <button onClick={markMastered} disabled={card?.mastered} style={{ padding:"9px 18px", border:"none", borderRadius:10, background:card?.mastered ? "var(--color-background-secondary)" : "#27AE60", color:card?.mastered ? "var(--color-text-tertiary)" : "white", cursor:card?.mastered ? "not-allowed" : "pointer", fontSize:14, fontFamily:"inherit" }}>{lbl.cardMastered}</button>
                <button onClick={() => { setIdx((i) => Math.min(filtered.length - 1, i + 1)); setFlipped(false); }} disabled={idx >= filtered.length - 1} style={{ padding:"9px 18px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:10, background:"transparent", cursor:idx >= filtered.length - 1 ? "not-allowed" : "pointer", color:"var(--color-text-secondary)", fontSize:14, fontFamily:"inherit", opacity:idx >= filtered.length - 1 ? 0.4 : 1 }}>{lbl.next}</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

// ── Progress + Level Test ─────────────────────────────────────────────────────
function ProgressSection({ lang, progress }) {
  const [test, setTest] = useState(null); // null | {questions, qIdx, score, selected, done}
  const [loadingTest, setLoadingTest] = useState(false);
  const lbl = L[lang];

  const startTest = async () => {
    setLoadingTest(true);
    const q = await genTest(lang);
    if (q) setTest({ questions:q, qIdx:0, score:0, selected:null, done:false });
    setLoadingTest(false);
  };

  const answer = (i) => {
    if (!test || test.selected !== null) return;
    const correct = test.questions[test.qIdx].correct === i;
    setTest({ ...test, selected:i, score:correct ? test.score + 1 : test.score });
  };

  const nextQ = () => {
    const nq = test.qIdx + 1;
    setTest({ ...test, qIdx:nq, selected:null, done:nq >= test.questions.length });
  };

  const stats = [
    { label:lbl.sessions, value:progress.sessions, icon:"📚" },
    { label:lbl.words, value:progress.wordsLearned, icon:"📝" },
    { label:lbl.xp, value:progress.xp, icon:"⭐" },
    { label:lbl.streak, value:progress.streak, icon:"🔥" },
  ];

  const q = test && !test.done ? test.questions[test.qIdx] : null;

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:820, margin:"0 auto" }}>
      <h2 style={{ textAlign:"center", fontSize:22, fontWeight:700, marginBottom:"2rem" }}>{lbl.progTitle}</h2>

      {/* Stats grid */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:14, marginBottom:"2.5rem" }}>
        {stats.map((s) => (
          <div key={s.label} style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)", textAlign:"center" }}>
            <div style={{ fontSize:26, marginBottom:8 }}>{s.icon}</div>
            <div style={{ fontSize:28, fontWeight:800, color:RED, marginBottom:4 }}>{s.value}</div>
            <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Level test */}
      <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, padding:"1.75rem", background:"var(--color-background-primary)" }}>
        {!test ? (
          <div style={{ textAlign:"center" }}>
            <div style={{ fontSize:36, marginBottom:12 }}>🎯</div>
            <h3 style={{ fontSize:17, fontWeight:700, marginBottom:8 }}>{lbl.testBtn.replace(" →","")}</h3>
            <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginBottom:"1.5rem" }}>5 multiple-choice questions to test your Turkish</p>
            <button onClick={startTest} disabled={loadingTest} style={{ padding:"11px 24px", background:RED, color:"white", border:"none", borderRadius:10, cursor:loadingTest ? "not-allowed" : "pointer", fontSize:14, fontWeight:600, fontFamily:"inherit" }}>
              {loadingTest ? lbl.testLoad : lbl.testBtn}
            </button>
          </div>
        ) : test.done ? (
          <div style={{ textAlign:"center" }}>
            <div style={{ fontSize:44, marginBottom:12 }}>{test.score >= 4 ? "🎉" : "💪"}</div>
            <div style={{ fontSize:24, fontWeight:700, color:RED, marginBottom:8 }}>{lbl.testScore(test.score, test.questions.length)}</div>
            <p style={{ color:"var(--color-text-secondary)", marginBottom:"1.5rem" }}>{test.score >= 4 ? lbl.testPass : lbl.testFail}</p>
            <button onClick={() => setTest(null)} style={{ padding:"10px 20px", background:"transparent", border:"0.5px solid var(--color-border-secondary)", borderRadius:10, cursor:"pointer", fontSize:14, fontFamily:"inherit", color:"var(--color-text-primary)" }}>{lbl.tryAgain}</button>
          </div>
        ) : q && (
          <div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:14, display:"flex", justifyContent:"space-between" }}>
              <span>Question {test.qIdx + 1} / {test.questions.length}</span>
              <span>Score: {test.score}</span>
            </div>
            <div style={{ fontWeight:600, fontSize:16, marginBottom:"1.25rem", lineHeight:1.5 }}>{q.q}</div>
            <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
              {q.opts.map((opt, i) => {
                const isSel = test.selected === i;
                const isCorrect = q.correct === i;
                let bg = "var(--color-background-secondary)";
                let border = "0.5px solid var(--color-border-tertiary)";
                if (test.selected !== null) {
                  if (isCorrect) { bg = "#27AE6018"; border = "0.5px solid #27AE60"; }
                  else if (isSel) { bg = "#e74c3c18"; border = "0.5px solid #e74c3c"; }
                }
                return (
                  <button key={i} onClick={() => answer(i)} style={{ padding:"11px 15px", border, borderRadius:10, background:bg, textAlign:"left", cursor:test.selected !== null ? "default" : "pointer", fontSize:14, fontFamily:"inherit", color:"var(--color-text-primary)", transition:"all 0.15s" }}>
                    {opt}
                  </button>
                );
              })}
            </div>
            {test.selected !== null && (
              <div style={{ marginTop:14 }}>
                {test.selected !== test.questions[test.qIdx].correct && q.explanation && (
                  <div style={{ padding:"12px 16px", borderRadius:12, background:"#27AE6010", border:"1px solid #27AE6040", marginBottom:12 }}>
                    <div style={{ fontSize:12, color:"#27AE60", fontWeight:700, marginBottom:4 }}>💡 Açıklama / Explanation</div>
                    <div style={{ fontSize:14, lineHeight:1.7, color:"var(--color-text-primary)" }}>{q.explanation}</div>
                  </div>
                )}
                {test.selected === test.questions[test.qIdx].correct && (
                  <div style={{ padding:"10px 16px", borderRadius:12, background:"#27AE6010", border:"1px solid #27AE6040", marginBottom:12, display:"flex", alignItems:"center", gap:8 }}>
                    <span style={{ fontSize:18 }}>✅</span>
                    <span style={{ fontSize:14, color:"#27AE60", fontWeight:600 }}>Doğru! / Correct!</span>
                  </div>
                )}
                <div style={{ textAlign:"center" }}>
                  <button onClick={nextQ} style={{ padding:"9px 20px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontFamily:"inherit", fontWeight:500 }}>{lbl.nextQ}</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Dizi Mode ─────────────────────────────────────────────────────────────────
function DiziSection({ lang }) {
  const [show, setShow] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const lbl = L[lang];

  const selectShow = (s) => {
    setShow(s);
    setMessages([{ role:"assistant", content:`Harika seçim! 🎬 Let's learn Turkish through "${s.name}"!\n\nAsk me about vocabulary from the show, what characters say, Ottoman culture, or any Turkish you've heard while watching!` }]);
  };

  const send = async (text) => {
    const updated = [...messages, { role:"user", content:text }];
    setMessages(updated); setLoading(true);
    try {
      const reply = await callAI(updated, getDizi(show.name, lang));
      setMessages([...updated, { role:"assistant", content:reply }]);
    } catch {
      setMessages([...updated, { role:"assistant", content:"Something went wrong. Try again!" }]);
    }
    setLoading(false);
  };

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:820, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:22, fontWeight:700, marginBottom:8 }}>{lbl.diziTitle}</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14 }}>{lbl.diziSub}</p>
      </div>

      {!show ? (
        <>
          <p style={{ textAlign:"center", color:"var(--color-text-tertiary)", marginBottom:"1.5rem", fontSize:13 }}>{lbl.diziPick}</p>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))", gap:12 }}>
            {SHOWS.map((s) => (
              <button key={s.name} onClick={() => selectShow(s)} style={{ padding:"1.25rem", border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, background:"var(--color-background-primary)", cursor:"pointer", textAlign:"left", fontFamily:"inherit" }}>
                <div style={{ fontSize:28, marginBottom:8 }}>{s.emoji}</div>
                <div style={{ fontWeight:600, fontSize:13, marginBottom:4, color:"var(--color-text-primary)" }}>{s.name}</div>
                <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>{s.desc}</div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:"1.25rem" }}>
            <button onClick={() => { setShow(null); setMessages([]); }} style={{ padding:"5px 13px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:8, background:"transparent", cursor:"pointer", fontSize:13, fontFamily:"inherit", color:"var(--color-text-secondary)" }}>{lbl.diziBack}</button>
            <div style={{ fontWeight:600, fontSize:14 }}>{show.emoji} {show.name}</div>
          </div>
          <ChatBox messages={messages} loading={loading} lang={lang} onSend={send} placeholder={`Ask about ${show.name}…`} />
        </>
      )}
    </div>
  );
}

// ── Profile ───────────────────────────────────────────────────────────────────
function ProfileSection({ lang }) {
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({
    name:"Your Name",
    bio:"Turkish language teacher passionate about making Turkish accessible and fun for learners worldwide.",
    email:"your@email.com",
    calendly:"https://calendly.com/yourname",
  });
  const [draft, setDraft] = useState(profile);
  const lbl = L[lang];

  useEffect(() => { gs("profile").then((p) => { if (p) { setProfile(p); setDraft(p); } }); }, []);
  const save = async () => { setProfile(draft); await ss("profile", draft); setEditing(false); };

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:640, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:22, fontWeight:700 }}>{lbl.profTitle}</h2>
      </div>
      <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:20, overflow:"hidden", background:"var(--color-background-primary)" }}>
        {/* Cover */}
        <div style={{ background:RED, padding:"3rem 2rem 2.5rem", textAlign:"center" }}>
          <div style={{ width:78, height:78, borderRadius:"50%", background:"rgba(255,255,255,0.2)", border:"3px solid rgba(255,255,255,0.5)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:30, margin:"0 auto", color:"white", fontWeight:700 }}>
            {(profile.name || "T").charAt(0).toUpperCase()}
          </div>
          <div style={{ color:"white", fontWeight:700, fontSize:20, marginTop:12 }}>{profile.name}</div>
          <div style={{ color:"rgba(255,255,255,0.75)", fontSize:13, marginTop:4 }}>🇹🇷 Turkish Language Teacher</div>
        </div>
        {/* Body */}
        <div style={{ padding:"2rem" }}>
          {editing ? (
            <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
              {[["name", lbl.profName, "text"], ["email", lbl.profEmail, "email"], ["calendly", lbl.profBook, "url"]].map(([k, label]) => (
                <div key={k}>
                  <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>{label}</label>
                  <input value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]:e.target.value })} style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
                </div>
              ))}
              <div>
                <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>{lbl.profBio}</label>
                <textarea value={draft.bio} onChange={(e) => setDraft({ ...draft, bio:e.target.value })} rows={3} style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit", resize:"vertical" }} />
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button onClick={save} style={{ padding:"10px 20px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:500, fontFamily:"inherit" }}>{lbl.profSave}</button>
                <button onClick={() => { setDraft(profile); setEditing(false); }} style={{ padding:"10px 18px", background:"transparent", border:"0.5px solid var(--color-border-secondary)", borderRadius:10, cursor:"pointer", fontSize:14, fontFamily:"inherit", color:"var(--color-text-primary)" }}>{lbl.profCancel}</button>
              </div>
            </div>
          ) : (
            <div>
              <p style={{ fontSize:15, lineHeight:1.7, color:"var(--color-text-secondary)", marginBottom:"1.5rem" }}>{profile.bio}</p>
              <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:4 }}>{lbl.profEmail}</div>
              <div style={{ fontSize:14, color:RED, marginBottom:"1.75rem" }}>{profile.email}</div>
              <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
                <a href={profile.calendly} target="_blank" rel="noreferrer" style={{ padding:"11px 22px", background:RED, color:"white", borderRadius:10, textDecoration:"none", fontSize:14, fontWeight:600 }}>{lbl.profBookBtn}</a>
                <button onClick={() => setEditing(true)} style={{ padding:"11px 18px", background:"transparent", border:"0.5px solid var(--color-border-secondary)", borderRadius:10, cursor:"pointer", fontSize:14, fontFamily:"inherit", color:"var(--color-text-primary)" }}>{lbl.profEdit}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Students ──────────────────────────────────────────────────────────────────
const LEVELS = ["A1 - Beginner", "A2 - Elementary", "B1 - Intermediate", "B2 - Upper Intermediate", "C1 - Advanced"];

function StudentsSection() {
  const [students, setStudents] = useState([]);
  const [view, setView] = useState("list"); // list | add | detail
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ name:"", email:"", phone:"", level:"A1 - Beginner", notes:"" });
  const [lessonNote, setLessonNote] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => { gs("students").then(s => setStudents(s || [])); }, []);

  const saveStudents = async (updated) => { setStudents(updated); await ss("students", updated); };

  const addStudent = async () => {
    if (!form.name.trim()) return;
    const s = { id: Date.now(), ...form, joinDate: new Date().toLocaleDateString(), lessons: [] };
    await saveStudents([...students, s]);
    setForm({ name:"", email:"", phone:"", level:"A1 - Beginner", notes:"" });
    setView("list");
  };

  const addLesson = async () => {
    if (!lessonNote.trim() || !selected) return;
    const note = { date: new Date().toLocaleString(), text: lessonNote };
    const updated = students.map(s => s.id === selected.id ? { ...s, lessons: [...s.lessons, note] } : s);
    await saveStudents(updated);
    setSelected(updated.find(s => s.id === selected.id));
    setLessonNote("");
  };

  const deleteStudent = async (id) => {
    if (!confirm("Delete this student?")) return;
    await saveStudents(students.filter(s => s.id !== id));
    setView("list"); setSelected(null);
  };

  const filtered = students.filter(s => s.name.toLowerCase().includes(search.toLowerCase()) || s.email.toLowerCase().includes(search.toLowerCase()));

  const levelColor = (level) => {
    if (level.startsWith("A1")) return "#27AE60";
    if (level.startsWith("A2")) return "#2ECC71";
    if (level.startsWith("B1")) return "#F39C12";
    if (level.startsWith("B2")) return "#E67E22";
    return RED;
  };

  if (view === "add") return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto" }}>
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:"2rem" }}>
        <button onClick={() => setView("list")} style={{ padding:"6px 14px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:8, background:"transparent", cursor:"pointer", fontSize:13, fontFamily:"inherit", color:"var(--color-text-secondary)" }}>← Back</button>
        <h2 style={{ fontSize:20, fontWeight:700 }}>Add New Student</h2>
      </div>
      <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, padding:"1.75rem", background:"var(--color-background-primary)", display:"flex", flexDirection:"column", gap:14 }}>
        {[["Name *","name","text"],["Email","email","email"],["Phone","phone","tel"]].map(([lbl,key,type]) => (
          <div key={key}>
            <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>{lbl}</label>
            <input type={type} value={form[key]} onChange={e => setForm({...form,[key]:e.target.value})}
              style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
          </div>
        ))}
        <div>
          <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>Level</label>
          <select value={form.level} onChange={e => setForm({...form,level:e.target.value})}
            style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }}>
            {LEVELS.map(l => <option key={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>Notes</label>
          <textarea value={form.notes} onChange={e => setForm({...form,notes:e.target.value})} rows={3}
            style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit", resize:"vertical" }} />
        </div>
        <div style={{ display:"flex", gap:10 }}>
          <button onClick={addStudent} style={{ padding:"11px 24px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:600, fontFamily:"inherit" }}>Add Student</button>
          <button onClick={() => setView("list")} style={{ padding:"11px 18px", background:"transparent", border:"0.5px solid var(--color-border-secondary)", borderRadius:10, cursor:"pointer", fontSize:14, fontFamily:"inherit", color:"var(--color-text-primary)" }}>Cancel</button>
        </div>
      </div>
    </div>
  );

  if (view === "detail" && selected) return (
    <div style={{ padding:"3rem 2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:"2rem" }}>
        <button onClick={() => { setView("list"); setSelected(null); }} style={{ padding:"6px 14px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:8, background:"transparent", cursor:"pointer", fontSize:13, fontFamily:"inherit", color:"var(--color-text-secondary)" }}>← Back</button>
        <h2 style={{ fontSize:20, fontWeight:700 }}>{selected.name}</h2>
        <button onClick={() => deleteStudent(selected.id)} style={{ marginLeft:"auto", padding:"6px 14px", border:"0.5px solid #e74c3c", borderRadius:8, background:"transparent", cursor:"pointer", fontSize:12, fontFamily:"inherit", color:"#e74c3c" }}>Delete</button>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:"1.5rem" }}>
        {[["📧 Email", selected.email||"—"], ["📱 Phone", selected.phone||"—"], ["🎯 Level", selected.level], ["📅 Joined", selected.joinDate]].map(([l,v]) => (
          <div key={l} style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)" }}>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4 }}>{l}</div>
            <div style={{ fontSize:14, fontWeight:600 }}>{v}</div>
          </div>
        ))}
      </div>
      {selected.notes && (
        <div style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)", marginBottom:"1.5rem" }}>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4 }}>📝 Notes</div>
          <div style={{ fontSize:14 }}>{selected.notes}</div>
        </div>
      )}
      <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, padding:"1.5rem", background:"var(--color-background-primary)" }}>
        <h3 style={{ fontSize:16, fontWeight:700, marginBottom:"1rem" }}>Lesson History ({selected.lessons?.length || 0})</h3>
        <div style={{ display:"flex", gap:8, marginBottom:"1rem" }}>
          <input value={lessonNote} onChange={e => setLessonNote(e.target.value)} onKeyDown={e => e.key==="Enter" && addLesson()}
            placeholder="Add lesson note…"
            style={{ flex:1, padding:"9px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
          <button onClick={addLesson} style={{ padding:"9px 16px", background:RED, color:"white", border:"none", borderRadius:9, cursor:"pointer", fontSize:13, fontFamily:"inherit" }}>Add</button>
        </div>
        {selected.lessons?.length === 0 ? (
          <div style={{ textAlign:"center", padding:"2rem", color:"var(--color-text-tertiary)", fontSize:14 }}>No lessons yet</div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:300, overflowY:"auto" }}>
            {[...selected.lessons].reverse().map((l, i) => (
              <div key={i} style={{ padding:"10px 14px", borderRadius:10, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)" }}>
                <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4 }}>{l.date}</div>
                <div style={{ fontSize:14 }}>{l.text}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:820, margin:"0 auto" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"2rem", flexWrap:"wrap", gap:12 }}>
        <h2 style={{ fontSize:22, fontWeight:700 }}>👥 Students <span style={{ fontSize:14, color:"var(--color-text-tertiary)", fontWeight:400 }}>({students.length})</span></h2>
        <button onClick={() => setView("add")} style={{ padding:"9px 20px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:600, fontFamily:"inherit" }}>+ Add Student</button>
      </div>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search students…"
        style={{ width:"100%", padding:"10px 14px", borderRadius:10, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit", marginBottom:"1.5rem" }} />
      {filtered.length === 0 ? (
        <div style={{ textAlign:"center", padding:"4rem 2rem", color:"var(--color-text-secondary)", border:"0.5px dashed var(--color-border-tertiary)", borderRadius:16 }}>
          {students.length === 0 ? "No students yet. Add your first student!" : "No students found."}
        </div>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:12 }}>
          {filtered.map(s => (
            <div key={s.id} onClick={() => { setSelected(s); setView("detail"); }}
              style={{ padding:"1.25rem", border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, background:"var(--color-background-primary)", cursor:"pointer" }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
                <div style={{ width:40, height:40, borderRadius:"50%", background:levelColor(s.level), display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:700, fontSize:16, flexShrink:0 }}>
                  {s.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight:600, fontSize:15 }}>{s.name}</div>
                  <div style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>{s.email || s.phone || "No contact"}</div>
                </div>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ fontSize:11, padding:"3px 10px", borderRadius:20, background:levelColor(s.level)+"20", color:levelColor(s.level), fontWeight:600 }}>{s.level}</span>
                <span style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>{s.lessons?.length || 0} lessons</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Reservation ───────────────────────────────────────────────────────────────
const HOURS = ["09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00","20:00"];
const LESSON_TYPES = ["Trial Lesson", "Regular Lesson", "Package Lesson", "Group Lesson"];
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function ReservationSection() {
  const [bookings, setBookings] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ student:"", type:"Regular Lesson", duration:"60", notes:"" });
  const [month, setMonth] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());
  const [view, setView] = useState("calendar"); // calendar | bookings

  useEffect(() => { gs("bookings").then(b => setBookings(b || [])); }, []);

  const saveBookings = async (updated) => { setBookings(updated); await ss("bookings", updated); };

  const addBooking = async () => {
    if (!form.student.trim() || !selectedDate || !selectedTime) return;
    const b = {
      id: Date.now(),
      date: selectedDate,
      time: selectedTime,
      student: form.student,
      type: form.type,
      duration: form.duration,
      notes: form.notes,
      status: "upcoming"
    };
    await saveBookings([...bookings, b]);
    setShowForm(false); setSelectedTime(null);
    setForm({ student:"", type:"Regular Lesson", duration:"60", notes:"" });
  };

  const cancelBooking = async (id) => {
    if (!confirm("Cancel this booking?")) return;
    await saveBookings(bookings.map(b => b.id === id ? { ...b, status:"cancelled" } : b));
  };

  const today = new Date();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const getBookingsForDate = (day) => {
    const dateStr = `${year}-${String(month+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    return bookings.filter(b => b.date === dateStr && b.status !== "cancelled");
  };

  const getBookedTimes = (day) => {
    return getBookingsForDate(day).map(b => b.time);
  };

  const formatDate = (dateStr) => {
    const [y,m,d] = dateStr.split("-");
    return `${d} ${MONTHS[parseInt(m)-1]} ${y}`;
  };

  const upcomingBookings = bookings
    .filter(b => b.status !== "cancelled")
    .filter(b => new Date(b.date + " " + b.time) >= new Date())
    .sort((a,b) => new Date(a.date+" "+a.time) - new Date(b.date+" "+b.time));

  const pastBookings = bookings
    .filter(b => b.status !== "cancelled")
    .filter(b => new Date(b.date + " " + b.time) < new Date())
    .sort((a,b) => new Date(b.date+" "+b.time) - new Date(a.date+" "+a.time));

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"2rem", flexWrap:"wrap", gap:12 }}>
        <h2 style={{ fontSize:22, fontWeight:700 }}>📅 Reservations</h2>
        <div style={{ display:"flex", gap:8 }}>
          {["calendar","bookings"].map(v => (
            <button key={v} onClick={() => setView(v)} style={{ padding:"7px 16px", borderRadius:8, border:"0.5px solid var(--color-border-tertiary)", background:view===v?RED:"transparent", color:view===v?"white":"var(--color-text-secondary)", cursor:"pointer", fontSize:13, fontFamily:"inherit" }}>
              {v === "calendar" ? "📆 Calendar" : `📋 All Bookings (${bookings.filter(b=>b.status!=="cancelled").length})`}
            </button>
          ))}
        </div>
      </div>

      {/* Upcoming banner */}
      {upcomingBookings.length > 0 && (
        <div style={{ border:`0.5px solid ${RED}33`, borderRadius:12, padding:"1rem 1.5rem", background:`${RED}08`, marginBottom:"1.5rem", display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
          <div style={{ fontSize:11, color:RED, fontWeight:700, textTransform:"uppercase", letterSpacing:1 }}>Next Lesson</div>
          <div style={{ flex:1, fontWeight:600 }}>{upcomingBookings[0].student}</div>
          <div style={{ fontSize:14, color:"var(--color-text-secondary)" }}>{formatDate(upcomingBookings[0].date)} · {upcomingBookings[0].time}</div>
          <div style={{ fontSize:12, padding:"3px 10px", borderRadius:20, background:`${RED}20`, color:RED }}>{upcomingBookings[0].type}</div>
        </div>
      )}

      {view === "calendar" ? (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 340px", gap:20, alignItems:"start" }}>
          {/* Calendar */}
          <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, background:"var(--color-background-primary)", overflow:"hidden" }}>
            <div style={{ padding:"1rem 1.5rem", borderBottom:"0.5px solid var(--color-border-tertiary)", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <button onClick={() => { if(month===0){setMonth(11);setYear(y=>y-1);}else setMonth(m=>m-1); }} style={{ padding:"5px 12px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:8, background:"transparent", cursor:"pointer", fontFamily:"inherit", fontSize:14 }}>‹</button>
              <div style={{ fontWeight:700, fontSize:16 }}>{MONTHS[month]} {year}</div>
              <button onClick={() => { if(month===11){setMonth(0);setYear(y=>y+1);}else setMonth(m=>m+1); }} style={{ padding:"5px 12px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:8, background:"transparent", cursor:"pointer", fontFamily:"inherit", fontSize:14 }}>›</button>
            </div>
            <div style={{ padding:"1rem" }}>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:4, marginBottom:8 }}>
                {DAYS.map(d => <div key={d} style={{ textAlign:"center", fontSize:11, color:"var(--color-text-tertiary)", fontWeight:600, padding:"4px" }}>{d}</div>)}
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:4 }}>
                {Array(firstDay).fill(null).map((_, i) => <div key={"e"+i} />)}
                {Array(daysInMonth).fill(null).map((_, i) => {
                  const day = i + 1;
                  const dateStr = `${year}-${String(month+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
                  const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
                  const isSelected = selectedDate === dateStr;
                  const dayBookings = getBookingsForDate(day);
                  const isPast = new Date(dateStr) < new Date(today.toDateString());
                  return (
                    <div key={day} onClick={() => { if(!isPast){setSelectedDate(dateStr);setSelectedTime(null);setShowForm(false);} }}
                      style={{ aspectRatio:"1", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", borderRadius:10, cursor:isPast?"default":"pointer", background:isSelected?RED:isToday?"var(--color-background-secondary)":"transparent", color:isSelected?"white":isPast?"var(--color-text-tertiary)":"var(--color-text-primary)", fontWeight:isToday?700:400, fontSize:14, position:"relative", border:isToday&&!isSelected?"0.5px solid var(--color-border-secondary)":"none" }}>
                      {day}
                      {dayBookings.length > 0 && (
                        <div style={{ width:5, height:5, borderRadius:"50%", background:isSelected?"white":RED, position:"absolute", bottom:4 }} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Time slots */}
          <div>
            {selectedDate ? (
              <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, background:"var(--color-background-primary)", overflow:"hidden" }}>
                <div style={{ padding:"1rem 1.25rem", borderBottom:"0.5px solid var(--color-border-tertiary)", fontWeight:600, fontSize:14 }}>
                  {formatDate(selectedDate)}
                </div>
                <div style={{ padding:"1rem", display:"flex", flexDirection:"column", gap:8 }}>
                  {HOURS.map(hour => {
                    const booked = getBookedTimes(parseInt(selectedDate.split("-")[2])).includes(hour);
                    const isSelected = selectedTime === hour;
                    return (
                      <button key={hour} onClick={() => { if(!booked){setSelectedTime(hour);setShowForm(true);} }}
                        disabled={booked}
                        style={{ padding:"10px 14px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:10, background:isSelected?RED:booked?"var(--color-background-secondary)":"var(--color-background-primary)", color:isSelected?"white":booked?"var(--color-text-tertiary)":"var(--color-text-primary)", cursor:booked?"not-allowed":"pointer", fontSize:14, fontFamily:"inherit", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                        <span>{hour}</span>
                        {booked && <span style={{ fontSize:12 }}>Booked</span>}
                        {isSelected && <span style={{ fontSize:12 }}>Selected ✓</span>}
                      </button>
                    );
                  })}
                </div>

                {showForm && selectedTime && (
                  <div style={{ padding:"1rem 1.25rem", borderTop:"0.5px solid var(--color-border-tertiary)", display:"flex", flexDirection:"column", gap:10 }}>
                    <div style={{ fontWeight:600, fontSize:14, color:RED }}>{selectedTime} — New Booking</div>
                    <input value={form.student} onChange={e => setForm({...form,student:e.target.value})} placeholder="Student name *"
                      style={{ padding:"9px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
                    <select value={form.type} onChange={e => setForm({...form,type:e.target.value})}
                      style={{ padding:"9px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }}>
                      {LESSON_TYPES.map(t => <option key={t}>{t}</option>)}
                    </select>
                    <select value={form.duration} onChange={e => setForm({...form,duration:e.target.value})}
                      style={{ padding:"9px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }}>
                      {["30","45","60","90"].map(d => <option key={d} value={d}>{d} minutes</option>)}
                    </select>
                    <textarea value={form.notes} onChange={e => setForm({...form,notes:e.target.value})} placeholder="Notes (optional)" rows={2}
                      style={{ padding:"9px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit", resize:"vertical" }} />
                    <button onClick={addBooking} style={{ padding:"10px", background:RED, color:"white", border:"none", borderRadius:9, cursor:"pointer", fontSize:14, fontWeight:600, fontFamily:"inherit" }}>✓ Confirm Booking</button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ padding:"3rem", textAlign:"center", color:"var(--color-text-tertiary)", border:"0.5px dashed var(--color-border-tertiary)", borderRadius:16 }}>
                Select a date to see available time slots
              </div>
            )}
          </div>
        </div>
      ) : (
        <div>
          {upcomingBookings.length > 0 && (
            <>
              <h3 style={{ fontSize:16, fontWeight:700, marginBottom:"1rem" }}>Upcoming ({upcomingBookings.length})</h3>
              <div style={{ display:"flex", flexDirection:"column", gap:10, marginBottom:"2rem" }}>
                {upcomingBookings.map(b => (
                  <div key={b.id} style={{ padding:"1rem 1.25rem", border:"0.5px solid var(--color-border-tertiary)", borderRadius:12, background:"var(--color-background-primary)", display:"flex", alignItems:"center", gap:14, flexWrap:"wrap" }}>
                    <div style={{ width:40, height:40, borderRadius:"50%", background:RED, display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:700, fontSize:16, flexShrink:0 }}>{b.student.charAt(0).toUpperCase()}</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:600, fontSize:15 }}>{b.student}</div>
                      <div style={{ fontSize:13, color:"var(--color-text-secondary)" }}>{formatDate(b.date)} · {b.time} · {b.duration} min</div>
                    </div>
                    <span style={{ fontSize:12, padding:"4px 12px", borderRadius:20, background:`${RED}15`, color:RED, fontWeight:600 }}>{b.type}</span>
                    <button onClick={() => cancelBooking(b.id)} style={{ padding:"5px 12px", border:"0.5px solid #e74c3c", borderRadius:8, background:"transparent", cursor:"pointer", fontSize:12, fontFamily:"inherit", color:"#e74c3c" }}>Cancel</button>
                  </div>
                ))}
              </div>
            </>
          )}
          {pastBookings.length > 0 && (
            <>
              <h3 style={{ fontSize:16, fontWeight:700, marginBottom:"1rem", color:"var(--color-text-secondary)" }}>Past Lessons ({pastBookings.length})</h3>
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {pastBookings.map(b => (
                  <div key={b.id} style={{ padding:"1rem 1.25rem", border:"0.5px solid var(--color-border-tertiary)", borderRadius:12, background:"var(--color-background-secondary)", display:"flex", alignItems:"center", gap:14, flexWrap:"wrap", opacity:0.7 }}>
                    <div style={{ width:36, height:36, borderRadius:"50%", background:"var(--color-background-tertiary)", border:"0.5px solid var(--color-border-tertiary)", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--color-text-secondary)", fontWeight:700, fontSize:14, flexShrink:0 }}>{b.student.charAt(0).toUpperCase()}</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:600, fontSize:14 }}>{b.student}</div>
                      <div style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>{formatDate(b.date)} · {b.time} · {b.duration} min</div>
                    </div>
                    <span style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{b.type}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {bookings.filter(b=>b.status!=="cancelled").length === 0 && (
            <div style={{ textAlign:"center", padding:"4rem", color:"var(--color-text-tertiary)", border:"0.5px dashed var(--color-border-tertiary)", borderRadius:16 }}>No bookings yet. Use the calendar to schedule lessons!</div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Certificate ───────────────────────────────────────────────────────────────
function CertificateSection() {
  const [form, setForm] = useState({ studentName:"", course:"Turkish Language Course - Level A1", teacher:"", date: new Date().toLocaleDateString("en-GB", {day:"numeric",month:"long",year:"numeric"}) });
  const [generated, setGenerated] = useState(false);

  const printCertificate = () => {
    const win = window.open("", "_blank");
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Certificate - ${form.studentName}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Lato:wght@300;400;700&display=swap');
          * { margin:0; padding:0; box-sizing:border-box; }
          body { width:297mm; height:210mm; display:flex; align-items:center; justify-content:center; background:white; }
          .cert { width:280mm; height:195mm; border:3px solid #C0392B; position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:30mm 25mm; text-align:center; }
          .cert::before { content:""; position:absolute; inset:6px; border:1px solid #C0392B; opacity:0.4; pointer-events:none; }
          .corner { position:absolute; width:50px; height:50px; border-color:#C0392B; border-style:solid; opacity:0.6; }
          .tl { top:12px; left:12px; border-width:3px 0 0 3px; }
          .tr { top:12px; right:12px; border-width:3px 3px 0 0; }
          .bl { bottom:12px; left:12px; border-width:0 0 3px 3px; }
          .br { bottom:12px; right:12px; border-width:0 3px 3px 0; }
          .flag { font-size:40px; margin-bottom:8px; }
          .brand { font-family:'Lato',sans-serif; font-size:13px; letter-spacing:4px; text-transform:uppercase; color:#C0392B; font-weight:700; margin-bottom:20px; }
          .cert-of { font-family:'Lato',sans-serif; font-size:11px; letter-spacing:5px; text-transform:uppercase; color:#888; margin-bottom:6px; }
          .completion { font-family:'Playfair Display',serif; font-size:32px; color:#1a1a1a; font-weight:700; margin-bottom:22px; }
          .presented { font-family:'Lato',sans-serif; font-size:12px; color:#888; letter-spacing:2px; text-transform:uppercase; margin-bottom:10px; }
          .student { font-family:'Playfair Display',serif; font-size:42px; color:#C0392B; font-style:italic; margin-bottom:20px; border-bottom:1px solid #C0392B33; padding-bottom:12px; }
          .desc { font-family:'Lato',sans-serif; font-size:14px; color:#555; line-height:1.7; max-width:380px; margin-bottom:28px; }
          .footer { display:flex; justify-content:space-between; width:100%; align-items:flex-end; }
          .sig-block { text-align:center; }
          .sig-line { width:160px; border-top:1px solid #333; margin-bottom:6px; }
          .sig-name { font-family:'Playfair Display',serif; font-size:13px; font-weight:700; }
          .sig-title { font-family:'Lato',sans-serif; font-size:10px; color:#888; letter-spacing:1px; text-transform:uppercase; }
          .date-block { text-align:center; }
          .date-val { font-family:'Playfair Display',serif; font-size:13px; font-weight:700; }
          .date-lbl { font-family:'Lato',sans-serif; font-size:10px; color:#888; letter-spacing:1px; text-transform:uppercase; }
          @media print { body { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
        </style>
      </head>
      <body>
        <div class="cert">
          <div class="corner tl"></div><div class="corner tr"></div>
          <div class="corner bl"></div><div class="corner br"></div>
          <div class="flag">🇹🇷</div>
          <div class="brand">TürkçeAI</div>
          <div class="cert-of">Certificate</div>
          <div class="completion">of Completion</div>
          <div class="presented">This certificate is proudly presented to</div>
          <div class="student">${form.studentName}</div>
          <div class="desc">for successfully completing the<br><strong>${form.course}</strong><br>with dedication and excellence.</div>
          <div class="footer">
            <div class="sig-block">
              <div class="sig-line"></div>
              <div class="sig-name">${form.teacher || "Teacher"}</div>
              <div class="sig-title">Turkish Language Instructor</div>
            </div>
            <div class="date-block">
              <div class="date-val">${form.date}</div>
              <div class="date-lbl">Date of Completion</div>
            </div>
          </div>
        </div>
        <script>window.onload=()=>{window.print();}</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const COURSES = [
    "Turkish Language Course - Level A1",
    "Turkish Language Course - Level A2",
    "Turkish Language Course - Level B1",
    "Turkish Language Course - Level B2",
    "Conversational Turkish - Beginner",
    "Conversational Turkish - Intermediate",
    "Turkish for Travel",
    "Business Turkish",
    "Turkish Culture & Language",
  ];

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:22, fontWeight:700, marginBottom:8 }}>🏆 Certificate Generator</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14 }}>Create a professional completion certificate for your students</p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        {/* Form */}
        <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, padding:"1.75rem", background:"var(--color-background-primary)", display:"flex", flexDirection:"column", gap:14 }}>
          <h3 style={{ fontSize:16, fontWeight:700, marginBottom:4 }}>Certificate Details</h3>
          <div>
            <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>Student Name *</label>
            <input value={form.studentName} onChange={e => setForm({...form, studentName:e.target.value})}
              placeholder="e.g. Ahmed Al-Rashid"
              style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
          </div>
          <div>
            <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>Course</label>
            <select value={form.course} onChange={e => setForm({...form, course:e.target.value})}
              style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }}>
              {COURSES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>Teacher Name</label>
            <input value={form.teacher} onChange={e => setForm({...form, teacher:e.target.value})}
              placeholder="Your name"
              style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
          </div>
          <div>
            <label style={{ fontSize:12, color:"var(--color-text-tertiary)", display:"block", marginBottom:6 }}>Date</label>
            <input value={form.date} onChange={e => setForm({...form, date:e.target.value})}
              style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
          </div>
          <button onClick={printCertificate} disabled={!form.studentName.trim()}
            style={{ padding:"12px", background:form.studentName.trim()?RED:"var(--color-background-secondary)", color:form.studentName.trim()?"white":"var(--color-text-tertiary)", border:"none", borderRadius:10, cursor:form.studentName.trim()?"pointer":"not-allowed", fontSize:14, fontWeight:600, fontFamily:"inherit" }}>
            📄 Generate & Download PDF
          </button>
        </div>

        {/* Preview */}
        <div style={{ border:`2px solid ${RED}`, borderRadius:16, padding:"1.5rem", background:"white", textAlign:"center", position:"relative", minHeight:300, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center" }}>
          <div style={{ position:"absolute", inset:6, border:`0.5px solid ${RED}44`, borderRadius:10, pointerEvents:"none" }} />
          <div style={{ fontSize:28, marginBottom:4 }}>🇹🇷</div>
          <div style={{ fontSize:9, letterSpacing:3, color:RED, fontWeight:700, textTransform:"uppercase", marginBottom:12 }}>TürkçeAI</div>
          <div style={{ fontSize:8, letterSpacing:2, color:"#888", textTransform:"uppercase", marginBottom:4 }}>Certificate of Completion</div>
          <div style={{ fontSize:10, color:"#888", marginBottom:6 }}>This certificate is presented to</div>
          <div style={{ fontSize:20, color:RED, fontStyle:"italic", fontWeight:700, marginBottom:10, borderBottom:`1px solid ${RED}33`, paddingBottom:8, maxWidth:"100%" }}>
            {form.studentName || "Student Name"}
          </div>
          <div style={{ fontSize:9, color:"#555", lineHeight:1.6, marginBottom:16, maxWidth:180 }}>
            for successfully completing<br/>
            <strong>{form.course.length > 35 ? form.course.substring(0,35)+"…" : form.course}</strong>
          </div>
          <div style={{ display:"flex", justifyContent:"space-between", width:"100%", fontSize:8, color:"#888" }}>
            <div style={{ textAlign:"center" }}>
              <div style={{ borderTop:"1px solid #333", width:80, marginBottom:3 }} />
              <div style={{ fontWeight:700, color:"#1a1a1a" }}>{form.teacher || "Teacher"}</div>
              <div>Instructor</div>
            </div>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontWeight:700, color:"#1a1a1a", fontSize:9 }}>{form.date}</div>
              <div>Date</div>
            </div>
          </div>
          <div style={{ position:"absolute", top:10, left:10, width:16, height:16, borderTop:`2px solid ${RED}`, borderLeft:`2px solid ${RED}`, opacity:0.5 }} />
          <div style={{ position:"absolute", top:10, right:10, width:16, height:16, borderTop:`2px solid ${RED}`, borderRight:`2px solid ${RED}`, opacity:0.5 }} />
          <div style={{ position:"absolute", bottom:10, left:10, width:16, height:16, borderBottom:`2px solid ${RED}`, borderLeft:`2px solid ${RED}`, opacity:0.5 }} />
          <div style={{ position:"absolute", bottom:10, right:10, width:16, height:16, borderBottom:`2px solid ${RED}`, borderRight:`2px solid ${RED}`, opacity:0.5 }} />
        </div>
      </div>
    </div>
  );
}

// ── Word Game ─────────────────────────────────────────────────────────────────
const GAME_WORDS = [
  {tr:"Merhaba",en:"Hello",ar:"مرحبا",ru:"Привет",os:"مرحبا"},
  {tr:"Günaydın",en:"Good morning",ar:"صباح الخير",ru:"Доброе утро",os:"صباح الخير"},
  {tr:"Teşekkürler",en:"Thank you",ar:"شكرا",ru:"Спасибо",os:"تشكّر"},
  {tr:"Lütfen",en:"Please",ar:"من فضلك",ru:"Пожалуйста",os:"لطفاً"},
  {tr:"Evet",en:"Yes",ar:"نعم",ru:"Да",os:"اوت"},
  {tr:"Hayır",en:"No",ar:"لا",ru:"Нет",os:"خیر"},
  {tr:"Su",en:"Water",ar:"ماء",ru:"Вода",os:"آب"},
  {tr:"Ekmek",en:"Bread",ar:"خبز",ru:"Хлеб",os:"اكمك"},
  {tr:"Güzel",en:"Beautiful",ar:"جميل",ru:"Красивый",os:"كوزل"},
  {tr:"Büyük",en:"Big",ar:"كبير",ru:"Большой",os:"بویوك"},
  {tr:"Küçük",en:"Small",ar:"صغير",ru:"Маленький",os:"كوچك"},
  {tr:"Aile",en:"Family",ar:"عائلة",ru:"Семья",os:"عائله"},
  {tr:"Arkadaş",en:"Friend",ar:"صديق",ru:"Друг",os:"یار"},
  {tr:"Yemek",en:"Food",ar:"طعام",ru:"Еда",os:"طعام"},
  {tr:"Şehir",en:"City",ar:"مدينة",ru:"Город",os:"شهر"},
  {tr:"Ev",en:"House",ar:"بيت",ru:"Дом",os:"خانه"},
  {tr:"Araba",en:"Car",ar:"سيارة",ru:"Машина",os:"عربه"},
  {tr:"Kitap",en:"Book",ar:"كتاب",ru:"Книга",os:"كتاب"},
  {tr:"Okul",en:"School",ar:"مدرسة",ru:"Школа",os:"مكتب"},
  {tr:"Para",en:"Money",ar:"مال",ru:"Деньги",os:"پاره"},
  {tr:"Zaman",en:"Time",ar:"وقت",ru:"Время",os:"زمان"},
  {tr:"Gün",en:"Day",ar:"يوم",ru:"День",os:"كون"},
  {tr:"Gece",en:"Night",ar:"ليل",ru:"Ночь",os:"كیجه"},
  {tr:"Sabah",en:"Morning",ar:"صباح",ru:"Утро",os:"صباح"},
  {tr:"Akşam",en:"Evening",ar:"مساء",ru:"Вечер",os:"اخشام"},
  {tr:"İyi",en:"Good",ar:"جيد",ru:"Хорошо",os:"ایی"},
  {tr:"Kötü",en:"Bad",ar:"سيء",ru:"Плохо",os:"كوتو"},
  {tr:"Hızlı",en:"Fast",ar:"سريع",ru:"Быстро",os:"سرعتلی"},
  {tr:"Yavaş",en:"Slow",ar:"بطيء",ru:"Медленно",os:"یاواش"},
  {tr:"Sıcak",en:"Hot",ar:"حار",ru:"Горячий",os:"صیجاق"},
  {tr:"Soğuk",en:"Cold",ar:"بارد",ru:"Холодный",os:"صوغوق"},
];

function WordGameSection({ lang }) {
  const targetLang = lang === "tr" ? "en" : lang; // if UI Turkish, default to English
  const [gameState, setGameState] = useState("idle"); // idle | playing | finished
  const [words, setWords] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState(null);
  const [timeLeft, setTimeLeft] = useState(10);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    gs("flashcards").then(cards => {
      if (cards) {
        // Only use flashcards if target lang is English (most flashcards are en)
        const fromCards = (lang === "en" || lang === "tr") 
          ? cards.map(c => ({ tr:c.tr, en:c.en })).filter(w => w.tr && w.en)
          : [];
        // For non-English, only use GAME_WORDS which have all translations
        const all = (lang === "ar" || lang === "ru" || lang === "os") 
          ? GAME_WORDS.filter(w => w[targetLang])
          : [...GAME_WORDS, ...fromCards];
        const unique = all.filter((w,i,arr) => arr.findIndex(x=>x.tr===w.tr)===i);
        setWords(unique);
      } else {
        const all = GAME_WORDS.filter(w => w[targetLang]);
        setWords(all);
      }
    });
  }, []);

  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

  const [questions, setQuestions] = useState([]);

  const startGame = () => {
    const validWords = words.filter(w => w[targetLang]); // only words with translation in target lang
    const pool = shuffle(validWords).slice(0, 10);
    const qs = pool.map(word => {
      const wrongs = shuffle(validWords.filter(w => w[targetLang] !== word[targetLang])).slice(0, 3).map(w => w[targetLang]);
      const opts = shuffle([word[targetLang], ...wrongs]);
      return { question: word.tr, answer: word[targetLang], options: opts };
    });
    setQuestions(qs);
    setQIdx(0); setScore(0); setSelected(null); setStreak(0); setBestStreak(0);
    setGameState("playing");
    startTimer();
  };

  const startTimer = () => {
    clearInterval(timerRef.current);
    setTimeLeft(10);
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); handleTimeout(); return 0; }
        return t - 1;
      });
    }, 1000);
  };

  const handleTimeout = () => {
    setSelected("__timeout__");
    setStreak(0);
    setTimeout(() => advance(), 1500);
  };

  const advance = () => {
    setQIdx(i => {
      const next = i + 1;
      if (next >= questions.length) { setGameState("finished"); return i; }
      setSelected(null);
      startTimer();
      return next;
    });
  };

  const answer = (opt) => {
    if (selected !== null) return;
    clearInterval(timerRef.current);
    setSelected(opt);
    const correct = opt === questions[qIdx].answer;
    if (correct) {
      setScore(s => s + 1);
      setStreak(s => { const ns = s + 1; setBestStreak(b => Math.max(b, ns)); return ns; });
    } else {
      setStreak(0);
    }
    setTimeout(() => advance(), 1200);
  };

  useEffect(() => () => clearInterval(timerRef.current), []);

  const timerColor = timeLeft <= 3 ? "#e74c3c" : timeLeft <= 6 ? "#F39C12" : "#27AE60";
  const q = questions[qIdx];

  if (gameState === "idle") return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"3rem" }}>
        <div style={{ fontSize:60, marginBottom:12 }}>⚡</div>
        <h2 style={{ fontSize:24, fontWeight:700, marginBottom:8 }}>Word Speed Game</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, lineHeight:1.7 }}>Match Turkish words to their English meaning as fast as you can! 10 seconds per question.</p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:"2rem" }}>
        {[["📚",`${words.length} words`,"in pool"],["⏱️","10 sec","per question"],["🎯","10","questions"]].map(([icon,val,lbl]) => (
          <div key={lbl} style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)", textAlign:"center" }}>
            <div style={{ fontSize:24, marginBottom:6 }}>{icon}</div>
            <div style={{ fontSize:18, fontWeight:800, color:RED }}>{val}</div>
            <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>{lbl}</div>
          </div>
        ))}
      </div>
      <div style={{ textAlign:"center" }}>
        <button onClick={startGame} style={{ padding:"14px 40px", background:RED, color:"white", border:"none", borderRadius:12, fontSize:18, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>
          ▶ Start Game
        </button>
        <p style={{ marginTop:12, fontSize:12, color:"var(--color-text-tertiary)" }}>Words from your flashcards are included!</p>
      </div>
    </div>
  );

  if (gameState === "finished") return (
    <div style={{ padding:"3rem 2rem", maxWidth:500, margin:"0 auto", textAlign:"center" }}>
      <div style={{ fontSize:60, marginBottom:12 }}>{score >= 8 ? "🏆" : score >= 5 ? "⭐" : "💪"}</div>
      <h2 style={{ fontSize:28, fontWeight:800, color:RED, marginBottom:8 }}>{score} / {questions.length}</h2>
      <p style={{ fontSize:16, color:"var(--color-text-secondary)", marginBottom:"2rem" }}>
        {score >= 8 ? "Mükemmel! You're on fire! 🔥" : score >= 5 ? "Çok iyi! Keep it up!" : "Keep practicing — you'll get there!"}
      </p>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:"2rem" }}>
        {[["🎯","Score",`${Math.round(score/questions.length*100)}%`],["🔥","Best Streak",bestStreak]].map(([icon,lbl,val]) => (
          <div key={lbl} style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)" }}>
            <div style={{ fontSize:24, marginBottom:4 }}>{icon}</div>
            <div style={{ fontSize:22, fontWeight:800, color:RED }}>{val}</div>
            <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>{lbl}</div>
          </div>
        ))}
      </div>
      <button onClick={startGame} style={{ padding:"13px 32px", background:RED, color:"white", border:"none", borderRadius:10, fontSize:16, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
        🔄 Play Again
      </button>
    </div>
  );

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:560, margin:"0 auto" }}>
      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:14, color:"var(--color-text-secondary)" }}>Question {qIdx+1}/{questions.length}</div>
        <div style={{ fontSize:14, fontWeight:700, color:RED }}>Score: {score}</div>
        {streak >= 2 && <div style={{ fontSize:13, color:"#F39C12", fontWeight:700 }}>🔥 {streak} streak!</div>}
      </div>

      {/* Timer */}
      <div style={{ marginBottom:"1.5rem" }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
          <span style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>Time</span>
          <span style={{ fontSize:14, fontWeight:700, color:timerColor }}>{timeLeft}s</span>
        </div>
        <div style={{ height:8, background:"var(--color-background-secondary)", borderRadius:4, overflow:"hidden" }}>
          <div style={{ height:"100%", width:`${timeLeft*10}%`, background:timerColor, borderRadius:4, transition:"width 1s linear" }} />
        </div>
      </div>

      {/* Question */}
      <div style={{ border:`2px solid ${RED}22`, borderRadius:20, padding:"2.5rem", textAlign:"center", marginBottom:"1.5rem", background:"var(--color-background-primary)" }}>
        <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:12, textTransform:"uppercase", letterSpacing:1 }}>{
          lang === "ar" ? "ماذا يعني؟" :
          lang === "ru" ? "Что это значит?" :
          lang === "os" ? "بو نه دیمكدر؟" :
          lang === "tr" ? "Bu ne demek?" :
          "What does this mean?"
        }</div>
        <div style={{ fontSize:42, fontWeight:800, color:RED }}>
          {selected === "__timeout__" ? <span style={{ fontSize:32, color:"#e74c3c" }}>⏱️ Time's up!</span> : q?.question}
        </div>
      </div>

      {/* Options */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
        {q?.options.map((opt, i) => {
          let bg = "var(--color-background-primary)";
          let border = "0.5px solid var(--color-border-tertiary)";
          let color = "var(--color-text-primary)";
          if (selected !== null && selected !== "__timeout__") {
            if (opt === q.answer) { bg="#27AE6015"; border="2px solid #27AE60"; color="#27AE60"; }
            else if (opt === selected) { bg="#e74c3c15"; border="2px solid #e74c3c"; color="#e74c3c"; }
          }
          return (
            <button key={i} onClick={() => answer(opt)} style={{ padding:"14px", border, borderRadius:12, background:bg, color, cursor:selected?"default":"pointer", fontSize:15, fontFamily:"inherit", fontWeight:500, transition:"all 0.15s" }}>
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Pronunciation Score ───────────────────────────────────────────────────────
function PronunciationSection({ lang }) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [target, setTarget] = useState("");

  const PRACTICE_WORDS = [
    { tr:"Merhaba", meaning:"Hello" },
    { tr:"Teşekkür ederim", meaning:"Thank you" },
    { tr:"Günaydın", meaning:"Good morning" },
    { tr:"Nasılsınız?", meaning:"How are you?" },
    { tr:"İyi günler", meaning:"Good day" },
    { tr:"Hoşça kalın", meaning:"Goodbye" },
    { tr:"Affedersiniz", meaning:"Excuse me" },
    { tr:"Anlamıyorum", meaning:"I don't understand" },
    { tr:"Türkiye'yi seviyorum", meaning:"I love Turkey" },
    { tr:"Çok güzel", meaning:"Very beautiful" },
  ];

  const startListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Voice requires Chrome browser!"); return; }
    const r = new SR();
    r.lang = "tr-TR"; r.continuous = false;
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onresult = async (e) => {
      const t = e.results[0][0].transcript;
      setTranscript(t);
      await evaluate(t);
    };
    r.onerror = () => setListening(false);
    r.start();
  };

  const evaluate = async (t) => {
    setLoading(true); setResult(null);
    try {
      const targetHint = target ? `The user was trying to say: "${target}".` : "";
      const langNote = lang === "ar" ? "Respond in Arabic." : lang === "ru" ? "Respond in Russian. Use Russian for all text fields." : lang === "tr" ? "Respond in Turkish. Use Turkish for all text fields." : lang === "os" ? "Respond in Ottoman Turkish (Osmanlıca) using Arabic script for all text fields except Turkish content. Use period-appropriate vocabulary." : "Respond in English.";
      const reply = await callAI(
        [{ role:"user", content:`Speech recognition captured: "${t}". ${targetHint} Please evaluate this Turkish pronunciation attempt.` }],
        `You are a strict but encouraging Turkish pronunciation evaluator. ${langNote}
Evaluate the given speech recognition result as a Turkish pronunciation attempt.
Respond ONLY with valid JSON, no markdown:
{
  "score": <number 1-10>,
  "grade": "<grade word in the response language>",
  "attempted": "<what they tried to say>",
  "feedback": "<2-3 sentence specific feedback in the response language>",
  "tips": ["<tip 1>", "<tip 2>", "<tip 3>"],
  "breakdown": [{"syllable":"<sy>","rating":"<good/ok/needs_work>","note":"<brief note>"}]
}`
      );
      const clean = reply.replace(/```json?|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setResult(parsed);
      setHistory(h => [{ transcript:t, target, ...parsed, time: new Date().toLocaleTimeString() }, ...h].slice(0, 10));
    } catch {
      setResult({ score:5, grade:"Error", attempted:t, feedback:"Could not evaluate. Please try again.", tips:[], breakdown:[] });
    }
    setLoading(false);
  };

  const scoreColor = (s) => s >= 8 ? "#27AE60" : s >= 5 ? "#F39C12" : "#e74c3c";
  const scoreEmoji = (s) => s >= 9 ? "🏆" : s >= 7 ? "⭐" : s >= 5 ? "👍" : s >= 3 ? "💪" : "🔄";

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:820, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:22, fontWeight:700, marginBottom:8 }}>🎙️ Pronunciation Score</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14 }}>Speak Turkish and get an AI score from 1 to 10</p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, alignItems:"start" }}>
        {/* Left: mic + practice words */}
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* Practice target */}
          <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, padding:"1.25rem", background:"var(--color-background-primary)" }}>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:10 }}>PRACTICE WORD (optional)</div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {PRACTICE_WORDS.map(w => (
                <button key={w.tr} onClick={() => setTarget(target === w.tr ? "" : w.tr)}
                  style={{ padding:"8px 12px", borderRadius:9, border:`0.5px solid ${target===w.tr?RED:"var(--color-border-tertiary)"}`, background:target===w.tr?`${RED}10`:"transparent", color:"var(--color-text-primary)", cursor:"pointer", fontSize:13, fontFamily:"inherit", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <span style={{ fontWeight:600, color:target===w.tr?RED:"var(--color-text-primary)" }}>{w.tr}</span>
                  <span style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{w.meaning}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: recorder + result */}
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* Mic button */}
          <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, padding:"2rem", background:"var(--color-background-primary)", textAlign:"center" }}>
            {target && (
              <div style={{ marginBottom:16, padding:"10px 16px", borderRadius:10, background:`${RED}10`, border:`0.5px solid ${RED}33` }}>
                <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4 }}>Say this:</div>
                <div style={{ fontSize:22, fontWeight:700, color:RED }}>{target}</div>
              </div>
            )}
            <button onClick={startListening} disabled={listening || loading}
              style={{ width:100, height:100, borderRadius:"50%", border:`3px solid ${listening?"#e74c3c":RED}`, background:listening?`#e74c3c15`:`${RED}10`, cursor:listening||loading?"not-allowed":"pointer", fontSize:36, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 16px", transition:"all 0.2s" }}>
              {listening ? "🔴" : loading ? "⏳" : "🎙️"}
            </button>
            <div style={{ fontSize:14, fontWeight:600, marginBottom:4 }}>
              {listening ? "Listening… speak now!" : loading ? "Evaluating…" : "Tap to speak Turkish"}
            </div>
            {transcript && <div style={{ fontSize:13, color:"var(--color-text-secondary)", marginTop:8, padding:"8px 12px", background:"var(--color-background-secondary)", borderRadius:8 }}>"{transcript}"</div>}
          </div>

          {/* Result */}
          {result && (
            <div style={{ border:`2px solid ${scoreColor(result.score)}22`, borderRadius:14, padding:"1.5rem", background:"var(--color-background-primary)" }}>
              <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:"1.25rem" }}>
                <div style={{ width:70, height:70, borderRadius:"50%", border:`3px solid ${scoreColor(result.score)}`, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  <div style={{ fontSize:22, fontWeight:900, color:scoreColor(result.score), lineHeight:1 }}>{result.score}</div>
                  <div style={{ fontSize:9, color:"var(--color-text-tertiary)" }}>/ 10</div>
                </div>
                <div>
                  <div style={{ fontSize:18, marginBottom:2 }}>{scoreEmoji(result.score)}</div>
                  <div style={{ fontWeight:700, fontSize:16, color:scoreColor(result.score) }}>{result.grade}</div>
                  <div style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>{result.attempted}</div>
                </div>
              </div>
              <p style={{ fontSize:14, lineHeight:1.7, color:"var(--color-text-secondary)", marginBottom:"1rem" }}>{result.feedback}</p>
              {result.tips?.length > 0 && (
                <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                  {result.tips.map((tip, i) => (
                    <div key={i} style={{ fontSize:13, padding:"7px 12px", background:"var(--color-background-secondary)", borderRadius:8, borderLeft:`3px solid ${RED}` }}>
                      💡 {tip}
                    </div>
                  ))}
                </div>
              )}
              {result.breakdown?.length > 0 && (
                <div style={{ marginTop:"1rem" }}>
                  <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:8, textTransform:"uppercase", letterSpacing:1 }}>Syllable Breakdown</div>
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                    {result.breakdown.map((b, i) => {
                      const c = b.rating==="good"?"#27AE60":b.rating==="ok"?"#F39C12":"#e74c3c";
                      return (
                        <div key={i} title={b.note} style={{ padding:"6px 12px", borderRadius:8, background:`${c}15`, border:`1px solid ${c}`, fontSize:14, fontWeight:600, color:c, cursor:"help" }}>
                          {b.syllable}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* History */}
          {history.length > 0 && (
            <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, padding:"1.25rem", background:"var(--color-background-primary)" }}>
              <div style={{ fontSize:13, fontWeight:700, marginBottom:10 }}>Recent Scores</div>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {history.slice(0,5).map((h, i) => (
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"6px 0", borderBottom: i<4?"0.5px solid var(--color-border-tertiary)":"none" }}>
                    <div style={{ width:32, height:32, borderRadius:"50%", border:`2px solid ${scoreColor(h.score)}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:800, color:scoreColor(h.score), flexShrink:0 }}>{h.score}</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:500 }}>"{h.transcript}"</div>
                      <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{h.time}</div>
                    </div>
                    <div style={{ fontSize:13, color:scoreColor(h.score), fontWeight:600 }}>{h.grade}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Story Mode ────────────────────────────────────────────────────────────────
function StorySection({ lang }) {
  const [story, setStory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedWord, setSelectedWord] = useState(null);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState([]);
  const [loadingAnswer, setLoadingAnswer] = useState(false);

  const TOPICS = [
    { label:"🛒 At the Market", prompt:"Write a short story about shopping at a Turkish market (çarşı). Include bargaining, fruits, and spices.", level:"A1" },
    { label:"☕ Turkish Café", prompt:"Write a short story about two friends meeting at a traditional Turkish café and ordering tea and coffee.", level:"A1" },
    { label:"🏙️ Istanbul Walk", prompt:"Write a short story about a tourist exploring Istanbul, visiting the Grand Bazaar and Bosphorus.", level:"A2" },
    { label:"👨‍👩‍👧 Family Dinner", prompt:"Write a short story about a Turkish family gathering for a traditional Sunday dinner.", level:"A2" },
    { label:"🎭 Ottoman History", prompt:"Write a short story set in the Ottoman Empire period, referencing historical figures and places.", level:"B1" },
    { label:"💼 Business Meeting", prompt:"Write a short story about a business meeting in modern Istanbul between Turkish and international partners.", level:"B2" },
  ];

  const generateStory = async (topic) => {
    setLoading(true); setStory(null); setSelectedWord(null); setAnswers([]);
    try {
      const langNote = lang === "ar" ? "Respond in Arabic for all text fields except Turkish content." : lang === "ru" ? "Respond in Russian for all text fields except Turkish content." : lang === "tr" ? "Respond in Turkish for all text fields except Turkish content." : lang === "os" ? "Respond in Ottoman Turkish (Osmanlıca) using Arabic script for all text fields except Turkish content." : "Respond in English for all text fields except Turkish content.";
      const raw = await callAI(
        [{ role:"user", content:topic.prompt }],
        `You are a Turkish language teacher creating a reading exercise. ${langNote}
Write a short story in Turkish (8-12 sentences). 
Then respond ONLY with valid JSON, no markdown:
{
  "title": "<story title in Turkish>",
  "level": "${topic.level}",
  "paragraphs": [
    {
      "turkish": "<paragraph in Turkish>",
      "english": "<translation in the response language>"
    }
  ],
  "vocabulary": [
    {"word": "<Turkish word>", "meaning": "<meaning in the response language>", "pronunciation": "<pronunciation guide>"}
  ],
  "comprehension": [
    {"question": "<question in the response language>", "answer": "<answer>"}
  ]
}`,
        1500
      );
      const clean = raw.replace(/```json?|```/g, "").trim();
      setStory(JSON.parse(clean));
    } catch {
      setStory(null);
    }
    setLoading(false);
  };

  const askQuestion = async () => {
    if (!question.trim() || !story) return;
    setLoadingAnswer(true);
    try {
      const storyText = story.paragraphs.map(p => p.turkish).join(" ");
      const reply = await callAI(
        [{ role:"user", content:`About this Turkish story: "${storyText}"\n\nQuestion: ${question}` }],
        "You are a Turkish language teacher. Answer questions about the story concisely, in English, helping the student understand the Turkish text. Max 100 words."
      );
      setAnswers(a => [...a, { q:question, a:reply }]);
      setQuestion("");
    } catch {}
    setLoadingAnswer(false);
  };

  const highlightVocab = (text, vocab) => {
    if (!vocab?.length) return <span>{text}</span>;
    let result = text;
    const words = vocab.map(v => v.word);
    const parts = [];
    let remaining = text;
    let key = 0;

    while (remaining.length > 0) {
      let earliest = -1, earliestWord = null;
      for (const word of words) {
        const idx = remaining.toLowerCase().indexOf(word.toLowerCase());
        if (idx !== -1 && (earliest === -1 || idx < earliest)) {
          earliest = idx; earliestWord = word;
        }
      }
      if (earliest === -1 || !earliestWord) {
        parts.push(<span key={key++}>{remaining}</span>);
        break;
      }
      if (earliest > 0) parts.push(<span key={key++}>{remaining.substring(0, earliest)}</span>);
      const vocabItem = vocab.find(v => v.word.toLowerCase() === earliestWord.toLowerCase());
      parts.push(
        <span key={key++} onClick={() => setSelectedWord(vocabItem)}
          style={{ color:RED, fontWeight:700, cursor:"pointer", borderBottom:`1px dashed ${RED}`, padding:"0 1px" }}
          title={vocabItem?.meaning}>
          {remaining.substring(earliest, earliest + earliestWord.length)}
        </span>
      );
      remaining = remaining.substring(earliest + earliestWord.length);
    }
    return <>{parts}</>;
  };

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:22, fontWeight:700, marginBottom:8 }}>📖 Turkish Story Mode</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14 }}>AI generates a Turkish story — tap highlighted words to see their meaning</p>
      </div>

      {!story && !loading && (
        <>
          <p style={{ textAlign:"center", color:"var(--color-text-tertiary)", marginBottom:"1.5rem", fontSize:13 }}>Choose a topic to generate your story:</p>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))", gap:12 }}>
            {TOPICS.map(t => (
              <button key={t.label} onClick={() => generateStory(t)}
                style={{ padding:"1.25rem", border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, background:"var(--color-background-primary)", cursor:"pointer", textAlign:"left", fontFamily:"inherit" }}>
                <div style={{ fontSize:22, marginBottom:8 }}>{t.label.split(" ")[0]}</div>
                <div style={{ fontWeight:600, fontSize:14, marginBottom:6 }}>{t.label.substring(2)}</div>
                <div style={{ fontSize:11, padding:"2px 8px", borderRadius:20, background:`${RED}15`, color:RED, fontWeight:600, display:"inline-block" }}>Level {t.level}</div>
              </button>
            ))}
          </div>
        </>
      )}

      {loading && (
        <div style={{ textAlign:"center", padding:"4rem" }}>
          <div style={{ fontSize:40, marginBottom:16 }}>✍️</div>
          <div style={{ fontSize:16, color:"var(--color-text-secondary)" }}>Writing your story…</div>
        </div>
      )}

      {story && !loading && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 300px", gap:20, alignItems:"start" }}>
          {/* Story */}
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:"1.5rem" }}>
              <button onClick={() => { setStory(null); setAnswers([]); }} style={{ padding:"6px 14px", border:"0.5px solid var(--color-border-tertiary)", borderRadius:8, background:"transparent", cursor:"pointer", fontSize:13, fontFamily:"inherit", color:"var(--color-text-secondary)" }}>← New Story</button>
              <h3 style={{ fontSize:18, fontWeight:700 }}>{story.title}</h3>
              <span style={{ fontSize:11, padding:"3px 10px", borderRadius:20, background:`${RED}15`, color:RED, fontWeight:600, marginLeft:"auto" }}>Level {story.level}</span>
            </div>

            <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, overflow:"hidden", background:"var(--color-background-primary)", marginBottom:"1.25rem" }}>
              <div style={{ padding:"0.75rem 1.25rem", borderBottom:"0.5px solid var(--color-border-tertiary)", fontSize:12, color:"var(--color-text-tertiary)" }}>
                📖 Tap <span style={{ color:RED, fontWeight:700 }}>highlighted words</span> to see their meaning
              </div>
              <div style={{ padding:"1.5rem", display:"flex", flexDirection:"column", gap:"1.25rem" }}>
                {story.paragraphs?.map((p, i) => (
                  <div key={i}>
                    <div style={{ fontSize:16, lineHeight:1.8, marginBottom:6 }}>
                      {highlightVocab(p.turkish, story.vocabulary)}
                    </div>
                    <div style={{ fontSize:13, color:"var(--color-text-secondary)", fontStyle:"italic", lineHeight:1.6, padding:"8px 12px", background:"var(--color-background-secondary)", borderRadius:8 }}>
                      {p.english}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Q&A */}
            <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, padding:"1.25rem", background:"var(--color-background-primary)" }}>
              <div style={{ fontWeight:600, fontSize:14, marginBottom:10 }}>💬 Ask about the story</div>
              <div style={{ display:"flex", gap:8, marginBottom: answers.length?"1rem":"0" }}>
                <input value={question} onChange={e => setQuestion(e.target.value)} onKeyDown={e => e.key==="Enter" && askQuestion()}
                  placeholder="e.g. What did the character buy?"
                  style={{ flex:1, padding:"9px 13px", borderRadius:9, border:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, outline:"none", fontFamily:"inherit" }} />
                <button onClick={askQuestion} disabled={loadingAnswer}
                  style={{ padding:"9px 16px", background:RED, color:"white", border:"none", borderRadius:9, cursor:loadingAnswer?"not-allowed":"pointer", fontSize:14, fontFamily:"inherit" }}>
                  {loadingAnswer?"…":"Ask"}
                </button>
              </div>
              {answers.map((a, i) => (
                <div key={i} style={{ marginBottom:10, padding:"10px 14px", borderRadius:10, background:"var(--color-background-secondary)", borderLeft:`3px solid ${RED}` }}>
                  <div style={{ fontSize:12, color:RED, fontWeight:600, marginBottom:4 }}>Q: {a.q}</div>
                  <div style={{ fontSize:14, lineHeight:1.6 }}>{a.a}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar: vocab + comprehension */}
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            {/* Selected word */}
            {selectedWord && (
              <div style={{ border:`2px solid ${RED}`, borderRadius:14, padding:"1.25rem", background:`${RED}08` }}>
                <div style={{ fontSize:24, fontWeight:800, color:RED, marginBottom:4 }}>{selectedWord.word}</div>
                <div style={{ fontSize:13, color:"var(--color-text-tertiary)", marginBottom:4 }}>({selectedWord.pronunciation})</div>
                <div style={{ fontSize:16, fontWeight:600 }}>{selectedWord.meaning}</div>
              </div>
            )}

            {/* Vocabulary list */}
            <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, padding:"1.25rem", background:"var(--color-background-primary)" }}>
              <div style={{ fontWeight:700, fontSize:14, marginBottom:10 }}>📝 Vocabulary ({story.vocabulary?.length})</div>
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {story.vocabulary?.map((v, i) => (
                  <div key={i} onClick={() => setSelectedWord(v)}
                    style={{ padding:"8px 10px", borderRadius:9, background:selectedWord?.word===v.word?`${RED}10`:"var(--color-background-secondary)", border:`0.5px solid ${selectedWord?.word===v.word?RED:"var(--color-border-tertiary)"}`, cursor:"pointer" }}>
                    <div style={{ fontWeight:600, fontSize:13, color:RED }}>{v.word}</div>
                    <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>{v.meaning}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Comprehension */}
            {story.comprehension?.length > 0 && (
              <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:14, padding:"1.25rem", background:"var(--color-background-primary)" }}>
                <div style={{ fontWeight:700, fontSize:14, marginBottom:10 }}>🎯 Comprehension</div>
                <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                  {story.comprehension.map((c, i) => (
                    <ComprehensionItem key={i} item={c} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ComprehensionItem({ item }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div style={{ padding:"10px 12px", borderRadius:10, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)" }}>
      <div style={{ fontSize:13, fontWeight:600, marginBottom:6 }}>{item.question}</div>
      {revealed ? (
        <div style={{ fontSize:12, color:"#27AE60", lineHeight:1.5 }}>✓ {item.answer}</div>
      ) : (
        <button onClick={() => setRevealed(true)} style={{ fontSize:11, color:RED, background:"transparent", border:"none", cursor:"pointer", fontFamily:"inherit", padding:0 }}>Show answer →</button>
      )}
    </div>
  );
}

// ── Pricing ───────────────────────────────────────────────────────────────────
function PricingSection({ setSection }) {
  const [billing, setBilling] = useState("monthly"); // monthly | yearly

  const FREE_FEATURES = [
    "AI chat (10 messages/day)",
    "Daily word of the day",
    "Basic flashcards (up to 20)",
    "1 dizi mode show",
    "Progress tracking",
  ];

  const PRO_FEATURES = [
    "✓ Unlimited AI chat",
    "✓ Voice pronunciation scoring",
    "✓ Unlimited flashcards + auto-save",
    "✓ All 6 dizi mode shows",
    "✓ Story mode (all levels)",
    "✓ Word speed game",
    "✓ Level test (unlimited)",
    "✓ Student management system",
    "✓ Lesson reservation calendar",
    "✓ Certificate generator",
    "✓ 4 language interface (EN/AR/RU/TR)",
    "✓ Priority support",
  ];

  const monthlyPrice = 4;
  const yearlyPrice = 32; // ~$2.67/mo, save $16

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2.5rem" }}>
        <h2 style={{ fontSize:26, fontWeight:800, marginBottom:10 }}>Simple, Honest Pricing</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginBottom:"1.5rem" }}>Start free. Upgrade when you're ready.</p>
        {/* Billing toggle */}
        <div style={{ display:"inline-flex", background:"var(--color-background-secondary)", borderRadius:10, padding:4, gap:4 }}>
          {["monthly","yearly"].map(b => (
            <button key={b} onClick={() => setBilling(b)} style={{ padding:"7px 20px", borderRadius:8, border:"none", background:billing===b?"white":"transparent", color:billing===b?"var(--color-text-primary)":"var(--color-text-secondary)", cursor:"pointer", fontSize:13, fontWeight:600, fontFamily:"inherit", boxShadow:billing===b?"0 1px 4px rgba(0,0,0,0.1)":"none" }}>
              {b === "monthly" ? "Monthly" : "Yearly"} {b==="yearly" && <span style={{ fontSize:11, color:"#27AE60", marginLeft:4 }}>-33%</span>}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, maxWidth:700, margin:"0 auto" }}>
        {/* Free */}
        <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:20, padding:"2rem", background:"var(--color-background-primary)" }}>
          <div style={{ marginBottom:"1.5rem" }}>
            <div style={{ fontSize:13, fontWeight:700, color:"var(--color-text-secondary)", textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Free</div>
            <div style={{ fontSize:42, fontWeight:800, marginBottom:4 }}>$0</div>
            <div style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>Forever free</div>
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:"2rem" }}>
            {FREE_FEATURES.map(f => (
              <div key={f} style={{ fontSize:14, color:"var(--color-text-secondary)", display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ color:"#27AE60", flexShrink:0 }}>✓</span>{f}
              </div>
            ))}
          </div>
          <button onClick={() => setSection("home")} style={{ width:"100%", padding:"12px", border:"0.5px solid var(--color-border-secondary)", borderRadius:10, background:"transparent", cursor:"pointer", fontSize:14, fontWeight:600, fontFamily:"inherit", color:"var(--color-text-primary)" }}>
            Get Started Free
          </button>
        </div>

        {/* Pro */}
        <div style={{ border:`2px solid ${RED}`, borderRadius:20, padding:"2rem", background:"var(--color-background-primary)", position:"relative" }}>
          <div style={{ position:"absolute", top:-12, left:"50%", transform:"translateX(-50%)", background:RED, color:"white", fontSize:11, fontWeight:700, padding:"4px 14px", borderRadius:20, letterSpacing:1, textTransform:"uppercase", whiteSpace:"nowrap" }}>
            Most Popular
          </div>
          <div style={{ marginBottom:"1.5rem" }}>
            <div style={{ fontSize:13, fontWeight:700, color:RED, textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Pro</div>
            <div style={{ display:"flex", alignItems:"flex-end", gap:6, marginBottom:4 }}>
              <div style={{ fontSize:42, fontWeight:800, color:RED }}>${billing==="monthly"?monthlyPrice:Math.round(yearlyPrice/12)}</div>
              <div style={{ fontSize:14, color:"var(--color-text-tertiary)", marginBottom:10 }}>/month</div>
            </div>
            <div style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>
              {billing==="yearly" ? `$${yearlyPrice}/year · save $${monthlyPrice*12-yearlyPrice}` : "Billed monthly"}
            </div>
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:"2rem" }}>
            {PRO_FEATURES.map(f => (
              <div key={f} style={{ fontSize:13, color:"var(--color-text-primary)", display:"flex", alignItems:"flex-start", gap:8 }}>
                {f}
              </div>
            ))}
          </div>
          <a href="https://buy.stripe.com/YOUR_STRIPE_LINK" target="_blank" rel="noreferrer"
            style={{ display:"block", width:"100%", padding:"13px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontSize:15, fontWeight:700, fontFamily:"inherit", textAlign:"center", textDecoration:"none" }}>
            Start Pro — ${billing==="monthly"?monthlyPrice:yearlyPrice}/{billing==="monthly"?"mo":"yr"}
          </a>
          <div style={{ textAlign:"center", fontSize:12, color:"var(--color-text-tertiary)", marginTop:10 }}>Cancel anytime · No hidden fees</div>
        </div>
      </div>

      {/* FAQ */}
      <div style={{ maxWidth:600, margin:"3rem auto 0" }}>
        <h3 style={{ fontSize:18, fontWeight:700, textAlign:"center", marginBottom:"1.5rem" }}>Common Questions</h3>
        {[
          ["Can I cancel anytime?", "Yes, cancel instantly from your account. No questions asked."],
          ["Is there a free trial for Pro?", "The free plan lets you try core features. Pro upgrade is instant."],
          ["What payment methods?", "All major credit cards via Stripe — secure and encrypted."],
          ["Can students use this?", "Yes! Share your platform link with students. Pro unlocks all teaching tools."],
        ].map(([q,a]) => (
          <FaqItem key={q} q={q} a={a} />
        ))}
      </div>
    </div>
  );
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:12, marginBottom:8, overflow:"hidden" }}>
      <button onClick={() => setOpen(o=>!o)} style={{ width:"100%", padding:"14px 16px", background:"var(--color-background-primary)", border:"none", cursor:"pointer", display:"flex", justifyContent:"space-between", alignItems:"center", fontFamily:"inherit", fontSize:14, fontWeight:600, color:"var(--color-text-primary)", textAlign:"left" }}>
        {q} <span style={{ fontSize:18, color:RED, flexShrink:0 }}>{open?"−":"+"}</span>
      </button>
      {open && <div style={{ padding:"0 16px 14px", fontSize:14, color:"var(--color-text-secondary)", lineHeight:1.7 }}>{a}</div>}
    </div>
  );
}

// ── Curriculum Map ─────────────────────────────────────────────────────────────
const CURRICULUM = [
  {
    level:"A1", title:"Beginner", color:"#27AE60", emoji:"🌱",
    desc:"Complete beginner — no Turkish needed",
    weeks:"4-6 weeks",
    units:[
      { title:"Greetings & Introductions", topics:["Merhaba, Nasılsın", "Alphabet & sounds", "Numbers 1-20", "Colors & basic nouns"] },
      { title:"Daily Life", topics:["Family members", "Days & months", "Telling time", "Simple questions: Ne? Kim? Nerede?"] },
      { title:"Food & Shopping", topics:["Ordering food", "Prices & bargaining", "Common verbs (var/yok)", "At the market"] },
      { title:"A1 Review & Test", topics:["Vocabulary review", "Simple sentences", "Level test", "Certificate"] },
    ]
  },
  {
    level:"A2", title:"Elementary", color:"#2ECC71", emoji:"🌿",
    desc:"Basic communication in everyday situations",
    weeks:"6-8 weeks",
    units:[
      { title:"Present Tense", topics:["Verb conjugation -iyor", "Daily routines", "Describing actions", "Negative sentences"] },
      { title:"Places & Directions", topics:["Istanbul geography", "Giving directions", "Public transport", "Asking for help"] },
      { title:"Past & Future", topics:["-di past tense", "Talking about yesterday", "Future plans", "Weekend activities"] },
      { title:"A2 Review & Test", topics:["Grammar summary", "Conversation practice", "Level test", "Certificate"] },
    ]
  },
  {
    level:"B1", title:"Intermediate", color:"#F39C12", emoji:"🌳",
    desc:"Handle most travel situations & simple conversations",
    weeks:"8-10 weeks",
    units:[
      { title:"Complex Sentences", topics:["Compound sentences", "Because/although/when", "Relative clauses", "Reported speech"] },
      { title:"Turkish Culture", topics:["Ottoman history basics", "Customs & traditions", "Turkish cuisine deep dive", "Holidays & celebrations"] },
      { title:"Work & Social Life", topics:["Job vocabulary", "Email & formal writing", "Social expressions", "Giving opinions"] },
      { title:"B1 Review & Test", topics:["Full grammar review", "Extended conversation", "Level test", "Certificate"] },
    ]
  },
  {
    level:"B2", title:"Upper Intermediate", color:"#E67E22", emoji:"🌲",
    desc:"Understand complex topics, express fluently",
    weeks:"10-12 weeks",
    units:[
      { title:"Advanced Grammar", topics:["Conditional sentences", "Passive voice", "Subjunctive mood", "Complex tenses"] },
      { title:"Media & Literature", topics:["Turkish news vocabulary", "Poetry & literature", "Film analysis", "Current events"] },
      { title:"Professional Turkish", topics:["Business communication", "Negotiation phrases", "Academic writing", "Presentations"] },
      { title:"B2 Review & Test", topics:["Comprehensive review", "Fluency assessment", "Level test", "Certificate"] },
    ]
  },
  {
    level:"C1", title:"Advanced", color:RED, emoji:"🏔️",
    desc:"Near-native proficiency — complex discourse",
    weeks:"12+ weeks",
    units:[
      { title:"Mastery Level", topics:["Idioms & proverbs", "Regional dialects", "Formal rhetoric", "Academic Turkish"] },
      { title:"Culture & Identity", topics:["Turkish philosophy", "Political discourse", "Art & aesthetics", "Literary analysis"] },
      { title:"Full Fluency", topics:["Simultaneous interpretation", "Translation skills", "Teaching others", "Native-like expression"] },
      { title:"C1 Final", topics:["Mastery assessment", "Portfolio review", "Final certificate", "Teacher recommendation"] },
    ]
  },
];

function CurriculumSection({ setSection }) {
  const [expanded, setExpanded] = useState(null);
  const [expandedUnit, setExpandedUnit] = useState(null);

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2.5rem" }}>
        <h2 style={{ fontSize:26, fontWeight:800, marginBottom:10 }}><T>🗺️ Müfredat Haritası</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15 }}><T>A1'den C1'e tam Türkçe öğretim yol haritası</T></p>
      </div>

      {/* Level path */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:0, marginBottom:"2.5rem", flexWrap:"wrap" }}>
        {CURRICULUM.map((c, i) => (
          <div key={c.level} style={{ display:"flex", alignItems:"center" }}>
            <div onClick={() => setExpanded(expanded===c.level?null:c.level)}
              style={{ padding:"12px 20px", borderRadius:12, background:expanded===c.level?c.color:`${c.color}20`, border:`2px solid ${c.color}`, cursor:"pointer", textAlign:"center", minWidth:90 }}>
              <div style={{ fontSize:20, marginBottom:2 }}>{c.emoji}</div>
              <div style={{ fontSize:15, fontWeight:800, color:expanded===c.level?"white":c.color }}>{c.level}</div>
              <div style={{ fontSize:11, color:expanded===c.level?"rgba(255,255,255,0.85)":c.color, fontWeight:600 }}>{c.title}</div>
            </div>
            {i < CURRICULUM.length-1 && (
              <div style={{ width:30, height:2, background:"var(--color-border-tertiary)" }} />
            )}
          </div>
        ))}
      </div>

      {/* Expanded level */}
      {expanded && (() => {
        const c = CURRICULUM.find(x => x.level === expanded);
        return (
          <div style={{ border:`2px solid ${c.color}33`, borderRadius:20, padding:"1.75rem", background:"var(--color-background-primary)", marginBottom:"1.5rem" }}>
            <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:"1.5rem", flexWrap:"wrap" }}>
              <div style={{ fontSize:40 }}>{c.emoji}</div>
              <div>
                <div style={{ fontSize:22, fontWeight:800, color:c.color }}>Level {c.level} — {c.title}</div>
                <div style={{ fontSize:14, color:"var(--color-text-secondary)", marginTop:2 }}>{c.desc}</div>
              </div>
              <div style={{ marginLeft:"auto", padding:"8px 16px", borderRadius:10, background:`${c.color}15`, border:`1px solid ${c.color}33`, textAlign:"center" }}>
                <div style={{ fontSize:18, fontWeight:800, color:c.color }}>{c.weeks}</div>
                <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>estimated</div>
              </div>
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:12 }}>
              {c.units.map((unit, i) => (
                <div key={i} onClick={() => setExpandedUnit(expandedUnit===`${c.level}-${i}`?null:`${c.level}-${i}`)}
                  style={{ padding:"1rem", borderRadius:12, border:`1px solid ${expandedUnit===`${c.level}-${i}`?c.color:"var(--color-border-tertiary)"}`, background:expandedUnit===`${c.level}-${i}`?`${c.color}08`:"var(--color-background-secondary)", cursor:"pointer" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:expandedUnit===`${c.level}-${i}`?10:0 }}>
                    <div style={{ fontWeight:700, fontSize:13, color:expandedUnit===`${c.level}-${i}`?c.color:"var(--color-text-primary)" }}>
                      Unit {i+1}: {unit.title}
                    </div>
                    <span style={{ fontSize:16, color:c.color }}>{expandedUnit===`${c.level}-${i}`?"▲":"▼"}</span>
                  </div>
                  {expandedUnit===`${c.level}-${i}` && (
                    <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                      {unit.topics.map((t, j) => (
                        <div key={j} style={{ fontSize:12, color:"var(--color-text-secondary)", display:"flex", alignItems:"center", gap:6 }}>
                          <span style={{ color:c.color, flexShrink:0, fontSize:10 }}>●</span>{t}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display:"flex", gap:10, marginTop:"1.25rem", flexWrap:"wrap" }}>
              <button onClick={() => setSection("practice")} style={{ padding:"10px 20px", background:c.color, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:600, fontFamily:"inherit" }}>
                Start {c.level} Practice →
              </button>
              <button onClick={() => setSection("certificate")} style={{ padding:"10px 18px", background:"transparent", border:`1px solid ${c.color}`, borderRadius:10, cursor:"pointer", fontSize:14, fontFamily:"inherit", color:c.color }}>
                🏆 Get {c.level} Certificate
              </button>
            </div>
          </div>
        );
      })()}

      {/* Overview table */}
      <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, overflow:"hidden", background:"var(--color-background-primary)" }}>
        <div style={{ padding:"1rem 1.5rem", borderBottom:"0.5px solid var(--color-border-tertiary)", fontWeight:700, fontSize:15 }}>📊 Genel Bakış</div>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead>
              <tr style={{ background:"var(--color-background-secondary)" }}>
                {["Level","Title","Duration","Units","Skills"].map(h => (
                  <th key={h} style={{ padding:"10px 16px", textAlign:"left", color:"var(--color-text-tertiary)", fontWeight:600, fontSize:12, textTransform:"uppercase", letterSpacing:0.5 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CURRICULUM.map((c, i) => (
                <tr key={c.level} style={{ borderTop:"0.5px solid var(--color-border-tertiary)", cursor:"pointer" }}
                  onClick={() => setExpanded(expanded===c.level?null:c.level)}>
                  <td style={{ padding:"12px 16px" }}>
                    <span style={{ fontWeight:800, color:c.color, fontSize:15 }}>{c.emoji} {c.level}</span>
                  </td>
                  <td style={{ padding:"12px 16px", fontWeight:600 }}>{c.title}</td>
                  <td style={{ padding:"12px 16px", color:"var(--color-text-secondary)" }}>{c.weeks}</td>
                  <td style={{ padding:"12px 16px", color:"var(--color-text-secondary)" }}>{c.units.length} units</td>
                  <td style={{ padding:"12px 16px", color:"var(--color-text-secondary)" }}>{c.desc.split(" ").slice(0,5).join(" ")}…</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Typing Quiz ───────────────────────────────────────────────────────────────
const TYPING_WORDS = [
  {tr:"Merhaba",en:"hello",ar:"مرحبا",ru:"привет",os:"مرحبا"},
  {tr:"Teşekkürler",en:"thank you",ar:"شكرا",ru:"спасибо",os:"تشكّر"},
  {tr:"Günaydın",en:"good morning",ar:"صباح الخير",ru:"доброе утро",os:"صباح الخير"},
  {tr:"Lütfen",en:"please",ar:"من فضلك",ru:"пожалуйста",os:"لطفاً"},
  {tr:"Evet",en:"yes",ar:"نعم",ru:"да",os:"اوت"},
  {tr:"Hayır",en:"no",ar:"لا",ru:"нет",os:"خیر"},
  {tr:"Su",en:"water",ar:"ماء",ru:"вода",os:"آب"},
  {tr:"Ekmek",en:"bread",ar:"خبز",ru:"хлеб",os:"اكمك"},
  {tr:"Güzel",en:"beautiful",ar:"جميل",ru:"красивый",os:"كوزل"},
  {tr:"Büyük",en:"big",ar:"كبير",ru:"большой",os:"بویوك"},
  {tr:"Küçük",en:"small",ar:"صغير",ru:"маленький",os:"كوچك"},
  {tr:"Aile",en:"family",ar:"عائلة",ru:"семья",os:"عائله"},
  {tr:"Arkadaş",en:"friend",ar:"صديق",ru:"друг",os:"یار"},
  {tr:"Yemek",en:"food",ar:"طعام",ru:"еда",os:"طعام"},
  {tr:"Şehir",en:"city",ar:"مدينة",ru:"город",os:"شهر"},
  {tr:"Ev",en:"house",ar:"بيت",ru:"дом",os:"خانه"},
  {tr:"Araba",en:"car",ar:"سيارة",ru:"машина",os:"عربه"},
  {tr:"Kitap",en:"book",ar:"كتاب",ru:"книга",os:"كتاب"},
  {tr:"Okul",en:"school",ar:"مدرسة",ru:"школа",os:"مكتب"},
  {tr:"Para",en:"money",ar:"مال",ru:"деньги",os:"پاره"},
  {tr:"Zaman",en:"time",ar:"وقت",ru:"время",os:"زمان"},
  {tr:"Gün",en:"day",ar:"يوم",ru:"день",os:"كون"},
  {tr:"Gece",en:"night",ar:"ليل",ru:"ночь",os:"كیجه"},
  {tr:"Sabah",en:"morning",ar:"صباح",ru:"утро",os:"صباح"},
  {tr:"İyi",en:"good",ar:"جيد",ru:"хорошо",os:"ایی"},
  {tr:"Kötü",en:"bad",ar:"سيء",ru:"плохо",os:"كوتو"},
  {tr:"Sıcak",en:"hot",ar:"حار",ru:"горячий",os:"صیجاق"},
  {tr:"Soğuk",en:"cold",ar:"بارد",ru:"холодный",os:"صوغوق"},
  {tr:"Hızlı",en:"fast",ar:"سريع",ru:"быстро",os:"سرعتلی"},
  {tr:"Yavaş",en:"slow",ar:"بطيء",ru:"медленно",os:"یاواش"},
  {tr:"Kırmızı",en:"red",ar:"أحمر",ru:"красный",os:"قزل"},
  {tr:"Mavi",en:"blue",ar:"أزرق",ru:"синий",os:"ماوی"},
  {tr:"Yeşil",en:"green",ar:"أخضر",ru:"зелёный",os:"یشیل"},
  {tr:"Sarı",en:"yellow",ar:"أصفر",ru:"жёлтый",os:"صاری"},
  {tr:"Beyaz",en:"white",ar:"أبيض",ru:"белый",os:"بیاض"},
  {tr:"Siyah",en:"black",ar:"أسود",ru:"чёрный",os:"سیاه"},
  {tr:"Bir",en:"one",ar:"واحد",ru:"один",os:"بر"},
  {tr:"İki",en:"two",ar:"اثنان",ru:"два",os:"ایكی"},
  {tr:"Üç",en:"three",ar:"ثلاثة",ru:"три",os:"اوچ"},
  {tr:"Dört",en:"four",ar:"أربعة",ru:"четыре",os:"دورت"},
  {tr:"Beş",en:"five",ar:"خمسة",ru:"пять",os:"بش"},
  {tr:"Kapı",en:"door",ar:"باب",ru:"дверь",os:"قاپو"},
  {tr:"Pencere",en:"window",ar:"نافذة",ru:"окно",os:"پنجره"},
  {tr:"Masa",en:"table",ar:"طاولة",ru:"стол",os:"مصه"},
  {tr:"Sandalye",en:"chair",ar:"كرسي",ru:"стул",os:"صندلیه"},
];

function TypingQuizSection({ lang }) {
  const [gameState, setGameState] = useState("idle"); // idle | playing | finished
  const otherLang = lang === "tr" ? "en" : lang; // if UI is Turkish, default to English
  const [direction, setDirection] = useState(`tr-${otherLang}`); // tr-X or X-tr
  const [words, setWords] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState(null); // null | "correct" | "wrong"
  const [score, setScore] = useState(0);
  const [results, setResults] = useState([]); // [{word, userAnswer, correct}]
  const inputRef = useRef(null);

  useEffect(() => {
    gs("flashcards").then(cards => {
      const fromCards = (cards || []).map(c => ({ tr:c.tr, en:c.en?.toLowerCase() })).filter(w=>w.tr&&w.en);
      const all = [...TYPING_WORDS, ...fromCards];
      const unique = all.filter((w,i,arr) => arr.findIndex(x=>x.tr===w.tr)===i);
      setWords(unique);
    });
  }, []);

  const startGame = () => {
    const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, 15);
    setWords(shuffled);
    setQIdx(0); setScore(0); setInput(""); setFeedback(null); setResults([]);
    setGameState("playing");
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const current = words[qIdx];

  const checkAnswer = () => {
    if (!current || feedback) return;
    const userAns = input.trim().toLowerCase();
    const isToTurkish = direction.endsWith("-tr");
    const sourceField = isToTurkish ? otherLang : "tr";
    const targetField = isToTurkish ? "tr" : otherLang;
    const correctAnswer = current[targetField] || "";
    const correct = correctAnswer.toLowerCase().split("/").map(s=>s.trim()).some(ans => userAns === ans);

    setFeedback(correct ? "correct" : "wrong");
    setScore(s => s + (correct ? 1 : 0));
    setResults(r => [...r, { word:current, userAnswer:input.trim(), correct }]);

    setTimeout(() => {
      setFeedback(null);
      setInput("");
      if (qIdx + 1 >= words.length) {
        setGameState("finished");
      } else {
        setQIdx(i => i + 1);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    }, 1200);
  };

  const handleKey = (e) => {
    if (e.key === "Enter") checkAnswer();
  };

  const pct = Math.round(score / words.length * 100);

  if (gameState === "idle") return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2.5rem" }}>
        <div style={{ fontSize:56, marginBottom:12 }}>⌨️</div>
        <h2 style={{ fontSize:24, fontWeight:700, marginBottom:8 }}><T>Yazma Testi</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, lineHeight:1.7 }}>
          Ekranda beliren kelimeyi klavyeyle yaz ve Enter'a bas
        </p>
      </div>

      <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, padding:"1.75rem", background:"var(--color-background-primary)", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:13, fontWeight:600, marginBottom:12, color:"var(--color-text-secondary)" }}><T>Yön seç:</T></div>
        <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
          {(() => {
            const langNames = { en:"İngilizce 🇺🇸", ar:"Arapça 🇸🇦", ru:"Rusça 🇷🇺", os:"Osmanlıca 🪶" };
            const flag = lang==="tr"?"🇹🇷":"";
            return [
              [`tr-${otherLang}`, `Türkçe 🇹🇷 → ${langNames[otherLang]||"?"}`],
              [`${otherLang}-tr`, `${langNames[otherLang]||"?"} → Türkçe 🇹🇷`],
            ];
          })().map(([val,lbl]) => (
            <button key={val} onClick={() => setDirection(val)} style={{ flex:1, minWidth:140, padding:"12px", border:`2px solid ${direction===val?RED:"var(--color-border-tertiary)"}`, borderRadius:10, background:direction===val?`${RED}10`:"transparent", cursor:"pointer", fontSize:13, fontWeight:600, fontFamily:"inherit", color:direction===val?RED:"var(--color-text-secondary)" }}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:"2rem" }}>
        {[["⌨️","Klavyeyle yaz","Fare yok!"],["✅","Enter'a bas","Cevabı onayla"],["📝","15 soru","Hızlı tur"]].map(([icon,title,sub]) => (
          <div key={title} style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)", textAlign:"center" }}>
            <div style={{ fontSize:24, marginBottom:6 }}>{icon}</div>
            <div style={{ fontSize:13, fontWeight:700 }}>{title}</div>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{sub}</div>
          </div>
        ))}
      </div>

      <button onClick={startGame} style={{ width:"100%", padding:"15px", background:RED, color:"white", border:"none", borderRadius:12, fontSize:18, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>
        ▶ Testi Başlat
      </button>
    </div>
  );

  if (gameState === "finished") return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <div style={{ fontSize:56, marginBottom:12 }}>{pct>=80?"🏆":pct>=50?"⭐":"💪"}</div>
        <h2 style={{ fontSize:28, fontWeight:800, color:RED }}>{score} / {results.length}</h2>
        <p style={{ fontSize:16, color:"var(--color-text-secondary)", marginBottom:"0.5rem" }}>
          {pct>=80?"Mükemmel! Harika performans!":pct>=50?"İyi iş! Devam et!":"Pratik yapmaya devam et!"}
        </p>
        <p style={{ fontSize:14, color:"var(--color-text-tertiary)" }}>Başarı oranı: %{pct}</p>
      </div>

      <div style={{ border:"0.5px solid var(--color-border-tertiary)", borderRadius:16, overflow:"hidden", background:"var(--color-background-primary)", marginBottom:"1.5rem" }}>
        <div style={{ padding:"1rem 1.25rem", borderBottom:"0.5px solid var(--color-border-tertiary)", fontWeight:700, fontSize:14 }}>
          📋 Sonuçlar
        </div>
        <div style={{ maxHeight:350, overflowY:"auto" }}>
          {results.map((r, i) => (
            <div key={i} style={{ padding:"10px 1.25rem", borderBottom:"0.5px solid var(--color-border-tertiary)", display:"flex", alignItems:"center", gap:12 }}>
              <span style={{ fontSize:16, flexShrink:0 }}>{r.correct?"✅":"❌"}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600, fontSize:14 }}>
                  {(() => {
                    const isToTurkish = direction.endsWith("-tr");
                    const srcF = isToTurkish ? otherLang : "tr";
                    return r.word[srcF];
                  })()} → <span style={{ color:r.correct?"#27AE60":RED }}>{r.userAnswer||"(boş)"}</span>
                </div>
                {!r.correct && (
                  <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:2 }}>
                    Doğrusu: <strong style={{ color:"#27AE60" }}>{(() => {
                      const isToTurkish = direction.endsWith("-tr");
                      const tgtF = isToTurkish ? "tr" : otherLang;
                      return r.word[tgtF];
                    })()}</strong>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display:"flex", gap:10 }}>
        <button onClick={startGame} style={{ flex:1, padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, fontSize:15, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
          🔄 Tekrar Dene
        </button>
        <button onClick={() => setGameState("idle")} style={{ padding:"12px 20px", background:"transparent", border:"0.5px solid var(--color-border-secondary)", borderRadius:10, cursor:"pointer", fontSize:14, fontFamily:"inherit", color:"var(--color-text-primary)" }}>
          Ayarlar
        </button>
      </div>
    </div>
  );

  // Playing
  const bgColor = feedback === "correct" ? "#27AE6015" : feedback === "wrong" ? "#e74c3c15" : "var(--color-background-primary)";
  const borderColor = feedback === "correct" ? "#27AE60" : feedback === "wrong" ? "#e74c3c" : "var(--color-border-tertiary)";

  return (
    <div style={{ padding:"3rem 2rem", maxWidth:560, margin:"0 auto" }}>
      {/* Progress */}
      <div style={{ marginBottom:"1.5rem" }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
          <span style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>{qIdx+1} / {words.length}</span>
          <span style={{ fontSize:13, fontWeight:700, color:RED }}>Skor: {score}</span>
        </div>
        <div style={{ height:6, background:"var(--color-background-secondary)", borderRadius:3, overflow:"hidden" }}>
          <div style={{ height:"100%", width:`${(qIdx/words.length)*100}%`, background:RED, borderRadius:3, transition:"width 0.3s" }} />
        </div>
      </div>

      {/* Question card */}
      <div style={{ border:`2px solid ${borderColor}`, borderRadius:24, padding:"3rem 2rem", textAlign:"center", background:bgColor, transition:"all 0.2s", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:16, textTransform:"uppercase", letterSpacing:1 }}>
          {(() => {
            const names = { tr:"Türkçe", en:"İngilizce", ar:"Arapça", ru:"Rusça", os:"Osmanlıca" };
            const [from, to] = direction.split("-");
            return `${names[from]} → ${names[to]}`;
          })()}
        </div>
        <div style={{ fontSize:48, fontWeight:900, color:RED, marginBottom:8 }}>
          {(() => {
            const isToTurkish = direction.endsWith("-tr");
            const sourceField = isToTurkish ? otherLang : "tr";
            return current?.[sourceField] || "";
          })()}
        </div>
        {feedback && (
          <div style={{ fontSize:22, marginTop:8 }}>
            {(() => {
              const isToTurkish = direction.endsWith("-tr");
              const targetField = isToTurkish ? "tr" : otherLang;
              return feedback==="correct" ? "✅ Doğru!" : `❌ Doğrusu: ${current?.[targetField] || ""}`;
            })()}
          </div>
        )}
      </div>

      {/* Input */}
      <div style={{ position:"relative" }}>
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={!!feedback}
          placeholder={(() => {
            const names = { en:"İngilizce", ar:"Arapça", ru:"Rusça", os:"Osmanlıca", tr:"Türkçe" };
            const targetField = direction.endsWith("-tr") ? "tr" : otherLang;
            return `${names[targetField]} karşılığını yaz…`;
          })()}
          style={{ width:"100%", padding:"16px 60px 16px 20px", borderRadius:14, border:`2px solid ${feedback?"var(--color-border-tertiary)":RED}`, background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:18, outline:"none", fontFamily:"inherit", transition:"all 0.2s" }}
        />
        <button onClick={checkAnswer} disabled={!!feedback || !input.trim()}
          style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", padding:"8px 14px", background:input.trim()&&!feedback?RED:"var(--color-background-secondary)", color:input.trim()&&!feedback?"white":"var(--color-text-tertiary)", border:"none", borderRadius:9, cursor:input.trim()&&!feedback?"pointer":"not-allowed", fontSize:13, fontWeight:700, fontFamily:"inherit" }}>
          ↵
        </button>
      </div>
      <div style={{ textAlign:"center", marginTop:10, fontSize:12, color:"var(--color-text-tertiary)" }}>
        Enter'a bas veya ↵ butonuna tıkla
      </div>
    </div>
  );
}

// ── About Section ─────────────────────────────────────────────────────────────
function TurkishFlag() {
  return (
    <div style={{ position:"relative", width:300, height:200, flexShrink:0 }}>
      {/* Flag pole */}
      <div style={{ position:"absolute", left:0, top:-15, width:5, height:230, background:"linear-gradient(to right,#666,#999,#666)", borderRadius:2, boxShadow:"2px 0 4px rgba(0,0,0,0.4)" }} />
      <div style={{ position:"absolute", left:0, top:-22, width:9, height:9, borderRadius:"50%", background:"#888", boxShadow:"0 0 3px rgba(0,0,0,0.5)" }} />
      {/* Flag */}
      <svg width="290" height="193" viewBox="0 0 300 200" style={{ position:"absolute", left:5, boxShadow:"0 4px 16px rgba(0,0,0,0.4)" }}>
        {/* Red background - Turkish flag ratio is 3:2 */}
        <rect width="300" height="200" fill="#E30A17" />
        {/* Crescent - outer white circle */}
        <circle cx="120" cy="100" r="50" fill="#FFFFFF" />
        {/* Crescent - inner red circle (slightly offset right to create crescent) */}
        <circle cx="137" cy="100" r="40" fill="#E30A17" />
        {/* 5-pointed star, properly proportioned */}
        <polygon
          points="207,75 213,93 232,93 217,104 223,122 207,111 191,122 197,104 182,93 201,93"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
}

function AboutSection() {
  return (
    <div style={{ padding:"3rem 2rem", maxWidth:900, margin:"0 auto" }}>
      {/* Hero */}
      <div style={{ textAlign:"center", marginBottom:"3rem" }}>
        <h2 style={{ fontSize:28, fontWeight:800, marginBottom:8 }}><T>🇹🇷 Hakkında</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15 }}><T>TürkçeAI — Türkçeyi dünyaya taşıyan platform</T></p>
      </div>

      {/* Flag + Quote */}
      <div style={{ border:"1px solid #1f1f1f", borderRadius:20, padding:"2.5rem", background:"linear-gradient(135deg,#0f0f0f,#1a0a0a)", marginBottom:"2rem", position:"relative", overflow:"hidden" }}>
        {/* Background glow */}
        <div style={{ position:"absolute", top:-50, right:-50, width:300, height:300, background:"radial-gradient(circle,#E30A1715,transparent)", pointerEvents:"none" }} />
        <div style={{ display:"flex", alignItems:"center", gap:"3rem", flexWrap:"wrap", justifyContent:"center" }}>
          <TurkishFlag />
          <div style={{ flex:1, minWidth:260 }}>
            <div style={{ fontSize:13, color:"#E30A17", fontWeight:700, letterSpacing:2, textTransform:"uppercase", marginBottom:16 }}><T>Atatürk'ün Sözleri</T></div>
            <blockquote style={{ fontSize:17, lineHeight:1.9, color:"#ddd", fontStyle:"italic", borderLeft:"3px solid #E30A17", paddingLeft:20, margin:0 }}>
              "Ey Türk istikbalinin evladı! İşte, bu ahval ve şerait içinde dahi vazifen, Türk istiklal ve cumhuriyetini kurtarmaktır. Muhtaç olduğun kudret, damarlarındaki asil kanda mevcuttur."
            </blockquote>
            <div style={{ marginTop:16, fontSize:13, color:"#555" }}>— Mustafa Kemal Atatürk, Nutuk (1927)</div>
          </div>
        </div>
      </div>

      {/* Atatürk photo + bio */}
      <div style={{ display:"grid", gridTemplateColumns:"auto 1fr", gap:"2rem", border:"1px solid #1f1f1f", borderRadius:20, padding:"2rem", background:"#0f0f0f", marginBottom:"2rem", alignItems:"start", flexWrap:"wrap" }}>
        <div style={{ textAlign:"center" }}>
          <div style={{ width:160, height:200, borderRadius:14, overflow:"hidden", border:"2px solid #E30A1744", background:"#1a1a1a", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <img
              src="data:image/jpeg;base64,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"
              alt="Mustafa Kemal Atatürk"
              style={{ width:"100%", height:"100%", objectFit:"cover", objectPosition:"center top" }}
            />
          </div>
          <div style={{ marginTop:10, fontSize:13, fontWeight:700, color:"#ddd" }}>Mustafa Kemal Atatürk</div>
          <div style={{ fontSize:11, color:"#555" }}>1881 – 1938</div>
        </div>
        <div>
          <h3 style={{ fontSize:18, fontWeight:700, marginBottom:12, color:"#fff" }}>Türkiye Cumhuriyeti'nin Kurucusu</h3>
          <p style={{ fontSize:14, lineHeight:1.8, color:"#777", marginBottom:12 }}>
            Mustafa Kemal Atatürk, modern Türkiye Cumhuriyeti'nin kurucusu ve ilk cumhurbaşkanıdır. Kurtuluş Savaşı'nı zaferle sonuçlandırmış, Osmanlı İmparatorluğu'nun çöküşünün ardından bağımsız ve laik bir Türkiye inşa etmiştir.
          </p>
          <p style={{ fontSize:14, lineHeight:1.8, color:"#777" }}>
            Dil devrimi, Latin alfabesine geçiş ve eğitim reformlarıyla Türkçeyi modernleştirmiş; Türk dilini dünya sahnesine taşımıştır.
          </p>
          <div style={{ display:"flex", gap:10, marginTop:16, flexWrap:"wrap" }}>
            {[["🎖️","Komutan"],["🏛️","Devlet Kurucusu"],["📚","Eğitimci"],["✍️","Yazar"]].map(([icon,label]) => (
              <div key={label} style={{ padding:"6px 14px", borderRadius:20, background:"#1a1a1a", border:"1px solid #2a2a2a", fontSize:12, color:"#888" }}>
                {icon} {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Platform about */}
      <div style={{ border:"1px solid #1f1f1f", borderRadius:20, padding:"2rem", background:"#0f0f0f" }}>
        <h3 style={{ fontSize:18, fontWeight:700, marginBottom:"1.25rem" }}>Platform Hakkında</h3>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:14 }}>
          {[
            { icon:"🤖", title:"AI Destekli", desc:"Claude AI ile güçlendirilmiş gerçek zamanlı Türkçe öğretim" },
            { icon:"🌍", title:"4 Dil", desc:"Türkçe, İngilizce, Arapça ve Rusça arayüz desteği" },
            { icon:"🎬", title:"Dizi Modu", desc:"6 popüler Türk dizisi üzerinden kelime öğrenimi" },
            { icon:"🏆", title:"Sertifika", desc:"A1'den C1'e resmi düzeyde tamamlama sertifikaları" },
          ].map(f => (
            <div key={f.title} style={{ padding:"1.25rem", borderRadius:14, background:"#141414", border:"1px solid #1f1f1f" }}>
              <div style={{ fontSize:28, marginBottom:8 }}>{f.icon}</div>
              <div style={{ fontWeight:700, fontSize:14, marginBottom:6 }}>{f.title}</div>
              <div style={{ fontSize:12, color:"#555", lineHeight:1.6 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Ottoman Letters Data ──────────────────────────────────────────────────────
const OTTOMAN_LETTERS = [
  { letter:"ا", name:"Elif", tr:"a", example:"آب (âb) - su", forms:["ا","ـا","ـا","ا"] },
  { letter:"ب", name:"Be", tr:"b", example:"بابا (baba)", forms:["ب","بـ","ـبـ","ـب"] },
  { letter:"پ", name:"Pe", tr:"p", example:"پدر (peder) - baba", forms:["پ","پـ","ـپـ","ـپ"] },
  { letter:"ت", name:"Te", tr:"t", example:"تاج (tâc)", forms:["ت","تـ","ـتـ","ـت"] },
  { letter:"ث", name:"Se", tr:"s", example:"ثلث (sülüs)", forms:["ث","ثـ","ـثـ","ـث"] },
  { letter:"ج", name:"Cim", tr:"c", example:"جان (cân)", forms:["ج","جـ","ـجـ","ـج"] },
  { letter:"چ", name:"Çe", tr:"ç", example:"چاى (çay)", forms:["چ","چـ","ـچـ","ـچ"] },
  { letter:"ح", name:"Ha", tr:"h", example:"حال (hâl)", forms:["ح","حـ","ـحـ","ـح"] },
  { letter:"خ", name:"Hı", tr:"h", example:"خوش (hoş)", forms:["خ","خـ","ـخـ","ـخ"] },
  { letter:"د", name:"Dal", tr:"d", example:"درس (ders)", forms:["د","د","ـد","ـد"] },
  { letter:"ذ", name:"Zel", tr:"z", example:"ذكر (zikr)", forms:["ذ","ذ","ـذ","ـذ"] },
  { letter:"ر", name:"Re", tr:"r", example:"راه (râh) - yol", forms:["ر","ر","ـر","ـر"] },
  { letter:"ز", name:"Ze", tr:"z", example:"زمان (zamân)", forms:["ز","ز","ـز","ـز"] },
  { letter:"ژ", name:"Je", tr:"j", example:"ژاندارما", forms:["ژ","ژ","ـژ","ـژ"] },
  { letter:"س", name:"Sin", tr:"s", example:"سلام (selâm)", forms:["س","سـ","ـسـ","ـس"] },
  { letter:"ش", name:"Şın", tr:"ş", example:"شكر (şükr)", forms:["ش","شـ","ـشـ","ـش"] },
  { letter:"ص", name:"Sad", tr:"s", example:"صلح (sulh)", forms:["ص","صـ","ـصـ","ـص"] },
  { letter:"ض", name:"Dad", tr:"d/z", example:"ضرر (zarar)", forms:["ض","ضـ","ـضـ","ـض"] },
  { letter:"ط", name:"Tı", tr:"t", example:"طب (tıb)", forms:["ط","طـ","ـطـ","ـط"] },
  { letter:"ظ", name:"Zı", tr:"z", example:"ظفر (zafer)", forms:["ظ","ظـ","ـظـ","ـظ"] },
  { letter:"ع", name:"Ayın", tr:"a/ı", example:"علم (ilm)", forms:["ع","عـ","ـعـ","ـع"] },
  { letter:"غ", name:"Gayın", tr:"g", example:"غم (gam)", forms:["غ","غـ","ـغـ","ـغ"] },
  { letter:"ف", name:"Fe", tr:"f", example:"فن (fen)", forms:["ف","فـ","ـفـ","ـف"] },
  { letter:"ق", name:"Kaf", tr:"k", example:"قلم (kalem)", forms:["ق","قـ","ـقـ","ـق"] },
  { letter:"ك", name:"Kef", tr:"k/g/n", example:"كتاب (kitâb)", forms:["ك","كـ","ـكـ","ـك"] },
  { letter:"گ", name:"Gef", tr:"g", example:"گل (gül)", forms:["گ","گـ","ـگـ","ـگ"] },
  { letter:"ل", name:"Lam", tr:"l", example:"لاله (lâle)", forms:["ل","لـ","ـلـ","ـل"] },
  { letter:"م", name:"Mim", tr:"m", example:"مكتب (mekteb)", forms:["م","مـ","ـمـ","ـم"] },
  { letter:"ن", name:"Nun", tr:"n", example:"نار (nâr) - ateş", forms:["ن","نـ","ـنـ","ـن"] },
  { letter:"و", name:"Vav", tr:"v/u/o", example:"وطن (vatan)", forms:["و","و","ـو","ـو"] },
  { letter:"ه", name:"He", tr:"h/e", example:"هوا (hava)", forms:["ه","هـ","ـهـ","ـه"] },
  { letter:"ی", name:"Ye", tr:"y/i", example:"يار (yâr)", forms:["ی","يـ","ـيـ","ـی"] },
];

function OttomanLettersSection() {
  const [mode, setMode] = useState("learn");
  const [selected, setSelected] = useState(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [quizOpts, setQuizOpts] = useState([]);

  const genQuizOpts = (idx) => {
    const correct = OTTOMAN_LETTERS[idx];
    const wrongs = OTTOMAN_LETTERS.filter((_,i) => i !== idx).sort(()=>Math.random()-0.5).slice(0,3);
    setQuizOpts([...wrongs, correct].sort(()=>Math.random()-0.5));
  };

  const startQuiz = () => {
    setMode("quiz"); setQuizIdx(0); setQuizScore(0); setQuizFeedback(null);
    genQuizOpts(0);
  };

  const answerQuiz = (opt) => {
    if (quizFeedback) return;
    const correct = OTTOMAN_LETTERS[quizIdx];
    const isRight = opt.name === correct.name;
    setQuizFeedback(isRight ? "correct" : "wrong");
    if (isRight) setQuizScore(s => s+1);
    setTimeout(() => {
      if (quizIdx+1 >= OTTOMAN_LETTERS.length) {
        setMode("done");
      } else {
        const next = quizIdx + 1;
        setQuizIdx(next);
        setQuizFeedback(null);
        genQuizOpts(next);
      }
    }, 1200);
  };

  if (mode === "done") return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto", textAlign:"center" }}>
      <div style={{ fontSize:60, marginBottom:20 }}>🏆</div>
      <h2 style={{ fontSize:28, fontWeight:800, color:RED }}>{quizScore} / {OTTOMAN_LETTERS.length}</h2>
      <p style={{ margin:"1rem 0", color:"var(--color-text-secondary)" }}>
        {quizScore === OTTOMAN_LETTERS.length ? "Mükemmel! Tüm harfleri biliyorsun!" :
         quizScore > OTTOMAN_LETTERS.length*0.7 ? "Çok iyi! Birkaç harfi tekrar et." :
         "Çalışmaya devam et!"}
      </p>
      <button onClick={() => setMode("learn")} style={{ padding:"12px 24px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:600 }}>
        Harflere Geri Dön
      </button>
    </div>
  );

  if (mode === "quiz") {
    const q = OTTOMAN_LETTERS[quizIdx];
    return (
      <div style={{ padding:"2rem", maxWidth:600, margin:"0 auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:20, fontSize:13 }}>
          <span style={{ color:"var(--color-text-tertiary)" }}>{quizIdx+1} / {OTTOMAN_LETTERS.length}</span>
          <span style={{ color:RED, fontWeight:700 }}>Skor: {quizScore}</span>
        </div>
        <div style={{ height:6, background:"var(--color-background-secondary)", borderRadius:3, overflow:"hidden", marginBottom:30 }}>
          <div style={{ height:"100%", width:`${(quizIdx/OTTOMAN_LETTERS.length)*100}%`, background:RED, transition:"width 0.3s" }} />
        </div>
        <div style={{ textAlign:"center", padding:"3rem 1rem", border:"1px solid var(--color-border-tertiary)", borderRadius:20, marginBottom:24, background:"var(--color-background-primary)" }}>
          <div style={{ fontSize:13, color:"var(--color-text-tertiary)", marginBottom:10 }}><T>Bu harfin adı ne?</T></div>
          <div style={{ fontSize:120, fontWeight:300, lineHeight:1, color:RED, fontFamily:"serif" }}>{q.letter}</div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          {quizOpts.map(opt => {
            const isCorrect = quizFeedback && opt.name === q.name;
            const isWrong = quizFeedback === "wrong" && opt.name !== q.name;
            return (
              <button key={opt.name} onClick={() => answerQuiz(opt)} disabled={!!quizFeedback}
                style={{ padding:"14px", borderRadius:12, border:`2px solid ${isCorrect?"#27AE60":isWrong?"transparent":"var(--color-border-tertiary)"}`, background:isCorrect?"#27AE6020":"var(--color-background-primary)", color:"var(--color-text-primary)", cursor:quizFeedback?"default":"pointer", fontSize:15, fontWeight:600, fontFamily:"inherit" }}>
                {opt.name}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:"2rem", maxWidth:1000, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:28, fontWeight:800 }}><T>🪶 Osmanlıca Harfler</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>32 harf • Tıkla ve öğren</T></p>
        <button onClick={startQuiz} style={{ marginTop:16, padding:"10px 22px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontWeight:700, fontFamily:"inherit" }}>
          🎯 Quiz Başlat
        </button>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))", gap:12 }}>
        {OTTOMAN_LETTERS.map((l,i) => (
          <div key={i} onClick={() => setSelected(l)}
            style={{ padding:"1rem", borderRadius:14, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", textAlign:"center", cursor:"pointer" }}>
            <div style={{ fontSize:42, color:RED, fontFamily:"serif", lineHeight:1, marginBottom:6 }}>{l.letter}</div>
            <div style={{ fontSize:12, fontWeight:700 }}>{l.name}</div>
            <div style={{ fontSize:10, color:"var(--color-text-tertiary)", marginTop:2 }}>= {l.tr}</div>
          </div>
        ))}
      </div>
      {selected && (
        <div onClick={() => setSelected(null)} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.7)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000, padding:"1rem" }}>
          <div onClick={e => e.stopPropagation()} style={{ background:"var(--color-background-primary)", borderRadius:20, padding:"2rem", maxWidth:480, width:"100%", border:"1px solid var(--color-border-tertiary)" }}>
            <div style={{ textAlign:"center", marginBottom:20 }}>
              <div style={{ fontSize:120, color:RED, fontFamily:"serif", lineHeight:1 }}>{selected.letter}</div>
              <div style={{ fontSize:24, fontWeight:800, marginTop:8 }}>{selected.name}</div>
              <div style={{ fontSize:14, color:"var(--color-text-secondary)" }}>Latin: <strong style={{ color:RED }}>{selected.tr}</strong></div>
            </div>
            <div style={{ borderTop:"1px solid var(--color-border-tertiary)", paddingTop:16, marginBottom:16 }}>
              <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:8 }}><T>HARF ŞEKİLLERİ</T></div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, textAlign:"center" }}>
                {["Yalın","Baş","Orta","Son"].map((label, idx) => (
                  <div key={label} style={{ padding:10, background:"var(--color-background-secondary)", borderRadius:10 }}>
                    <div style={{ fontSize:28, color:RED, fontFamily:"serif" }}>{selected.forms[idx]}</div>
                    <div style={{ fontSize:10, color:"var(--color-text-tertiary)", marginTop:4 }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ padding:14, background:"var(--color-background-secondary)", borderRadius:10 }}>
              <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4 }}><T>ÖRNEK</T></div>
              <div style={{ fontSize:18, fontFamily:"serif", color:RED }}>{selected.example}</div>
            </div>
            <button onClick={() => setSelected(null)} style={{ width:"100%", marginTop:16, padding:"10px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:600 }}>
              Kapat
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function OttomanDrawingSection() {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [targetLetter, setTargetLetter] = useState(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  const getPos = (e) => {
    const c = canvasRef.current;
    const rect = c.getBoundingClientRect();
    const scaleX = c.width / rect.width;
    const scaleY = c.height / rect.height;
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    return { x: x*scaleX, y: y*scaleY };
  };

  const startDraw = (e) => {
    e.preventDefault();
    setDrawing(true);
    const pos = getPos(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const draw = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const pos = getPos(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const stopDraw = () => setDrawing(false);

  const clear = () => {
    const c = canvasRef.current;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, c.width, c.height);
    setFeedback("");
  };

  const pickRandom = () => {
    const r = OTTOMAN_LETTERS[Math.floor(Math.random()*OTTOMAN_LETTERS.length)];
    setTargetLetter(r);
    clear();
  };

  const checkDrawing = async () => {
    setLoading(true);
    setFeedback("");
    try {
      const c = canvasRef.current;
      const dataUrl = c.toDataURL("image/png");
      const base64 = dataUrl.split(",")[1];
      const targetInfo = targetLetter ? `Kullanıcı şu Osmanlıca harfi çizmeye çalışıyor: ${targetLetter.letter} (${targetLetter.name}).` : "Bu çizimde hangi Osmanlıca/Arap harfi çizilmiş tanı.";
      const prompt = `${targetInfo} Siyah arka planda bir çizim var. Türkçe yanıtla. Şunları söyle: 1) Hangi harfe benziyor? 2) Doğru mu çizilmiş? 3) Dostça öneriler. 150 kelimeden az tut.`;
      const text = await callAIVision(base64, "image/png", prompt, 600);
      setFeedback(text);
    } catch (e) {
      setFeedback("Hata: " + e.message);
    }
    setLoading(false);
  };

  return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:26, fontWeight:800 }}><T>✍️ Yazı Tahtası</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}><T>Osmanlıca harf çiz, AI değerlendirsin</T></p>
      </div>
      {targetLetter ? (
        <div style={{ textAlign:"center", padding:"1rem", border:`2px solid ${RED}40`, borderRadius:14, background:`${RED}10`, marginBottom:14 }}>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}><T>BU HARFİ ÇİZ</T></div>
          <div style={{ fontSize:60, color:RED, fontFamily:"serif", lineHeight:1.2 }}>{targetLetter.letter}</div>
          <div style={{ fontSize:14, fontWeight:600 }}>{targetLetter.name} ({targetLetter.tr})</div>
        </div>
      ) : (
        <div style={{ textAlign:"center", marginBottom:14 }}>
          <button onClick={pickRandom} style={{ padding:"10px 20px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:600 }}>
            🎲 Rastgele Harf Seç
          </button>
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={600}
        height={400}
        style={{ width:"100%", height:"auto", borderRadius:14, border:"2px solid var(--color-border-tertiary)", touchAction:"none", cursor:"crosshair", background:"#1a1a1a" }}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={stopDraw}
        onMouseLeave={stopDraw}
        onTouchStart={startDraw}
        onTouchMove={draw}
        onTouchEnd={stopDraw}
      />
      <div style={{ display:"flex", gap:10, marginTop:14, flexWrap:"wrap" }}>
        <button onClick={clear} style={{ flex:1, minWidth:100, padding:"10px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-primary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}>🗑️ Temizle</button>
        <button onClick={pickRandom} style={{ flex:1, minWidth:100, padding:"10px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-primary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}><T>🎲 Yeni Harf</T></button>
        <button onClick={checkDrawing} disabled={loading} style={{ flex:2, minWidth:140, padding:"10px", background:RED, color:"white", border:"none", borderRadius:10, cursor:loading?"not-allowed":"pointer", fontFamily:"inherit", fontWeight:700 }}>
          {loading ? "AI inceliyor…" : "🤖 AI Değerlendir"}
        </button>
      </div>
      {feedback && (
        <div style={{ marginTop:16, padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:`1px solid ${RED}40`, whiteSpace:"pre-wrap", lineHeight:1.7 }}>
          <div style={{ fontSize:11, color:RED, fontWeight:700, marginBottom:6 }}><T>AI DEĞERLENDİRMESİ</T></div>
          {feedback}
        </div>
      )}
    </div>
  );
}

function OttomanTextSection() {
  const [imgPreview, setImgPreview] = useState(null);
  const [imgBase64, setImgBase64] = useState(null);
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Lütfen bir resim dosyası seç");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImgPreview(reader.result);
      setImgBase64(reader.result.split(",")[1]);
      setResult("");
    };
    reader.readAsDataURL(file);
  };

  const transcribe = async () => {
    if (!imgBase64) return;
    setLoading(true);
    setResult("");
    try {
      const mediaType = imgPreview.startsWith("data:image/jpeg") ? "image/jpeg" :
                        imgPreview.startsWith("data:image/png") ? "image/png" :
                        imgPreview.startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
      const prompt = "Bu Osmanlıca metni transkripsiyonunu yap. Şu formatta cevap ver:\n\n**Osmanlıca metin:**\n(orijinal Arap harfli metin)\n\n**Latin transkripsiyon:**\n(modern Latin harfleriyle, uzun ünlüleri: â, î, û)\n\n**Modern Türkçe çeviri:**\n(günümüz Türkçesine)\n\n**Kelime açıklamaları:**\n(zor/arkaik kelimeler)\n\nEğer metin Osmanlıca değilse belirt.";
      const text = await callAIVision(imgBase64, mediaType, prompt, 1500);
      setResult(text);
    } catch (e) {
      setResult("Hata: " + e.message);
    }
    setLoading(false);
  };

  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:26, fontWeight:800 }}><T>📜 Osmanlıca Metin Çevir</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}><T>Eski metnin fotoğrafını yükle, AI çevirsin</T></p>
      </div>
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display:"none" }} />
      {!imgPreview ? (
        <div onClick={() => fileRef.current?.click()}
          style={{ padding:"3rem 2rem", border:`2px dashed ${RED}`, borderRadius:16, textAlign:"center", cursor:"pointer", background:"var(--color-background-primary)" }}>
          <div style={{ fontSize:50, marginBottom:12 }}>📤</div>
          <div style={{ fontSize:16, fontWeight:600, marginBottom:6 }}><T>Fotoğraf Yükle</T></div>
          <div style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>Tapu, mezar taşı, eski kitap, el yazması — herhangi bir Osmanlıca metin</div>
        </div>
      ) : (
        <div style={{ border:"1px solid var(--color-border-tertiary)", borderRadius:14, overflow:"hidden", marginBottom:14 }}>
          <img src={imgPreview} alt="Yuklenen metin" style={{ width:"100%", maxHeight:400, objectFit:"contain", background:"#1a1a1a" }} />
        </div>
      )}
      {imgPreview && (
        <div style={{ display:"flex", gap:10, marginBottom:16 }}>
          <button onClick={() => { setImgPreview(null); setImgBase64(null); setResult(""); }}
            style={{ flex:1, padding:"10px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-primary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}>Degistir</button>
          <button onClick={transcribe} disabled={loading}
            style={{ flex:2, padding:"10px", background:RED, color:"white", border:"none", borderRadius:10, cursor:loading?"not-allowed":"pointer", fontFamily:"inherit", fontWeight:700 }}>
            {loading ? "AI okuyor..." : "📖 Transkripsiyon Yap"}
          </button>
        </div>
      )}
      {result && (
        <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:`1px solid ${RED}40`, whiteSpace:"pre-wrap", lineHeight:1.8, fontSize:14 }}>
          {result}
        </div>
      )}
    </div>
  );
}

// ── Grammar Rules Section ─────────────────────────────────────────────────────
const GRAMMAR_RULES = [
  {
    id:"de-da",
    title:"de / da",
    icon:"✍️",
    summary:"Bağlaç ayrı, ek bitişik yazılır",
    rules:[
      { type:"BAĞLAÇ (ayrı)", desc:"\"-de da\" \"dahi, bile, üstelik\" anlamı taşır. Ayrı yazılır.", examples:["Ben de geldim.","Sen de gel.","Kitap da güzel."], test:"Cümleden çıkar, anlamı bozulmazsa AYRI yaz."},
      { type:"EK (bitişik)", desc:"\"-de/-da/-te/-ta\" yer/durum eki. Kelimeye bitişik yazılır.", examples:["Evde oturuyorum.","Okulda öğrendim.","Sokakta yürüdüm."], test:"\"Nerede?\" sorusuna cevap veriyorsa BİTİŞİK yaz."},
    ],
    quiz:[
      { sentence:"Ben ___ geldim.", options:["de","-de"], correct:0, explain:"\"de\" burada \"dahi\" anlamında bağlaç. Ayrı yazılır. (Ben de geldim = Ben dahi geldim)"},
      { sentence:"Ev ___ oturuyorum.", options:["de","-de"], correct:1, explain:"\"-de\" burada yer eki. \"Nerede?\" sorusunun cevabı. Bitişik yazılır → Evde."},
      { sentence:"Kitap ___ aldım.", options:["da","-da"], correct:0, explain:"Bağlaç \"da\" → Kitap da aldım = Kitap dahi/bile aldım."},
      { sentence:"Bahçe ___ çiçekler var.", options:["de","-de"], correct:1, explain:"Yer eki → Bahçede. \"Nerede çiçekler var?\" → Bahçede."},
      { sentence:"Annem ___ babam ___ geldi.", options:["de…de","-de…-de"], correct:0, explain:"İkisi de bağlaç → \"Annem de babam da geldi.\""},
    ],
  },
  {
    id:"mi-mi",
    title:"mi / mı / mu / mü",
    icon:"❓",
    summary:"Soru eki — HER ZAMAN ayrı yazılır",
    rules:[
      { type:"KURAL", desc:"\"mi/mı/mu/mü\" soru eki kelimeden ayrı yazılır. Ancak son ünlüye göre ünlü uyumu vardır.", examples:["Geliyor musun?","Gördün mü?","Okuyor musunuz?","Güzel mi?"], test:"Asla bitişik yazma. Yanlış: \"Geliyormusun?\" Doğru: \"Geliyor musun?\""},
      { type:"ÜNLÜ UYUMU", desc:"Son hecedeki ünlüye göre değişir.", examples:["a/ı → mı (Aldın mı?)","e/i → mi (Sevdi mi?)","o/u → mu (Buldun mu?)","ö/ü → mü (Gördün mü?)"], test:"Kalın ünlü → mı/mu, ince ünlü → mi/mü."},
    ],
    quiz:[
      { sentence:"Sen geliyor ___?", options:["musun","-musun"], correct:0, explain:"Soru eki ayrı yazılır → \"Sen geliyor musun?\""},
      { sentence:"Kitabı okudu ___?", options:["mu","-mu"], correct:0, explain:"\"okudu\" son ünlü \"u\" → mu. Ayrı yazılır → \"Okudu mu?\""},
      { sentence:"Bu çiçek güzel ___?", options:["mi","-mi"], correct:0, explain:"\"güzel\" son ünlü \"e\" → mi. Ayrı yazılır → \"Güzel mi?\""},
      { sentence:"Gördün ___ onu?", options:["mü","-mü"], correct:0, explain:"\"gördün\" son ünlü \"ü\" → mü. Ayrı yazılır → \"Gördün mü?\""},
      { sentence:"Hangisi doğru?", options:["Geliyor musun?","Geliyormusun?"], correct:0, explain:"Soru eki HER ZAMAN ayrı yazılır."},
    ],
  },
  {
    id:"ki",
    title:"ki",
    icon:"🔗",
    summary:"Bağlaç ayrı, ek bitişik yazılır",
    rules:[
      { type:"BAĞLAÇ (ayrı)", desc:"\"ki\" \"…ki…\" anlamında bağlaç olarak kullanılırsa ayrı yazılır.", examples:["Düşündüm ki haklıyım.","Biliyorum ki geleceksin.","O kadar yorgunum ki uyuyamıyorum."], test:"İki cümleyi birleştiriyorsa AYRI yaz."},
      { type:"EK (bitişik)", desc:"\"-ki\" sıfat/ilgi eki. Hangisi/kimin? sorusunu sorar. Bitişik yazılır.", examples:["Evdeki kitap","Masadaki kalem","Bugünkü ders","Benimki güzel"], test:"\"Hangi?\" sorusunun cevabı ise BİTİŞİK yaz."},
      { type:"İSTİSNALAR", desc:"Bu kelimelerde \"ki\" daima bitişiktir: \"halbuki, mademki, oysaki, sanki, çünkü, belki\".", examples:["Halbuki bilmiyordum.","Mademki geldi…","Sanki rüya gibi."], test:"Bu kalıplar her zaman bitişik."},
    ],
    quiz:[
      { sentence:"Sandım ___ geleceksin.", options:["ki","-ki"], correct:0, explain:"Bağlaç \"ki\" → \"Sandım ki geleceksin.\" İki cümleyi birleştiriyor."},
      { sentence:"Evde ___ kitap kimin?", options:["ki","-ki"], correct:1, explain:"İlgi eki \"-ki\" → \"Evdeki kitap\". \"Hangi kitap?\" sorusunun cevabı."},
      { sentence:"Hal ___ ben görmedim.", options:["ki","-ki"], correct:1, explain:"\"Halbuki\" her zaman bitişik yazılır. İstisna kelime."},
      { sentence:"Masa ___ kalemi getir.", options:["ki","-ki"], correct:1, explain:"İlgi eki → \"Masadaki kalem\". \"Hangi kalem?\" → Masadaki."},
      { sentence:"O kadar üzgünüm ___ konuşamıyorum.", options:["ki","-ki"], correct:0, explain:"Bağlaç \"ki\" → cümleleri birleştiriyor. Ayrı yazılır."},
    ],
  },
];

function GrammarSection() {
  const _tr = useTr();
  const [view, setView] = useState("menu"); // menu | rule | quiz | aichecker
  const [currentRule, setCurrentRule] = useState(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAns, setQuizAns] = useState(null);
  const [userText, setUserText] = useState("");
  const [aiResult, setAiResult] = useState("");
  const [loading, setLoading] = useState(false);

  const startQuiz = (rule) => {
    setCurrentRule(rule);
    setQuizIdx(0);
    setQuizScore(0);
    setQuizAns(null);
    setView("quiz");
  };

  const answerQuiz = (idx) => {
    if (quizAns !== null) return;
    const q = currentRule.quiz[quizIdx];
    const correct = idx === q.correct;
    setQuizAns(idx);
    if (correct) setQuizScore(s => s+1);
  };

  const nextQ = () => {
    if (quizIdx + 1 >= currentRule.quiz.length) {
      setView("quizdone");
    } else {
      setQuizIdx(i => i+1);
      setQuizAns(null);
    }
  };

  const checkSentence = async () => {
    if (!userText.trim()) return;
    setLoading(true);
    setAiResult("");
    try {
      const sys = "Sen bir Türkçe dilbilgisi öğretmenisin. Sadece Türkçe yanıt ver. Kullanıcının cümlesindeki 'de/da', 'mi/mı/mu/mü', 'ki' kullanımını kontrol et. Şu formatta yanıt ver:\n\n✅ DOĞRU veya ❌ YANLIŞ\n\n📝 Düzeltme: (yanlışsa doğru hâlini yaz)\n\n📚 Kural: (hangi kural ihlal edildi, neden)\n\n💡 Doğru örnek: (bir kullanım örneği)\n\nKısa, net ve öğretici ol.";
      const reply = await callAI([{ role:"user", content:userText }], sys, 600);
      setAiResult(reply || "Yanıt alınamadı.");
    } catch (e) {
      setAiResult("Hata: " + e.message);
    }
    setLoading(false);
  };

  // QUIZ DONE
  if (view === "quizdone") {
    const total = currentRule.quiz.length;
    const pct = Math.round(quizScore/total*100);
    return (
      <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto", textAlign:"center" }}>
        <div style={{ fontSize:60, marginBottom:20 }}>{pct>=80?"🏆":pct>=50?"⭐":"💪"}</div>
        <h2 style={{ fontSize:32, fontWeight:900, color:RED }}>{quizScore} / {total}</h2>
        <p style={{ fontSize:16, color:"var(--color-text-secondary)", margin:"12px 0 24px" }}>
          {pct>=80?"Mükemmel! Bu konuyu çok iyi biliyorsun!":pct>=50?"İyi! Birkaç noktayı tekrar et.":"Kurala dön ve tekrar dene!"}
        </p>
        <div style={{ display:"flex", gap:10, justifyContent:"center", flexWrap:"wrap" }}>
          <button onClick={() => startQuiz(currentRule)} style={{ padding:"10px 20px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:600 }}><T>🔄 Tekrar Dene</T></button>
          <button onClick={() => setView("menu")} style={{ padding:"10px 20px", background:"transparent", color:"var(--color-text-primary)", border:"1px solid var(--color-border-secondary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}><T>← Menüye Dön</T></button>
        </div>
      </div>
    );
  }

  // QUIZ
  if (view === "quiz") {
    const q = currentRule.quiz[quizIdx];
    return (
      <div style={{ padding:"2rem", maxWidth:600, margin:"0 auto" }}>
        <div style={{ marginBottom:16 }}>
          <button onClick={() => setView("menu")} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14 }}><T>← Menü</T></button>
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8, fontSize:13 }}>
          <span style={{ color:"var(--color-text-tertiary)" }}>{quizIdx+1} / {currentRule.quiz.length}</span>
          <span style={{ color:RED, fontWeight:700 }}>Skor: {quizScore}</span>
        </div>
        <div style={{ height:6, background:"var(--color-background-secondary)", borderRadius:3, overflow:"hidden", marginBottom:24 }}>
          <div style={{ height:"100%", width:`${(quizIdx/currentRule.quiz.length)*100}%`, background:RED, transition:"width 0.3s" }} />
        </div>
        <div style={{ padding:"2rem 1.5rem", border:"1px solid var(--color-border-tertiary)", borderRadius:16, background:"var(--color-background-primary)", marginBottom:20, textAlign:"center" }}>
          <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:12, letterSpacing:1 }}><T>BOŞLUĞA NE GELİR?</T></div>
          <div style={{ fontSize:22, fontWeight:700, lineHeight:1.6 }}>{q.sentence}</div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:16 }}>
          {q.options.map((opt, idx) => {
            const isCorrect = quizAns !== null && idx === q.correct;
            const isWrong = quizAns === idx && idx !== q.correct;
            return (
              <button key={idx} onClick={() => answerQuiz(idx)} disabled={quizAns !== null}
                style={{ padding:"16px", borderRadius:12, border:`2px solid ${isCorrect?"#27AE60":isWrong?"#e74c3c":"var(--color-border-tertiary)"}`, background:isCorrect?"#27AE6020":isWrong?"#e74c3c20":"var(--color-background-primary)", color:"var(--color-text-primary)", cursor:quizAns!==null?"default":"pointer", fontSize:16, fontWeight:700, fontFamily:"inherit" }}>
                {opt}
              </button>
            );
          })}
        </div>
        {quizAns !== null && (
          <div style={{ padding:"1rem 1.25rem", borderRadius:12, background:"#27AE6010", border:"1px solid #27AE6040", marginBottom:14 }}>
            <div style={{ fontSize:12, color:"#27AE60", fontWeight:700, marginBottom:6 }}>💡 AÇIKLAMA</div>
            <div style={{ fontSize:14, lineHeight:1.7 }}>{q.explain}</div>
          </div>
        )}
        {quizAns !== null && (
          <button onClick={nextQ} style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700, fontSize:15 }}>
            {quizIdx + 1 >= currentRule.quiz.length ? "Bitir" : "Sonraki Soru →"}
          </button>
        )}
      </div>
    );
  }

  // RULE DETAIL
  if (view === "rule" && currentRule) {
    return (
      <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
        <button onClick={() => setView("menu")} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}>← Menü</button>
        <div style={{ textAlign:"center", marginBottom:"2rem" }}>
          <div style={{ fontSize:50 }}>{currentRule.icon}</div>
          <h2 style={{ fontSize:32, fontWeight:900, color:RED, marginTop:6 }}>{currentRule.title}</h2>
          <p style={{ color:"var(--color-text-secondary)", marginTop:6 }}>{currentRule.summary}</p>
        </div>
        {currentRule.rules.map((r, i) => (
          <div key={i} style={{ marginBottom:20, padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:`1px solid ${RED}30` }}>
            <div style={{ fontSize:12, color:RED, fontWeight:700, marginBottom:8, letterSpacing:1 }}>{r.type}</div>
            <div style={{ fontSize:15, lineHeight:1.7, marginBottom:12 }}>{r.desc}</div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))", gap:8, marginBottom:12 }}>
              {r.examples.map((ex, j) => (
                <div key={j} style={{ padding:"8px 12px", background:"var(--color-background-secondary)", borderRadius:8, fontSize:14, fontWeight:600 }}>{ex}</div>
              ))}
            </div>
            <div style={{ padding:"10px 12px", background:`${RED}10`, borderRadius:8, fontSize:13, color:"var(--color-text-secondary)", borderLeft:`3px solid ${RED}` }}>
              💡 <strong>İpucu:</strong> {r.test}
            </div>
          </div>
        ))}
        <button onClick={() => startQuiz(currentRule)} style={{ width:"100%", padding:"14px", background:RED, color:"white", border:"none", borderRadius:12, cursor:"pointer", fontFamily:"inherit", fontWeight:700, fontSize:16 }}>
          🎯 {currentRule.title} Quizi Başlat
        </button>
      </div>
    );
  }

  // AI SENTENCE CHECKER
  if (view === "aichecker") {
    return (
      <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
        <button onClick={() => setView("menu")} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}>← Menü</button>
        <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
          <div style={{ fontSize:50 }}>🤖</div>
          <h2 style={{ fontSize:24, fontWeight:800 }}><T>AI Cümle Kontrolü</T></h2>
          <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}><T>Cümleni yaz, AI dilbilgisi hatalarını işaretlesin</T></p>
        </div>
        <textarea
          value={userText}
          onChange={e => setUserText(e.target.value)}
          placeholder={_tr("Örnek: Ben de eve gidiyorum. / Bende eve gidiyorum.")}
          rows={4}
          style={{ width:"100%", padding:"14px", border:"1px solid var(--color-border-tertiary)", borderRadius:12, fontSize:15, fontFamily:"inherit", background:"var(--color-background-primary)", color:"var(--color-text-primary)", resize:"vertical", marginBottom:12, outline:"none" }}
        />
        <button onClick={checkSentence} disabled={loading || !userText.trim()}
          style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:loading?"not-allowed":"pointer", fontFamily:"inherit", fontWeight:700, fontSize:15, marginBottom:16, opacity:(!userText.trim())?0.5:1 }}>
          {loading ? "AI kontrol ediyor…" : "🔍 Kontrol Et"}
        </button>
        {aiResult && (
          <div style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:`1px solid ${RED}40`, whiteSpace:"pre-wrap", lineHeight:1.8, fontSize:14 }}>
            {aiResult}
          </div>
        )}
      </div>
    );
  }

  // MENU
  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>📐 Türkçe Dilbilgisi</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>En çok hata yapılan konular — kurallar, örnekler, quiz</T></p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(250px,1fr))", gap:14, marginBottom:24 }}>
        {GRAMMAR_RULES.map(r => (
          <div key={r.id} onClick={() => { setCurrentRule(r); setView("rule"); }}
            style={{ padding:"1.5rem", borderRadius:16, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", cursor:"pointer", transition:"all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.border = `1px solid ${RED}`}
            onMouseLeave={e => e.currentTarget.style.border = "1px solid var(--color-border-tertiary)"}>
            <div style={{ fontSize:36, marginBottom:8 }}>{r.icon}</div>
            <div style={{ fontSize:22, fontWeight:800, color:RED, marginBottom:6 }}>{r.title}</div>
            <div style={{ fontSize:13, color:"var(--color-text-secondary)", lineHeight:1.5 }}>{r.summary}</div>
          </div>
        ))}
      </div>
      <div onClick={() => setView("aichecker")}
        style={{ padding:"1.5rem", borderRadius:16, border:`2px solid ${RED}`, background:`${RED}10`, cursor:"pointer", display:"flex", alignItems:"center", gap:16 }}>
        <div style={{ fontSize:40 }}>🤖</div>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:18, fontWeight:800 }}>AI Cümle Kontrolü</div>
          <div style={{ fontSize:13, color:"var(--color-text-secondary)", marginTop:4 }}>Kendi yazdığın cümleyi AI'a göster, hatalarını işaretlesin</div>
        </div>
        <div style={{ fontSize:24, color:RED }}>→</div>
      </div>
    </div>
  );
}

// ── Error Analytics Helper ────────────────────────────────────────────────────
const ERROR_CATEGORIES = {
  vowel_harmony: { name:"Ünlü Uyumu", icon:"🎵", desc:"Kelime sonu eklerde ünlü uyumu hataları" },
  case_suffix: { name:"Hâl Ekleri", icon:"📍", desc:"-de/-da, -e/-a, -den/-dan ekleri" },
  tense: { name:"Zaman Ekleri", icon:"⏰", desc:"-yor, -di, -miş, -ecek zamanları" },
  conjugation: { name:"Fiil Çekimi", icon:"🔄", desc:"Şahıs ekleri ve fiil çekimleri" },
  spelling: { name:"İmla", icon:"📝", desc:"Yazım hataları, harf hataları" },
  de_da: { name:"de/da", icon:"✍️", desc:"Bağlaç ve ek karışıklığı" },
  mi: { name:"mi/mı", icon:"❓", desc:"Soru ekinin yazımı" },
  ki: { name:"ki", icon:"🔗", desc:"Bağlaç ve ek karışıklığı" },
  word_choice: { name:"Kelime Seçimi", icon:"💭", desc:"Yanlış veya uygunsuz kelime kullanımı" },
  punctuation: { name:"Noktalama", icon:"❗", desc:"Noktalama işaretleri" },
  word_order: { name:"Cümle Dizilimi", icon:"📐", desc:"Cümle ögelerinin sıralanması" },
  capitalization: { name:"Büyük/Küçük Harf", icon:"🔠", desc:"Özel isim ve cümle başı harf hataları" },
};

async function logErrors(categoryArr) {
  // categoryArr is array of category keys, e.g. ["de_da", "tense"]
  try {
    const current = (await gs("errors")) || {};
    categoryArr.forEach(cat => {
      if (!ERROR_CATEGORIES[cat]) return;
      if (!current[cat]) current[cat] = { count:0, last:null };
      current[cat].count += 1;
      current[cat].last = new Date().toISOString();
    });
    await ss("errors", current);
  } catch(e) { console.error(e); }
}

// ── Composition Corrector ─────────────────────────────────────────────────────
function CompositionSection() {
  const _tr = useTr();
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState("");

  const sampleTopics = [
    "Ailem hakkında", "Tatil planım", "En sevdiğim yemek",
    "Hayalimdeki meslek", "Türkiye gezim", "Arkadaşım", "Bir günüm"
  ];

  const correct = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const sys = `Sen profesyonel bir Türkçe öğretmenisin. Yabancı bir öğrencinin yazdığı kompozisyonu değerlendir. Sadece geçerli JSON döndür:

{
  "score": 7,
  "summary": "Genel değerlendirme (Türkçe, 2-3 cümle)",
  "corrected": "Düzeltilmiş tam metin",
  "errors": [
    {
      "original": "yanlış kısım",
      "corrected": "doğru hâli",
      "category": "kategori_kodu",
      "explanation": "Neden yanlış, kural nedir (Türkçe, 1-2 cümle)"
    }
  ],
  "strengths": ["güçlü yan 1", "güçlü yan 2"],
  "tips": ["öneri 1", "öneri 2"]
}

Geçerli kategori kodları: vowel_harmony, case_suffix, tense, conjugation, spelling, de_da, mi, ki, word_choice, punctuation, word_order, capitalization

score 1-10 arası. Markdown KULLANMA, sadece JSON.`;
      const raw = await callAI([{role:"user", content:`Konu: ${topic||"Genel"}\n\nMetin:\n${text}`}], sys, 2000);
      const cleaned = raw.replace(/```json?|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      setResult(parsed);
      // Log errors for analytics
      const cats = parsed.errors?.map(e => e.category).filter(c => ERROR_CATEGORIES[c]) || [];
      if (cats.length) await logErrors(cats);
    } catch(e) {
      setResult({ error:"AI yanıtı ayrıştırılamadı. Tekrar dene.", raw:e.message });
    }
    setLoading(false);
  };

  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:28, fontWeight:900 }}><T>📝 Kompozisyon Düzelticisi</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:8 }}><T>Türkçe metin yaz, AI hataları işaretlesin ve açıklasın</T></p>
      </div>

      {!result && (
        <>
          <div style={{ marginBottom:14 }}>
            <input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="Konu (opsiyonel)"
              style={{ width:"100%", padding:"10px 14px", border:"1px solid var(--color-border-tertiary)", borderRadius:10, background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", marginBottom:10, outline:"none" }} />
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {sampleTopics.map(t => (
                <button key={t} onClick={()=>setTopic(t)}
                  style={{ padding:"5px 11px", borderRadius:8, border:"1px solid var(--color-border-tertiary)", background:"transparent", color:"var(--color-text-secondary)", fontSize:11, cursor:"pointer", fontFamily:"inherit" }}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <textarea value={text} onChange={e=>setText(e.target.value)} rows={10}
            placeholder={_tr("Kompozisyonunu buraya yaz. En az birkaç cümle olsun...")}
            style={{ width:"100%", padding:"14px", border:"1px solid var(--color-border-tertiary)", borderRadius:12, background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:15, fontFamily:"inherit", lineHeight:1.7, resize:"vertical", marginBottom:12, outline:"none" }} />
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, fontSize:12, color:"var(--color-text-tertiary)" }}>
            <span>{text.split(/\s+/).filter(Boolean).length} kelime</span>
            <span>{text.length} karakter</span>
          </div>
          <button onClick={correct} disabled={loading || !text.trim()}
            style={{ width:"100%", padding:"14px", background:RED, color:"white", border:"none", borderRadius:12, cursor:loading?"not-allowed":"pointer", fontFamily:"inherit", fontWeight:700, fontSize:16, opacity:(!text.trim())?0.5:1 }}>
            {loading ? "AI okuyor ve düzeltiyor…" : "🔍 Kompozisyonu Düzelt"}
          </button>
        </>
      )}

      {result?.error && (
        <div style={{ padding:"1rem", borderRadius:10, background:"#e74c3c20", border:"1px solid #e74c3c", color:"#e74c3c" }}>
          {result.error}
          <button onClick={()=>setResult(null)} style={{ display:"block", marginTop:10, padding:"6px 14px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit" }}><T>Tekrar Dene</T></button>
        </div>
      )}

      {result && !result.error && (
        <>
          {/* Score */}
          <div style={{ textAlign:"center", padding:"1.5rem", borderRadius:16, background:`linear-gradient(135deg,${RED}20,#0a0a0a)`, border:`1px solid ${RED}40`, marginBottom:16 }}>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:6, letterSpacing:1 }}>PUAN</div>
            <div style={{ fontSize:64, fontWeight:900, color:RED, lineHeight:1 }}>{result.score}<span style={{ fontSize:24, color:"var(--color-text-tertiary)" }}>/10</span></div>
            <div style={{ fontSize:14, marginTop:12, lineHeight:1.6, color:"var(--color-text-secondary)" }}>{result.summary}</div>
          </div>

          {/* Corrected version */}
          <div style={{ padding:"1.25rem", borderRadius:14, background:"#27AE6010", border:"1px solid #27AE6040", marginBottom:16 }}>
            <div style={{ fontSize:12, color:"#27AE60", fontWeight:700, marginBottom:8, letterSpacing:1 }}>✅ DÜZELTİLMİŞ HÂLİ</div>
            <div style={{ fontSize:15, lineHeight:1.8, whiteSpace:"pre-wrap" }}>{result.corrected}</div>
          </div>

          {/* Errors */}
          {result.errors?.length > 0 && (
            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:13, color:RED, fontWeight:700, marginBottom:10, letterSpacing:1 }}>❌ HATALAR ({result.errors.length})</div>
              {result.errors.map((err, i) => (
                <div key={i} style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-primary)", border:`1px solid ${RED}30`, marginBottom:10 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
                    <span style={{ fontSize:16 }}>{ERROR_CATEGORIES[err.category]?.icon || "📌"}</span>
                    <span style={{ fontSize:11, color:RED, fontWeight:700, letterSpacing:1, textTransform:"uppercase" }}>{ERROR_CATEGORIES[err.category]?.name || err.category}</span>
                  </div>
                  <div style={{ marginBottom:8, lineHeight:1.7 }}>
                    <span style={{ background:"#e74c3c30", padding:"2px 8px", borderRadius:6, textDecoration:"line-through", color:"#e74c3c" }}>{err.original}</span>
                    <span style={{ margin:"0 8px", color:"var(--color-text-tertiary)" }}>→</span>
                    <span style={{ background:"#27AE6030", padding:"2px 8px", borderRadius:6, color:"#27AE60", fontWeight:600 }}>{err.corrected}</span>
                  </div>
                  <div style={{ fontSize:13, color:"var(--color-text-secondary)", lineHeight:1.6 }}>💡 {err.explanation}</div>
                </div>
              ))}
            </div>
          )}

          {/* Strengths */}
          {result.strengths?.length > 0 && (
            <div style={{ padding:"1rem 1.25rem", borderRadius:12, background:"#27AE6010", border:"1px solid #27AE6040", marginBottom:14 }}>
              <div style={{ fontSize:12, color:"#27AE60", fontWeight:700, marginBottom:8 }}>⭐ GÜÇLÜ YANLAR</div>
              {result.strengths.map((s,i) => <div key={i} style={{ fontSize:13, lineHeight:1.6, marginBottom:4 }}>✓ {s}</div>)}
            </div>
          )}

          {/* Tips */}
          {result.tips?.length > 0 && (
            <div style={{ padding:"1rem 1.25rem", borderRadius:12, background:`${RED}10`, border:`1px solid ${RED}40`, marginBottom:16 }}>
              <div style={{ fontSize:12, color:RED, fontWeight:700, marginBottom:8 }}>💡 ÖNERİLER</div>
              {result.tips.map((t,i) => <div key={i} style={{ fontSize:13, lineHeight:1.6, marginBottom:4 }}>→ {t}</div>)}
            </div>
          )}

          <button onClick={() => { setText(""); setResult(null); setTopic(""); }}
            style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>
            ✍️ Yeni Kompozisyon Yaz
          </button>
        </>
      )}
    </div>
  );
}

// ── Dialogue Practice ─────────────────────────────────────────────────────────
const DIALOGUE_SCENARIOS = [
  { id:"restoran", icon:"🍽️", title:"Restoranda", char:"Garson", goal:"Yemek siparişi ver", level:"A1-A2",
    sys:"Sen bir Türk restoranında çalışan kibar bir garsonsun. Öğrenciye Türkçe konuş, yemek menüsü öner, sipariş al. Sıcak, samimi, yardımcı ol. Eğer öğrenci hata yaparsa anlayışla düzelt. Her cevabın 1-2 cümle olsun. İlk olarak müşteriyi karşıla." },
  { id:"doktor", icon:"🏥", title:"Doktor Muayenesi", char:"Doktor", goal:"Şikayetini anlat", level:"A2-B1",
    sys:"Sen Türkiyede çalışan deneyimli bir doktorsun. Hasta Türkçe öğreniyor. Şikayetini sor, hastalık hakkında konuş, reçete açıkla. Sabırlı ol, gerekirse basitçe açıkla. 1-2 cümle ile yanıtla. İlk olarak hastayı muayene odasına davet et." },
  { id:"taksi", icon:"🚕", title:"Taksi Yolculuğu", char:"Taksici", goal:"Bir yere git", level:"A1-A2",
    sys:"Sen İstanbul'da çalışan konuşkan bir taksicisin. Yolcu yabancı bir öğrenci. Nereye gideceğini sor, hava durumu, trafik gibi sohbet konularını aç. Türkçe konuş, basit kelimeler kullan. 1-2 cümle ile yanıtla. İlk olarak yolcuyu karşıla ve nereye gideceğini sor." },
  { id:"otel", icon:"🏨", title:"Otel Resepsiyonu", char:"Resepsiyonist", goal:"Otele giriş yap", level:"A2",
    sys:"Sen bir İstanbul otelinde resepsiyonistsin. Müşteri Türkçe öğrenen yabancı bir turist. Rezervasyon kontrolü, kahvaltı saati, oda numarası gibi konuşmalar yap. Resmi ve nazik ol. 1-2 cümle ile yanıtla. İlk olarak misafiri karşıla." },
  { id:"market", icon:"🛒", title:"Markette Alışveriş", char:"Kasiyer", goal:"Alışveriş yap", level:"A1",
    sys:"Sen bir Türk marketinde çalışan kasiyersin. Müşteri yabancı, Türkçe öğreniyor. Selamla, ürünleri tara, fiyatı söyle, poşet ister mi sor, teşekkür et. Basit Türkçe konuş. 1-2 cümle. İlk olarak müşteriyi selamla." },
  { id:"berber", icon:"💇", title:"Berberde", char:"Berber", goal:"Saç kestirmek istiyorsun", level:"A2-B1",
    sys:"Sen Türkiye'de çalışan deneyimli bir berbersin. Müşteri Türkçe öğreniyor. Nasıl kesim istediğini sor, sohbet et (futbol, hava durumu), tıraş, sakal hakkında konuş. Samimi, esprili ol. 1-2 cümle. İlk olarak müşteriyi karşıla." },
  { id:"banka", icon:"🏦", title:"Bankada", char:"Banka Görevlisi", goal:"Para çek/yatır", level:"B1",
    sys:"Sen bir Türk bankası görevlisisin. Müşteri yabancı, Türkçe öğreniyor. Kimlik sor, hesap işlemleri yap, faiz, kart, EFT gibi konularda yardım et. Resmi ama yardımcı ol. 1-2 cümle. İlk olarak müşteriyi karşıla." },
  { id:"havalimani", icon:"✈️", title:"Havalimanı Check-in", char:"Görevli", goal:"Uçuş check-in", level:"A2",
    sys:"Sen havalimanında check-in görevlisisin. Yolcu yabancı bir turist, Türkçe öğreniyor. Pasaport, bilet, bagaj, koltuk seçimi gibi konuları sor. Profesyonel ve hızlı ol. 1-2 cümle. İlk olarak yolcuyu selamla ve pasaport iste." },
];

function DialogueSection() {
  const _tr = useTr();
  const [scenario, setScenario] = useState(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const recRef = useRef(null);
  const [isRecording, setIsRecording] = useState(false);

  const startScenario = async (s) => {
    setScenario(s);
    setMessages([]);
    setFeedback(null);
    setShowFeedback(false);
    // Get opening line from AI
    setLoading(true);
    try {
      const opening = await callAI([{role:"user", content:"Konuşmayı başlat."}], s.sys, 200);
      setMessages([{ role:"assistant", content:opening }]);
      if (autoSpeak) speak(opening);
    } catch(e) {
      setMessages([{ role:"assistant", content:"Merhaba! Hoş geldiniz." }]);
    }
    setLoading(false);
  };

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    const newMsgs = [...messages, { role:"user", content:userMsg }];
    setMessages(newMsgs);
    setInput("");
    setLoading(true);
    try {
      const reply = await callAI(newMsgs.map(m => ({role:m.role, content:m.content})), scenario.sys, 250);
      setMessages(m => [...m, { role:"assistant", content:reply }]);
      if (autoSpeak) speak(reply);
    } catch(e) {
      setMessages(m => [...m, { role:"assistant", content:"Affedersiniz, tekrar söyler misiniz?" }]);
    }
    setLoading(false);
  };

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Tarayıcı ses tanımayı desteklemiyor"); return; }
    const r = new SR();
    r.lang = "tr-TR";
    r.continuous = false;
    r.interimResults = false;
    r.onstart = () => setIsRecording(true);
    r.onresult = (e) => { setInput(e.results[0][0].transcript); setIsRecording(false); };
    r.onerror = () => setIsRecording(false);
    r.onend = () => setIsRecording(false);
    r.start();
    recRef.current = r;
  };

  const stopVoice = () => recRef.current?.stop();

  const endAndEvaluate = async () => {
    if (messages.length < 2) { setScenario(null); return; }
    setShowFeedback(true);
    setLoading(true);
    try {
      const transcript = messages.map(m => `${m.role==="user"?"Öğrenci":scenario.char}: ${m.content}`).join("\n");
      const sys = `Sen bir Türkçe öğretmenisin. Öğrencinin "${scenario.title}" senaryosundaki diyalog performansını değerlendir. Türkçe yanıtla. Sadece JSON:
{
  "score": 7,
  "summary": "Genel değerlendirme",
  "strengths": ["güçlü yan"],
  "improvements": ["iyileştirme alanı"],
  "errors": [{"original":"hatalı kısım","corrected":"düzeltme","category":"kategori_kodu","explanation":"açıklama"}]
}
Kategoriler: vowel_harmony, case_suffix, tense, conjugation, spelling, de_da, mi, ki, word_choice. score 1-10. Markdown YOK.`;
      const raw = await callAI([{role:"user", content:transcript}], sys, 1200);
      const cleaned = raw.replace(/```json?|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      setFeedback(parsed);
      const cats = parsed.errors?.map(e=>e.category).filter(c=>ERROR_CATEGORIES[c]) || [];
      if (cats.length) await logErrors(cats);
    } catch(e) {
      setFeedback({ summary:"Değerlendirme alınamadı", score:0, strengths:[], improvements:[], errors:[] });
    }
    setLoading(false);
  };

  // FEEDBACK VIEW
  if (showFeedback && feedback) {
    return (
      <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
        <div style={{ textAlign:"center", marginBottom:20 }}>
          <div style={{ fontSize:50 }}>{feedback.score>=8?"🏆":feedback.score>=5?"⭐":"💪"}</div>
          <h2 style={{ fontSize:28, fontWeight:900, color:RED, marginTop:6 }}>{feedback.score}/10</h2>
          <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:8, lineHeight:1.6 }}>{feedback.summary}</p>
        </div>
        {feedback.strengths?.length > 0 && (
          <div style={{ padding:"1rem", borderRadius:12, background:"#27AE6010", border:"1px solid #27AE6040", marginBottom:12 }}>
            <div style={{ fontSize:12, color:"#27AE60", fontWeight:700, marginBottom:8 }}>⭐ GÜÇLÜ YANLAR</div>
            {feedback.strengths.map((s,i) => <div key={i} style={{ fontSize:13, marginBottom:4 }}>✓ {s}</div>)}
          </div>
        )}
        {feedback.improvements?.length > 0 && (
          <div style={{ padding:"1rem", borderRadius:12, background:`${RED}10`, border:`1px solid ${RED}40`, marginBottom:12 }}>
            <div style={{ fontSize:12, color:RED, fontWeight:700, marginBottom:8 }}>💡 GELİŞTİRİLECEKLER</div>
            {feedback.improvements.map((s,i) => <div key={i} style={{ fontSize:13, marginBottom:4 }}>→ {s}</div>)}
          </div>
        )}
        {feedback.errors?.length > 0 && (
          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:12, color:RED, fontWeight:700, marginBottom:10 }}>❌ HATALAR</div>
            {feedback.errors.map((err, i) => (
              <div key={i} style={{ padding:"0.85rem 1rem", borderRadius:10, background:"var(--color-background-primary)", border:`1px solid ${RED}30`, marginBottom:8 }}>
                <div style={{ fontSize:11, color:RED, marginBottom:4 }}>{ERROR_CATEGORIES[err.category]?.icon} {ERROR_CATEGORIES[err.category]?.name || err.category}</div>
                <div style={{ marginBottom:4 }}>
                  <span style={{ textDecoration:"line-through", color:"#e74c3c" }}>{err.original}</span>
                  {" → "}
                  <span style={{ color:"#27AE60", fontWeight:600 }}>{err.corrected}</span>
                </div>
                <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>{err.explanation}</div>
              </div>
            ))}
          </div>
        )}
        <button onClick={() => { setScenario(null); setShowFeedback(false); setFeedback(null); setMessages([]); }}
          style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>
          🎬 Yeni Senaryo Seç
        </button>
      </div>
    );
  }

  // SCENARIO PICKER
  if (!scenario) return (
    <div style={{ padding:"2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>🗣️ Diyalog Pratiği</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Bir senaryo seç, AI karakteri canlandırsın</T></p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:14 }}>
        {DIALOGUE_SCENARIOS.map(s => (
          <div key={s.id} onClick={() => startScenario(s)}
            style={{ padding:"1.5rem", borderRadius:16, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", cursor:"pointer", transition:"all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.border = `1px solid ${RED}`}
            onMouseLeave={e => e.currentTarget.style.border = "1px solid var(--color-border-tertiary)"}>
            <div style={{ fontSize:36, marginBottom:10 }}>{s.icon}</div>
            <div style={{ fontSize:17, fontWeight:800, marginBottom:4 }}>{s.title}</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginBottom:8 }}>{s.level} • {s.char}</div>
            <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>🎯 {s.goal}</div>
          </div>
        ))}
      </div>
    </div>
  );

  // CHAT VIEW
  return (
    <div style={{ padding:"1rem 2rem 2rem", maxWidth:700, margin:"0 auto", display:"flex", flexDirection:"column", height:"80vh" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"0.85rem 0", borderBottom:"1px solid var(--color-border-tertiary)", marginBottom:10 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <span style={{ fontSize:30 }}>{scenario.icon}</span>
          <div>
            <div style={{ fontWeight:800, fontSize:15 }}>{scenario.title}</div>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{scenario.char} • {scenario.level}</div>
          </div>
        </div>
        <div style={{ display:"flex", gap:6 }}>
          <button onClick={() => setAutoSpeak(s=>!s)} title="AI sesli konuşsun" style={{ padding:"7px 12px", background:autoSpeak?RED:"var(--color-background-secondary)", color:autoSpeak?"white":"var(--color-text-secondary)", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:13 }}>
            {autoSpeak ? "🔊 Sesli" : "🔇 Sessiz"}
          </button>
          <button onClick={endAndEvaluate} style={{ padding:"7px 14px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:700 }}>
            📊 Bitir
          </button>
        </div>
      </div>
      <div style={{ flex:1, overflowY:"auto", padding:"10px 0", display:"flex", flexDirection:"column", gap:10 }}>
        {messages.map((m,i) => (
          <div key={i} style={{ alignSelf:m.role==="user"?"flex-end":"flex-start", maxWidth:"80%" }}>
            <div style={{ fontSize:10, color:"var(--color-text-tertiary)", marginBottom:4, textAlign:m.role==="user"?"right":"left" }}>
              {m.role==="user"?"Sen":scenario.char}
            </div>
            <div style={{ padding:"10px 14px", borderRadius:14, background:m.role==="user"?RED:"var(--color-background-secondary)", color:m.role==="user"?"white":"var(--color-text-primary)", fontSize:14, lineHeight:1.5 }}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ alignSelf:"flex-start", padding:"10px 14px", borderRadius:14, background:"var(--color-background-secondary)", color:"var(--color-text-tertiary)", fontSize:14 }}>
            <span style={{ animation:"bounce 1s infinite" }}>...</span>
          </div>
        )}
      </div>
      <div style={{ display:"flex", gap:8, paddingTop:10, borderTop:"1px solid var(--color-border-tertiary)" }}>
        <button onClick={isRecording?stopVoice:startVoice}
          style={{ padding:"10px 14px", borderRadius:10, border:"none", background:isRecording?"#e74c3c":"var(--color-background-secondary)", color:isRecording?"white":"var(--color-text-primary)", cursor:"pointer", fontFamily:"inherit", fontSize:16 }}>
          {isRecording ? "🛑" : "🎙️"}
        </button>
        <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()}
          placeholder={_tr("Türkçe yaz veya mikrofona konuş…")}
          style={{ flex:1, padding:"10px 14px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", outline:"none" }} />
        <button onClick={send} disabled={!input.trim() || loading}
          style={{ padding:"10px 16px", borderRadius:10, border:"none", background:RED, color:"white", cursor:(!input.trim()||loading)?"not-allowed":"pointer", fontFamily:"inherit", fontWeight:700, opacity:(!input.trim()||loading)?0.5:1 }}>
          →
        </button>
      </div>
    </div>
  );
}

// ── Error Analytics ───────────────────────────────────────────────────────────
function ErrorAnalyticsSection() {
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    gs("errors").then(d => { setErrors(d || {}); setLoading(false); });
  }, []);

  const total = Object.values(errors).reduce((s,e) => s + (e.count||0), 0);
  const sorted = Object.entries(errors).sort((a,b) => (b[1].count||0)-(a[1].count||0));
  const maxCount = sorted[0]?.[1]?.count || 1;

  const reset = async () => {
    if (!confirm("Tüm hata istatistikleri silinsin mi?")) return;
    await ss("errors", {});
    setErrors({});
  };

  if (loading) return <div style={{ padding:"2rem", textAlign:"center" }}><T>Yükleniyor…</T></div>;

  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>📊 Hata Analitiği</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>En çok hangi konuda hata yapıyorsun?</T></p>
      </div>

      {total === 0 ? (
        <div style={{ padding:"3rem 2rem", textAlign:"center", borderRadius:16, border:"1px dashed var(--color-border-secondary)", background:"var(--color-background-primary)" }}>
          <div style={{ fontSize:50, marginBottom:14 }}>📭</div>
          <div style={{ fontSize:16, fontWeight:600, marginBottom:6 }}><T>Henüz veri yok</T></div>
          <div style={{ fontSize:13, color:"var(--color-text-tertiary)", lineHeight:1.6 }}>
            Kompozisyon Düzelticisi, Diyalog Pratiği ve Dilbilgisi Quiz'leri kullandıkça<br/>
            burada zayıf noktaların haritası oluşacak.
          </div>
        </div>
      ) : (
        <>
          {/* Summary */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))", gap:10, marginBottom:20 }}>
            <div style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center" }}>
              <div style={{ fontSize:30, fontWeight:900, color:RED }}>{total}</div>
              <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>Toplam Hata</div>
            </div>
            <div style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center" }}>
              <div style={{ fontSize:30, fontWeight:900, color:RED }}>{sorted.length}</div>
              <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}><T>Farklı Konu</T></div>
            </div>
            {sorted[0] && (
              <div style={{ padding:"1rem", borderRadius:12, background:`${RED}10`, border:`1px solid ${RED}`, textAlign:"center" }}>
                <div style={{ fontSize:24 }}>{ERROR_CATEGORIES[sorted[0][0]]?.icon}</div>
                <div style={{ fontSize:11, color:RED, fontWeight:700 }}><T>En Çok</T></div>
                <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{ERROR_CATEGORIES[sorted[0][0]]?.name}</div>
              </div>
            )}
          </div>

          {/* Bar chart */}
          <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:14 }}>
            <div style={{ fontSize:13, fontWeight:700, marginBottom:14 }}><T>Hata Dağılımı</T></div>
            {sorted.map(([cat, data]) => {
              const c = ERROR_CATEGORIES[cat];
              if (!c) return null;
              const pct = (data.count / maxCount) * 100;
              const pctOfTotal = (data.count / total * 100).toFixed(0);
              return (
                <div key={cat} style={{ marginBottom:14 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5, alignItems:"center" }}>
                    <span style={{ fontSize:13, display:"flex", alignItems:"center", gap:6 }}>
                      <span>{c.icon}</span>
                      <strong>{c.name}</strong>
                    </span>
                    <span style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{data.count} kez · %{pctOfTotal}</span>
                  </div>
                  <div style={{ height:10, background:"var(--color-background-secondary)", borderRadius:5, overflow:"hidden" }}>
                    <div style={{ width:`${pct}%`, height:"100%", background:`linear-gradient(90deg,${RED},#8e1a12)`, borderRadius:5, transition:"width 0.5s" }} />
                  </div>
                  <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginTop:4, lineHeight:1.5 }}>{c.desc}</div>
                </div>
              );
            })}
          </div>

          {/* Recommendations */}
          {sorted[0] && (
            <div style={{ padding:"1.25rem", borderRadius:14, background:`linear-gradient(135deg,${RED}20,#0a0a0a)`, border:`1px solid ${RED}40`, marginBottom:14 }}>
              <div style={{ fontSize:12, color:RED, fontWeight:700, marginBottom:8, letterSpacing:1 }}>💡 ÖNERİ</div>
              <div style={{ fontSize:14, lineHeight:1.7 }}>
                En çok <strong style={{ color:RED }}>{ERROR_CATEGORIES[sorted[0][0]]?.name}</strong> konusunda hata yapıyorsun. 
                Dilbilgisi bölümünden bu konuyu tekrar etmeni ve kompozisyon yazarken bu konuya odaklanmanı öneririm.
              </div>
            </div>
          )}

          <button onClick={reset}
            style={{ width:"100%", padding:"10px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-secondary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:13 }}>
            🗑️ İstatistikleri Sıfırla
          </button>
        </>
      )}
    </div>
  );
}

// ── Turkish Cuisine ───────────────────────────────────────────────────────────
const TURKISH_DISHES = [
  { tr:"Mantı", region:"Kayseri", icon:"🥟", desc:"Küçük hamur parçalarına et koyularak yapılan, yoğurt ve sos eşliğinde servis edilen Türk yemeği", words:["hamur","et","yoğurt","sarımsak","sos"] },
  { tr:"Lahmacun", region:"Şanlıurfa", icon:"🫓", desc:"İnce hamur üzerine kıyma, soğan, domates ve biber sürülerek pişirilen yemek", words:["hamur","kıyma","soğan","domates","biber"] },
  { tr:"İskender Kebap", region:"Bursa", icon:"🍖", desc:"Pide üzerine döner et, domates sosu ve eritilmiş tereyağıyla servis edilen kebap", words:["döner","pide","tereyağı","yoğurt","domates"] },
  { tr:"Karnıyarık", region:"İstanbul", icon:"🍆", desc:"Patlıcanın ortası açılarak içine kıymalı harç konulan ve fırınlanan yemek", words:["patlıcan","kıyma","soğan","domates","maydanoz"] },
  { tr:"Baklava", region:"Gaziantep", icon:"🍯", desc:"Yufka katları arasına fıstık veya ceviz konularak şerbetle tatlandırılan tatlı", words:["yufka","fıstık","ceviz","şerbet","tereyağı"] },
  { tr:"Pide", region:"Karadeniz", icon:"🫓", desc:"Üzerine kıyma, kaşar, sucuk veya yumurta konulan kayık biçimli hamur ekmeği", words:["hamur","kaşar","kıyma","yumurta","sucuk"] },
  { tr:"Köfte", region:"Tekirdağ", icon:"🍢", desc:"Kıymaya soğan, baharat ve ekmek içi karıştırılarak yapılan, ızgarada pişen yemek", words:["kıyma","soğan","baharat","ekmek","ızgara"] },
  { tr:"Menemen", region:"İzmir", icon:"🍳", desc:"Domates, biber, soğan ve yumurta ile yapılan kahvaltı yemeği", words:["yumurta","domates","biber","soğan","tereyağı"] },
  { tr:"Künefe", region:"Hatay", icon:"🍮", desc:"Tel kadayıf arasına peynir konularak şerbet dökülerek yapılan sıcak tatlı", words:["kadayıf","peynir","şerbet","tereyağı","fıstık"] },
  { tr:"Çiğ Köfte", region:"Şanlıurfa", icon:"🌶️", desc:"Bulgur, isot ve baharatlarla yoğrularak yapılan etsiz versiyonu yaygın olan yemek", words:["bulgur","isot","domates","soğan","maydanoz"] },
  { tr:"Simit", region:"İstanbul", icon:"🥯", desc:"Susam kaplı, halka biçiminde Türk ekmeği — sokak yemeği klasiği", words:["hamur","susam","pekmez","tuz","fırın"] },
  { tr:"Dolma", region:"Genel", icon:"🌿", desc:"Asma yaprağı, biber veya patlıcanın içine pirinçli harç doldurulan yemek", words:["yaprak","pirinç","soğan","limon","zeytinyağı"] },
];

function CuisineSection() {
  const [picked, setPicked] = useState(null);
  const [aiContent, setAiContent] = useState("");
  const [loading, setLoading] = useState(false);

  const learn = async (dish) => {
    setPicked(dish);
    setAiContent("");
    setLoading(true);
    try {
      const sys = "Sen Türk mutfağı ve dili öğretmeni. Türkçe öğrenen yabancı bir öğrenciye yemek üzerinden Türkçe öğretiyorsun. Türkçe + İngilizce karışık yanıt ver.";
      const reply = await callAI([{role:"user", content:`"${dish.tr}" yemeği hakkında öğretici bir içerik üret. Şu formatta:\n\n📜 Hikaye & Kültür: (2-3 cümle, yemeğin tarihi ve kültürel önemi)\n\n🥘 Tarif Özeti: (3-4 adım, kısa)\n\n📚 Anahtar Kelimeler: (5 önemli kelime — Türkçe (telaffuz) - English çevirisi)\n\n💬 Kullanışlı Cümleler: (3 cümle, restoranda/mutfakta kullanılabilir, çevirisiyle)\n\n🧐 Bilinmesi Gereken: (1 ilginç gerçek)`}], sys, 1200);
      setAiContent(reply);
    } catch(e) {
      setAiContent("Hata: " + e.message);
    }
    setLoading(false);
  };

  if (picked) return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <button onClick={()=>{setPicked(null); setAiContent("");}} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}>← Yemekler</button>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:70 }}>{picked.icon}</div>
        <h2 style={{ fontSize:32, fontWeight:900, color:RED, marginTop:8 }}>{picked.tr}</h2>
        <div style={{ fontSize:13, color:"var(--color-text-tertiary)", marginTop:4 }}>📍 {picked.region}</div>
      </div>
      <div style={{ padding:"1rem 1.25rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:16, fontSize:14, lineHeight:1.6, fontStyle:"italic" }}>
        {picked.desc}
      </div>
      {loading && <div style={{ textAlign:"center", padding:"2rem", color:"var(--color-text-tertiary)" }}><T>AI yemek dersi hazırlıyor… 🍳</T></div>}
      {aiContent && (
        <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:`1px solid ${RED}40`, whiteSpace:"pre-wrap", lineHeight:1.8, fontSize:14 }}>
          {aiContent}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ padding:"2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>🍽️ Mutfak & Kelime</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Türk yemekleri üzerinden Türkçe öğren</T></p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))", gap:12 }}>
        {TURKISH_DISHES.map((d,i) => (
          <div key={i} onClick={()=>learn(d)}
            style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", cursor:"pointer", textAlign:"center", transition:"all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.border=`1px solid ${RED}`}
            onMouseLeave={e => e.currentTarget.style.border="1px solid var(--color-border-tertiary)"}>
            <div style={{ fontSize:44, marginBottom:8 }}>{d.icon}</div>
            <div style={{ fontWeight:800, fontSize:15, color:RED }}>{d.tr}</div>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginTop:4 }}>📍 {d.region}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Proverbs & Idioms ─────────────────────────────────────────────────────────
const TURKISH_PROVERBS = [
  { tr:"Ayağını yorganına göre uzat", lit:"Stretch your foot according to your blanket", mean:"Olanaklarına göre yaşa, fazla harcama yapma" },
  { tr:"Damlaya damlaya göl olur", lit:"Drop by drop, a lake forms", mean:"Küçük katkılar zamanla büyük sonuçlar doğurur" },
  { tr:"Bir elin nesi var, iki elin sesi var", lit:"What does one hand have, two hands make sound", mean:"İş birliği yapmak tek başına çalışmaktan daha verimlidir" },
  { tr:"Sakla samanı, gelir zamanı", lit:"Save the hay, its time will come", mean:"Bir gün ihtiyacın olabilir, eski şeyleri at(ma)" },
  { tr:"Acele işe şeytan karışır", lit:"The devil interferes in hasty work", mean:"Acele yapılan iş kötü sonuçlanır" },
  { tr:"Söz gümüşse sükût altındır", lit:"If speech is silver, silence is gold", mean:"Bazen susmak konuşmaktan iyidir" },
  { tr:"İnsan yedisinde ne ise yetmişinde de odur", lit:"Whatever a person is at seven, that's what they are at seventy", mean:"Karakter çocuklukta şekillenir, değişmez" },
  { tr:"Komşu komşunun külüne muhtaçtır", lit:"A neighbor needs their neighbor's ash", mean:"İnsan komşusundan vazgeçemez, hep ihtiyacı olur" },
  { tr:"Dost kara günde belli olur", lit:"A friend is known on a dark day", mean:"Gerçek dost zor zamanda yanında olandır" },
  { tr:"Aç ayı oynamaz", lit:"A hungry bear doesn't dance", mean:"İnsan aç karnına iş yapamaz" },
  { tr:"Bal tutan parmağını yalar", lit:"Whoever holds honey licks their finger", mean:"Önemli bir işin başındaki kişi mutlaka ondan faydalanır" },
  { tr:"Su uyur, düşman uyumaz", lit:"Water sleeps, the enemy doesn't sleep", mean:"Düşmana karşı her zaman tetikte ol" },
];

function ProverbsSection() {
  const [picked, setPicked] = useState(null);
  const [example, setExample] = useState("");
  const [loading, setLoading] = useState(false);

  const learnMore = async (p) => {
    setPicked(p);
    setExample("");
    setLoading(true);
    try {
      const sys = "Sen Türk dili ve kültür öğretmenisin. Türkçe öğrenen yabancılara atasözleri ve deyimleri öğretiyorsun. Türkçe yanıt ver.";
      const reply = await callAI([{role:"user", content:`"${p.tr}" atasözünü/deyimini günlük hayatta kullanılan bir diyalogla göster.\n\nFormat:\n\n💬 Örnek Diyalog: (2 kişi arasında 4-6 satırlık bir konuşma, atasözünün doğal kullanımıyla)\n\n📝 Kullanım Notu: (ne zaman, kime karşı, hangi durumda kullanılır)\n\n🔁 Benzer Atasözleri: (varsa 1-2 benzer atasözü)`}], sys, 800);
      setExample(reply);
    } catch(e) {
      setExample("Hata: " + e.message);
    }
    setLoading(false);
  };

  if (picked) return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <button onClick={()=>{setPicked(null); setExample("");}} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}><T>← Atasözleri</T></button>
      <div style={{ padding:"2rem 1.5rem", textAlign:"center", borderRadius:16, background:`linear-gradient(135deg,${RED}20,#0a0a0a)`, border:`1px solid ${RED}40`, marginBottom:16 }}>
        <div style={{ fontSize:24, fontWeight:800, lineHeight:1.4, marginBottom:12, color:"#fff" }}>"{picked.tr}"</div>
        <div style={{ fontSize:13, color:"var(--color-text-tertiary)", fontStyle:"italic", marginBottom:14 }}>"{picked.lit}"</div>
        <div style={{ fontSize:14, color:"var(--color-text-secondary)", lineHeight:1.6 }}>💡 {picked.mean}</div>
      </div>
      {loading && <div style={{ textAlign:"center", padding:"2rem", color:"var(--color-text-tertiary)" }}><T>AI örnek hazırlıyor…</T></div>}
      {example && (
        <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", whiteSpace:"pre-wrap", lineHeight:1.8, fontSize:14 }}>
          {example}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ padding:"2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>📖 Atasözleri & Deyimler</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Türk kültürünün özü — anlamı, kullanımı, örnek diyalog</T></p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:12 }}>
        {TURKISH_PROVERBS.map((p,i) => (
          <div key={i} onClick={()=>learnMore(p)}
            style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", cursor:"pointer", transition:"all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.border=`1px solid ${RED}`}
            onMouseLeave={e => e.currentTarget.style.border="1px solid var(--color-border-tertiary)"}>
            <div style={{ fontSize:15, fontWeight:700, color:RED, marginBottom:6, lineHeight:1.4 }}>"{p.tr}"</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", lineHeight:1.5 }}>{p.mean}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Turkish History Mode ──────────────────────────────────────────────────────
const HISTORY_TOPICS = [
  { id:"osmanli_genel", icon:"🏛️", title:"Osmanlı'ya Giriş", desc:"İmparatorluğun kuruluşu, yükselişi ve düşüşü" },
  { id:"fatih", icon:"⚔️", title:"Fatih ve İstanbul'un Fethi", desc:"1453 - Çağ kapatan olay" },
  { id:"kanuni", icon:"👑", title:"Kanuni Sultan Süleyman", desc:"Osmanlı'nın altın çağı" },
  { id:"tanzimat", icon:"📜", title:"Tanzimat ve Islahat", desc:"Modernleşme hareketleri" },
  { id:"kurtulus", icon:"🇹🇷", title:"Kurtuluş Savaşı", desc:"1919-1923 bağımsızlık mücadelesi" },
  { id:"ataturk", icon:"⭐", title:"Atatürk Devrimleri", desc:"Cumhuriyetin kuruluşu ve reformlar" },
  { id:"selcuklu", icon:"🦁", title:"Selçuklular ve Anadolu", desc:"Türklerin Anadolu'ya gelişi" },
  { id:"nutuk", icon:"📖", title:"Nutuk'tan Bölümler", desc:"Atatürk'ün tarihi söylevi" },
];

function HistorySection() {
  const [topic, setTopic] = useState(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);

  const study = async (t) => {
    setTopic(t);
    setContent("");
    setLoading(true);
    try {
      const sys = "Sen Türk tarihi ve dili öğretmenisin. Türkçe öğrenenlere tarihi olaylar üzerinden Türkçe öğretiyorsun. Türkçe yanıt ver, eski Osmanlıca kelimeleri ve modern Türkçe karşılıklarını göster.";
      const reply = await callAI([{role:"user", content:`"${t.title}" konusunda eğitici bir içerik üret.\n\nFormat:\n\n📚 Kısa Tarih: (4-5 cümlelik anlaşılır özet)\n\n📅 Önemli Tarihler: (3-4 önemli tarih)\n\n🔤 Dönemin Kelimeleri: (5 önemli kelime — Türkçe / Osmanlıca varsa / İngilizce / kısa açıklama)\n\n💬 Konuya Özel Cümleler: (3 tarihi bağlamda anlamlı cümle, çevirisiyle)\n\n❓ Düşündürücü Soru: (1 soru, öğrenciye bırak)`}], sys, 1200);
      setContent(reply);
    } catch(e) {
      setContent("Hata: " + e.message);
    }
    setLoading(false);
  };

  if (topic) return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <button onClick={()=>{setTopic(null); setContent("");}} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}><T>← Tarih Konuları</T></button>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:60 }}>{topic.icon}</div>
        <h2 style={{ fontSize:26, fontWeight:900, marginTop:8 }}>{topic.title}</h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}>{topic.desc}</p>
      </div>
      {loading && <div style={{ textAlign:"center", padding:"2rem", color:"var(--color-text-tertiary)" }}><T>AI tarihçi araştırıyor… 📚</T></div>}
      {content && (
        <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:`1px solid ${RED}40`, whiteSpace:"pre-wrap", lineHeight:1.8, fontSize:14 }}>
          {content}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ padding:"2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>🕌 Türk Tarihi</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Tarihi olaylar üzerinden Türkçe + Osmanlıca kelime öğren</T></p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:12 }}>
        {HISTORY_TOPICS.map(t => (
          <div key={t.id} onClick={()=>study(t)}
            style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", cursor:"pointer", transition:"all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.border=`1px solid ${RED}`}
            onMouseLeave={e => e.currentTarget.style.border="1px solid var(--color-border-tertiary)"}>
            <div style={{ fontSize:36, marginBottom:8 }}>{t.icon}</div>
            <div style={{ fontWeight:800, fontSize:15, color:RED, marginBottom:4 }}>{t.title}</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", lineHeight:1.5 }}>{t.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Türkü Mode (Folk Songs) ───────────────────────────────────────────────────
const TURKULER = [
  {
    id:"uskudar",
    title:"Üsküdar'a Gider İken",
    region:"İstanbul Türküsü",
    lyrics:[
      ["Üsküdar'a gider iken aldı da bir yağmur","Going to Üsküdar, a rain caught me"],
      ["Kâtibimin setresi uzun eteği çamur","My scribe's coat long, hem muddy"],
      ["Kâtip uykudan uyanmış gözleri mahmur","The scribe woke from sleep, his eyes sleepy"],
      ["Kâtip benim ben kâtibin el ne karışır","The scribe is mine, I am the scribe's, what business of others"],
    ],
    blanks:["yağmur","çamur","mahmur","karışır"],
  },
  {
    id:"canakkale",
    title:"Çanakkale Türküsü",
    region:"Çanakkale",
    lyrics:[
      ["Çanakkale içinde vurdular beni","They struck me down in Çanakkale"],
      ["Ölmeden mezara koydular beni","They put me in a grave before I died"],
      ["Of gençliğim eyvah","Oh my youth, alas"],
      ["Çanakkale içinde aynalı çarşı","In Çanakkale, the mirrored bazaar"],
    ],
    blanks:["beni","beni","eyvah","çarşı"],
  },
  {
    id:"memleketim",
    title:"Memleketim",
    region:"Anadolu",
    lyrics:[
      ["Senede bir gün sılaya varsam","If once a year I could reach my homeland"],
      ["Anamın elinden öpsem","Kiss my mother's hand"],
      ["Ah memleketim memleketim","Oh my country, my country"],
      ["Memleketim güzel memleketim","My country, my beautiful country"],
    ],
    blanks:["varsam","öpsem","memleketim","memleketim"],
  },
];

function TurkulerSection() {
  const [picked, setPicked] = useState(null);
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState(false);

  const startSong = (s) => {
    setPicked(s);
    setAnswers({});
    setChecked(false);
  };

  const score = () => {
    if (!picked) return 0;
    let s = 0;
    picked.blanks.forEach((blank, i) => {
      if ((answers[i]||"").trim().toLowerCase() === blank.toLowerCase()) s++;
    });
    return s;
  };

  if (picked) return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <button onClick={()=>setPicked(null)} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}><T>← Türküler</T></button>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:50 }}>🎵</div>
        <h2 style={{ fontSize:24, fontWeight:900, marginTop:6 }}>{picked.title}</h2>
        <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:4 }}>{picked.region}</div>
      </div>
      <div style={{ padding:"1.5rem", borderRadius:16, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:16 }}>
        {picked.lyrics.map(([tr, en], i) => {
          const blank = picked.blanks[i];
          const parts = tr.split(blank);
          const userAns = answers[i] || "";
          const isCorrect = checked && userAns.trim().toLowerCase() === blank.toLowerCase();
          const isWrong = checked && !isCorrect;
          return (
            <div key={i} style={{ marginBottom:18 }}>
              <div style={{ fontSize:16, lineHeight:1.8, marginBottom:4 }}>
                {parts[0]}
                <input
                  value={userAns}
                  onChange={e => setAnswers(a => ({...a, [i]: e.target.value}))}
                  disabled={checked}
                  placeholder="?"
                  style={{ display:"inline-block", padding:"4px 10px", margin:"0 4px", border:`1.5px solid ${isCorrect?"#27AE60":isWrong?"#e74c3c":RED}`, borderRadius:8, background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:15, fontFamily:"inherit", width:120, textAlign:"center", outline:"none" }}
                />
                {parts[1] || ""}
              </div>
              {checked && !isCorrect && (
                <div style={{ fontSize:11, color:"#e74c3c", marginLeft:4 }}>Doğru cevap: <strong>{blank}</strong></div>
              )}
              <div style={{ fontSize:11, color:"var(--color-text-tertiary)", fontStyle:"italic" }}>{en}</div>
            </div>
          );
        })}
      </div>
      {!checked ? (
        <button onClick={()=>setChecked(true)} style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>
          ✓ Cevapları Kontrol Et
        </button>
      ) : (
        <div>
          <div style={{ textAlign:"center", padding:"1rem", borderRadius:12, background:`${RED}10`, border:`1px solid ${RED}40`, marginBottom:10 }}>
            <div style={{ fontSize:24, fontWeight:900, color:RED }}>{score()} / {picked.blanks.length}</div>
            <div style={{ fontSize:13, color:"var(--color-text-secondary)", marginTop:4 }}>
              {score() === picked.blanks.length ? "Mükemmel! 🎉" : score() >= picked.blanks.length/2 ? "İyi iş! 👍" : "Tekrar dene 💪"}
            </div>
          </div>
          <button onClick={()=>startSong(picked)} style={{ width:"100%", padding:"10px", background:"transparent", color:RED, border:`1px solid ${RED}`, borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}>
            🔄 Tekrar Dene
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>🎵 Türkülerle Türkçe</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Halk türküleri — boşluğu doldur, Türkçe pratik yap</T></p>
        <p style={{ color:"var(--color-text-tertiary)", fontSize:11, marginTop:6 }}>(Telif hakkı olmayan geleneksel halk türküleri)</p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(250px,1fr))", gap:12 }}>
        {TURKULER.map(s => (
          <div key={s.id} onClick={()=>startSong(s)}
            style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", cursor:"pointer", transition:"all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.border=`1px solid ${RED}`}
            onMouseLeave={e => e.currentTarget.style.border="1px solid var(--color-border-tertiary)"}>
            <div style={{ fontSize:36, marginBottom:8 }}>🎵</div>
            <div style={{ fontWeight:800, fontSize:15, color:RED, marginBottom:4 }}>{s.title}</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>{s.region}</div>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginTop:8 }}>{s.blanks.length} boşluk</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Reviews ───────────────────────────────────────────────────────────────────
function ReviewsSection() {
  const _tr = useTr();
  const [reviews, setReviews] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name:"", country:"", level:"A2", rating:5, text:"" });

  useEffect(() => {
    gs("reviews").then(d => setReviews(d || []));
  }, []);

  const submit = async () => {
    if (!form.name.trim() || !form.text.trim()) return;
    const newReview = { ...form, date:new Date().toISOString(), id:Date.now() };
    const updated = [newReview, ...reviews];
    await ss("reviews", updated);
    setReviews(updated);
    setShowForm(false);
    setForm({ name:"", country:"", level:"A2", rating:5, text:"" });
  };

  const remove = async (id) => {
    if (!confirm("Bu yorumu silmek istiyor musun?")) return;
    const updated = reviews.filter(r => r.id !== id);
    await ss("reviews", updated);
    setReviews(updated);
  };

  const avgRating = reviews.length ? (reviews.reduce((s,r)=>s+r.rating,0)/reviews.length).toFixed(1) : 0;

  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>🌟 Öğrenci Yorumları</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Sertifika alan öğrencilerin geri bildirimleri</T></p>
      </div>

      {reviews.length > 0 && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:20 }}>
          <div style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center" }}>
            <div style={{ fontSize:24, fontWeight:900, color:RED }}>{avgRating}<span style={{ fontSize:14 }}>/5</span></div>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>Ortalama</div>
          </div>
          <div style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center" }}>
            <div style={{ fontSize:24, fontWeight:900, color:RED }}>{reviews.length}</div>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>Yorum</div>
          </div>
          <div style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center" }}>
            <div style={{ fontSize:24 }}>⭐⭐⭐⭐⭐</div>
            <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{reviews.filter(r=>r.rating===5).length} kez</div>
          </div>
        </div>
      )}

      {!showForm && (
        <button onClick={()=>setShowForm(true)}
          style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700, marginBottom:20 }}>
          ✍️ Yorum Ekle
        </button>
      )}

      {showForm && (
        <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:`1px solid ${RED}40`, marginBottom:20 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            <input placeholder={_tr("İsim")} value={form.name} onChange={e=>setForm(f=>({...f, name:e.target.value}))}
              style={{ padding:"10px", border:"1px solid var(--color-border-tertiary)", borderRadius:8, background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontFamily:"inherit", fontSize:14, outline:"none" }} />
            <input placeholder={_tr("Ülke (Suriye, Rusya...)")} value={form.country} onChange={e=>setForm(f=>({...f, country:e.target.value}))}
              style={{ padding:"10px", border:"1px solid var(--color-border-tertiary)", borderRadius:8, background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontFamily:"inherit", fontSize:14, outline:"none" }} />
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            <select value={form.level} onChange={e=>setForm(f=>({...f, level:e.target.value}))}
              style={{ padding:"10px", border:"1px solid var(--color-border-tertiary)", borderRadius:8, background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontFamily:"inherit", fontSize:14 }}>
              {["A1","A2","B1","B2","C1","C2"].map(l => <option key={l}>{l}</option>)}
            </select>
            <div style={{ display:"flex", gap:4, alignItems:"center", justifyContent:"center" }}>
              {[1,2,3,4,5].map(n => (
                <span key={n} onClick={()=>setForm(f=>({...f, rating:n}))}
                  style={{ fontSize:24, cursor:"pointer", filter:n<=form.rating?"none":"grayscale(1)" }}>⭐</span>
              ))}
            </div>
          </div>
          <textarea placeholder="Yorumun..." value={form.text} onChange={e=>setForm(f=>({...f, text:e.target.value}))} rows={4}
            style={{ width:"100%", padding:"10px", border:"1px solid var(--color-border-tertiary)", borderRadius:8, background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontFamily:"inherit", fontSize:14, marginBottom:10, resize:"vertical", outline:"none" }} />
          <div style={{ display:"flex", gap:8 }}>
            <button onClick={()=>setShowForm(false)} style={{ flex:1, padding:"10px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-primary)", borderRadius:8, cursor:"pointer", fontFamily:"inherit" }}><T>İptal</T></button>
            <button onClick={submit} style={{ flex:2, padding:"10px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}><T>Yayınla</T></button>
          </div>
        </div>
      )}

      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {reviews.length === 0 && !showForm && (
          <div style={{ padding:"3rem", textAlign:"center", borderRadius:14, border:"1px dashed var(--color-border-secondary)", color:"var(--color-text-tertiary)" }}>
            Henüz yorum yok. İlk yorumu sen ekle!
          </div>
        )}
        {reviews.map(r => (
          <div key={r.id} style={{ padding:"1.25rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"start", marginBottom:8 }}>
              <div>
                <div style={{ fontWeight:700, fontSize:15 }}>{r.name} <span style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>· {r.country}</span></div>
                <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginTop:2 }}>Seviye {r.level} · {new Date(r.date).toLocaleDateString("tr-TR")}</div>
              </div>
              <div>{"⭐".repeat(r.rating)}</div>
            </div>
            <div style={{ fontSize:14, lineHeight:1.6, color:"var(--color-text-secondary)" }}>{r.text}</div>
            <button onClick={()=>remove(r.id)} style={{ marginTop:8, fontSize:11, color:"var(--color-text-tertiary)", background:"transparent", border:"none", cursor:"pointer", fontFamily:"inherit" }}><T>Sil</T></button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Demo Mode & Pricing ───────────────────────────────────────────────────────
function DemoSection() {
  const [phase, setPhase] = useState("intro"); // intro | active | locked
  const [seconds, setSeconds] = useState(900); // 15 min

  useEffect(() => {
    if (phase !== "active") return;
    if (seconds <= 0) { setPhase("locked"); return; }
    const t = setTimeout(() => setSeconds(s => s-1), 1000);
    return () => clearTimeout(t);
  }, [phase, seconds]);

  const mins = Math.floor(seconds/60), secs = seconds%60;

  if (phase === "intro") return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto", textAlign:"center" }}>
      <div style={{ fontSize:60, marginBottom:16 }}>🎟️</div>
      <h2 style={{ fontSize:30, fontWeight:900 }}><T>Ücretsiz Demo Ders</T></h2>
      <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:12, lineHeight:1.6 }}>
        İlk 15 dakika tamamen ücretsiz. Türkçe seviyeni göster, yöntemini test et, sonra istersen tam derse geç.
      </p>
      <div style={{ marginTop:24, padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"left" }}>
        <div style={{ fontSize:13, color:RED, fontWeight:700, marginBottom:12 }}><T>NELER YAPACAĞIZ?</T></div>
        {[
          ["🎯","Seviye tespiti (3 dakika)"],
          ["💬","Kısa sohbet — günlük konular"],
          ["📝","Bir mini yazılı pratik"],
          ["📚","Sana özel çalışma planı önerisi"],
        ].map(([icon,text],i) => (
          <div key={i} style={{ display:"flex", gap:10, alignItems:"center", padding:"6px 0", fontSize:14 }}>
            <span style={{ fontSize:18 }}>{icon}</span>{text}
          </div>
        ))}
      </div>
      <button onClick={()=>setPhase("active")}
        style={{ marginTop:24, padding:"14px 32px", background:RED, color:"white", border:"none", borderRadius:12, cursor:"pointer", fontFamily:"inherit", fontWeight:800, fontSize:16 }}>
        🚀 Demo'yu Başlat
      </button>
    </div>
  );

  if (phase === "active") return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"1rem 1.5rem", borderRadius:14, background:`${RED}15`, border:`1px solid ${RED}`, marginBottom:20 }}>
        <div>
          <div style={{ fontSize:12, color:RED, fontWeight:700 }}>🎟️ DEMO DERS AKTİF</div>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}><T>Kalan süre</T></div>
        </div>
        <div style={{ fontSize:32, fontWeight:900, color:RED, fontVariantNumeric:"tabular-nums" }}>
          {String(mins).padStart(2,"0")}:{String(secs).padStart(2,"0")}
        </div>
      </div>
      <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:16 }}>
        <div style={{ fontSize:13, color:"var(--color-text-tertiary)", marginBottom:8 }}><T>SEVİYE TESPİTİ</T></div>
        <div style={{ fontSize:15, lineHeight:1.7 }}>
          Şimdi AI Pratik bölümüne gidebilir veya Diyalog pratiği yapabilirsin. Demo süresi boyunca tüm özellikler açık.
        </div>
      </div>
      <button onClick={()=>setPhase("locked")} style={{ width:"100%", padding:"10px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-tertiary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:13 }}>
        Demo'yu Bitir
      </button>
    </div>
  );

  // LOCKED — paywall
  return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto", textAlign:"center" }}>
      <div style={{ fontSize:60, marginBottom:16 }}>🔒</div>
      <h2 style={{ fontSize:28, fontWeight:900 }}><T>Demo Süren Doldu!</T></h2>
      <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:12, lineHeight:1.7 }}>
        Türkçe öğrenmeye devam etmek için tam derse geç. Birebir online ders, kişiselleştirilmiş plan ve sertifika.
      </p>
      <div style={{ marginTop:24, padding:"2rem", borderRadius:16, background:`linear-gradient(135deg,${RED}30,#0a0a0a)`, border:`2px solid ${RED}` }}>
        <div style={{ fontSize:14, color:RED, fontWeight:700 }}><T>TAM DERS PAKETİ</T></div>
        <div style={{ fontSize:48, fontWeight:900, color:"#fff", marginTop:8 }}>$15<span style={{ fontSize:18, color:"var(--color-text-tertiary)" }}>/ders</span></div>
        <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:4 }}>50 dakika · 1-1 online</div>
        <a href="https://buy.stripe.com/YOUR_STRIPE_LINK" target="_blank" rel="noreferrer"
          style={{ display:"block", marginTop:20, padding:"14px", background:RED, color:"white", textDecoration:"none", borderRadius:10, fontWeight:800, fontSize:15 }}>
          💳 Stripe ile Öde
        </a>
        <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginTop:10 }}>Güvenli ödeme · İptal hakkı 24 saat</div>
      </div>
      <button onClick={()=>{setPhase("intro"); setSeconds(900);}}
        style={{ marginTop:16, padding:"10px 20px", background:"transparent", color:"var(--color-text-tertiary)", border:"1px solid var(--color-border-secondary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:13 }}>
        Demo'ya Geri Dön
      </button>
    </div>
  );
}

// ── Class Mode ────────────────────────────────────────────────────────────────
function ClassroomSection() {
  const _tr = useTr();
  const [classes, setClasses] = useState([]);
  const [picked, setPicked] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [newClass, setNewClass] = useState({ name:"", level:"A1" });
  const [newAssign, setNewAssign] = useState("");

  useEffect(() => { gs("classes").then(d => setClasses(d || [])); }, []);

  const saveClasses = async (c) => { await ss("classes", c); setClasses(c); };

  const addClass = async () => {
    if (!newClass.name.trim()) return;
    const c = { ...newClass, id:Date.now(), students:[], assignments:[] };
    const updated = [...classes, c];
    await saveClasses(updated);
    setNewClass({ name:"", level:"A1" });
    setShowForm(false);
  };

  const addStudent = async (name) => {
    if (!name.trim() || !picked) return;
    const updated = classes.map(c => c.id === picked.id ? { ...c, students:[...c.students, { name, id:Date.now(), progress:0 }] } : c);
    await saveClasses(updated);
    setPicked(updated.find(c => c.id === picked.id));
  };

  const removeStudent = async (sid) => {
    if (!picked) return;
    const updated = classes.map(c => c.id === picked.id ? { ...c, students:c.students.filter(s => s.id !== sid) } : c);
    await saveClasses(updated);
    setPicked(updated.find(c => c.id === picked.id));
  };

  const addAssignment = async () => {
    if (!newAssign.trim() || !picked) return;
    const a = { id:Date.now(), text:newAssign, date:new Date().toISOString(), done:[] };
    const updated = classes.map(c => c.id === picked.id ? { ...c, assignments:[a, ...c.assignments] } : c);
    await saveClasses(updated);
    setPicked(updated.find(c => c.id === picked.id));
    setNewAssign("");
  };

  const removeClass = async (id) => {
    if (!confirm("Bu sınıfı silmek istiyor musun?")) return;
    const updated = classes.filter(c => c.id !== id);
    await saveClasses(updated);
    setPicked(null);
  };

  if (picked) {
    const [studentName, setStudentNameLocal] = ["", () => {}]; // hack - we use prompt instead
    return (
      <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
        <button onClick={()=>setPicked(null)} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}><T>← Sınıflar</T></button>
        <div style={{ padding:"1.5rem", borderRadius:14, background:`linear-gradient(135deg,${RED}20,#0a0a0a)`, border:`1px solid ${RED}40`, marginBottom:20 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"start" }}>
            <div>
              <h2 style={{ fontSize:24, fontWeight:900 }}>{picked.name}</h2>
              <div style={{ fontSize:13, color:"var(--color-text-tertiary)", marginTop:4 }}>Seviye {picked.level} · {picked.students.length} öğrenci · {picked.assignments.length} ödev</div>
            </div>
            <button onClick={()=>removeClass(picked.id)} style={{ padding:"6px 12px", background:"transparent", color:"#e74c3c", border:"1px solid #e74c3c40", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:12 }}><T>🗑️ Sil</T></button>
          </div>
        </div>

        {/* Students */}
        <div style={{ marginBottom:20 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
            <div style={{ fontSize:16, fontWeight:800 }}>👥 Öğrenciler</div>
            <button onClick={()=>{ const n = prompt("Öğrenci adı:"); if(n) addStudent(n); }}
              style={{ padding:"6px 12px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:700 }}>
              + Ekle
            </button>
          </div>
          {picked.students.length === 0 && <div style={{ padding:"1.5rem", textAlign:"center", borderRadius:10, border:"1px dashed var(--color-border-secondary)", color:"var(--color-text-tertiary)", fontSize:13 }}><T>Henüz öğrenci yok</T></div>}
          {picked.students.map(s => (
            <div key={s.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:10, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:6 }}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ width:30, height:30, borderRadius:"50%", background:`${RED}30`, display:"flex", alignItems:"center", justifyContent:"center", color:RED, fontWeight:700 }}>{s.name[0]?.toUpperCase()}</div>
                <span style={{ fontSize:14, fontWeight:600 }}>{s.name}</span>
              </div>
              <button onClick={()=>removeStudent(s.id)} style={{ background:"transparent", color:"var(--color-text-tertiary)", border:"none", cursor:"pointer", fontSize:14, fontFamily:"inherit" }}>×</button>
            </div>
          ))}
        </div>

        {/* Assignments */}
        <div>
          <div style={{ fontSize:16, fontWeight:800, marginBottom:10 }}>📚 Ödevler</div>
          <div style={{ display:"flex", gap:8, marginBottom:10 }}>
            <input value={newAssign} onChange={e=>setNewAssign(e.target.value)} placeholder={_tr("Yeni ödev (ör: 100 kelimelik kompozisyon)")}
              style={{ flex:1, padding:"9px 12px", border:"1px solid var(--color-border-tertiary)", borderRadius:8, background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontFamily:"inherit", fontSize:13, outline:"none" }} />
            <button onClick={addAssignment} style={{ padding:"9px 14px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:700 }}>+</button>
          </div>
          {picked.assignments.map(a => (
            <div key={a.id} style={{ padding:"10px 14px", borderRadius:10, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:6 }}>
              <div style={{ fontSize:14, marginBottom:4 }}>{a.text}</div>
              <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{new Date(a.date).toLocaleDateString("tr-TR")} · {a.done.length}/{picked.students.length} tamamladı</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:"2rem", maxWidth:900, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>👥 Sınıf Modu</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Birden çok öğrenciyi yönet, ödev ver, ilerlemeyi izle</T></p>
      </div>
      {!showForm && (
        <button onClick={()=>setShowForm(true)} style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700, marginBottom:16 }}>
          + Yeni Sınıf Aç
        </button>
      )}
      {showForm && (
        <div style={{ padding:"1.25rem", borderRadius:12, background:"var(--color-background-primary)", border:`1px solid ${RED}40`, marginBottom:16 }}>
          <div style={{ display:"grid", gridTemplateColumns:"3fr 1fr", gap:10, marginBottom:10 }}>
            <input placeholder={_tr("Sınıf adı (ör: A1 Pazartesi)")} value={newClass.name} onChange={e=>setNewClass(c=>({...c, name:e.target.value}))}
              style={{ padding:"10px", border:"1px solid var(--color-border-tertiary)", borderRadius:8, background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontFamily:"inherit", fontSize:14, outline:"none" }} />
            <select value={newClass.level} onChange={e=>setNewClass(c=>({...c, level:e.target.value}))}
              style={{ padding:"10px", border:"1px solid var(--color-border-tertiary)", borderRadius:8, background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontFamily:"inherit", fontSize:14 }}>
              {["A1","A2","B1","B2","C1"].map(l => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <button onClick={()=>setShowForm(false)} style={{ flex:1, padding:"9px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-primary)", borderRadius:8, cursor:"pointer", fontFamily:"inherit" }}>İptal</button>
            <button onClick={addClass} style={{ flex:2, padding:"9px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}><T>Oluştur</T></button>
          </div>
        </div>
      )}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(250px,1fr))", gap:12 }}>
        {classes.length === 0 && !showForm && (
          <div style={{ gridColumn:"1/-1", padding:"3rem", textAlign:"center", borderRadius:14, border:"1px dashed var(--color-border-secondary)", color:"var(--color-text-tertiary)" }}>
            Henüz sınıfın yok. Yeni sınıf aç!
          </div>
        )}
        {classes.map(c => (
          <div key={c.id} onClick={()=>setPicked(c)}
            style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", cursor:"pointer", transition:"all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.border=`1px solid ${RED}`}
            onMouseLeave={e => e.currentTarget.style.border="1px solid var(--color-border-tertiary)"}>
            <div style={{ fontSize:30, marginBottom:8 }}>👥</div>
            <div style={{ fontWeight:800, fontSize:17, color:RED }}>{c.name}</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:4 }}>Seviye {c.level}</div>
            <div style={{ display:"flex", gap:16, marginTop:12, fontSize:12, color:"var(--color-text-secondary)" }}>
              <span>👤 {c.students.length} öğrenci</span>
              <span>📚 {c.assignments.length} ödev</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── PWA & Notifications Info ──────────────────────────────────────────────────
function PwaSection() {
  const [notifPermission, setNotifPermission] = useState(typeof Notification !== "undefined" ? Notification.permission : "default");

  const requestNotif = async () => {
    if (typeof Notification === "undefined") { alert("Tarayıcı bildirim desteklemiyor"); return; }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      new Notification("🇹🇷 TürkçeAI", { body:"Bildirimler etkinleştirildi! Günün kelimesi her sabah gelecek." });
    }
  };

  const testNotif = () => {
    if (notifPermission !== "granted") return;
    new Notification("📚 Günün Kelimesi", { body:"Tebrikler — Aferin!" });
  };

  return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>📱 Uygulama Ayarları</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>PWA olarak yükle, bildirimleri yönet</T></p>
      </div>

      {/* PWA Install */}
      <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:14 }}>
        <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:12 }}>
          <div style={{ fontSize:36 }}>📱</div>
          <div>
            <div style={{ fontWeight:800, fontSize:17 }}>Ana Ekrana Ekle</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:2 }}>Uygulama gibi kullan, offline çalışsın</div>
          </div>
        </div>
        <div style={{ padding:"1rem", background:"var(--color-background-secondary)", borderRadius:10, fontSize:13, lineHeight:1.7 }}>
          <div style={{ fontWeight:600, marginBottom:6, color:RED }}>📲 iPhone / iPad (Safari):</div>
          1. Sayfanın altındaki <strong>Paylaş</strong> butonuna bas (□↑)<br/>
          2. <strong>"Ana Ekrana Ekle"</strong> seçeneğini seç<br/>
          3. Sağ üstte <strong>Ekle</strong>'ye bas → Uygulamada görünür
        </div>
        <div style={{ padding:"1rem", background:"var(--color-background-secondary)", borderRadius:10, fontSize:13, lineHeight:1.7, marginTop:10 }}>
          <div style={{ fontWeight:600, marginBottom:6, color:RED }}>🤖 Android (Chrome):</div>
          1. Sağ üstteki <strong>⋮</strong> menüden <strong>"Ana ekrana ekle"</strong>'ye bas<br/>
          2. <strong>Yükle</strong>'ye bas → Uygulama olarak yüklenir
        </div>
        <div style={{ marginTop:10, padding:"10px 14px", background:`${RED}10`, borderRadius:8, fontSize:12, color:"var(--color-text-secondary)" }}>
          💡 <strong>Not:</strong> Tam PWA desteği için platformun gerçek bir web sitesine deploy edilmesi gerekir (kendi domaininizde). Şu an Claude.ai içinde çalışıyor.
        </div>
      </div>

      {/* Notifications */}
      <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:14 }}>
        <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:12 }}>
          <div style={{ fontSize:36 }}>🔔</div>
          <div>
            <div style={{ fontWeight:800, fontSize:17 }}>Bildirimler</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:2 }}><T>Günün kelimesi, hatırlatmalar</T></div>
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", background:"var(--color-background-secondary)", borderRadius:10, marginBottom:10 }}>
          <span style={{ fontSize:13 }}>Durum:</span>
          <span style={{ fontSize:13, fontWeight:700, color:notifPermission==="granted"?"#27AE60":notifPermission==="denied"?"#e74c3c":"var(--color-text-tertiary)" }}>
            {notifPermission==="granted"?"✓ Etkin":notifPermission==="denied"?"✗ Engelli":"Henüz İzin Verilmedi"}
          </span>
        </div>
        {notifPermission !== "granted" && (
          <button onClick={requestNotif} style={{ width:"100%", padding:"10px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>
            🔔 Bildirimleri Etkinleştir
          </button>
        )}
        {notifPermission === "granted" && (
          <button onClick={testNotif} style={{ width:"100%", padding:"10px", background:"transparent", color:RED, border:`1px solid ${RED}`, borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>
            🧪 Test Bildirimi Gönder
          </button>
        )}
      </div>

      {/* Public Profile */}
      <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)" }}>
        <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:12 }}>
          <div style={{ fontSize:36 }}>📈</div>
          <div>
            <div style={{ fontWeight:800, fontSize:17 }}>Public Profil & Rezervasyon</div>
            <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:2 }}>Öğrenciler doğrudan senden ders alabilsin</div>
          </div>
        </div>
        <div style={{ padding:"1rem", background:"var(--color-background-secondary)", borderRadius:10, fontSize:13, lineHeight:1.8 }}>
          Deploy ettiğinde her öğretmen için public profil sayfası oluşturulabilir:<br/>
          <code style={{ background:"#0a0a0a", padding:"2px 8px", borderRadius:4, color:RED, fontSize:12, display:"inline-block", marginTop:6 }}>
            turkceai.com/ogretmen-adin
          </code>
          <div style={{ marginTop:10, color:"var(--color-text-secondary)" }}>
            • Profil bilgileri (Hakkında bölümünden)<br/>
            • Öğrenci yorumları (otomatik)<br/>
            • Rezervasyon takvimi<br/>
            • Doğrudan Stripe ödeme linki
          </div>
          <div style={{ marginTop:12, padding:"8px 12px", background:`${RED}10`, borderRadius:6, color:RED, fontSize:12 }}>
            ⚠️ Bu özellik için platformu kendi domainine deploy etmen gerekiyor (Netlify, Vercel)
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Invoice Generator ─────────────────────────────────────────────────────────
function InvoiceSection() {
  const [invoice, setInvoice] = useState({
    studentName:"", studentEmail:"", lessonDate:new Date().toISOString().slice(0,10),
    lessonTopic:"", duration:60, rate:25, currency:"USD", notes:""
  });
  const [generated, setGenerated] = useState(null);

  const total = (invoice.duration / 60) * invoice.rate;
  const invoiceNum = "INV-" + Date.now().toString().slice(-6);

  const generate = () => {
    setGenerated({ ...invoice, total, invoiceNum, generatedAt:new Date().toLocaleString("tr-TR") });
  };

  const mailtoLink = generated ? `mailto:${generated.studentEmail}?subject=${encodeURIComponent("Ders Faturası - " + generated.invoiceNum)}&body=${encodeURIComponent(
    `Merhaba ${generated.studentName},\n\n${generated.lessonDate} tarihli Türkçe dersinizin faturası:\n\nKonu: ${generated.lessonTopic}\nSüre: ${generated.duration} dakika\nÜcret: ${generated.total} ${generated.currency}\n\nÖdeme linki: https://buy.stripe.com/YOUR_STRIPE_LINK\n\nFatura no: ${generated.invoiceNum}\n\nTeşekkürler,\nOnur`)}`
    : "";

  if (generated) return (
    <div style={{ padding:"2rem", maxWidth:600, margin:"0 auto" }}>
      <button onClick={() => setGenerated(null)} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14, marginBottom:16 }}><T>← Düzenle</T></button>
      <div style={{ padding:"2rem", borderRadius:16, background:"#ffffff", color:"#111", marginBottom:14 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"start", marginBottom:24, paddingBottom:14, borderBottom:`2px solid ${RED}` }}>
          <div>
            <div style={{ fontSize:24, fontWeight:900, color:RED }}>🇹🇷 TürkçeAI</div>
            <div style={{ fontSize:11, color:"#666" }}>Onur Aslan · Türkçe Öğretmeni</div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:14, fontWeight:700 }}>FATURA</div>
            <div style={{ fontSize:11, color:"#666" }}>{generated.invoiceNum}</div>
          </div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:20 }}>
          <div>
            <div style={{ fontSize:10, color:"#999", textTransform:"uppercase", marginBottom:4 }}>Öğrenci</div>
            <div style={{ fontWeight:700 }}>{generated.studentName}</div>
            <div style={{ fontSize:12, color:"#666" }}>{generated.studentEmail}</div>
          </div>
          <div>
            <div style={{ fontSize:10, color:"#999", textTransform:"uppercase", marginBottom:4 }}>Ders Tarihi</div>
            <div style={{ fontWeight:700 }}>{generated.lessonDate}</div>
            <div style={{ fontSize:12, color:"#666" }}>{generated.generatedAt}</div>
          </div>
        </div>
        <table style={{ width:"100%", borderCollapse:"collapse", marginBottom:14 }}>
          <thead>
            <tr style={{ background:"#f5f5f5" }}>
              <th style={{ padding:"10px", textAlign:"left", fontSize:11 }}>HİZMET</th>
              <th style={{ padding:"10px", textAlign:"right", fontSize:11 }}>SÜRE</th>
              <th style={{ padding:"10px", textAlign:"right", fontSize:11 }}>TUTAR</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding:"12px 10px", fontSize:13 }}>{generated.lessonTopic || "Türkçe Dersi"}</td>
              <td style={{ padding:"12px 10px", fontSize:13, textAlign:"right" }}>{generated.duration} dk</td>
              <td style={{ padding:"12px 10px", fontSize:13, textAlign:"right", fontWeight:700 }}>{generated.total} {generated.currency}</td>
            </tr>
          </tbody>
        </table>
        <div style={{ paddingTop:14, borderTop:"2px solid #eee", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={{ fontSize:14, fontWeight:700 }}>TOPLAM</div>
          <div style={{ fontSize:22, fontWeight:900, color:RED }}>{generated.total} {generated.currency}</div>
        </div>
        {generated.notes && (
          <div style={{ marginTop:14, padding:10, background:"#f5f5f5", borderRadius:8, fontSize:12, color:"#666" }}>
            <strong>Not:</strong> {generated.notes}
          </div>
        )}
      </div>
      <div style={{ display:"flex", gap:8 }}>
        <a href={mailtoLink} style={{ flex:1, padding:"12px", background:RED, color:"white", textAlign:"center", borderRadius:10, fontFamily:"inherit", fontWeight:700, textDecoration:"none" }}>
          📧 E-posta Gönder
        </a>
        <button onClick={() => window.print()} style={{ padding:"12px 16px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-primary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}>
          🖨️ Yazdır
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ padding:"2rem", maxWidth:600, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>📅 Otomatik Faturalama</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Ders sonrası fatura üret, e-posta gönder</T></p>
      </div>
      <div style={{ padding:"1.5rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)" }}>
        {[
          ["Öğrenci Adı","studentName","Ahmed Khalil","text"],
          ["E-posta","studentEmail","ahmed@example.com","email"],
          ["Ders Tarihi","lessonDate",null,"date"],
          ["Ders Konusu","lessonTopic","A1 - Selamlaşma","text"],
        ].map(([label,key,ph,type]) => (
          <div key={key} style={{ marginBottom:12 }}>
            <label style={{ display:"block", fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4, fontWeight:600 }}>{label}</label>
            <input type={type} value={invoice[key]} placeholder={ph||""}
              onChange={e => setInvoice({...invoice, [key]:e.target.value})}
              style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", outline:"none" }} />
          </div>
        ))}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:12 }}>
          <div>
            <label style={{ display:"block", fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4, fontWeight:600 }}><T>Süre (dk)</T></label>
            <input type="number" value={invoice.duration} onChange={e => setInvoice({...invoice, duration:parseInt(e.target.value)||0})}
              style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", outline:"none" }} />
          </div>
          <div>
            <label style={{ display:"block", fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4, fontWeight:600 }}><T>Saat Ücret</T></label>
            <input type="number" value={invoice.rate} onChange={e => setInvoice({...invoice, rate:parseFloat(e.target.value)||0})}
              style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", outline:"none" }} />
          </div>
          <div>
            <label style={{ display:"block", fontSize:11, color:"var(--color-text-tertiary)", marginBottom:4, fontWeight:600 }}>Para</label>
            <select value={invoice.currency} onChange={e => setInvoice({...invoice, currency:e.target.value})}
              style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", outline:"none" }}>
              {["USD","EUR","TRY"].map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <textarea value={invoice.notes} onChange={e => setInvoice({...invoice, notes:e.target.value})} placeholder="Not (opsiyonel)" rows={2}
          style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", marginBottom:14, resize:"vertical", outline:"none" }} />
        <div style={{ padding:"14px", background:`${RED}10`, borderRadius:10, marginBottom:14, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <span style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>TOPLAM</span>
          <span style={{ fontSize:22, fontWeight:900, color:RED }}>{total.toFixed(2)} {invoice.currency}</span>
        </div>
        <button onClick={generate} disabled={!invoice.studentName || !invoice.studentEmail}
          style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700, opacity:(!invoice.studentName||!invoice.studentEmail)?0.5:1 }}>
          📄 Fatura Oluştur
        </button>
      </div>
    </div>
  );
}


// ── Public Profile ────────────────────────────────────────────────────────────
function PublicProfileSection() {
  const [copied, setCopied] = useState(false);
  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    gs("profile").then(d => setProfile(d || { name:"Onur Aslan", bio:"Marmara Üniversitesi Türkçe Öğretmenliği öğrencisi. Yabancılara Türkçe öğretiyorum.", email:"onur@turkceai.com", calendly:"" }));
    gs("testimonials").then(d => setReviews(d || []));
  }, []);

  const publicUrl = `turkceai.com/${(profile?.name||"onur").toLowerCase().replace(/\s+/g,"-")}`;

  const copyLink = () => {
    navigator.clipboard?.writeText("https://" + publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!profile) return <div style={{ padding:"2rem", textAlign:"center" }}>Yükleniyor…</div>;

  const avg = reviews.length ? (reviews.reduce((s,r) => s + r.rating, 0) / reviews.length).toFixed(1) : 0;

  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:28, fontWeight:900 }}><T>📈 Public Profil Sayfan</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}><T>Yabancı öğrencilerin görmesi için paylaşılabilir profil</T></p>
      </div>

      <div style={{ padding:"1rem 1.25rem", borderRadius:12, background:`${RED}10`, border:`1px solid ${RED}40`, marginBottom:16, display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap" }}>
        <div style={{ flex:1, minWidth:200 }}>
          <div style={{ fontSize:11, color:RED, fontWeight:700, letterSpacing:1 }}><T>PROFIL LİNKİN</T></div>
          <div style={{ fontSize:15, fontWeight:700, marginTop:2 }}>{publicUrl}</div>
        </div>
        <button onClick={copyLink} style={{ padding:"8px 16px", background:copied?"#27AE60":RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontWeight:700, fontSize:13 }}>
          {copied ? "✓ Kopyalandı" : "🔗 Kopyala"}
        </button>
      </div>

      <div style={{ marginBottom:16, fontSize:13, color:"var(--color-text-tertiary)", textAlign:"center" }}>
        ↓ Önizleme (öğrencilerin göreceği)
      </div>

      <div style={{ border:`2px solid ${RED}30`, borderRadius:20, padding:"2rem", background:"linear-gradient(135deg,#0f0f0f,#1a0a0a)" }}>
        <div style={{ textAlign:"center", marginBottom:24 }}>
          <div style={{ width:100, height:100, borderRadius:"50%", background:`linear-gradient(135deg,${RED},#8e1a12)`, display:"inline-flex", alignItems:"center", justifyContent:"center", fontSize:50, color:"white", fontWeight:900, marginBottom:12 }}>
            {profile.name?.[0]?.toUpperCase() || "O"}
          </div>
          <h2 style={{ fontSize:28, fontWeight:900 }}>{profile.name}</h2>
          <div style={{ fontSize:13, color:RED, fontWeight:600, marginTop:4 }}>🇹🇷 Türkçe Öğretmeni</div>
          <div style={{ display:"flex", gap:14, justifyContent:"center", marginTop:14, fontSize:12, color:"var(--color-text-tertiary)" }}>
            <span>⭐ {avg}/5 ({reviews.length} yorum)</span>
            <span>🌍 4 dil</span>
            <span>🎓 Marmara Üni</span>
          </div>
        </div>

        <div style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:14 }}>
          <div style={{ fontSize:11, color:RED, fontWeight:700, marginBottom:8, letterSpacing:1 }}>HAKKIMDA</div>
          <div style={{ fontSize:14, lineHeight:1.7 }}>{profile.bio}</div>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))", gap:10, marginBottom:14 }}>
          {[["💬","AI Pratik","7/24"],["📅","Demo Ders","15 dk free"],["🏆","Sertifika","A1-C1"],["🎬","Dizi Modu","6 dizi"]].map(([i,t,d]) => (
            <div key={t} style={{ padding:"1rem", borderRadius:10, background:"var(--color-background-secondary)", textAlign:"center" }}>
              <div style={{ fontSize:24 }}>{i}</div>
              <div style={{ fontSize:13, fontWeight:700 }}>{t}</div>
              <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{d}</div>
            </div>
          ))}
        </div>

        {reviews.slice(0,2).map((r,i) => (
          <div key={i} style={{ padding:"1rem", borderRadius:10, background:"var(--color-background-secondary)", marginBottom:8 }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
              <span style={{ fontSize:13, fontWeight:700 }}>{r.name} {r.country}</span>
              <span style={{ fontSize:11, color:"#FFD700" }}>{"⭐".repeat(r.rating)}</span>
            </div>
            <div style={{ fontSize:12, color:"var(--color-text-secondary)", fontStyle:"italic" }}>"{r.text}"</div>
          </div>
        ))}

        <a href={profile.calendly || "#"} target="_blank" rel="noopener noreferrer"
          style={{ display:"block", textAlign:"center", padding:"14px", background:RED, color:"white", borderRadius:12, fontFamily:"inherit", fontWeight:700, marginTop:14, textDecoration:"none" }}>
          📅 Ders Rezervasyonu Yap
        </a>
      </div>
    </div>
  );
}


// ── TTS Helper (Text-to-Speech) ───────────────────────────────────────────────
function speak(text, lang = "tr-TR") {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  const voices = window.speechSynthesis.getVoices();
  const trVoice = voices.find(v => v.lang.startsWith("tr"));
  if (trVoice) u.voice = trVoice;
  window.speechSynthesis.speak(u);
}

function SpeakButton({ text, size = 14 }) {
  const [speaking, setSpeaking] = useState(false);
  const handle = () => {
    if (speaking) { window.speechSynthesis?.cancel(); setSpeaking(false); return; }
    setSpeaking(true);
    speak(text);
    const check = setInterval(() => {
      if (!window.speechSynthesis?.speaking) { setSpeaking(false); clearInterval(check); }
    }, 300);
  };
  return (
    <button onClick={handle} title="Sesli oku"
      style={{ background:"transparent", border:"none", cursor:"pointer", fontSize:size, padding:"2px 6px", color:speaking?RED:"var(--color-text-tertiary)", flexShrink:0 }}>
      {speaking ? "⏸️" : "🔊"}
    </button>
  );
}

// ── Slide Generator ───────────────────────────────────────────────────────────
function SlideSection({ lang }) {
  const _tr = useTr();
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("A1");
  const [slides, setSlides] = useState(null);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(false);

  const sampleTopics = ["Selamlaşma","Aile üyeleri","Renkler","Sayılar","Yiyecekler","Geçmiş zaman","Şimdiki zaman","Yön tarifi","Alışveriş","Hava durumu"];

  const generate = async () => {
    if (!topic.trim()) return;
    setLoading(true); setSlides(null); setCurrent(0);
    try {
      const langNote = lang==="ar"?"Açıklamaları Arapça yaz.":lang==="ru"?"Açıklamaları Rusça yaz.":lang==="os"?"Açıklamaları Osmanlıca (Arap harfli) yaz.":lang==="tr"?"Açıklamaları Türkçe yaz.":"Write explanations in English.";
      const sys = `Sen bir Türkçe öğretmenisin. Verilen konu için ${level} seviyesinde slayt sunumu hazırla. ${langNote} Türkçe kelimeler/örnekler her zaman Türkçe kalsın. Sadece geçerli JSON döndür, markdown yok:
{
  "title": "Sunum başlığı",
  "slides": [
    {"heading":"Slayt başlığı","bullets":["madde 1","madde 2","madde 3"],"example":"Türkçe örnek cümle","note":"Kısa açıklama/ipucu"},
    ...
  ]
}
6-8 slayt yap. İlk slayt giriş, son slayt özet olsun. Her slaytta 3-4 madde.`;
      const raw = await callAI([{role:"user", content:`Konu: ${topic}`}], sys, 2500);
      const parsed = JSON.parse(raw.replace(/```json?|```/g, "").trim());
      setSlides(parsed);
    } catch(e) {
      setSlides({ error:"Slayt oluşturulamadı: " + e.message });
    }
    setLoading(false);
  };

  // SLIDE VIEW
  if (slides && !slides.error) {
    const slide = slides.slides[current];
    const isLast = current === slides.slides.length - 1;
    return (
      <div style={{ padding:"1.5rem 2rem 2rem", maxWidth:800, margin:"0 auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <button onClick={() => { setSlides(null); }} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14 }}><T>← Yeni Slayt</T></button>
          <span style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>{current+1} / {slides.slides.length}</span>
        </div>
        {/* Progress dots */}
        <div style={{ display:"flex", gap:4, marginBottom:20, justifyContent:"center" }}>
          {slides.slides.map((_,i) => (
            <div key={i} onClick={() => setCurrent(i)} style={{ width:current===i?24:8, height:8, borderRadius:4, background:current===i?RED:"var(--color-border-secondary)", cursor:"pointer", transition:"all 0.3s" }} />
          ))}
        </div>
        {/* Slide card */}
        <div style={{ minHeight:380, padding:"2.5rem", borderRadius:24, background:`linear-gradient(135deg,#1a0a0a,#0f0f0f)`, border:`1px solid ${RED}40`, display:"flex", flexDirection:"column" }}>
          <div style={{ fontSize:11, color:RED, fontWeight:700, letterSpacing:2, marginBottom:8 }}>{slides.title?.toUpperCase()}</div>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:24 }}>
            <h2 style={{ fontSize:30, fontWeight:900, lineHeight:1.2, margin:0 }}>{slide.heading}</h2>
            <SpeakButton text={slide.heading} size={20} />
          </div>
          <div style={{ flex:1 }}>
            {slide.bullets?.map((b,i) => (
              <div key={i} style={{ display:"flex", alignItems:"start", gap:10, marginBottom:14, fontSize:17, lineHeight:1.6 }}>
                <span style={{ color:RED, fontWeight:900, flexShrink:0 }}>›</span>
                <span style={{ flex:1 }}>{b}</span>
                <SpeakButton text={b} />
              </div>
            ))}
          </div>
          {slide.example && (
            <div style={{ padding:"14px 18px", borderRadius:14, background:`${RED}15`, border:`1px solid ${RED}30`, marginTop:16, display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:10, color:RED, fontWeight:700, marginBottom:4 }}>ÖRNEK</div>
                <div style={{ fontSize:18, fontWeight:600 }}>{slide.example}</div>
              </div>
              <SpeakButton text={slide.example} size={18} />
            </div>
          )}
          {slide.note && (
            <div style={{ fontSize:13, color:"var(--color-text-tertiary)", marginTop:12, fontStyle:"italic" }}>💡 {slide.note}</div>
          )}
        </div>
        {/* Navigation */}
        <div style={{ display:"flex", gap:10, marginTop:20 }}>
          <button onClick={() => setCurrent(c => Math.max(0, c-1))} disabled={current===0}
            style={{ flex:1, padding:"14px", borderRadius:12, border:"1px solid var(--color-border-secondary)", background:"transparent", color:"var(--color-text-primary)", cursor:current===0?"not-allowed":"pointer", fontFamily:"inherit", fontWeight:600, opacity:current===0?0.4:1 }}>
            ← Önceki
          </button>
          {!isLast ? (
            <button onClick={() => setCurrent(c => c+1)}
              style={{ flex:2, padding:"14px", borderRadius:12, border:"none", background:RED, color:"white", cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>
              Sonraki →
            </button>
          ) : (
            <button onClick={() => { setSlides(null); setTopic(""); }}
              style={{ flex:2, padding:"14px", borderRadius:12, border:"none", background:"#27AE60", color:"white", cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>
              ✓ Tamamlandı
            </button>
          )}
        </div>
      </div>
    );
  }

  // INPUT VIEW
  return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <div style={{ fontSize:50 }}>🎴</div>
        <h2 style={{ fontSize:28, fontWeight:900, marginTop:8 }}><T>Slayt Oluştur</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Öğrenmek istediğin konuyu yaz, AI sana slayt sunumu hazırlasın</T></p>
      </div>
      {loading ? (
        <div style={{ textAlign:"center", padding:"3rem" }}>
          <div style={{ fontSize:40, marginBottom:14 }}>🎴</div>
          <div style={{ color:"var(--color-text-secondary)" }}><T>Slaytların hazırlanıyor…</T></div>
        </div>
      ) : (
        <>
          <div style={{ marginBottom:14 }}>
            <label style={{ display:"block", fontSize:12, color:"var(--color-text-tertiary)", marginBottom:6, fontWeight:600 }}>Konu</label>
            <input value={topic} onChange={e=>setTopic(e.target.value)} onKeyDown={e=>e.key==="Enter"&&generate()}
              placeholder={_tr("Örn: Geçmiş zaman, Aile üyeleri, Renkler…")}
              style={{ width:"100%", padding:"12px 14px", borderRadius:12, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:15, fontFamily:"inherit", outline:"none" }} />
          </div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:16 }}>
            {sampleTopics.map(t => (
              <button key={t} onClick={()=>setTopic(t)}
                style={{ padding:"6px 12px", borderRadius:8, border:"1px solid var(--color-border-tertiary)", background:"transparent", color:"var(--color-text-secondary)", fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>
                {t}
              </button>
            ))}
          </div>
          <div style={{ marginBottom:16 }}>
            <label style={{ display:"block", fontSize:12, color:"var(--color-text-tertiary)", marginBottom:6, fontWeight:600 }}>Seviye</label>
            <div style={{ display:"flex", gap:6 }}>
              {["A1","A2","B1","B2","C1"].map(l => (
                <button key={l} onClick={()=>setLevel(l)}
                  style={{ flex:1, padding:"10px", borderRadius:10, border:`2px solid ${level===l?RED:"var(--color-border-tertiary)"}`, background:level===l?`${RED}20`:"transparent", color:level===l?RED:"var(--color-text-secondary)", cursor:"pointer", fontWeight:700, fontFamily:"inherit" }}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <button onClick={generate} disabled={!topic.trim()}
            style={{ width:"100%", padding:"15px", background:RED, color:"white", border:"none", borderRadius:12, cursor:topic.trim()?"pointer":"not-allowed", fontFamily:"inherit", fontWeight:700, fontSize:16, opacity:topic.trim()?1:0.5 }}>
            🎴 Slayt Oluştur
          </button>
        </>
      )}
    </div>
  );
}

// ── Streak / Activity Heatmap ─────────────────────────────────────────────────
const BADGES = [
  { id:"first", icon:"🌱", name:"İlk Adım", desc:"İlk dersini tamamla", req:p => p.sessions >= 1 },
  { id:"streak3", icon:"🔥", name:"3 Gün Seri", desc:"3 gün üst üste çalış", req:p => p.streak >= 3 },
  { id:"streak7", icon:"⚡", name:"Haftalık Savaşçı", desc:"7 gün seri", req:p => p.streak >= 7 },
  { id:"streak30", icon:"👑", name:"Ay Kralı", desc:"30 gün seri", req:p => p.streak >= 30 },
  { id:"words10", icon:"📚", name:"Kelime Avcısı", desc:"10 kelime öğren", req:p => p.wordsLearned >= 10 },
  { id:"words50", icon:"🎓", name:"Kelime Ustası", desc:"50 kelime öğren", req:p => p.wordsLearned >= 50 },
  { id:"words100", icon:"🏆", name:"Sözlük", desc:"100 kelime öğren", req:p => p.wordsLearned >= 100 },
  { id:"xp500", icon:"💎", name:"XP Avcısı", desc:"500 XP topla", req:p => p.xp >= 500 },
  { id:"sessions10", icon:"⭐", name:"Düzenli", desc:"10 ders tamamla", req:p => p.sessions >= 10 },
  { id:"sessions50", icon:"🌟", name:"Bağlı", desc:"50 ders tamamla", req:p => p.sessions >= 50 },
];

function StreakSection({ progress }) {
  const [activity, setActivity] = useState({});

  useEffect(() => {
    gs("activity").then(d => setActivity(d || {}));
  }, []);

  // Generate last 12 weeks (84 days) heatmap
  const today = new Date();
  const days = [];
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0,10);
    days.push({ date:key, count:activity[key] || 0, dow:d.getDay() });
  }
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i+7));

  const heatColor = (count) => {
    if (count === 0) return "var(--color-background-secondary)";
    if (count < 2) return `${RED}40`;
    if (count < 4) return `${RED}70`;
    if (count < 6) return `${RED}a0`;
    return RED;
  };

  const earnedBadges = BADGES.filter(b => b.req(progress));
  const lockedBadges = BADGES.filter(b => !b.req(progress));
  const totalActive = Object.keys(activity).length;

  return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <h2 style={{ fontSize:30, fontWeight:900 }}><T>🔥 Seri & Rozetler</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:15, marginTop:8 }}><T>Her gün çalış, serini koru, rozet kazan</T></p>
      </div>

      {/* Big stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))", gap:12, marginBottom:24 }}>
        <div style={{ padding:"1.25rem", borderRadius:16, background:`linear-gradient(135deg,${RED}30,#0a0a0a)`, border:`1px solid ${RED}`, textAlign:"center" }}>
          <div style={{ fontSize:36 }}>🔥</div>
          <div style={{ fontSize:32, fontWeight:900, color:RED }}>{progress.streak}</div>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}><T>Gün Seri</T></div>
        </div>
        <div style={{ padding:"1.25rem", borderRadius:16, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center" }}>
          <div style={{ fontSize:36 }}>💎</div>
          <div style={{ fontSize:32, fontWeight:900, color:RED }}>{progress.xp}</div>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>XP</div>
        </div>
        <div style={{ padding:"1.25rem", borderRadius:16, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center" }}>
          <div style={{ fontSize:36 }}>🏅</div>
          <div style={{ fontSize:32, fontWeight:900, color:RED }}>{earnedBadges.length}</div>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>Rozet</div>
        </div>
      </div>

      {/* Heatmap */}
      <div style={{ padding:"1.5rem", borderRadius:16, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:24 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
          <div style={{ fontSize:14, fontWeight:700 }}>Son 12 Hafta</div>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)" }}>{totalActive} aktif gün</div>
        </div>
        <div style={{ display:"flex", gap:3, overflowX:"auto", paddingBottom:6 }}>
          {weeks.map((week, wi) => (
            <div key={wi} style={{ display:"flex", flexDirection:"column", gap:3 }}>
              {week.map((day, di) => (
                <div key={di} title={`${day.date}: ${day.count} aktivite`}
                  style={{ width:13, height:13, borderRadius:3, background:heatColor(day.count), border:"1px solid rgba(255,255,255,0.03)" }} />
              ))}
            </div>
          ))}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:12, fontSize:10, color:"var(--color-text-tertiary)", justifyContent:"flex-end" }}>
          <span>Az</span>
          {[0,2,4,6].map(c => <div key={c} style={{ width:11, height:11, borderRadius:2, background:heatColor(c) }} />)}
          <span><T>Çok</T></span>
        </div>
      </div>

      {/* Earned badges */}
      <div style={{ marginBottom:20 }}>
        <div style={{ fontSize:14, fontWeight:700, marginBottom:12 }}>🏅 Kazanılan Rozetler ({earnedBadges.length}/{BADGES.length})</div>
        {earnedBadges.length === 0 ? (
          <div style={{ padding:"1.5rem", textAlign:"center", color:"var(--color-text-tertiary)", border:"1px dashed var(--color-border-secondary)", borderRadius:12, fontSize:13 }}>
            Henüz rozet yok. Çalışmaya başla! 💪
          </div>
        ) : (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))", gap:10 }}>
            {earnedBadges.map(b => (
              <div key={b.id} style={{ padding:"1rem", borderRadius:14, background:`linear-gradient(135deg,${RED}25,#0a0a0a)`, border:`1px solid ${RED}60`, textAlign:"center" }}>
                <div style={{ fontSize:34 }}>{b.icon}</div>
                <div style={{ fontSize:13, fontWeight:800, marginTop:4 }}>{b.name}</div>
                <div style={{ fontSize:10, color:"var(--color-text-tertiary)", marginTop:2 }}>{b.desc}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Locked badges */}
      {lockedBadges.length > 0 && (
        <div>
          <div style={{ fontSize:14, fontWeight:700, marginBottom:12, color:"var(--color-text-tertiary)" }}>🔒 Kilitli ({lockedBadges.length})</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))", gap:10 }}>
            {lockedBadges.map(b => (
              <div key={b.id} style={{ padding:"1rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", textAlign:"center", opacity:0.5 }}>
                <div style={{ fontSize:34, filter:"grayscale(1)" }}>{b.icon}</div>
                <div style={{ fontSize:13, fontWeight:800, marginTop:4 }}>{b.name}</div>
                <div style={{ fontSize:10, color:"var(--color-text-tertiary)", marginTop:2 }}>{b.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Onboarding Flow ───────────────────────────────────────────────────────────
function OnboardingFlow({ onComplete, lang }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({ goal:"", level:"", time:"" });

  const goals = [
    { id:"travel", icon:"✈️", label:"Seyahat için" },
    { id:"work", icon:"💼", label:"İş / Kariyer" },
    { id:"family", icon:"❤️", label:"Aile / Sevdiklerim" },
    { id:"culture", icon:"🎬", label:"Dizi / Kültür" },
    { id:"study", icon:"🎓", label:"Akademik / Sınav" },
    { id:"fun", icon:"🎯", label:"Hobi / Merak" },
  ];
  const levels = [
    { id:"none", icon:"🌱", label:"Hiç bilmiyorum", desc:"Sıfırdan başlıyorum" },
    { id:"basic", icon:"🌿", label:"Birkaç kelime", desc:"Merhaba, teşekkürler…" },
    { id:"medium", icon:"🌳", label:"Basit cümleler", desc:"Kendimi tanıtabilirim" },
    { id:"good", icon:"🎍", label:"İyi seviye", desc:"Sohbet edebilirim" },
  ];
  const times = [
    { id:"5", icon:"☕", label:"Günde 5 dk", desc:"Hafif tempo" },
    { id:"15", icon:"⏰", label:"Günde 15 dk", desc:"Dengeli" },
    { id:"30", icon:"🔥", label:"Günde 30 dk", desc:"Hızlı ilerleme" },
    { id:"60", icon:"🚀", label:"Günde 1 saat", desc:"Yoğun" },
  ];

  const planFor = () => {
    const lvl = answers.level === "none" ? "A1 (Başlangıç)" : answers.level === "basic" ? "A1-A2" : answers.level === "medium" ? "A2-B1" : "B1-B2";
    const goalText = goals.find(g => g.id === answers.goal)?.label || "Genel";
    return { level:lvl, goal:goalText };
  };

  const steps = [
    // Step 0: Welcome
    (
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:70, marginBottom:16 }}>🇹🇷</div>
        <h1 style={{ fontSize:34, fontWeight:900, marginBottom:12 }}>TürkçeAI'ya<br/>Hoş Geldin!</h1>
        <p style={{ fontSize:16, color:"var(--color-text-secondary)", lineHeight:1.7, maxWidth:380, margin:"0 auto 2rem" }}>
          Yapay zeka destekli Türkçe öğrenme yolculuğuna başlamadan önce seni biraz tanıyalım. Sadece 3 soru!
        </p>
        <button onClick={() => setStep(1)}
          style={{ padding:"15px 40px", background:RED, color:"white", border:"none", borderRadius:14, cursor:"pointer", fontFamily:"inherit", fontWeight:700, fontSize:17 }}>
          Başlayalım →
        </button>
        <div style={{ marginTop:16 }}>
          <button onClick={onComplete} style={{ background:"transparent", border:"none", color:"var(--color-text-tertiary)", cursor:"pointer", fontFamily:"inherit", fontSize:13 }}>
            Atla, direkt platforma gir
          </button>
        </div>
      </div>
    ),
    // Step 1: Goal
    (
      <div>
        <h2 style={{ fontSize:26, fontWeight:900, marginBottom:8, textAlign:"center" }}>Neden Türkçe öğreniyorsun?</h2>
        <p style={{ fontSize:14, color:"var(--color-text-secondary)", textAlign:"center", marginBottom:24 }}><T>Sana en uygun içeriği önerelim</T></p>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          {goals.map(g => (
            <button key={g.id} onClick={() => { setAnswers({...answers, goal:g.id}); setStep(2); }}
              style={{ padding:"1.5rem 1rem", borderRadius:16, border:`2px solid ${answers.goal===g.id?RED:"var(--color-border-tertiary)"}`, background:answers.goal===g.id?`${RED}15`:"var(--color-background-primary)", cursor:"pointer", fontFamily:"inherit", textAlign:"center" }}>
              <div style={{ fontSize:36, marginBottom:8 }}>{g.icon}</div>
              <div style={{ fontSize:14, fontWeight:700, color:"var(--color-text-primary)" }}>{g.label}</div>
            </button>
          ))}
        </div>
      </div>
    ),
    // Step 2: Level
    (
      <div>
        <h2 style={{ fontSize:26, fontWeight:900, marginBottom:8, textAlign:"center" }}>Şu an seviyem nedir?</h2>
        <p style={{ fontSize:14, color:"var(--color-text-secondary)", textAlign:"center", marginBottom:24 }}><T>Dürüst ol, doğru noktadan başlayalım</T></p>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {levels.map(l => (
            <button key={l.id} onClick={() => { setAnswers({...answers, level:l.id}); setStep(3); }}
              style={{ padding:"1.25rem", borderRadius:14, border:`2px solid ${answers.level===l.id?RED:"var(--color-border-tertiary)"}`, background:answers.level===l.id?`${RED}15`:"var(--color-background-primary)", cursor:"pointer", fontFamily:"inherit", display:"flex", alignItems:"center", gap:14, textAlign:"left" }}>
              <span style={{ fontSize:32 }}>{l.icon}</span>
              <div>
                <div style={{ fontSize:15, fontWeight:700, color:"var(--color-text-primary)" }}>{l.label}</div>
                <div style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>{l.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    ),
    // Step 3: Time
    (
      <div>
        <h2 style={{ fontSize:26, fontWeight:900, marginBottom:8, textAlign:"center" }}>Günde ne kadar vaktin var?</h2>
        <p style={{ fontSize:14, color:"var(--color-text-secondary)", textAlign:"center", marginBottom:24 }}>Sana uygun bir tempo belirleyelim</p>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          {times.map(t => (
            <button key={t.id} onClick={() => { setAnswers({...answers, time:t.id}); setStep(4); }}
              style={{ padding:"1.5rem 1rem", borderRadius:16, border:`2px solid ${answers.time===t.id?RED:"var(--color-border-tertiary)"}`, background:answers.time===t.id?`${RED}15`:"var(--color-background-primary)", cursor:"pointer", fontFamily:"inherit", textAlign:"center" }}>
              <div style={{ fontSize:36, marginBottom:8 }}>{t.icon}</div>
              <div style={{ fontSize:14, fontWeight:700, color:"var(--color-text-primary)" }}>{t.label}</div>
              <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginTop:2 }}>{t.desc}</div>
            </button>
          ))}
        </div>
      </div>
    ),
    // Step 4: Plan
    (() => {
      const plan = planFor();
      return (
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:60, marginBottom:12 }}>🎯</div>
          <h2 style={{ fontSize:28, fontWeight:900, marginBottom:8 }}>Planın Hazır!</h2>
          <p style={{ fontSize:14, color:"var(--color-text-secondary)", marginBottom:24 }}><T>Sana özel öğrenme yol haritası</T></p>
          <div style={{ padding:"1.5rem", borderRadius:16, background:`linear-gradient(135deg,${RED}20,#0a0a0a)`, border:`1px solid ${RED}40`, marginBottom:14, textAlign:"left" }}>
            <div style={{ display:"flex", justifyContent:"space-between", padding:"8px 0", borderBottom:"1px solid var(--color-border-tertiary)" }}>
              <span style={{ color:"var(--color-text-tertiary)", fontSize:13 }}><T>Başlangıç seviyen</T></span>
              <span style={{ fontWeight:700, color:RED }}>{plan.level}</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", padding:"8px 0", borderBottom:"1px solid var(--color-border-tertiary)" }}>
              <span style={{ color:"var(--color-text-tertiary)", fontSize:13 }}>Hedefin</span>
              <span style={{ fontWeight:700 }}>{plan.goal}</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", padding:"8px 0" }}>
              <span style={{ color:"var(--color-text-tertiary)", fontSize:13 }}><T>Günlük hedef</T></span>
              <span style={{ fontWeight:700 }}>{answers.time} dakika</span>
            </div>
          </div>
          <div style={{ padding:"1.25rem", borderRadius:14, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)", marginBottom:20, textAlign:"left" }}>
            <div style={{ fontSize:12, color:RED, fontWeight:700, marginBottom:10 }}>📋 ÖNERİLEN BAŞLANGIÇ</div>
            <div style={{ fontSize:14, lineHeight:1.9 }}>
              1️⃣ <strong>Seviye Testi</strong> ile tam yerini bul<br/>
              2️⃣ <strong>AI Pratik</strong> ile konuşmaya başla<br/>
              3️⃣ <strong>Flashcard</strong> ile kelime biriktir<br/>
              4️⃣ Her gün gir, <strong>serini</strong> koru 🔥
            </div>
          </div>
          <button onClick={onComplete}
            style={{ width:"100%", padding:"15px", background:RED, color:"white", border:"none", borderRadius:14, cursor:"pointer", fontFamily:"inherit", fontWeight:700, fontSize:17 }}>
            🚀 Öğrenmeye Başla
          </button>
        </div>
      );
    })(),
  ];

  return (
    <div style={{ position:"fixed", inset:0, background:"#080808", zIndex:9999, display:"flex", flexDirection:"column", padding:"2rem 1.5rem", overflowY:"auto" }}>
      {/* Progress bar */}
      {step > 0 && step < 4 && (
        <div style={{ maxWidth:500, margin:"0 auto 2rem", width:"100%" }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
            <button onClick={() => setStep(s => s-1)} style={{ background:"transparent", border:"none", color:"#666", cursor:"pointer", fontFamily:"inherit", fontSize:13 }}><T>← Geri</T></button>
            <span style={{ fontSize:12, color:"#666" }}>{step} / 3</span>
          </div>
          <div style={{ height:5, background:"#1a1a1a", borderRadius:3, overflow:"hidden" }}>
            <div style={{ height:"100%", width:`${(step/3)*100}%`, background:RED, transition:"width 0.3s" }} />
          </div>
        </div>
      )}
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center" }}>
        <div style={{ maxWidth:500, width:"100%", color:"#f0f0f0" }}>
          {steps[step]}
        </div>
      </div>
    </div>
  );
}

// ── Language field helper ─────────────────────────────────────────────────────
function transField(lang) { return lang === "ar" ? "ar" : lang === "ru" ? "ru" : lang === "os" ? "os" : "en"; }
function langName(lang) { return lang==="ar"?"Arapça":lang==="ru"?"Rusça":lang==="os"?"Osmanlıca":lang==="tr"?"Türkçe":"İngilizce"; }
function aiLangNote(lang) { return lang==="ar"?"Açıklamaları ve çevirileri Arapça yaz.":lang==="ru"?"Açıklamaları ve çevirileri Rusça yaz.":lang==="os"?"Açıklamaları Osmanlıca (Arap harfli) yaz.":lang==="tr"?"Açıklamaları Türkçe yaz.":"Write explanations in English."; }

// ── SRS Spaced Repetition Review ──────────────────────────────────────────────
// SM-2 inspired: each card gets {ease, interval, due, reps}
function srsDefaults() { return { ease:2.5, interval:0, due:Date.now(), reps:0 }; }

function srsUpdate(card, quality) {
  // quality: 0 = forgot, 1 = hard, 2 = good, 3 = easy
  let { ease = 2.5, interval = 0, reps = 0 } = card.srs || srsDefaults();
  if (quality === 0) { reps = 0; interval = 0; }
  else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.round(interval * ease);
    ease = Math.max(1.3, ease + (0.1 - (3 - quality) * (0.08 + (3 - quality) * 0.02)));
    if (quality === 1) interval = Math.max(1, Math.round(interval * 0.6));
    if (quality === 3) interval = Math.round(interval * 1.3);
  }
  const due = Date.now() + interval * 86400000;
  return { ease, interval, reps, due };
}

function ReviewSection({ lang }) {
  const [cards, setCards] = useState([]);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const tf = transField(lang);

  useEffect(() => {
    gs("flashcards").then(c => {
      const all = c || [];
      setCards(all);
      const now = Date.now();
      const due = all.filter(card => !card.srs || (card.srs.due || 0) <= now);
      setQueue(due.length ? due : all.slice(0, 10)); // if none due, review first 10
      setLoading(false);
    });
  }, []);

  const grade = async (quality) => {
    const card = queue[idx];
    const newSrs = srsUpdate(card, quality);
    const updated = cards.map(c => c.tr === card.tr ? { ...c, srs:newSrs, mastered: quality >= 2 ? c.mastered : c.mastered } : c);
    setCards(updated);
    await ss("flashcards", updated);
    if (idx + 1 >= queue.length) setDone(true);
    else { setIdx(idx + 1); setFlipped(false); }
  };

  if (loading) return <div style={{ padding:"3rem", textAlign:"center" }}>Yükleniyor…</div>;

  if (queue.length === 0) return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto", textAlign:"center" }}>
      <div style={{ fontSize:60, marginBottom:16 }}>🎉</div>
      <h2 style={{ fontSize:26, fontWeight:900 }}>Tekrar edilecek kart yok!</h2>
      <p style={{ color:"var(--color-text-secondary)", marginTop:10 }}>Sohbet ederek veya kelime ekleyerek flashcard biriktir, sonra buraya gel.</p>
    </div>
  );

  if (done) return (
    <div style={{ padding:"3rem 2rem", maxWidth:600, margin:"0 auto", textAlign:"center" }}>
      <div style={{ fontSize:60, marginBottom:16 }}>✅</div>
      <h2 style={{ fontSize:28, fontWeight:900, color:RED }}>Tekrar Tamamlandı!</h2>
      <p style={{ color:"var(--color-text-secondary)", marginTop:10 }}>{queue.length} kelime tekrar edildi. Yarın yeni tekrarlar seni bekliyor 🔥</p>
      <button onClick={() => { setDone(false); setIdx(0); setFlipped(false); }} style={{ marginTop:20, padding:"12px 24px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}><T>Tekrar Gözden Geçir</T></button>
    </div>
  );

  const card = queue[idx];
  return (
    <div style={{ padding:"2rem", maxWidth:600, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:16 }}>
        <h2 style={{ fontSize:24, fontWeight:900 }}><T>🔁 Akıllı Tekrar (SRS)</T></h2>
        <p style={{ fontSize:13, color:"var(--color-text-tertiary)", marginTop:4 }}>Bilmediğin kelimeler sık, bildiklerin seyrek çıkar</p>
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8, fontSize:13 }}>
        <span style={{ color:"var(--color-text-tertiary)" }}>{idx+1} / {queue.length}</span>
        <span style={{ color:RED, fontWeight:700 }}>🔁 Tekrar</span>
      </div>
      <div style={{ height:6, background:"var(--color-background-secondary)", borderRadius:3, overflow:"hidden", marginBottom:24 }}>
        <div style={{ height:"100%", width:`${(idx/queue.length)*100}%`, background:RED, transition:"width 0.3s" }} />
      </div>
      {/* Card */}
      <div onClick={() => setFlipped(!flipped)}
        style={{ minHeight:240, padding:"2.5rem", borderRadius:20, background:`linear-gradient(135deg,#1a0a0a,#0f0f0f)`, border:`1px solid ${RED}40`, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", cursor:"pointer", textAlign:"center" }}>
        <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginBottom:14 }}>{flipped ? langName(lang).toUpperCase() : "TÜRKÇE"}</div>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ fontSize:38, fontWeight:900, color:RED }}>{flipped ? (card[tf] || card.en) : card.tr}</div>
          {!flipped && <SpeakButton text={card.tr} size={22} />}
        </div>
        {!flipped && card.pr && <div style={{ fontSize:14, color:"var(--color-text-tertiary)", marginTop:8 }}>[{card.pr}]</div>}
        <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:20 }}>{flipped ? "" : "👆 Çevir"}</div>
      </div>
      {/* Grade buttons */}
      {flipped && (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, marginTop:16 }}>
          {[["😵","Unuttum",0,"#e74c3c"],["😓","Zor",1,"#e67e22"],["🙂","İyi",2,"#27AE60"],["😎","Kolay",3,"#2980b9"]].map(([icon,label,q,col]) => (
            <button key={q} onClick={() => grade(q)}
              style={{ padding:"12px 6px", borderRadius:12, border:`2px solid ${col}`, background:`${col}20`, color:"var(--color-text-primary)", cursor:"pointer", fontFamily:"inherit", textAlign:"center" }}>
              <div style={{ fontSize:22 }}>{icon}</div>
              <div style={{ fontSize:11, fontWeight:700, marginTop:2 }}>{label}</div>
            </button>
          ))}
        </div>
      )}
      {!flipped && (
        <button onClick={() => setFlipped(true)} style={{ width:"100%", marginTop:16, padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}><T>Cevabı Göster</T></button>
      )}
    </div>
  );
}

// ── Word Family ───────────────────────────────────────────────────────────────
function WordFamilySection({ lang }) {
  const _tr = useTr();
  const [word, setWord] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const samples = ["göz","ev","yol","su","baş","el","gel-","yaz-","sev-","bil-"];

  const analyze = async () => {
    if (!word.trim()) return;
    setLoading(true); setResult(null);
    try {
      const sys = `Sen bir Türkçe dilbilgisi uzmanısın. Verilen kelimenin kelime ailesini (türevlerini) çıkar. ${aiLangNote(lang)} Sadece geçerli JSON döndür, markdown yok:
{
  "root": "kök kelime",
  "meaning": "kökün anlamı",
  "family": [
    {"word":"türetilmiş kelime","suffix":"-ek","meaning":"anlamı","example":"örnek cümle"}
  ],
  "note": "Bu kelime ailesi hakkında kısa not"
}
8-12 türev kelime ver. Yapım eklerini göster.`;
      const raw = await callAI([{role:"user", content:`Kelime: ${word}`}], sys, 1500);
      setResult(JSON.parse(raw.replace(/```json?|```/g, "").trim()));
    } catch(e) { setResult({ error:"Oluşturulamadı: " + e.message }); }
    setLoading(false);
  };

  return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:50 }}>🌳</div>
        <h2 style={{ fontSize:26, fontWeight:900, marginTop:8 }}><T>Kelime Ailesi</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}><T>Bir kök kelime gir, türevlerini ve eklerini gör</T></p>
      </div>
      {!result && !loading && (
        <>
          <input value={word} onChange={e=>setWord(e.target.value)} onKeyDown={e=>e.key==="Enter"&&analyze()}
            placeholder={_tr("Örn: göz, ev, gel-, sev-…")}
            style={{ width:"100%", padding:"12px 14px", borderRadius:12, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:16, fontFamily:"inherit", marginBottom:12, outline:"none" }} />
          <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:16 }}>
            {samples.map(s => <button key={s} onClick={()=>setWord(s)} style={{ padding:"6px 12px", borderRadius:8, border:"1px solid var(--color-border-tertiary)", background:"transparent", color:"var(--color-text-secondary)", fontSize:13, cursor:"pointer", fontFamily:"inherit" }}>{s}</button>)}
          </div>
          <button onClick={analyze} disabled={!word.trim()} style={{ width:"100%", padding:"14px", background:RED, color:"white", border:"none", borderRadius:12, cursor:word.trim()?"pointer":"not-allowed", fontFamily:"inherit", fontWeight:700, fontSize:16, opacity:word.trim()?1:0.5 }}><T>🌳 Aileyi Göster</T></button>
        </>
      )}
      {loading && <div style={{ textAlign:"center", padding:"3rem", color:"var(--color-text-secondary)" }}>🌳 Kelime ailesi çıkarılıyor…</div>}
      {result?.error && <div style={{ padding:"1rem", borderRadius:10, background:"#e74c3c20", color:"#e74c3c" }}>{result.error}<button onClick={()=>setResult(null)} style={{ display:"block", marginTop:10, padding:"6px 14px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit" }}>Tekrar</button></div>}
      {result && !result.error && (
        <>
          <div style={{ padding:"1.5rem", borderRadius:16, background:`linear-gradient(135deg,${RED}20,#0a0a0a)`, border:`1px solid ${RED}40`, marginBottom:16, textAlign:"center" }}>
            <div style={{ fontSize:11, color:RED, fontWeight:700, letterSpacing:1 }}><T>KÖK</T></div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10, marginTop:6 }}>
              <div style={{ fontSize:36, fontWeight:900 }}>{result.root}</div>
              <SpeakButton text={result.root} size={20} />
            </div>
            <div style={{ fontSize:14, color:"var(--color-text-secondary)", marginTop:6 }}>{result.meaning}</div>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:10, marginBottom:16 }}>
            {result.family?.map((f,i) => (
              <div key={i} style={{ padding:"1rem", borderRadius:12, background:"var(--color-background-primary)", border:"1px solid var(--color-border-tertiary)" }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                  <span style={{ fontSize:16, fontWeight:800, color:RED }}>{f.word}</span>
                  <SpeakButton text={f.word} size={13} />
                  {f.suffix && <span style={{ fontSize:10, padding:"2px 6px", borderRadius:5, background:`${RED}20`, color:RED }}>{f.suffix}</span>}
                </div>
                <div style={{ fontSize:13, color:"var(--color-text-secondary)" }}>{f.meaning}</div>
                {f.example && <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:6, fontStyle:"italic" }}>"{f.example}"</div>}
              </div>
            ))}
          </div>
          {result.note && <div style={{ padding:"1rem", borderRadius:12, background:`${RED}10`, border:`1px solid ${RED}30`, fontSize:13, lineHeight:1.6, marginBottom:14 }}>💡 {result.note}</div>}
          <button onClick={()=>{setResult(null);setWord("");}} style={{ width:"100%", padding:"12px", background:RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}><T>🌳 Başka Kelime</T></button>
        </>
      )}
    </div>
  );
}

// ── PDF Worksheet Generator ───────────────────────────────────────────────────
function WorksheetSection({ lang }) {
  const _tr = useTr();
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("A1");
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    if (!topic.trim()) return;
    setLoading(true); setSheet(null);
    try {
      const sys = `Sen bir Türkçe öğretmenisin. ${level} seviyesi için bir çalışma kağıdı hazırla. ${aiLangNote(lang)} Türkçe içerik Türkçe kalsın. Sadece JSON döndür, markdown yok:
{
  "title": "Çalışma kağıdı başlığı",
  "vocab": [{"tr":"kelime","tr2":"çeviri"}],
  "fillBlanks": [{"sentence":"Cümle ___ devam","answer":"cevap"}],
  "matching": [{"left":"Türkçe","right":"çeviri"}],
  "questions": ["Açık uçlu soru 1","soru 2"]
}
vocab 8 kelime, fillBlanks 5 cümle, matching 5 çift, questions 3 soru.`;
      const raw = await callAI([{role:"user", content:`Konu: ${topic}`}], sys, 2000);
      setSheet(JSON.parse(raw.replace(/```json?|```/g, "").trim()));
    } catch(e) { setSheet({ error:"Oluşturulamadı: " + e.message }); }
    setLoading(false);
  };

  if (sheet && !sheet.error) return (
    <div style={{ padding:"2rem", maxWidth:800, margin:"0 auto" }}>
      <div style={{ display:"flex", gap:10, marginBottom:16, justifyContent:"space-between" }}>
        <button onClick={()=>setSheet(null)} style={{ background:"transparent", border:"none", color:RED, cursor:"pointer", fontFamily:"inherit", fontSize:14 }}><T>← Yeni Kağıt</T></button>
        <button onClick={()=>window.print()} style={{ padding:"8px 16px", background:RED, color:"white", border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontWeight:700, fontSize:13 }}><T>🖨️ PDF İndir / Yazdır</T></button>
      </div>
      <div id="worksheet" style={{ padding:"2.5rem", borderRadius:12, background:"#fff", color:"#111" }}>
        <div style={{ textAlign:"center", borderBottom:`2px solid ${RED}`, paddingBottom:14, marginBottom:20 }}>
          <div style={{ fontSize:22, fontWeight:900, color:RED }}>🇹🇷 {sheet.title}</div>
          <div style={{ fontSize:12, color:"#666", marginTop:4 }}>Seviye: {level} · TürkçeAI · Ad: _______________ Tarih: _______</div>
        </div>
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:800, marginBottom:10, color:RED }}>📚 1. Kelimeler</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:6 }}>
            {sheet.vocab?.map((v,i)=>(<div key={i} style={{ padding:"6px 10px", border:"1px solid #ddd", borderRadius:6, fontSize:13 }}><strong>{v.tr}</strong> — {v.tr2}</div>))}
          </div>
        </div>
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:800, marginBottom:10, color:RED }}>✏️ 2. Boşlukları Doldur</div>
          {sheet.fillBlanks?.map((f,i)=>(<div key={i} style={{ fontSize:14, marginBottom:8, lineHeight:1.8 }}>{i+1}. {f.sentence}</div>))}
        </div>
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:800, marginBottom:10, color:RED }}>🔗 3. Eşleştir</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
            <div>{sheet.matching?.map((m,i)=>(<div key={i} style={{ fontSize:13, marginBottom:6, padding:"4px 0" }}>{String.fromCharCode(97+i)}) {m.left}</div>))}</div>
            <div>{[...(sheet.matching||[])].sort(()=>Math.random()-0.5).map((m,i)=>(<div key={i} style={{ fontSize:13, marginBottom:6, padding:"4px 0" }}>___ {m.right}</div>))}</div>
          </div>
        </div>
        <div>
          <div style={{ fontSize:15, fontWeight:800, marginBottom:10, color:RED }}>💭 4. Sorular</div>
          {sheet.questions?.map((q,i)=>(<div key={i} style={{ fontSize:14, marginBottom:14 }}>{i+1}. {q}<div style={{ borderBottom:"1px solid #ccc", marginTop:8 }} /></div>))}
        </div>
        {/* Answer key */}
        <div style={{ marginTop:30, paddingTop:14, borderTop:"1px dashed #ccc" }}>
          <div style={{ fontSize:11, color:"#999", fontWeight:700 }}><T>CEVAP ANAHTARI (öğretmen için)</T></div>
          <div style={{ fontSize:11, color:"#999", marginTop:6 }}>
            Boşluklar: {sheet.fillBlanks?.map((f,i)=>`${i+1}.${f.answer}`).join("  ")}<br/>
            Eşleştirme: {sheet.matching?.map(m=>`${m.left}=${m.right}`).join("  ")}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ padding:"2rem", maxWidth:600, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:50 }}>📄</div>
        <h2 style={{ fontSize:26, fontWeight:900, marginTop:8 }}><T>Çalışma Kağıdı (PDF)</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}><T>Konu seç, AI çalışma kağıdı üretsin, PDF olarak indir/yazdır</T></p>
      </div>
      {loading ? <div style={{ textAlign:"center", padding:"3rem", color:"var(--color-text-secondary)" }}>📄 Hazırlanıyor…</div> : (
        <>
          <input value={topic} onChange={e=>setTopic(e.target.value)} onKeyDown={e=>e.key==="Enter"&&generate()}
            placeholder={_tr("Konu: Aile, Renkler, Geçmiş zaman…")}
            style={{ width:"100%", padding:"12px 14px", borderRadius:12, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:15, fontFamily:"inherit", marginBottom:14, outline:"none" }} />
          <div style={{ display:"flex", gap:6, marginBottom:16 }}>
            {["A1","A2","B1","B2","C1"].map(l=>(<button key={l} onClick={()=>setLevel(l)} style={{ flex:1, padding:"10px", borderRadius:10, border:`2px solid ${level===l?RED:"var(--color-border-tertiary)"}`, background:level===l?`${RED}20`:"transparent", color:level===l?RED:"var(--color-text-secondary)", cursor:"pointer", fontWeight:700, fontFamily:"inherit" }}>{l}</button>))}
          </div>
          <button onClick={generate} disabled={!topic.trim()} style={{ width:"100%", padding:"14px", background:RED, color:"white", border:"none", borderRadius:12, cursor:topic.trim()?"pointer":"not-allowed", fontFamily:"inherit", fontWeight:700, fontSize:16, opacity:topic.trim()?1:0.5 }}><T>📄 Çalışma Kağıdı Oluştur</T></button>
        </>
      )}
    </div>
  );
}

// ── Homework / Share Link ─────────────────────────────────────────────────────
function HomeworkSection({ lang }) {
  const _tr = useTr();
  const [mode, setMode] = useState("create"); // create | shared
  const [title, setTitle] = useState("");
  const [words, setWords] = useState([{ tr:"", tr2:"" }]);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [sharedData, setSharedData] = useState(null);
  const [studyIdx, setStudyIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Check URL hash for shared homework on mount
  useEffect(() => {
    try {
      const hash = window.location.hash;
      if (hash.startsWith("#hw=")) {
        const decoded = JSON.parse(decodeURIComponent(escape(atob(hash.slice(4)))));
        setSharedData(decoded);
        setMode("shared");
      }
    } catch(e) {}
  }, []);

  const addWord = () => setWords([...words, { tr:"", tr2:"" }]);
  const updateWord = (i, field, val) => {
    const next = [...words]; next[i][field] = val; setWords(next);
  };
  const removeWord = (i) => setWords(words.filter((_,j) => j !== i));

  const generate = () => {
    const valid = words.filter(w => w.tr.trim() && w.tr2.trim());
    if (!title.trim() || valid.length === 0) return;
    const data = { t:title, w:valid, d:new Date().toISOString().slice(0,10) };
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(data))));
    const link = `${window.location.origin}${window.location.pathname}#hw=${encoded}`;
    setGeneratedLink(link);
  };

  const copyLink = () => {
    navigator.clipboard?.writeText(generatedLink);
    setCopied(true); setTimeout(()=>setCopied(false), 2000);
  };

  // SHARED VIEW (student opens link)
  if (mode === "shared" && sharedData) {
    const card = sharedData.w[studyIdx];
    return (
      <div style={{ padding:"2rem", maxWidth:600, margin:"0 auto" }}>
        <div style={{ textAlign:"center", marginBottom:20 }}>
          <div style={{ fontSize:11, color:RED, fontWeight:700, letterSpacing:1 }}><T>ÖĞRETMENİNDEN ÖDEV</T></div>
          <h2 style={{ fontSize:24, fontWeight:900, marginTop:6 }}>{sharedData.t}</h2>
          <p style={{ fontSize:13, color:"var(--color-text-tertiary)" }}>{sharedData.w.length} kelime · {sharedData.d}</p>
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8, fontSize:13 }}>
          <span style={{ color:"var(--color-text-tertiary)" }}>{studyIdx+1} / {sharedData.w.length}</span>
        </div>
        <div style={{ height:6, background:"var(--color-background-secondary)", borderRadius:3, overflow:"hidden", marginBottom:20 }}>
          <div style={{ height:"100%", width:`${((studyIdx+1)/sharedData.w.length)*100}%`, background:RED }} />
        </div>
        <div onClick={()=>setFlipped(!flipped)} style={{ minHeight:200, padding:"2.5rem", borderRadius:20, background:`linear-gradient(135deg,#1a0a0a,#0f0f0f)`, border:`1px solid ${RED}40`, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", cursor:"pointer", textAlign:"center" }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ fontSize:34, fontWeight:900, color:RED }}>{flipped ? card.tr2 : card.tr}</div>
            {!flipped && <SpeakButton text={card.tr} size={20} />}
          </div>
          <div style={{ fontSize:12, color:"var(--color-text-tertiary)", marginTop:16 }}>👆 Çevir</div>
        </div>
        <div style={{ display:"flex", gap:10, marginTop:16 }}>
          <button onClick={()=>{setStudyIdx(Math.max(0,studyIdx-1));setFlipped(false);}} disabled={studyIdx===0} style={{ flex:1, padding:"12px", borderRadius:10, border:"1px solid var(--color-border-secondary)", background:"transparent", color:"var(--color-text-primary)", cursor:studyIdx===0?"not-allowed":"pointer", fontFamily:"inherit", opacity:studyIdx===0?0.4:1 }}><T>← Önceki</T></button>
          {studyIdx+1 < sharedData.w.length ? (
            <button onClick={()=>{setStudyIdx(studyIdx+1);setFlipped(false);}} style={{ flex:2, padding:"12px", borderRadius:10, border:"none", background:RED, color:"white", cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>Sonraki →</button>
          ) : (
            <button onClick={()=>{setMode("create");setSharedData(null);window.location.hash="";}} style={{ flex:2, padding:"12px", borderRadius:10, border:"none", background:"#27AE60", color:"white", cursor:"pointer", fontFamily:"inherit", fontWeight:700 }}>✓ Bitti</button>
          )}
        </div>
      </div>
    );
  }

  // CREATE VIEW (teacher)
  return (
    <div style={{ padding:"2rem", maxWidth:700, margin:"0 auto" }}>
      <div style={{ textAlign:"center", marginBottom:"1.5rem" }}>
        <div style={{ fontSize:50 }}>🔗</div>
        <h2 style={{ fontSize:26, fontWeight:900, marginTop:8 }}><T>Ödev Paylaş</T></h2>
        <p style={{ color:"var(--color-text-secondary)", fontSize:14, marginTop:6 }}><T>Kelime listesi oluştur, link üret, öğrencine gönder. Tıklayan öğrenci direkt çalışmaya başlar.</T></p>
      </div>
      {!generatedLink ? (
        <>
          <input value={title} onChange={e=>setTitle(e.target.value)} placeholder={_tr("Ödev başlığı (örn: 1. Hafta Kelimeleri)")}
            style={{ width:"100%", padding:"12px 14px", borderRadius:12, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-primary)", color:"var(--color-text-primary)", fontSize:15, fontFamily:"inherit", marginBottom:14, outline:"none" }} />
          <div style={{ fontSize:13, fontWeight:700, marginBottom:8, color:"var(--color-text-secondary)" }}>Kelimeler</div>
          {words.map((w,i) => (
            <div key={i} style={{ display:"flex", gap:8, marginBottom:8 }}>
              <input value={w.tr} onChange={e=>updateWord(i,"tr",e.target.value)} placeholder={_tr("Türkçe")}
                style={{ flex:1, padding:"10px 12px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", outline:"none" }} />
              <input value={w.tr2} onChange={e=>updateWord(i,"tr2",e.target.value)} placeholder={_tr("Çeviri")}
                style={{ flex:1, padding:"10px 12px", borderRadius:10, border:"1px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", color:"var(--color-text-primary)", fontSize:14, fontFamily:"inherit", outline:"none" }} />
              {words.length > 1 && <button onClick={()=>removeWord(i)} style={{ padding:"0 12px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"#e74c3c", borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}>×</button>}
            </div>
          ))}
          <button onClick={addWord} style={{ width:"100%", padding:"10px", background:"transparent", border:"1px dashed var(--color-border-secondary)", color:"var(--color-text-secondary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit", marginBottom:16 }}><T>+ Kelime Ekle</T></button>
          <button onClick={generate} disabled={!title.trim()} style={{ width:"100%", padding:"14px", background:RED, color:"white", border:"none", borderRadius:12, cursor:title.trim()?"pointer":"not-allowed", fontFamily:"inherit", fontWeight:700, fontSize:16, opacity:title.trim()?1:0.5 }}><T>🔗 Link Oluştur</T></button>
        </>
      ) : (
        <div style={{ padding:"1.5rem", borderRadius:16, background:`linear-gradient(135deg,${RED}20,#0a0a0a)`, border:`1px solid ${RED}40`, textAlign:"center" }}>
          <div style={{ fontSize:40, marginBottom:10 }}>✅</div>
          <div style={{ fontSize:16, fontWeight:800, marginBottom:14 }}><T>Ödev linki hazır!</T></div>
          <div style={{ padding:"10px 14px", borderRadius:10, background:"var(--color-background-secondary)", fontSize:12, wordBreak:"break-all", marginBottom:14, color:"var(--color-text-secondary)" }}>{generatedLink}</div>
          <button onClick={copyLink} style={{ width:"100%", padding:"12px", background:copied?"#27AE60":RED, color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontWeight:700, marginBottom:8 }}>{copied ? "✓ Kopyalandı!" : "🔗 Linki Kopyala"}</button>
          <button onClick={()=>{setGeneratedLink("");setTitle("");setWords([{tr:"",tr2:""}]);}} style={{ width:"100%", padding:"10px", background:"transparent", border:"1px solid var(--color-border-secondary)", color:"var(--color-text-secondary)", borderRadius:10, cursor:"pointer", fontFamily:"inherit" }}><T>Yeni Ödev</T></button>
          <div style={{ fontSize:11, color:"var(--color-text-tertiary)", marginTop:12, lineHeight:1.5 }}>💡 Bu linki WhatsApp/e-posta ile öğrencine gönder. Tıklayınca direkt kelimeleri çalışmaya başlar.</div>
        </div>
      )}
    </div>
  );
}

// ── Nav Translations (5 languages) ────────────────────────────────────────────
const NAV_T = {
  // Categories
  "🎓 Öğren":      { en:"🎓 Learn", ar:"🎓 تعلّم", ru:"🎓 Учить", os:"🎓 اوگرن" },
  "🎯 Pratik":     { en:"🎯 Practice", ar:"🎯 تمرين", ru:"🎯 Практика", os:"🎯 مشق" },
  "🇹🇷 Kültür":    { en:"🇹🇷 Culture", ar:"🇹🇷 ثقافة", ru:"🇹🇷 Культура", os:"🇹🇷 ثقافت" },
  "📊 İlerleme":   { en:"📊 Progress", ar:"📊 التقدّم", ru:"📊 Прогресс", os:"📊 ترقّی" },
  "👨‍🏫 Öğretmen":  { en:"👨‍🏫 Teacher", ar:"👨‍🏫 المعلّم", ru:"👨‍🏫 Учитель", os:"👨‍🏫 معلّم" },
  "⚙️ Diğer":      { en:"⚙️ More", ar:"⚙️ المزيد", ru:"⚙️ Другое", os:"⚙️ دیگر" },
  // Items
  "Ana Sayfa":       { en:"Home", ar:"الرئيسية", ru:"Главная", os:"آنا صحیفه" },
  "AI Pratik":       { en:"AI Practice", ar:"تمرين الذكاء", ru:"AI Практика", os:"ذكا مشقی" },
  "Slayt":           { en:"Slides", ar:"شرائح", ru:"Слайды", os:"اسلایت" },
  "Flashcard":       { en:"Flashcards", ar:"بطاقات", ru:"Карточки", os:"كلمه قارتی" },
  "Akıllı Tekrar":   { en:"Smart Review", ar:"مراجعة ذكية", ru:"Умное повторение", os:"عاقل تكرار" },
  "Kelime Ailesi":   { en:"Word Family", ar:"عائلة الكلمة", ru:"Семья слов", os:"كلمه عائله‌سی" },
  "Osmanlıca Harfler":{ en:"Ottoman Letters", ar:"حروف عثمانية", ru:"Османские буквы", os:"عثمانلی حروفاتی" },
  "Dilbilgisi":      { en:"Grammar", ar:"القواعد", ru:"Грамматика", os:"صرف و نحو" },
  "Müfredat":        { en:"Curriculum", ar:"المنهج", ru:"Программа", os:"مفردات" },
  "Yazma Testi":     { en:"Typing Test", ar:"اختبار كتابة", ru:"Тест письма", os:"یازی امتحانی" },
  "Kelime Oyunu":    { en:"Word Game", ar:"لعبة الكلمات", ru:"Игра слов", os:"كلمه اویونی" },
  "Telaffuz":        { en:"Pronunciation", ar:"النطق", ru:"Произношение", os:"تلفّظ" },
  "Kompozisyon":     { en:"Composition", ar:"إنشاء", ru:"Сочинение", os:"انشا" },
  "Diyalog":         { en:"Dialogue", ar:"حوار", ru:"Диалог", os:"مكالمه" },
  "Hikaye":          { en:"Story", ar:"قصة", ru:"История", os:"حكایه" },
  "Yazı Tahtası":    { en:"Drawing Board", ar:"لوح الكتابة", ru:"Доска письма", os:"یازی تختەسی" },
  "Eski Metin":      { en:"Old Text", ar:"نص قديم", ru:"Старый текст", os:"اسكی متن" },
  "Dizi Modu":       { en:"TV Series", ar:"المسلسلات", ru:"Сериалы", os:"دیزی اصولی" },
  "Mutfak":          { en:"Cuisine", ar:"المطبخ", ru:"Кухня", os:"مطبخ" },
  "Atasözleri":      { en:"Proverbs", ar:"أمثال", ru:"Пословицы", os:"آتا سوزلری" },
  "Türküler":        { en:"Folk Songs", ar:"أغاني شعبية", ru:"Народные песни", os:"تركولر" },
  "Tarih":           { en:"History", ar:"التاريخ", ru:"История", os:"تاریخ" },
  "Hakkında":        { en:"About", ar:"حول", ru:"О нас", os:"حقّنده" },
  "İlerleme":        { en:"Progress", ar:"التقدّم", ru:"Прогресс", os:"ترقّی" },
  "Seri & Rozetler": { en:"Streak & Badges", ar:"السلسلة والأوسمة", ru:"Серия и значки", os:"سلسله و نشانلر" },
  "Hata Analitiği":  { en:"Error Analytics", ar:"تحليل الأخطاء", ru:"Анализ ошибок", os:"خطا تحلیلی" },
  "Sertifika":       { en:"Certificate", ar:"الشهادة", ru:"Сертификат", os:"سرتیفیكا" },
  "Öğrenciler":      { en:"Students", ar:"الطلاب", ru:"Студенты", os:"طلبه‌لر" },
  "Sınıf Yönetimi":  { en:"Classroom", ar:"إدارة الصف", ru:"Класс", os:"صنف اداره‌سی" },
  "Rezervasyon":     { en:"Booking", ar:"الحجز", ru:"Бронь", os:"رزرواسیون" },
  "Demo Ders":       { en:"Demo Lesson", ar:"درس تجريبي", ru:"Демо урок", os:"دیمو درسی" },
  "Fatura":          { en:"Invoice", ar:"فاتورة", ru:"Счёт", os:"فاتوره" },
  "Çalışma Kağıdı":  { en:"Worksheet", ar:"ورقة عمل", ru:"Рабочий лист", os:"چالشمه كاغدی" },
  "Ödev Paylaş":     { en:"Share Homework", ar:"مشاركة الواجب", ru:"Поделиться ДЗ", os:"اودو پایلاش" },
  "Yorumlar":        { en:"Reviews", ar:"المراجعات", ru:"Отзывы", os:"یوروملر" },
  "Public Profil":   { en:"Public Profile", ar:"الملف العام", ru:"Публичный профиль", os:"عمومی پروفایل" },
  "Fiyatlar":        { en:"Pricing", ar:"الأسعار", ru:"Цены", os:"فیاتلر" },
  "Ayarlar & PWA":   { en:"Settings & PWA", ar:"الإعدادات", ru:"Настройки", os:"آیارلر" },
  "Profil":          { en:"Profile", ar:"الملف", ru:"Профиль", os:"پروفایل" },
};
function navT(title, lang) {
  if (lang === "tr") return title;
  return NAV_T[title]?.[lang] || title;
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [section, setSection] = useState("home");
  const [openCat, setOpenCat] = useState(null);
  const [lang, setLang] = useState("en");
  const [messages, setMessages] = useState([
    { role:"assistant", content:"Merhaba! 👋 I'm your Turkish AI tutor.\n\nAsk me anything about Turkish, or tap one of the quick options. Vocabulary from our chat is saved automatically as flashcards!" },
  ]);
  const [progress, setProgress] = useState({ sessions:0, wordsLearned:0, xp:0, streak:0, lastSession:"" });
  const [toast, setToast] = useState("");
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    gs("progress").then((p) => { if (p) setProgress(p); });
    gs("lang").then((l) => { if (l) setLang(l); });
    // Show onboarding for first-time visitors
    try {
      if (!localStorage.getItem("onboarded")) setShowOnboarding(true);
    } catch(e) {}
  }, []);

  const finishOnboarding = () => {
    try { localStorage.setItem("onboarded", "1"); } catch(e) {}
    setShowOnboarding(false);
  };

  // Track daily activity for heatmap
  const logActivity = useCallback(async () => {
    const today = new Date().toISOString().slice(0,10);
    const act = (await gs("activity")) || {};
    act[today] = (act[today] || 0) + 1;
    await ss("activity", act);
  }, []);

  const updateProg = useCallback(async (up) => {
    const updated = { ...progress, ...up };
    setProgress(updated); await ss("progress", updated);
  }, [progress]);

  const onSessionInc = useCallback(() => {
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    const streak = progress.lastSession === today ? progress.streak
      : progress.lastSession === yesterday ? progress.streak + 1 : 1;
    updateProg({ sessions:progress.sessions + 1, xp:progress.xp + 10, streak, lastSession:today });
    logActivity();
  }, [progress, updateProg, logActivity]);

  const onWordsAdded = useCallback((n) => {
    updateProg({ wordsLearned:progress.wordsLearned + n, xp:progress.xp + n * 20 });
    setToast(`✓ ${n} new word${n === 1 ? "" : "s"} saved to flashcards!`);
  }, [progress, updateProg]);

  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");

  const isDark = theme === "dark" || (theme === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  const changeTheme = (t) => { setTheme(t); localStorage.setItem("theme", t); };

  const darkVars = `
    --color-background-primary:#111111;
    --color-background-secondary:#1a1a1a;
    --color-background-tertiary:#080808;
    --color-border-tertiary:#222222;
    --color-border-secondary:#2a2a2a;
    --color-text-primary:#f0f0f0;
    --color-text-secondary:#888888;
    --color-text-tertiary:#444444;
  `;
  const lightVars = `
    --color-background-primary:#ffffff;
    --color-background-secondary:#f5f5f5;
    --color-background-tertiary:#eeeeee;
    --color-border-tertiary:#e0e0e0;
    --color-border-secondary:#cccccc;
    --color-text-primary:#111111;
    --color-text-secondary:#555555;
    --color-text-tertiary:#999999;
  `;

  const toggleLang = async () => {
    const cycle = { en:"ar", ar:"ru", ru:"tr", tr:"os", os:"en" };
    const nl = cycle[lang] || "en";
    setLang(nl); await ss("lang", nl);
  };

  const langBtnLabel = lang === "en" ? "عربي" : lang === "ar" ? "Русский" : lang === "ru" ? "Türkçe" : lang === "tr" ? "عثمانلیجه" : "English";

  const lbl = L[lang];
  const navItems = [
    { id:"home", label:lbl.home },
    { id:"practice", label:lbl.practice },
    { id:"cards", label:lbl.cards },
    { id:"progress", label:lbl.progress },
    { id:"dizi", label:lbl.dizi },
    { id:"students", label:"👥 Students" },
    { id:"reservations", label:"📅 Rezervasyon" },
    { id:"certificate", label:"🏆 Sertifika" },
    { id:"game", label:"⚡ Kelime Oyunu" },
    { id:"typing", label:"⌨️ Yazma Testi" },
    { id:"pronunciation", label:"🎙️ Telaffuz" },
    { id:"story", label:"📖 Hikaye" },
    { id:"curriculum", label:"🗺️ Müfredat" },
    { id:"pricing", label:"💰 Fiyatlar" },
    { id:"profile", label:lbl.profile },
  ];

  const renderSection = () => {
    switch (section) {
      case "practice": return <ChatSection lang={lang} messages={messages} setMessages={setMessages} onSessionInc={onSessionInc} onWordsAdded={onWordsAdded} />;
      case "cards": return <FlashcardSection lang={lang} />;
      case "progress": return <ProgressSection lang={lang} progress={progress} />;
      case "slides": return <SlideSection lang={lang} />;
      case "review": return <ReviewSection lang={lang} />;
      case "wordfamily": return <WordFamilySection lang={lang} />;
      case "worksheet": return <WorksheetSection lang={lang} />;
      case "homework": return <HomeworkSection lang={lang} />;
      case "streak": return <StreakSection progress={progress} />;
      case "dizi": return <DiziSection lang={lang} />;
      case "students": return <StudentsSection />;
      case "reservations": return <ReservationSection />;
      case "certificate": return <CertificateSection />;
      case "game": return <WordGameSection lang={lang} />;
      case "typing": return <TypingQuizSection lang={lang} />;
      case "pronunciation": return <PronunciationSection lang={lang} />;
      case "story": return <StorySection lang={lang} />;
      case "curriculum": return <CurriculumSection setSection={setSection} />;
      case "pricing": return <PricingSection setSection={setSection} />;
      case "harfler": return <OttomanLettersSection />;
      case "grammar": return <GrammarSection />;
      case "kompozisyon": return <CompositionSection />;
      case "dialog": return <DialogueSection />;
      case "analytics": return <ErrorAnalyticsSection />;
      case "cuisine": return <CuisineSection />;
      case "proverbs": return <ProverbsSection />;
      case "turkuler": return <TurkulerSection />;
      case "history": return <HistorySection />;
      case "reviews": return <ReviewsSection />;
      case "demo": return <DemoSection />;
      case "classroom": return <ClassroomSection />;
      case "settings": return <PwaSection />;
      case "fatura": return <InvoiceSection />;
      case "publicprofil": return <PublicProfileSection />;
      case "yazi": return <OttomanDrawingSection />;
      case "eski": return <OttomanTextSection />;
      case "about": return <AboutSection />;
      case "profile": return <ProfileSection lang={lang} />;
      default: return (
        <>
          {/* Hero */}
          <div style={{ padding:"5rem 2rem 3rem", textAlign:"center", position:"relative", overflow:"hidden" }}>
            {/* Background glow */}
            <div style={{ position:"absolute", top:"50%", left:"50%", transform:"translate(-50%,-50%)", width:600, height:400, background:`radial-gradient(ellipse, ${RED}18 0%, transparent 70%)`, pointerEvents:"none" }} />
            <div style={{ maxWidth:600, margin:"0 auto", position:"relative" }}>
              <div style={{ display:"inline-flex", alignItems:"center", gap:8, padding:"6px 16px", borderRadius:20, border:`1px solid ${RED}44`, background:`${RED}11`, marginBottom:"1.5rem" }}>
                <div style={{ width:6, height:6, borderRadius:"50%", background:"#27AE60", boxShadow:"0 0 8px #27AE60" }} />
                <span style={{ fontSize:12, color:"#aaa", fontWeight:500 }}>AI-Powered Turkish Learning</span>
              </div>
              <h1 style={{ fontSize:"clamp(2.5rem,6vw,4.5rem)", fontWeight:900, letterSpacing:"-3px", lineHeight:1, marginBottom:"1.25rem", color:"#fff" }}>
                {lbl.heroH1}<br /><span style={{ color:RED, textShadow:`0 0 40px ${RED}66` }}>{lbl.heroH2}</span>
              </h1>
              <p style={{ fontSize:17, color:"#666", lineHeight:1.7, maxWidth:430, margin:"0 auto 2.5rem" }}>{lbl.heroSub}</p>
              <div style={{ display:"flex", gap:12, justifyContent:"center", flexWrap:"wrap" }}>
                <button onClick={() => setSection("practice")} style={{ padding:"14px 28px", background:`linear-gradient(135deg, ${RED}, #8e1a12)`, color:"white", border:"none", borderRadius:12, fontSize:15, fontWeight:700, cursor:"pointer", fontFamily:"inherit", boxShadow:`0 4px 20px ${RED}44` }}>{lbl.heroCTA}</button>
                <button onClick={() => setSection("curriculum")} style={{ padding:"14px 22px", background:"#1a1a1a", border:"1px solid #2a2a2a", borderRadius:12, fontSize:15, cursor:"pointer", fontFamily:"inherit", color:"#aaa" }}><T>🗺️ Müfredat</T></button>
              </div>
              <div style={{ display:"flex", gap:40, justifyContent:"center", marginTop:"4rem", flexWrap:"wrap" }}>
                {[["500+","Students"],["6","TV Shows"],["24/7","AI Tutor"],["4","Languages"]].map(([n, lab]) => (
                  <div key={lab} style={{ textAlign:"center" }}>
                    <div style={{ fontSize:24, fontWeight:900, color:"#fff" }}>{n}</div>
                    <div style={{ fontSize:12, color:"#444", marginTop:3 }}>{lab}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Feature cards grid */}
          <div style={{ padding:"0 2rem 2rem", maxWidth:900, margin:"0 auto" }}>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:12, marginBottom:"2rem" }}>
              {[
                { id:"practice", icon:"💬", title:"AI Practice", desc:"Chat with AI tutor", grad:"linear-gradient(135deg,#1a1a2e,#16213e)" },
                { id:"pronunciation", icon:"🎙️", title:"Telaffuz Puanı", desc:"1-10 score your Turkish", grad:"linear-gradient(135deg,#1a1a1a,#2d1b1b)" },
                { id:"dizi", icon:"🎬", title:"Dizi Mode", desc:"Learn via TV shows", grad:"linear-gradient(135deg,#1a1a1a,#1b2d1b)" },
                { id:"typing", icon:"⌨️", title:"Yazma Testi", desc:"Type answers to learn", grad:"linear-gradient(135deg,#1a1a1a,#2d2b1b)" },
                { id:"story", icon:"📖", title:"Hikaye Modu", desc:"Read Turkish stories", grad:"linear-gradient(135deg,#1a1a1a,#1b1b2d)" },
                { id:"game", icon:"⚡", title:"Kelime Oyunu", desc:"Speed word game", grad:"linear-gradient(135deg,#1a1a1a,#2d1b2d)" },
              ].map(f => (
                <div key={f.id} onClick={() => setSection(f.id)}
                  style={{ padding:"1.25rem", borderRadius:16, background:f.grad, border:"1px solid #1f1f1f", cursor:"pointer", transition:"all 0.2s" }}
                  onMouseEnter={e => e.currentTarget.style.border=`1px solid ${RED}44`}
                  onMouseLeave={e => e.currentTarget.style.border="1px solid #1f1f1f"}>
                  <div style={{ fontSize:28, marginBottom:10 }}>{f.icon}</div>
                  <div style={{ fontWeight:700, fontSize:14, marginBottom:4, color:"#fff" }}>{f.title}</div>
                  <div style={{ fontSize:12, color:"#555" }}>{f.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <DailyWord lang={lang} />
          <div style={{ borderTop:"1px solid #151515", margin:"0 2rem" }} />
          <ChatSection lang={lang} messages={messages} setMessages={setMessages} onSessionInc={onSessionInc} onWordsAdded={onWordsAdded} />
        </>
      );
    }
  };

  const NAV_CATEGORIES = [
    { cat:"🎓 Öğren", items:[
      { label:"💬", id:"practice", title:"AI Pratik" },
      { label:"🎴", id:"slides", title:"Slayt" },
      { label:"🃏", id:"cards", title:"Flashcard" },
      { label:"🔁", id:"review", title:"Akıllı Tekrar" },
      { label:"🌳", id:"wordfamily", title:"Kelime Ailesi" },
      { label:"🪶", id:"harfler", title:"Osmanlıca Harfler" },
      { label:"📐", id:"grammar", title:"Dilbilgisi" },
      { label:"🗺️", id:"curriculum", title:"Müfredat" },
    ]},
    { cat:"🎯 Pratik", items:[
      { label:"⌨️", id:"typing", title:"Yazma Testi" },
      { label:"⚡", id:"game", title:"Kelime Oyunu" },
      { label:"🎙️", id:"pronunciation", title:"Telaffuz" },
      { label:"📝", id:"kompozisyon", title:"Kompozisyon" },
      { label:"🗣️", id:"dialog", title:"Diyalog" },
      { label:"📖", id:"story", title:"Hikaye" },
      { label:"✍️", id:"yazi", title:"Yazı Tahtası" },
      { label:"📜", id:"eski", title:"Eski Metin" },
    ]},
    { cat:"🇹🇷 Kültür", items:[
      { label:"🎬", id:"dizi", title:"Dizi Modu" },
      { label:"🍽️", id:"cuisine", title:"Mutfak" },
      { label:"📖", id:"proverbs", title:"Atasözleri" },
      { label:"🎵", id:"turkuler", title:"Türküler" },
      { label:"🕌", id:"history", title:"Tarih" },
      { label:"🇹🇷", id:"about", title:"Hakkında" },
    ]},
    { cat:"📊 İlerleme", items:[
      { label:"📊", id:"progress", title:"İlerleme" },
      { label:"🔥", id:"streak", title:"Seri & Rozetler" },
      { label:"📊", id:"analytics", title:"Hata Analitiği" },
      { label:"🏆", id:"certificate", title:"Sertifika" },
    ]},
    { cat:"👨‍🏫 Öğretmen", items:[
      { label:"👥", id:"students", title:"Öğrenciler" },
      { label:"👨‍🏫", id:"classroom", title:"Sınıf Yönetimi" },
      { label:"📅", id:"reservations", title:"Rezervasyon" },
      { label:"🎟️", id:"demo", title:"Demo Ders" },
      { label:"💸", id:"fatura", title:"Fatura" },
      { label:"📄", id:"worksheet", title:"Çalışma Kağıdı" },
      { label:"🔗", id:"homework", title:"Ödev Paylaş" },
      { label:"🌟", id:"reviews", title:"Yorumlar" },
      { label:"📈", id:"publicprofil", title:"Public Profil" },
    ]},
    { cat:"⚙️ Diğer", items:[
      { label:"💰", id:"pricing", title:"Fiyatlar" },
      { label:"⚙️", id:"settings", title:"Ayarlar & PWA" },
      { label:"👤", id:"profile", title:"Profil" },
    ]},
  ];
  // Flat list for breadcrumb lookups
  const NAV_GROUPS = [{ label:"🏠", id:"home", title:"Ana Sayfa" }, ...NAV_CATEGORIES.flatMap(c => c.items)];

  if (showOnboarding) return <OnboardingFlow onComplete={finishOnboarding} lang={lang} />;

  return (
    <LangContext.Provider value={lang}>
    <div style={{ minHeight:"100vh", background:isDark?"#080808":"#f0f0f0", fontFamily:"var(--font-sans)", direction:(lang === "ar" || lang === "os") ? "rtl" : "ltr", color:isDark?"#f0f0f0":"#111" }}>
      <style>{`
        :root { ${isDark ? darkVars : lightVars} }
        * { box-sizing: border-box; }
        input, textarea, select { color-scheme: ${isDark?"dark":"light"}; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: ${isDark?"#111":"#eee"}; }
        ::-webkit-scrollbar-thumb { background: ${isDark?"#333":"#ccc"}; border-radius: 2px; }
        @keyframes bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-6px)}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
        .sf { animation: fadeIn 0.18s ease; }
        .nav-item:hover { background: ${isDark?"#1f1f1f":"#e8e8e8"} !important; }
      `}</style>

      {/* Top bar */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"0.7rem 1.25rem", borderBottom:`1px solid ${isDark?"#1a1a1a":"#e0e0e0"}`, background:isDark?"#0d0d0d":"#ffffff", position:"sticky", top:0, zIndex:100, gap:10 }}>
        {/* Logo */}
        <div style={{ display:"flex", alignItems:"center", gap:10, cursor:"pointer", flexShrink:0 }} onClick={() => setSection("home")}>
          <div style={{ width:32, height:32, borderRadius:8, background:`linear-gradient(135deg,${RED},#8e1a12)`, display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:900, fontSize:16 }}>T</div>
          <span style={{ fontWeight:800, fontSize:15, color:isDark?"#fff":"#111", letterSpacing:"-0.5px", whiteSpace:"nowrap" }}>Türkçe<span style={{ color:RED }}>AI</span></span>
        </div>

        {/* Categorized nav */}
        <div style={{ flex:1, overflowX:"auto", display:"flex", gap:4, padding:"4px", background:isDark?"#141414":"#f0f0f0", borderRadius:12, border:`1px solid ${isDark?"#1f1f1f":"#e0e0e0"}`, scrollbarWidth:"none" }}>
          <button onClick={() => { setSection("home"); setOpenCat(null); }} className="nav-item"
            style={{ display:"flex", alignItems:"center", gap:5, padding:"7px 12px", borderRadius:9, border:"none", background:section==="home"?`linear-gradient(135deg,${RED}cc,#8e1a12cc)`:"transparent", color:section==="home"?"#fff":isDark?"#999":"#666", cursor:"pointer", fontSize:13, fontFamily:"inherit", fontWeight:600, flexShrink:0, whiteSpace:"nowrap" }}>
            <span style={{ fontSize:15 }}>🏠</span> {navT("Ana Sayfa", lang)}
          </button>
          {NAV_CATEGORIES.map(c => {
            const hasActive = c.items.some(i => i.id === section);
            return (
              <button key={c.cat} onClick={() => setOpenCat(openCat === c.cat ? null : c.cat)} className="nav-item"
                style={{ display:"flex", alignItems:"center", gap:5, padding:"7px 12px", borderRadius:9, border:"none", background:hasActive?`linear-gradient(135deg,${RED}cc,#8e1a12cc)`:openCat===c.cat?(isDark?"#1f1f1f":"#e8e8e8"):"transparent", color:hasActive?"#fff":isDark?"#999":"#666", cursor:"pointer", fontSize:13, fontFamily:"inherit", fontWeight:600, flexShrink:0, whiteSpace:"nowrap" }}>
                {navT(c.cat, lang)} <span style={{ fontSize:9, opacity:0.7 }}>▾</span>
              </button>
            );
          })}
        </div>

        {/* Right controls */}
        <div style={{ display:"flex", alignItems:"center", gap:6, flexShrink:0 }}>
          {/* Theme switcher */}
          <div style={{ display:"flex", background:isDark?"#1a1a1a":"#e8e8e8", borderRadius:8, padding:2, gap:1, border:`1px solid ${isDark?"#2a2a2a":"#d0d0d0"}` }}>
            {[["🌑","dark"],["☀️","light"],["💻","system"]].map(([icon, t]) => (
              <button key={t} onClick={() => changeTheme(t)} title={t}
                style={{ padding:"4px 7px", borderRadius:6, border:"none", background:theme===t?(isDark?"#333":"#fff"):"transparent", cursor:"pointer", fontSize:13, transition:"all 0.15s" }}>
                {icon}
              </button>
            ))}
          </div>
          {/* Lang */}
          <button onClick={toggleLang} style={{ padding:"5px 10px", borderRadius:7, border:`1px solid ${isDark?"#2a2a2a":"#d0d0d0"}`, background:isDark?"#1a1a1a":"#f5f5f5", color:RED, cursor:"pointer", fontSize:11, fontFamily:"inherit", fontWeight:700, whiteSpace:"nowrap" }}>
            {langBtnLabel}
          </button>
        </div>
      </div>

      {/* Dropdown panel */}
      {openCat && (
        <>
          <div onClick={() => setOpenCat(null)} style={{ position:"fixed", inset:0, zIndex:90 }} />
          <div style={{ position:"sticky", top:54, zIndex:95, background:isDark?"#0d0d0d":"#fff", borderBottom:`1px solid ${isDark?"#1f1f1f":"#e0e0e0"}`, padding:"12px 1.25rem", boxShadow:"0 8px 24px rgba(0,0,0,0.3)" }}>
            <div style={{ maxWidth:1100, margin:"0 auto" }}>
              <div style={{ fontSize:12, color:RED, fontWeight:700, marginBottom:10, letterSpacing:1 }}>{navT(openCat, lang)}</div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))", gap:8 }}>
                {NAV_CATEGORIES.find(c => c.cat === openCat)?.items.map(item => (
                  <button key={item.id} onClick={() => { setSection(item.id); setOpenCat(null); }}
                    style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderRadius:10, border:`1px solid ${section===item.id?RED:isDark?"#1f1f1f":"#e0e0e0"}`, background:section===item.id?`${RED}15`:isDark?"#141414":"#f8f8f8", color:isDark?"#f0f0f0":"#111", cursor:"pointer", fontFamily:"inherit", textAlign:"left", transition:"all 0.15s" }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = RED}
                    onMouseLeave={e => e.currentTarget.style.borderColor = section===item.id?RED:(isDark?"#1f1f1f":"#e0e0e0")}>
                    <span style={{ fontSize:22, flexShrink:0 }}>{item.label}</span>
                    <span style={{ fontSize:13, fontWeight:600 }}>{navT(item.title, lang)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Breadcrumb */}
      {section !== "home" && (
        <div style={{ padding:"0.5rem 1.25rem", borderBottom:`1px solid ${isDark?"#111":"#e8e8e8"}`, background:isDark?"#0a0a0a":"#f8f8f8" }}>
          <span style={{ fontSize:11, color:isDark?"#333":"#bbb" }}>TürkçeAI</span>
          <span style={{ fontSize:11, color:isDark?"#2a2a2a":"#ccc", margin:"0 6px" }}>›</span>
          <span style={{ fontSize:11, color:isDark?"#666":"#888" }}>{navT(NAV_GROUPS.find(n=>n.id===section)?.title || section, lang)}</span>
        </div>
      )}

      <div className="sf">{renderSection()}</div>

      <footer style={{ borderTop:`1px solid ${isDark?"#151515":"#e0e0e0"}`, padding:"1.5rem", textAlign:"center", color:isDark?"#333":"#bbb", fontSize:13, marginTop:"2rem" }}>
        <span style={{ fontWeight:700, color:RED }}>🇹🇷 TürkçeAI</span> · AI-powered Turkish learning
      </footer>
      <Toast msg={toast} onDone={() => setToast("")} />
    </div>
    </LangContext.Provider>
  );
}
