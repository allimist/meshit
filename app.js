const STORAGE_KEY = "meshitProgress";
const SETTINGS_KEY = "meshitSettings";
// "תמונה 26", "בתמונה "81"", "תמונות 84 ו-85", "תמונות 92 + 93"
const SIGN_REGEX = /תמונ(?:ה|ות)\s*"?(\d+(?:\s*(?:\+|ו\s*[-–]?|,)\s*\d+)*)/g;

function extractSignNumbers(text) {
  const nums = [];
  for (const m of text.matchAll(SIGN_REGEX)) {
    for (const n of m[1].match(/\d+/g)) {
      if (!nums.includes(n)) nums.push(n);
    }
  }
  return nums;
}

function t(key, ...args) {
  const value = UI_TEXT[settings.lang][key];
  return typeof value === "function" ? value(...args) : value;
}
const isEn = () => settings.lang === "en";
const categoryName = (c) => (isEn() && CATEGORY_EN[c]) || c;
const examName = (e) => (isEn() && EXAM_EN[e]) || e;
const licenseLabel = (license) => (isEn() ? LICENSE_LABEL_EN[license] : LICENSE_INFO[license].label);
const questionText = (q) => (isEn() && q.questionEn) || q.question;
const answerText = (a) => (isEn() && a.textEn) || a.text;

// Sign numbers are always read from the Hebrew text (the English is display-only).
function renderSigns(container, text, withCaption = false) {
  const nums = extractSignNumbers(text);
  container.innerHTML = "";
  nums.forEach((n) => {
    const img = document.createElement("img");
    img.src = `assets/signs/${n}.png`;
    img.alt = t("image", n);
    img.title = t("image", n);
    img.loading = "lazy";
    if (withCaption) {
      const figure = document.createElement("figure");
      const caption = document.createElement("figcaption");
      caption.textContent = t("image", n);
      figure.append(img, caption);
      container.appendChild(figure);
    } else {
      container.appendChild(img);
    }
  });
  container.hidden = nums.length === 0;
}
const AUTO_ADVANCE_DELAY = 1100;

// Maps official משיט license numbers to the Exam_Types values that actually
// appear in the xls data. Some licenses (21 sailing, 40 commercial ship, 50
// small tug, 60 international) have no distinct theory-exam tag in this
// dataset, so they're listed with an empty array and shown as unavailable.
const LICENSE_INFO = {
  11: { label: "משיט 11 — אופנוע ים", exams: ["עיוני ימאות א"] },
  12: { label: "משיט 12 — סירת מנוע עוצמה א׳", exams: ["עיוני ימאות ב"] },
  13: { label: "משיט 13 — סירת מנוע עוצמה ב׳", exams: ["עוצמה ב"] },
  20: { label: "משיט 20 — סירת נוסעים בשכר", exams: ["עיוני ספינה בשכר"] },
  21: { label: "משיט 21 — מפרשית", exams: [] },
  30: {
    label: "משיט 30 — סקיפר, שיט חופי",
    exams: ["עיוני ימאות ג", "עיוני מכונאות", "עיוני ניווט ב (מכשירים)"],
  },
  40: { label: "משיט 40 — ספינה מסחרית", exams: [] },
  50: { label: "משיט 50 — ספינה גוררת קטנה", exams: [] },
  60: { label: "משיט 60 — סקיפר, שיט בינלאומי", exams: [] },
};

const els = {
  score: document.getElementById("score"),
  progressBar: document.getElementById("progressBar"),
  progressFill: document.getElementById("progressFill"),
  licenseCard: document.getElementById("licenseCard"),
  licenseList: document.getElementById("licenseList"),
  practiceList: document.getElementById("practiceList"),
  flagsRefLink: document.getElementById("flagsRefLink"),
  emptyLicenseCard: document.getElementById("emptyLicenseCard"),
  emptyLicenseText: document.getElementById("emptyLicenseText"),
  emptyLicenseBackBtn: document.getElementById("emptyLicenseBackBtn"),
  examCard: document.getElementById("examCard"),
  examList: document.getElementById("examList"),
  changeLicenseFromExamBtn: document.getElementById("changeLicenseFromExamBtn"),
  currentLicenseLabel: document.getElementById("currentLicenseLabel"),
  topicCard: document.getElementById("topicCard"),
  topicList: document.getElementById("topicList"),
  topicTotalCount: document.getElementById("topicTotalCount"),
  changeExamBtn: document.getElementById("changeExamBtn"),
  currentExamLabel: document.getElementById("currentExamLabel"),
  quizCard: document.getElementById("quizCard"),
  doneCard: document.getElementById("doneCard"),
  doneSummary: document.getElementById("doneSummary"),
  questionCategory: document.getElementById("questionCategory"),
  questionNumber: document.getElementById("questionNumber"),
  questionBankNumber: document.getElementById("questionBankNumber"),
  questionText: document.getElementById("questionText"),
  questionSigns: document.getElementById("questionSigns"),
  situationDiagram: document.getElementById("situationDiagram"),
  answers: document.getElementById("answers"),
  feedback: document.getElementById("feedback"),
  nextBtn: document.getElementById("nextBtn"),
  skipBtn: document.getElementById("skipBtn"),
  changeTopicBtn: document.getElementById("changeTopicBtn"),
  restartBtn: document.getElementById("restartBtn"),
  doneChangeTopicBtn: document.getElementById("doneChangeTopicBtn"),
  doneChangeLicenseBtn: document.getElementById("doneChangeLicenseBtn"),
  resetProgressBtn: document.getElementById("resetProgressBtn"),
  settingsBtn: document.getElementById("settingsBtn"),
  settingsOverlay: document.getElementById("settingsOverlay"),
  closeSettingsBtn: document.getElementById("closeSettingsBtn"),
  settingsLicenseSelect: document.getElementById("settingsLicenseSelect"),
  settingsThemeToggle: document.getElementById("settingsThemeToggle"),
  settingsAutoAdvanceToggle: document.getElementById("settingsAutoAdvanceToggle"),
  settingsShuffleQuestionsToggle: document.getElementById("settingsShuffleQuestionsToggle"),
  settingsShuffleAnswersToggle: document.getElementById("settingsShuffleAnswersToggle"),
  settingsLanguageSelect: document.getElementById("settingsLanguageSelect"),
  langBtn: document.getElementById("langBtn"),
};

