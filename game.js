const starterQuestions = [
  { id: 'logic-1', category: 'Logic', prompt: 'A farmer has 17 sheep. All but 9 wander off. How many are still there?', answer: '9 sheep. “All but 9” means every sheep except those 9 left.', hint: 'Read “all but” as “all except.”' },
  { id: 'logic-2', category: 'Logic', prompt: 'You see a boat filled with people. It hasn’t sunk, but when you look again, you can’t see a single person. How?', answer: 'Everyone on the boat is married, so there isn’t a single person.', hint: '“Single” can mean more than one thing.' },
  { id: 'logic-3', category: 'Logic', prompt: 'Three switches are outside a closed room. One controls a bulb inside. You can enter the room only once. How can you tell which switch controls it?', answer: 'Turn on switch one for a few minutes, then turn it off. Turn on switch two and go in. If the bulb is lit, it’s switch two. If it’s off but warm, it’s switch one. If it’s off and cool, it’s switch three.', hint: 'The bulb can tell you more than just whether it’s glowing.' },
  { id: 'logic-4', category: 'Logic', prompt: 'You have 8 identical-looking balls. One is lighter. With a balance scale and only two weighings, how do you find it?', answer: 'Weigh 3 against 3. If they balance, weigh the two remaining balls against each other. If they don’t, take the lighter group of three and weigh one ball against another: the lighter one is your ball, or if they balance, it’s the third.', hint: 'Split the balls into groups of three, three, and two.' },
  { id: 'word-1', category: 'Wordplay', prompt: 'What gets wetter the more it dries?', answer: 'A towel.', hint: 'You might reach for it after a shower.' },
  { id: 'word-2', category: 'Wordplay', prompt: 'What has a neck but no head, and wears a cap?', answer: 'A bottle.', hint: 'You might find one on a table at dinner.' },
  { id: 'word-3', category: 'Wordplay', prompt: 'What has cities, but no houses; forests, but no trees; and water, but no fish?', answer: 'A map.', hint: 'It can help you find your way.' },
  { id: 'everyday-1', category: 'Everyday', prompt: 'You walk into a dark room with a match. There’s a candle, a lamp, and a fireplace. What do you light first?', answer: 'The match. You need it before you can light anything else.', hint: 'Start with the thing you’re holding.' },
  { id: 'everyday-2', category: 'Everyday', prompt: 'A clock takes 5 seconds to strike 6. How long will it take to strike 12?', answer: '11 seconds. There are 5 gaps between 6 strikes, but 11 gaps between 12 strikes. Each gap takes one second.', hint: 'Count the gaps between the strikes, not the strikes themselves.' },
  { id: 'everyday-3', category: 'Everyday', prompt: 'Two fathers and two sons go for a walk, but there are only three people. How can that be?', answer: 'They’re a grandfather, his son, and his grandson. The middle person is both a son and a father.', hint: 'One person can belong to both groups.' }
];

const $ = (selector) => document.querySelector(selector);
const promptText = $('#promptText');
const questionNumber = $('#questionNumber');
const questionCategory = $('#questionCategory');
const timer = $('#timer');
const progressFill = $('#progressFill');
const answerInput = $('#answerInput');
const hintBox = $('#hintBox');
const hintText = $('#hintText');
const hintBtn = $('#hintBtn');
const answerWrap = $('#answerWrap');
const revealedAnswer = $('#revealedAnswer');
const answerText = $('#answerText');
const yourGuess = $('#yourGuess');
const thinkActions = $('#thinkActions');
const gradeActions = $('#gradeActions');
const nextActions = $('#nextActions');
const deckCount = $('#deckCount');
const toast = $('#toast');

let customQuestions = [];
let score = 0;
let streak = 0;
let selectedCategory = 'All';
let currentQuestion = null;
let answered = false;
let hintUsed = false;
let elapsed = 0;
let seen = new Set();
let toastTimeout;

try {
  const saved = JSON.parse(localStorage.getItem('little-thinker-save') || '{}');
  if (Array.isArray(saved.customQuestions)) customQuestions = saved.customQuestions;
  if (Number.isFinite(saved.score)) score = saved.score;
  if (Number.isFinite(saved.streak)) streak = saved.streak;
} catch (_) { /* Start with a fresh deck if saved data is unavailable. */ }

