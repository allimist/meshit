const QUESTION_LIMIT = 5;
const STORAGE_KEY = "meshitProgress";
const SIGN_REGEX = /תמונה (\d+)/;

const els = {
  score: document.getElementById("score"),
  progressBar: document.getElementById("progressBar"),
  progressFill: document.getElementById("progressFill"),
  examCard: document.getElementById("examCard"),
  examList: document.getElementById("examList"),
  topicCard: document.getElementById("topicCard"),
  topicList: document.getElementById("topicList"),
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
  answers: document.getElementById("answers"),
  feedback: document.getElementById("feedback"),
  nextBtn: document.getElementById("nextBtn"),
  skipBtn: document.getElementById("skipBtn"),
  changeTopicBtn: document.getElementById("changeTopicBtn"),
  restartBtn: document.getElementById("restartBtn"),
  doneChangeTopicBtn: document.getElementById("doneChangeTopicBtn"),
  doneChangeExamBtn: document.getElementById("doneChangeExamBtn"),
  resetProgressBtn: document.getElementById("resetProgressBtn"),
};

let allQuestions = [];
let examQuestions = [];
let selectedExam = null;
let selectedCategory = null;
let questions = [];
let currentIndex = 0;
let sessionResults = [];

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

function renderQuestion() {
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

  els.feedback.hidden = true;
  els.feedback.className = "feedback";
  els.nextBtn.hidden = true;
  els.skipBtn.hidden = false;
  els.answers.innerHTML = "";

  const shuffledAnswers = shuffle(q.answers);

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

  els.nextBtn.hidden = false;
}

function showDone() {
  els.quizCard.hidden = true;
  els.doneCard.hidden = false;
  const correctCount = sessionResults.filter((r) => r === "correct").length;
  els.doneSummary.textContent = `ענית נכון על ${correctCount} מתוך ${sessionResults.length} שאלות.`;
  els.progressFill.style.width = "100%";
}

function showExamPicker() {
  selectedExam = null;
  els.examCard.hidden = false;
  els.topicCard.hidden = true;
  els.progressBar.hidden = true;
  els.quizCard.hidden = true;
  els.doneCard.hidden = true;
  els.score.hidden = true;
  renderExamList();
}

function renderExamList() {
  const counts = new Map();
  allQuestions.forEach((q) => {
    q.examTypes.forEach((examType) => {
      counts.set(examType, (counts.get(examType) || 0) + 1);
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
  examQuestions = allQuestions.filter((q) => q.examTypes.includes(examType));

  els.examCard.hidden = true;
  els.topicCard.hidden = false;
  els.progressBar.hidden = true;
  els.quizCard.hidden = true;
  els.doneCard.hidden = true;
  els.score.hidden = true;

  els.currentExamLabel.textContent = examType;
  renderTopicList();
}

function renderTopicList() {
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
  questions = examQuestions
    .filter((q) => q.category === category)
    .sort((a, b) => a.number - b.number)
    .slice(0, QUESTION_LIMIT);

  currentIndex = 0;
  sessionResults = [];

  els.examCard.hidden = true;
  els.topicCard.hidden = true;
  els.progressBar.hidden = false;
  els.quizCard.hidden = false;
  els.doneCard.hidden = true;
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

els.changeExamBtn.addEventListener("click", showExamPicker);
els.doneChangeExamBtn.addEventListener("click", showExamPicker);

els.changeTopicBtn.addEventListener("click", () => showTopicPicker(selectedExam));
els.doneChangeTopicBtn.addEventListener("click", () => showTopicPicker(selectedExam));

els.restartBtn.addEventListener("click", () => {
  if (selectedCategory) startSession(selectedCategory);
});

els.resetProgressBtn.addEventListener("click", () => {
  if (confirm("לאפס את כל ההתקדמות השמורה?")) {
    localStorage.removeItem(STORAGE_KEY);
    showExamPicker();
  }
});

fetch("data/questions.json")
  .then((res) => res.json())
  .then((data) => {
    allQuestions = data;
    showExamPicker();
  })
  .catch((err) => {
    els.questionText.textContent = "שגיאה בטעינת השאלות. יש להריץ שרת מקומי (לדוגמה: python3 -m http.server).";
    console.error(err);
  });