let settings = loadSettings();
let allQuestions = [];
let licenseQuestions = [];
let examQuestions = [];
let selectedLicense = null;
let selectedExam = null;
let selectedCategory = null;
let questions = [];
let currentIndex = 0;
let sessionResults = [];
let autoAdvanceTimer = null;
let currentScreen = null;
let answerButtons = []; // [{ btn, answer }] for the question on screen
let lastResult = null; // result of the question on screen, null while unanswered
let englishLoaded = null; // promise, set once questions.en.json is requested

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveProgress(progress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    return {
      theme: stored.theme === "light" ? "light" : "dark",
      autoAdvance: stored.autoAdvance !== false,
      shuffleQuestions: stored.shuffleQuestions === true,
      shuffleAnswers: stored.shuffleAnswers !== false,
      lang: stored.lang === "en" ? "en" : "he",
    };
  } catch {
    return { theme: "dark", autoAdvance: true, shuffleQuestions: false, shuffleAnswers: true, lang: "he" };
  }
}

function saveSettings(partial) {
  const next = { ...settings, ...partial };
  settings = next;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", settings.theme);
}

function openSettings() {
  els.settingsThemeToggle.checked = settings.theme === "light";
  els.settingsAutoAdvanceToggle.checked = settings.autoAdvance;
  els.settingsShuffleQuestionsToggle.checked = settings.shuffleQuestions;
  els.settingsShuffleAnswersToggle.checked = settings.shuffleAnswers;
  els.settingsLicenseSelect.value = selectedLicense || "";
  els.settingsLanguageSelect.value = settings.lang;
  els.settingsOverlay.hidden = false;
}

function closeSettings() {
  els.settingsOverlay.hidden = true;
}

function renderSettingsLicenseSelect() {
  els.settingsLicenseSelect.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = t("choosePlaceholder");
  els.settingsLicenseSelect.appendChild(placeholder);

  Object.entries(LICENSE_INFO).forEach(([license, info]) => {
    const count = countQuestionsForExams(info.exams);
    const option = document.createElement("option");
    option.value = license;
    option.textContent = licenseLabel(license);
    option.disabled = count === 0;
    els.settingsLicenseSelect.appendChild(option);
  });
}

function recordAnswer(questionId, result) {
  const progress = loadProgress();
  const entry = progress[questionId] || { attempts: 0, correct: 0, incorrect: 0 };
  entry.attempts += 1;
  if (result === "correct") {
    entry.correct += 1;
  } else {
    entry.incorrect += 1;
  }
  entry.lastResult = result;
  entry.lastAnsweredAt = new Date().toISOString();
  progress[questionId] = entry;
  saveProgress(progress);
}

applyTheme();