const allQuestions = () => [...starterQuestions, ...customQuestions];
function questionsForPath() {
  return allQuestions().filter((q) => selectedCategory === 'All' || q.category === selectedCategory);
}
function saveProgress() {
  try { localStorage.setItem('little-thinker-save', JSON.stringify({ customQuestions, score, streak })); } catch (_) { /* The game still works without storage. */ }
}
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2400);
}
function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
function updateStats() {
  $('#scoreValue').textContent = score;
  $('#streakValue').textContent = streak;
  $('#sessionNote').textContent = score ? 'Lovely thinking — keep going' : 'Every answer is a good start';
}
function updateDeckCount() {
  const count = questionsForPath().length;
  deckCount.textContent = count;
  const categoryButton = [...document.querySelectorAll('.category-chip')].find((button) => button.dataset.category === selectedCategory);
  const noun = count === 1 ? 'question' : 'questions';
  document.querySelector('.deck-count').innerHTML = `<span>${count}</span> ${noun} in this path`;
  document.querySelectorAll('.category-chip').forEach((button) => {
    const category = button.dataset.category;
    const total = allQuestions().filter((q) => category === 'All' || q.category === category).length;
    button.setAttribute('aria-label', `${category === 'All' ? 'All questions' : category}, ${total} questions`);
  });
  if (categoryButton) categoryButton.setAttribute('aria-pressed', 'true');
}
function setProgress() {
  const total = questionsForPath().length || 1;
  const currentIndex = [...seen].filter((id) => questionsForPath().some((q) => q.id === id)).length;
  const shown = currentQuestion ? currentIndex : 0;
  questionNumber.textContent = `QUESTION ${String(Math.min(shown || 1, total)).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  progressFill.style.width = `${Math.min(100, (shown / total) * 100)}%`;
}
function loadQuestion(question) {
  currentQuestion = question;
  answered = false;
  hintUsed = false;
  elapsed = 0;
  timer.textContent = '00:00';
  promptText.textContent = question.prompt;
  questionCategory.textContent = question.category.toUpperCase();
  answerInput.value = '';
  answerInput.disabled = false;
  hintBox.hidden = true;
  hintBtn.disabled = false;
  hintBtn.innerHTML = '<span>☞</span> Give me a hint';
  answerWrap.hidden = false;
  revealedAnswer.hidden = true;
  thinkActions.hidden = false;
  gradeActions.hidden = true;
  nextActions.hidden = true;
  yourGuess.hidden = true;
  setProgress();
}
function nextQuestion() {
  const deck = questionsForPath();
  if (!deck.length) return;
  let available = deck.filter((q) => !seen.has(q.id));
  if (!available.length) {
    seen.clear();
    available = deck;
    showToast('You’ve explored this path! Here’s a fresh round.');
  }
  const question = available[Math.floor(Math.random() * available.length)];
  seen.add(question.id);
  loadQuestion(question);
}
function switchCategory(category) {
  selectedCategory = category;
  seen.clear();
  document.querySelectorAll('.category-chip').forEach((button) => {
    const active = button.dataset.category === category;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  updateDeckCount();
  nextQuestion();
}
function reveal() {
  if (!currentQuestion || answered) return;
  answered = true;
  const guess = answerInput.value.trim();
  answerWrap.hidden = true;
  answerText.textContent = currentQuestion.answer;
  if (guess) {
    yourGuess.textContent = `Your thought: “${guess}”`;
    yourGuess.hidden = false;
  } else {
    yourGuess.hidden = true;
  }
  revealedAnswer.hidden = false;
  thinkActions.hidden = true;
  gradeActions.hidden = false;
}
function rateAnswer(gotIt) {
  score += gotIt ? 5 : 0;
  streak = gotIt ? streak + 1 : 0;
  saveProgress();
  updateStats();
  gradeActions.hidden = true;
  nextActions.hidden = false;
  $('#resultNote').innerHTML = gotIt
    ? '<strong>Nicely done!</strong> +5 points for a curious mind.'
    : 'That’s how thinking works — now you know a little more.';
  $('#nextBtn').focus();
}
function openModal(id) {
  const modal = document.getElementById(id);
  modal.hidden = false;
  const first = modal.querySelector('textarea, input, button');
  first?.focus();
}
function closeModal(button) {
  const modal = button.closest('.modal-backdrop');
  if (modal) modal.hidden = true;
}

document.querySelectorAll('.category-chip').forEach((button) => {
  button.addEventListener('click', () => switchCategory(button.dataset.category));
});
$('#hintBtn').addEventListener('click', () => {
  if (hintUsed || !currentQuestion) return;
  hintUsed = true;
  hintText.textContent = currentQuestion.hint || 'Try looking at the question from another angle.';
  hintBox.hidden = false;
  hintBtn.disabled = true;
  hintBtn.textContent = 'Hint revealed';
});
$('#revealBtn').addEventListener('click', reveal);
$('#gotItBtn').addEventListener('click', () => rateAnswer(true));
$('#missedBtn').addEventListener('click', () => rateAnswer(false));
$('#nextBtn').addEventListener('click', nextQuestion);
$('#openCreate').addEventListener('click', () => openModal('createModal'));
$('#howBtn').addEventListener('click', () => openModal('helpModal'));
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal(button)));
document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) backdrop.hidden = true; });
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') document.querySelectorAll('.modal-backdrop:not([hidden])').forEach((modal) => { modal.hidden = true; });
  if (event.key === 'Enter' && document.activeElement === answerInput) { event.preventDefault(); reveal(); }
});
$('#createForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const question = {
    id: `custom-${Date.now()}`,
    category: $('#customCategory').value,
    prompt: $('#customQuestion').value.trim(),
    answer: $('#customAnswer').value.trim(),
    hint: $('#customHint').value.trim()
  };
  if (!question.prompt || !question.answer) return;
  customQuestions.push(question);
  saveProgress();
  $('#createForm').reset();
  $('#createModal').hidden = true;
  selectedCategory = 'All';
  seen.clear();
  document.querySelectorAll('.category-chip').forEach((button) => {
    const active = button.dataset.category === 'All';
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  updateDeckCount();
  seen.add(question.id);
  loadQuestion(question);
  showToast('Your question is in the deck. Let the thinking begin!');
});

updateStats();
updateDeckCount();
nextQuestion();
setInterval(() => {
  if (!answered && currentQuestion) {
    elapsed += 1;
    timer.textContent = formatTime(elapsed);
  }
}, 1000);
