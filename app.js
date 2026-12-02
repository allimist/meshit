const STORAGE_KEY = "meshitProgress";
const SETTINGS_KEY = "meshitSettings";
const SIGN_REGEX = /תמונה (\d+)/;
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
  questionSign: document.getElementById("questionSign"),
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
    };
  } catch {
    return { theme: "dark", autoAdvance: true, shuffleQuestions: false, shuffleAnswers: true };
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
  els.settingsOverlay.hidden = false;
}

function closeSettings() {
  els.settingsOverlay.hidden = true;
}

function renderSettingsLicenseSelect() {
  els.settingsLicenseSelect.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "— בחר —";
  els.settingsLicenseSelect.appendChild(placeholder);

  Object.entries(LICENSE_INFO).forEach(([license, info]) => {
    const count = countQuestionsForExams(info.exams);
    const option = document.createElement("option");
    option.value = license;
    option.textContent = info.label;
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
  els.score.textContent = `${correctCount} / ${sessionResults.length} נכונות`;
}

function updateProgressBar() {
  const pct = (currentIndex / questions.length) * 100;
  els.progressFill.style.width = `${pct}%`;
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
    <svg viewBox="-160 -160 320 320" role="img" aria-label="מצבי שייט: ${letters.join(", ")}">
      <circle cx="0" cy="0" r="${R_VESSEL}" class="sd-ring" />
      <text x="0" y="-150" class="sd-north">N ↑</text>
      ${parts.join("")}
      <circle cx="0" cy="0" r="3" class="sd-center" />
    </svg>`;
}

function renderQuestion() {
  clearTimeout(autoAdvanceTimer);
  const q = questions[currentIndex];
  els.questionCategory.textContent = q.category || "";
  els.questionNumber.textContent = `שאלה ${currentIndex + 1} מתוך ${questions.length}`;
  els.questionBankNumber.textContent = `מס' ${q.number} במאגר`;
  els.questionText.textContent = q.question;

  const signMatch = q.question.match(SIGN_REGEX);
  if (signMatch) {
    els.questionSign.src = `assets/signs/${signMatch[1]}.png`;
    els.questionSign.hidden = false;
  } else {
    els.questionSign.removeAttribute("src");
    els.questionSign.hidden = true;
  }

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

  const shuffledAnswers = settings.shuffleAnswers ? shuffle(q.answers) : q.answers.slice();

  shuffledAnswers.forEach((answer) => {
    const btn = document.createElement("button");
    btn.className = "answer-btn";
    btn.textContent = answer.text;
    btn.addEventListener("click", () => handleAnswer(q, answer, btn, shuffledAnswers));
    els.answers.appendChild(btn);
  });

  updateProgressBar();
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
  if (result === "correct") {
    els.feedback.textContent = "✓ תשובה נכונה!";
  } else if (result === "disqualifying") {
    els.feedback.textContent = "✗ תשובה פוסלת! בחירה זו נכשלת את השאלה גם אם קיימת תשובה טובה יותר.";
  } else {
    els.feedback.textContent = "✗ תשובה שגויה.";
  }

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
  els.quizCard.hidden = true;
  els.doneCard.hidden = false;
  const correctCount = sessionResults.filter((r) => r === "correct").length;
  els.doneSummary.textContent = `ענית נכון על ${correctCount} מתוך ${sessionResults.length} שאלות.`;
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
  hideAllScreens();
  els.licenseCard.hidden = false;
  renderLicenseList();
}

function renderLicenseList() {
  els.licenseList.innerHTML = "";
  Object.entries(LICENSE_INFO).forEach(([license, info]) => {
    const count = countQuestionsForExams(info.exams);
    const btn = document.createElement("button");
    btn.className = "topic-btn";
    btn.innerHTML = `<span>${info.label}</span><span class="topic-count">${count}</span>`;
    if (count === 0) {
      btn.disabled = true;
    } else {
      btn.addEventListener("click", () => chooseLicense(license));
    }
    els.licenseList.appendChild(btn);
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
    els.emptyLicenseCard.hidden = false;
    els.emptyLicenseText.textContent = `עבור ${info.label} אין עדיין שאלות מתויגות במאגר הנוכחי.`;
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
  els.examCard.hidden = false;
  els.currentLicenseLabel.textContent = LICENSE_INFO[selectedLicense].label;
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
    btn.innerHTML = `<span>${examType}</span><span class="topic-count">${count}</span>`;
    btn.addEventListener("click", () => showTopicPicker(examType));
    els.examList.appendChild(btn);
  });
}

function showTopicPicker(examType) {
  selectedExam = examType;
  examQuestions = licenseQuestions.filter((q) => q.examTypes.includes(examType));

  hideAllScreens();
  els.topicCard.hidden = false;

  const singleExamLicense = LICENSE_INFO[selectedLicense].exams.length <= 1;
  els.changeExamBtn.textContent = singleExamLicense ? "החלף רישיון" : "החלף בחינה";
  els.currentExamLabel.textContent = examType;
  renderTopicList();
}

function renderTopicList() {
  els.topicTotalCount.textContent = `(סה״כ ${examQuestions.length} שאלות)`;

  const counts = new Map();
  examQuestions.forEach((q) => {
    counts.set(q.category, (counts.get(q.category) || 0) + 1);
  });

  const topics = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  els.topicList.innerHTML = "";
  topics.forEach(([category, count]) => {
    const btn = document.createElement("button");
    btn.className = "topic-btn";
    btn.innerHTML = `<span>${category}</span><span class="topic-count">${count}</span>`;
    btn.addEventListener("click", () => startSession(category));
    els.topicList.appendChild(btn);
  });
}

function startSession(category) {
  selectedCategory = category;
  const ordered = examQuestions
    .filter((q) => q.category === category)
    .sort((a, b) => a.number - b.number);
  questions = settings.shuffleQuestions ? shuffle(ordered) : ordered;

  currentIndex = 0;
  sessionResults = [];

  hideAllScreens();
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
els.changeTopicBtn.addEventListener("click", () => showTopicPicker(selectedExam));
els.doneChangeTopicBtn.addEventListener("click", () => showTopicPicker(selectedExam));

els.restartBtn.addEventListener("click", () => {
  if (selectedCategory) startSession(selectedCategory);
});

els.resetProgressBtn.addEventListener("click", () => {
  if (confirm("לאפס את כל ההתקדמות השמורה?")) {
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

fetch("data/questions.json")
  .then((res) => res.json())
  .then((data) => {
    allQuestions = data;
    renderSettingsLicenseSelect();
    showLicensePicker();
  })
  .catch((err) => {
    els.questionText.textContent = "שגיאה בטעינת השאלות. יש להריץ שרת מקומי (לדוגמה: python3 -m http.server).";
    console.error(err);
  });