function shuffle(array) {
  const copy = array.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function updateScore() {
  const correctCount = sessionResults.filter((r) => r === "correct").length;
  els.score.textContent = t("score", correctCount, sessionResults.length);
}

function updateProgressBar() {
  const pct = (currentIndex / questions.length) * 100;
  els.progressFill.style.width = `${pct}%`;
}

// Flag practice (not tied to any exam): one question per international code
// flag, in image order. Meanings follow the question bank's wording where it
// has one (B, A, O, Q) and the International Code of Signals otherwise.
const FLAG_PRACTICE = "דגלי קוד בינלאומיים";
const FLAGS = [
  { image: 91, letter: "U", meaning: "אתה מתקדם לקראת סכנה." },
  { image: 92, letter: "N", meaning: "לא (שלילה)." },
  { image: 93, letter: "C", meaning: "כן (חיוב)." },
  { image: 94, letter: "T", meaning: "התרחק ממני, אני עוסק בדיג במכמורת זוגית." },
  { image: 95, letter: "B", meaning: "אני נושא, טוען או פורק מטען מסוכן." },
  { image: 96, letter: "S", meaning: "המנועים שלי פועלים לאחור." },
  { image: 97, letter: "G", meaning: "אני זקוק לנתב (פיילוט)." },
  { image: 98, letter: "A", meaning: "יש לי צוללים במים, התרחק ממני (לפחות 200 מ') והאט." },
  { image: 99, letter: "K", meaning: "אני מבקש ליצור איתך קשר." },
  { image: 100, letter: "H", meaning: "יש נתב (פיילוט) על הסיפון." },
  { image: 101, letter: "L", meaning: "עצור את כלי השייט שלך מיד." },
  { image: 102, letter: "D", meaning: "התרחק ממני, אני מתמרן בקושי." },
  { image: 103, letter: "I", meaning: "אני משנה את כיווני שמאלה." },
  { image: 104, letter: "O", meaning: "אדם בים!" },
  { image: 105, letter: "E", meaning: "אני משנה את כיווני ימינה." },
  { image: 106, letter: "Q", meaning: "ספינתי בריאה, מבקש רשות לפעולה חופשית בנמל." },
  { image: 107, letter: "X", meaning: "הפסק את ביצוע כוונותיך ושים לב לאותותיי." },
  { image: 108, letter: "P", meaning: "בנמל: כל הצוות לחזור לספינה, הספינה עומדת להפליג." },
  { image: 109, letter: "F", meaning: "אני מושבת, צור איתי קשר." },
  { image: 110, letter: "V", meaning: "אני זקוק לסיוע." },
];

// Lights practice (not tied to any exam): one question per light picture
// (images 1–74, as in lights_detection.pdf). verified: true means the meaning
// comes from the question bank's own answer for that picture; false means it
// was read from the picture per COLREGs and is shown as "לא מאומת במאגר".
// Picture conventions (from the verified ones): green left + red right = bow
// view; green only = starboard side, heading right; red only = port side,
// heading left; a lone low white = stern light (view from astern).
const LIGHTS_PRACTICE = "זיהוי אורות";
const LIGHTS = [
  { image: 1, verified: true, meaning: "מפרשית, מבט מלפנים (חרטומה אליך)." },
  { image: 2, verified: false, meaning: "כלי שייט המוגבל בשל שוקעו (3 אדומים), מעל 50 מ', מבט מלפנים." },
  { image: 3, verified: false, meaning: "כלי שייט העוסק בחפירה עם מכשול בצד האורות האדומים, עושה דרכו – מבט מאחור." },
  { image: 4, verified: false, meaning: "כלי שייט העוסק בדייג (לא מכמורת) עם ציוד דייג הנמשך מעל 150 מ', עושה דרכו – מבט מאחור." },
  { image: 5, verified: false, meaning: "כלי שייט ממוכן מעל 50 מ', מבט מלפנים." },
  { image: 6, verified: true, meaning: "גוררת ונגרר המפליגים שמאלה." },
  { image: 7, verified: false, meaning: "כלי שייט ללא שליטה העושה דרכו, מבט מאחור." },
  { image: 8, verified: true, meaning: "ספינת דייג, מבט מלפנים." },
  { image: 9, verified: false, meaning: "כלי שייט העוסק בפינוי מוקשים (3 ירוקים), מבט מלפנים – יש להתרחק 1000 מ'." },
  { image: 10, verified: false, meaning: "ספינת נתב, מבט מלפנים." },
  { image: 11, verified: false, meaning: "גוררת המוגבלת בכושרה לתמרן ונגרר, דופן שמאל (מפליגים שמאלה)." },
  { image: 12, verified: false, meaning: "כלי שייט ממוכן מעל 50 מ', דופן שמאל (מפליג שמאלה)." },
  { image: 13, verified: true, meaning: "מפרשית המפליגה שמאלה." },
  { image: 14, verified: true, meaning: "מפרשית (עם אורות תורן אדום מעל ירוק), דופן ימין." },
  { image: 15, verified: false, meaning: "כלי שייט ממוכן מתחת ל-50 מ', מבט מלפנים." },
  { image: 16, verified: true, meaning: "רחפת, מבט מלפנים." },
  { image: 17, verified: true, meaning: "ירכתי גוררת ונגרר." },
  { image: 18, verified: false, meaning: "רחפת, מבט מאחור." },
  { image: 19, verified: false, meaning: "ספינת דייג במכמורת מעל 50 מ', דופן ימין (מפליגה ימינה)." },
  { image: 20, verified: false, meaning: "כלי שייט ללא שליטה העושה דרכו, מבט ישר מאחור." },
  { image: 21, verified: true, meaning: "ספינת נתב, מבט מאחור." },
  { image: 22, verified: true, meaning: "כלי שייט המוגבל בכושרו לתמרן, מעל 50 מ', עושה דרכו – דופן שמאל." },
  { image: 23, verified: false, meaning: "גוררת המוגבלת בכושרה לתמרן ונגרר, מבט מאחור." },
  { image: 24, verified: true, meaning: "מפרשית (עם אורות תורן אדום מעל ירוק) החוצה שמאלה." },
  { image: 25, verified: false, meaning: "כלי שייט המוגבל בשל שוקעו, מעל 50 מ', דופן ימין (מפליג ימינה)." },
  { image: 26, verified: true, meaning: "מחפר עם אורות מכשול – המכשול בצד האורות האדומים, עוברים בצד הירוקים." },
  { image: 27, verified: true, meaning: "אור לבן יחיד: כלי שייט עוגן מתחת ל-50 מ', או אור ירכתיים." },
  { image: 28, verified: true, meaning: "גוררת, אורך הגרירה פחות מ-200 מ', מבט מלפנים." },
  { image: 29, verified: false, meaning: "ספינת דייג במכמורת המטילה את רשתותיה (2 לבנים אנכיים), מבט מאחור." },
  { image: 30, verified: true, meaning: "כלי שייט ממוכן מתחת ל-50 מ', דופן שמאל (חוצה מימין לשמאל)." },
  { image: 31, verified: false, meaning: "כלי שייט העוסק בפינוי מוקשים, דופן ימין." },
  { image: 32, verified: false, meaning: "כלי שייט העוסק בפינוי מוקשים, מבט מאחור." },
  { image: 33, verified: true, meaning: "כלי שייט ללא שליטה, דופן שמאל." },
  { image: 34, verified: false, meaning: "ספינת נתב, דופן ימין (מפליגה ימינה)." },
  { image: 35, verified: true, meaning: "כלי שייט המוגבל בכושרו לתמרן, מבט מלפנים." },
  { image: 36, verified: false, meaning: "כלי שייט ממוכן מעל 50 מ' (2 אורות תורן), מבט מלפנים." },
  { image: 37, verified: false, meaning: "מפרשית (עם אורות תורן אדום מעל ירוק), מבט מאחור." },
  { image: 38, verified: true, meaning: "כלי שייט המוגבל בשל שוקעו (3 אדומים), מבט מאחור." },
  { image: 39, verified: true, meaning: "אוניה על שרטון." },
  { image: 40, verified: false, meaning: "רחפת, דופן ימין (מפליגה ימינה)." },
  { image: 41, verified: false, meaning: "כלי שייט ממוכן מעל 50 מ', דופן ימין (מפליג ימינה)." },
  { image: 42, verified: true, meaning: "כלי שייט המוגבל בכושרו לתמרן, מבט מאחור." },
  { image: 43, verified: true, meaning: "כלי שייט ממוכן מתחת ל-50 מ', מפליג ימינה." },
  { image: 44, verified: false, meaning: "כלי שייט ממוכן מעל 50 מ' המתקרב אליך בזווית (רואים את שני אורות הצד)." },
  { image: 45, verified: false, meaning: "כלי שייט ללא שליטה העושה דרכו, דופן ימין." },
  { image: 46, verified: true, meaning: "ספינת נתב המפליגה שמאלה." },
  { image: 47, verified: true, meaning: "גוררת המוגבלת בכושרה לתמרן, מבט מלפנים." },
  { image: 48, verified: true, meaning: "מפרשית המפליגה ימינה." },
  { image: 49, verified: false, meaning: "כלי שייט המוגבל בשל שוקעו, מעל 50 מ', דופן שמאל (מפליג שמאלה)." },
  { image: 50, verified: false, meaning: "כלי שייט העוסק בחפירה עם מכשול בצד האורות האדומים, עושה דרכו – מבט מלפנים." },
  { image: 51, verified: true, meaning: "ספינת דייג (שאינה מכמורת, למשל דייג חכות), דופן ימין." },
  { image: 52, verified: false, meaning: "כלי שייט ממוכן מעל 50 מ', דופן שמאל (חוצה מימין לשמאל)." },
  { image: 53, verified: true, meaning: "גוררת ונגרר, דופן ימין." },
  { image: 54, verified: false, meaning: "כלי שייט העוסק בחפירה, עושה דרכו – דופן ימין, המכשול בצד האורות האדומים." },
  { image: 55, verified: false, meaning: "ספינת דייג (שאינה מכמורת), דופן שמאל (מפליגה שמאלה)." },
  { image: 56, verified: false, meaning: "כלי שייט העוסק בפינוי מוקשים, דופן שמאל." },
  { image: 57, verified: false, meaning: "כלי שייט המוגבל בשל שוקעו, מתחת ל-50 מ', דופן שמאל." },
  { image: 58, verified: true, meaning: "מפרשית (עם אורות תורן אדום מעל ירוק), מבט מלפנים." },
  { image: 59, verified: false, meaning: "גוררת המוגבלת בכושרה לתמרן ונגרר, דופן ימין (מפליגים ימינה)." },
  { image: 60, verified: false, meaning: "גוררת עם נגרר באורך מעל 200 מ' (3 לבנים אנכיים), דופן שמאל." },
  { image: 61, verified: true, meaning: "כלי שייט עוגן מעל 50 מ', צידו הימני." },
  { image: 62, verified: false, meaning: "רחפת, דופן שמאל (מפליגה שמאלה)." },
  { image: 63, verified: false, meaning: "גוררת עם נגרר לצידה, מבט מלפנים." },
  { image: 64, verified: false, meaning: "ספינת דייג במכמורת (ירוק מעל לבן), מבט מלפנים." },
  { image: 65, verified: true, meaning: "כלי שייט המוגבל בכושרו לתמרן עקב עבודות (עד 50 מ'), עם מכשול בדופן ימין." },
  { image: 66, verified: true, meaning: "כלי שייט ללא שליטה, מבט מלפנים." },
  { image: 67, verified: true, meaning: "אונייה המוגבלת בכושרה לתמרן, מעל 50 מ', מפליגה ימינה." },
  { image: 68, verified: false, meaning: "כלי שייט העוסק בפינוי מוקשים, מבט מלפנים בזווית." },
  { image: 69, verified: false, meaning: "כלי שייט ממוכן מתחת ל-50 מ', דופן ימין, נראה גם אור הירכתיים." },
  { image: 70, verified: true, meaning: "כלי שייט המוגבל בכושרו לתמרן שאינו עושה דרכו (למשל פעילות צלילה) – יש להתרחק 200 מ'." },
  { image: 71, verified: true, meaning: "אורות כניסה לנמל / למעגן." },
  { image: 72, verified: false, meaning: "גוררת עם נגרר באורך מעל 200 מ' (3 לבנים אנכיים), דופן ימין." },
  { image: 73, verified: true, meaning: "כלי שייט ממוכן מתחת ל-50 מ'." },
  { image: 74, verified: true, meaning: "אורות הנראים ביציאה מנמל / ממעגן." },
];

const SOUNDS_PRACTICE = "אותות קוליים (עם ובלי ערפל)";
const CLEAR = "בראות טובה, כלי השייט בטווח ראייה";
const FOG = "בערפל / ראות מוגבלת, מושמע כל 2 דקות לכל היותר";
// verified: meaning confirmed by the question bank. 123–126 are read as single Morse
// letters (K, O, W, A) by their sound pattern, and 112 in clear weather follows COLREGs rule 34(e).
const SOUNDS = [
  { image: 111, context: CLEAR, verified: true, meaning: "אני משנה את אורחי לימין." },
  { image: 112, context: CLEAR, verified: false, meaning: "אני מתקרב לעיקול או לאזור בתעלה צרה שבו ייתכן שכלי שייט מוסתר." },
  { image: 112, key: "112-fog", context: FOG, verified: true, meaning: "כלי שייט ממוכן העושה דרכו במים (בערפל)." },
  { image: 113, context: CLEAR, verified: true, meaning: "אני מפעיל מכונות לאחור." },
  { image: 114, context: CLEAR, verified: true, meaning: "אני משנה את אורחי לשמאל." },
  { image: 115, context: CLEAR, verified: true, meaning: "אני לא מבין את כוונותיך בתמרונך, שים לב! (ספק / אזהרה)" },
  { image: 116, context: CLEAR, verified: true, meaning: "בתעלה צרה: אני מתכוון לעקוף אותך מצד שמאל שלך." },
  { image: 117, context: CLEAR, verified: true, meaning: "בתעלה צרה: אני מסכים לבקשתך לעקוף אותי." },
  { image: 118, context: FOG, verified: true, meaning: "כלי שייט ממוכן שנעצר ואינו עושה דרכו במים (בערפל)." },
  { image: 119, context: CLEAR, verified: true, meaning: "צפירה ממושכת ורציפה: כלי השייט במצוקה וזקוק לעזרה." },
  { image: 120, context: FOG, verified: true, meaning: "כלי שייט נגרר (מאויש), מיד אחרי אות הגוררת (בערפל)." },
  { image: 121, context: CLEAR, verified: true, meaning: "בתעלה צרה: אני מתכוון לעקוף אותך מצד ימין שלך." },
  { image: 122, context: FOG, verified: true, meaning: "מפרשית, גוררת/דוחפת, דייג, מוגבל בכושרו לתמרן, מוגבל בשל שוקעו או ללא שליטה (בערפל)." },
  { image: 123, context: CLEAR, verified: false, meaning: "אות מורס K: אני מבקש ליצור איתך קשר." },
  { image: 124, context: CLEAR, verified: false, meaning: "אות מורס O: אדם נפל למים." },
  { image: 125, context: CLEAR, verified: false, meaning: "אות מורס W: אני זקוק לעזרה רפואית." },
  { image: 126, context: CLEAR, verified: false, meaning: "אות מורס A: צוללן במים, התרחק ממני והאט." },
];

function imageLabel(T, item) {
  return item.verified ? T.image(item.image) : `${T.image(item.image)} · ${T.notVerified}`;
}

const PRACTICES = {
  [FLAG_PRACTICE]: {
    items: FLAGS,
    idPrefix: "flag",
    meaningEn: (item) => FLAG_MEANING_EN[item.image],
    question: (T, item) => T.flagQuestion(item.image),
    label: (T, item) => T.flag(item.letter),
  },
  [LIGHTS_PRACTICE]: {
    items: LIGHTS,
    idPrefix: "light",
    meaningEn: (item) => LIGHT_MEANING_EN[item.image],
    question: (T, item) => T.lightQuestion(item.image),
    label: imageLabel,
  },
  [SOUNDS_PRACTICE]: {
    items: SOUNDS,
    idPrefix: "sound",
    meaningEn: (item) => SOUND_MEANING_EN[item.key || item.image],
    question: (T, item) =>
      T.soundQuestion(T === UI_TEXT.en ? SOUND_CONTEXT_EN[item.context] : item.context, item.image),
    label: imageLabel,
  },
};

// Builds fresh questions each session: the item's own meaning plus 3 meanings
// of other random items (distinct texts), with the correct answer at a random position.
function buildPracticeQuestions(category) {
  const practice = PRACTICES[category];
  return practice.items.map((item) => {
    const wrongTexts = [];
    for (const other of shuffle(practice.items)) {
      if (wrongTexts.length === 3) break;
      if (
        other.image !== item.image &&
        other.meaning !== item.meaning &&
        !wrongTexts.some((w) => w.meaning === other.meaning)
      ) {
        wrongTexts.push(other);
      }
    }
    const toAnswer = (it, correct) => ({
      text: it.meaning,
      textEn: practice.meaningEn(it),
      correct,
      disqualifying: false,
    });
    const answers = wrongTexts.map((it) => toAnswer(it, false));
    answers.splice(Math.floor(Math.random() * 4), 0, toAnswer(item, true));
    return {
      id: `${practice.idPrefix}-${item.key || item.image}`,
      number: item.image,
      label: (T) => practice.label(T, item),
      question: practice.question(UI_TEXT.he, item),
      questionEn: practice.question(UI_TEXT.en, item),
      category,
      examTypes: [],
      answers,
    };
  });
}

// Vessel positions from "circle of situations" (תמונה 127): 16 vessels around
// a circle, clockwise from the top in 22.5° steps, each pointing at the center.
const VESSEL_COLORS = {
  blue: { fill: "#3366ff", stroke: "#0000ee" },
  magenta: { fill: "#ff00ff", stroke: "#ff0000" },
  green: { fill: "#99cc00", stroke: "#008000" },
  gray: { fill: "#c0c0c0", stroke: "#000000" },
  orange: { fill: "#ffcc99", stroke: "#ff6600" },
};
const VESSEL_COLOR_BY_LETTER = {
  A: "blue", B: "gray", C: "green", D: "orange",
  E: "magenta", F: "orange", G: "green", H: "gray",
  I: "magenta", J: "gray", K: "green", L: "orange",
  M: "blue", N: "orange", O: "green", P: "gray",
};
// In the source diagram E and I point away from the center (E east, I south);
// every other vessel points toward the center.
const OUTWARD_VESSELS = new Set(["E", "I"]);
const NON_VESSEL_CATEGORIES = new Set(["תחזית מזג אוויר", "מצפן", "ניווט מכשירים - כללי"]);
const FLAG_REGEX = /דגל\s*"?[A-Z]"?/g;
// Standalone A–P, but not part of a word or a dotted acronym like G.P.S / M.O.B.
// Also skip letters glued to digits/degree marks (coordinates like 34º58΄E, 1A).
const VESSEL_LETTER_REGEX = /(?<![A-Za-z0-9º°΄`']|[A-Za-z]\.)([A-P])(?![A-Za-z0-9]|\.[A-Za-z])/g;

function extractVesselLetters(q) {
  if (NON_VESSEL_CATEGORIES.has(q.category)) return [];
  const text = q.question.replace(FLAG_REGEX, "");
  const letters = [...new Set([...text.matchAll(VESSEL_LETTER_REGEX)].map((m) => m[1]))];
  return letters.length >= 2 ? letters : [];
}

function renderSituationDiagram(letters) {
  const R_VESSEL = 95; // distance of vessel center from circle center
  const R_LABEL = 135;
  // Vessel shape pointing "down" (toward center when placed at the top), bow at y=+28.
  const hull = "M-10,-28 L10,-28 L10,-10 L0,28 L-10,-10 Z";

  const parts = letters.map((letter) => {
    const index = letter.charCodeAt(0) - 65;
    const angle = index * 22.5;
    const rad = (angle * Math.PI) / 180;
    const x = Math.sin(rad) * R_VESSEL;
    const y = -Math.cos(rad) * R_VESSEL;
    const lx = Math.sin(rad) * R_LABEL;
    const ly = -Math.cos(rad) * R_LABEL;
    const color = VESSEL_COLORS[VESSEL_COLOR_BY_LETTER[letter]];
    const rotation = OUTWARD_VESSELS.has(letter) ? angle + 180 : angle;
    return `
      <line x1="0" y1="0" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="sd-line" />
      <path d="${hull}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rotation})"
        fill="${color.fill}" stroke="${color.stroke}" stroke-width="2" stroke-linejoin="round" />
      <rect x="${(lx - 14).toFixed(1)}" y="${(ly - 14).toFixed(1)}" width="28" height="28"
        class="sd-label-box" stroke="${color.stroke}" />
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" class="sd-label" fill="${color.stroke}">${letter}</text>`;
  });

  return `
    <svg viewBox="-160 -160 320 320" role="img" aria-label="${t("situations")}: ${letters.join(", ")}">
      <circle cx="0" cy="0" r="${R_VESSEL}" class="sd-ring" />
      <text x="0" y="-150" class="sd-north">N ↑</text>
      ${parts.join("")}
      <circle cx="0" cy="0" r="3" class="sd-center" />
    </svg>`;
}

function renderQuestion() {
  clearTimeout(autoAdvanceTimer);
  const q = questions[currentIndex];
  renderQuestionTexts(q);

  const vesselLetters = extractVesselLetters(q);
  if (vesselLetters.length) {
    els.situationDiagram.innerHTML = renderSituationDiagram(vesselLetters);
    els.situationDiagram.hidden = false;
  } else {
    els.situationDiagram.innerHTML = "";
    els.situationDiagram.hidden = true;
  }

  els.feedback.hidden = true;
  els.feedback.className = "feedback";
  els.nextBtn.hidden = true;
  els.skipBtn.hidden = false;
  els.answers.innerHTML = "";
  lastResult = null;

  const shuffledAnswers = settings.shuffleAnswers ? shuffle(q.answers) : q.answers.slice();

  answerButtons = shuffledAnswers.map((answer) => {
    const btn = document.createElement("button");
    btn.className = "answer-btn";
    btn.addEventListener("click", () => handleAnswer(q, answer, btn, shuffledAnswers));
    els.answers.appendChild(btn);
    return { btn, answer };
  });
  renderAnswerTexts();

  updateProgressBar();
}

function renderQuestionTexts(q) {
  els.questionCategory.textContent = categoryName(q.category || "");
  els.questionNumber.textContent = t("questionOf", currentIndex + 1, questions.length);
  els.questionBankNumber.textContent = q.label ? q.label(UI_TEXT[settings.lang]) : t("bankNumber", q.number);
  els.questionText.textContent = questionText(q);
  renderSigns(els.questionSigns, q.question);
}

function renderAnswerTexts() {
  answerButtons.forEach(({ btn, answer }) => {
    btn.textContent = "";
    btn.removeAttribute("title");
    // Answers that reference pictures show only the pictures and their numbers.
    const signs = document.createElement("div");
    signs.className = "answer-signs";
    renderSigns(signs, answer.text, true);
    if (signs.hidden) {
      btn.textContent = answerText(answer);
    } else {
      btn.title = answerText(answer);
      btn.appendChild(signs);
    }
  });
}

function renderFeedbackText() {
  if (lastResult) els.feedback.textContent = t(lastResult);
}

function handleAnswer(question, chosenAnswer, chosenBtn, allAnswers) {
  const buttons = Array.from(els.answers.children);
  buttons.forEach((btn) => (btn.disabled = true));
  els.skipBtn.hidden = true;

  let result;
  if (chosenAnswer.correct) {
    result = "correct";
    chosenBtn.classList.add("correct");
  } else if (chosenAnswer.disqualifying) {
    result = "disqualifying";
    chosenBtn.classList.add("disqualifying");
  } else {
    result = "wrong";
    chosenBtn.classList.add("wrong");
  }

  buttons.forEach((btn, i) => {
    const answer = allAnswers[i];
    if (btn !== chosenBtn && answer.correct) {
      btn.classList.add("correct");
    }
  });

  els.feedback.hidden = false;
  els.feedback.classList.add(result);
  lastResult = result;
  renderFeedbackText();

  recordAnswer(question.id, result);
  sessionResults.push(result);
  updateScore();

  if (result === "correct" && settings.autoAdvance) {
    autoAdvanceTimer = setTimeout(goToNextQuestion, AUTO_ADVANCE_DELAY);
  } else {
    els.nextBtn.hidden = false;
  }
}

function showDone() {
  currentScreen = "done";
  els.quizCard.hidden = true;
  els.doneCard.hidden = false;
  const correctCount = sessionResults.filter((r) => r === "correct").length;
  els.doneSummary.textContent = t("summary", correctCount, sessionResults.length);
  els.progressFill.style.width = "100%";
}

function hideAllScreens() {
  clearTimeout(autoAdvanceTimer);
  els.licenseCard.hidden = true;
  els.emptyLicenseCard.hidden = true;
  els.examCard.hidden = true;
  els.topicCard.hidden = true;
  els.progressBar.hidden = true;
  els.quizCard.hidden = true;
  els.doneCard.hidden = true;
  els.score.hidden = true;
}

function showLicensePicker() {
  selectedLicense = null;
  selectedExam = null;
  selectedCategory = null;
  hideAllScreens();
  currentScreen = "license";
  els.licenseCard.hidden = false;
  renderLicenseList();
}

function renderLicenseList() {
  els.licenseList.innerHTML = "";
  Object.entries(LICENSE_INFO).forEach(([license, info]) => {
    const count = countQuestionsForExams(info.exams);
    const btn = document.createElement("button");
    btn.className = "topic-btn";
    btn.innerHTML = `<span>${licenseLabel(license)}</span><span class="topic-count">${count}</span>`;
    if (count === 0) {
      btn.disabled = true;
    } else {
      btn.addEventListener("click", () => chooseLicense(license));
    }
    els.licenseList.appendChild(btn);
  });

  els.practiceList.innerHTML = "";
  Object.entries(PRACTICES).forEach(([category, practice]) => {
    const btn = document.createElement("button");
    btn.className = "topic-btn";
    btn.innerHTML = `<span>${categoryName(category)}</span><span class="topic-count">${practice.items.length}</span>`;
    btn.addEventListener("click", () => startSession(category));
    els.practiceList.appendChild(btn);
  });
}

function countQuestionsForExams(examLabels) {
  if (examLabels.length === 0) return 0;
  const ids = new Set();
  allQuestions.forEach((q) => {
    if (examLabels.some((label) => q.examTypes.includes(label))) {
      ids.add(q.id);
    }
  });
  return ids.size;
}

function chooseLicense(license) {
  selectedLicense = license;
  const info = LICENSE_INFO[license];
  licenseQuestions = allQuestions.filter((q) => q.examTypes.some((t) => info.exams.includes(t)));

  if (info.exams.length === 0) {
    hideAllScreens();
    currentScreen = "empty";
    els.emptyLicenseCard.hidden = false;
    els.emptyLicenseText.textContent = t("noTagged", licenseLabel(license));
    return;
  }

  if (info.exams.length === 1) {
    showTopicPicker(info.exams[0]);
  } else {
    showExamPicker();
  }
}

function showExamPicker() {
  hideAllScreens();
  currentScreen = "exam";
  els.examCard.hidden = false;
  els.currentLicenseLabel.textContent = licenseLabel(selectedLicense);
  renderExamList();
}

function renderExamList() {
  const labels = LICENSE_INFO[selectedLicense].exams;
  const counts = new Map();
  licenseQuestions.forEach((q) => {
    q.examTypes.forEach((examType) => {
      if (labels.includes(examType)) {
        counts.set(examType, (counts.get(examType) || 0) + 1);
      }
    });
  });

  const exams = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  els.examList.innerHTML = "";
  exams.forEach(([examType, count]) => {
    const btn = document.createElement("button");
    btn.className = "topic-btn";
    btn.innerHTML = `<span>${examName(examType)}</span><span class="topic-count">${count}</span>`;
    btn.addEventListener("click", () => showTopicPicker(examType));
    els.examList.appendChild(btn);
  });
}

function showTopicPicker(examType) {
  selectedExam = examType;
  examQuestions = licenseQuestions.filter((q) => q.examTypes.includes(examType));

  hideAllScreens();
  currentScreen = "topic";
  els.topicCard.hidden = false;
  renderTopicHeader();
  renderTopicList();
}

function renderTopicHeader() {
  const singleExamLicense = LICENSE_INFO[selectedLicense].exams.length <= 1;
  els.changeExamBtn.textContent = singleExamLicense ? t("changeLicense") : t("changeExam");
  els.currentExamLabel.textContent = examName(selectedExam);
}

function renderTopicList() {
  els.topicTotalCount.textContent = t("totalQuestions", examQuestions.length);

  const counts = new Map();
  examQuestions.forEach((q) => {
    counts.set(q.category, (counts.get(q.category) || 0) + 1);
  });

  const topics = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  els.topicList.innerHTML = "";
  topics.forEach(([category, count]) => {
    const btn = document.createElement("button");
    btn.className = "topic-btn";
    btn.innerHTML = `<span>${categoryName(category)}</span><span class="topic-count">${count}</span>`;
    btn.addEventListener("click", () => startSession(category));
    els.topicList.appendChild(btn);
  });
}

function startSession(category) {
  selectedCategory = category;
  const ordered =
    category in PRACTICES
      ? buildPracticeQuestions(category)
      : examQuestions.filter((q) => q.category === category).sort((a, b) => a.number - b.number);
  questions = settings.shuffleQuestions ? shuffle(ordered) : ordered;
  els.flagsRefLink.hidden = category !== FLAG_PRACTICE;

  currentIndex = 0;
  sessionResults = [];

  hideAllScreens();
  currentScreen = "quiz";
  els.progressBar.hidden = false;
  els.quizCard.hidden = false;
  els.score.hidden = false;

  updateScore();
  renderQuestion();
}

function goToNextQuestion() {
  currentIndex += 1;
  if (currentIndex >= questions.length) {
    showDone();
  } else {
    renderQuestion();
  }
}

els.nextBtn.addEventListener("click", goToNextQuestion);
els.skipBtn.addEventListener("click", goToNextQuestion);

els.emptyLicenseBackBtn.addEventListener("click", showLicensePicker);
els.changeLicenseFromExamBtn.addEventListener("click", showLicensePicker);
els.doneChangeLicenseBtn.addEventListener("click", showLicensePicker);

els.changeExamBtn.addEventListener("click", () => {
  if (LICENSE_INFO[selectedLicense].exams.length > 1) {
    showExamPicker();
  } else {
    showLicensePicker();
  }
});
// Flag practice has no exam/topic list behind it, so "change topic" goes home.
function backToTopics() {
  if (selectedCategory in PRACTICES || !selectedExam) {
    showLicensePicker();
  } else {
    showTopicPicker(selectedExam);
  }
}
els.changeTopicBtn.addEventListener("click", backToTopics);
els.doneChangeTopicBtn.addEventListener("click", backToTopics);

els.restartBtn.addEventListener("click", () => {
  if (selectedCategory) startSession(selectedCategory);
});

els.resetProgressBtn.addEventListener("click", () => {
  if (confirm(t("confirmReset"))) {
    localStorage.removeItem(STORAGE_KEY);
    showLicensePicker();
  }
});

els.settingsBtn.addEventListener("click", openSettings);
els.closeSettingsBtn.addEventListener("click", closeSettings);
els.settingsOverlay.addEventListener("click", (e) => {
  if (e.target === els.settingsOverlay) closeSettings();
});

els.settingsThemeToggle.addEventListener("change", () => {
  saveSettings({ theme: els.settingsThemeToggle.checked ? "light" : "dark" });
  applyTheme();
});

els.settingsAutoAdvanceToggle.addEventListener("change", () => {
  saveSettings({ autoAdvance: els.settingsAutoAdvanceToggle.checked });
});

els.settingsShuffleQuestionsToggle.addEventListener("change", () => {
  saveSettings({ shuffleQuestions: els.settingsShuffleQuestionsToggle.checked });
  if (selectedCategory) startSession(selectedCategory);
});

els.settingsShuffleAnswersToggle.addEventListener("change", () => {
  saveSettings({ shuffleAnswers: els.settingsShuffleAnswersToggle.checked });
  if (questions.length) renderQuestion();
});

els.settingsLicenseSelect.addEventListener("change", () => {
  const license = els.settingsLicenseSelect.value;
  if (license) {
    closeSettings();
    chooseLicense(license);
  }
});

// Static texts in index.html carry data-i18n="<key>" (or data-i18n-title / data-i18n-aria).
function applyStaticTexts() {
  document.documentElement.lang = settings.lang;
  document.documentElement.dir = isEn() ? "ltr" : "rtl";
  document.title = t("title");
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
    el.setAttribute("aria-label", t(el.dataset.i18nTitle));
  });
  els.langBtn.textContent = isEn() ? "עב" : "EN";
}

// English bank text is fetched only when needed, then attached to each question.
function loadEnglish() {
  if (!englishLoaded) {
    englishLoaded = fetch("data/questions.en.json?v=10")
      .then((res) => res.json())
      .then((en) => {
        allQuestions.forEach((q) => {
          const tr = en[q.id];
          if (!tr) return;
          q.questionEn = tr.question;
          q.answers.forEach((a, i) => (a.textEn = tr.answers[i]));
        });
      })
      .catch((err) => {
        englishLoaded = null;
        console.error(err);
      });
  }
  return englishLoaded;
}

function rerenderScreen() {
  applyStaticTexts();
  renderSettingsLicenseSelect();
  els.settingsLicenseSelect.value = selectedLicense || "";
  switch (currentScreen) {
    case "license":
      renderLicenseList();
      break;
    case "empty":
      els.emptyLicenseText.textContent = t("noTagged", licenseLabel(selectedLicense));
      break;
    case "exam":
      els.currentLicenseLabel.textContent = licenseLabel(selectedLicense);
      renderExamList();
      break;
    case "topic":
      renderTopicHeader();
      renderTopicList();
      break;
    case "quiz":
      updateScore();
      renderQuestionTexts(questions[currentIndex]);
      renderAnswerTexts();
      renderFeedbackText();
      break;
    case "done":
      updateScore();
      els.doneSummary.textContent = t(
        "summary",
        sessionResults.filter((r) => r === "correct").length,
        sessionResults.length
      );
      break;
  }
}

async function setLanguage(lang) {
  saveSettings({ lang });
  if (lang === "en") await loadEnglish();
  rerenderScreen();
}

els.langBtn.addEventListener("click", () => setLanguage(isEn() ? "he" : "en"));
els.settingsLanguageSelect.addEventListener("change", () => setLanguage(els.settingsLanguageSelect.value));

applyStaticTexts();
fetch("data/questions.json")
  .then((res) => res.json())
  .then(async (data) => {
    allQuestions = data;
    if (isEn()) await loadEnglish();
    renderSettingsLicenseSelect();
    showLicensePicker();
  })
  .catch((err) => {
    els.questionText.textContent = t("loadError");
    console.error(err);
  });
