/**
 * ============================================
 * MAIN ENTRY POINT (index.js)
 * ============================================
 */

import Quiz from './quiz.js';
import Question from './question.js';

const MIN_QUESTIONS = 1;
const MAX_QUESTIONS = 50;
const FORM_ERROR_DISPLAY_MS = 3000;
const FORM_ERROR_FADE_MS = 300;

// ============================================
// DOM Element References
// ============================================
const quizOptionsForm = document.getElementById('quizOptions');
const playerNameInput = document.getElementById('playerName');
const categoryInput = document.getElementById('categoryMenu');
const difficultyOptions = document.getElementById('difficultyOptions');
const questionsNumber = document.getElementById('questionsNumber');
const startQuizBtn = document.getElementById('startQuiz');
const questionsContainer = document.querySelector('.questions-container');

// ============================================
// Current quiz instance
// ============================================
let currentQuiz = null;

// ============================================
// Loading state
// ============================================
function showLoading() {
  questionsContainer.innerHTML = `
    <div class="loading-overlay">
      <div class="loading-spinner"></div>
      <p class="loading-text">Loading Questions...</p>
    </div>
  `;
}

function hideLoading() {
  const overlay = questionsContainer.querySelector('.loading-overlay');
  if (overlay) overlay.remove();
}

// ============================================
// Error state
// ============================================
function showError(message) {
  questionsContainer.innerHTML = `
    <div class="game-card error-card">
      <div class="error-icon">
        <i class="fa-solid fa-triangle-exclamation"></i>
      </div>
      <h3 class="error-title">Oops! Something went wrong</h3>
      <p class="error-message">${message}</p>
      <button class="btn-play retry-btn">
        <i class="fa-solid fa-rotate-right"></i> Try Again
      </button>
    </div>
  `;

  const retryBtn = questionsContainer.querySelector('.retry-btn');
  retryBtn.addEventListener('click', () => resetToStart());
}

// ============================================
// Form validation
// ============================================
function validateForm() {
  const value = questionsNumber.value;

  if (value === '' || value === null) {
    return { isValid: false, error: 'Please enter the number of questions.' };
  }

  const amount = Number(value);

  if (Number.isNaN(amount) || amount < MIN_QUESTIONS) {
    return { isValid: false, error: `Please enter at least ${MIN_QUESTIONS} question.` };
  }

  if (amount > MAX_QUESTIONS) {
    return { isValid: false, error: `Please enter ${MAX_QUESTIONS} questions or fewer.` };
  }

  return { isValid: true, error: null };
}

function showFormError(message) {
  const existing = quizOptionsForm.querySelector('.form-error');
  if (existing) existing.remove();

  const errorEl = document.createElement('div');
  errorEl.className = 'form-error';
  errorEl.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${message}`;
  errorEl.style.transition = `opacity ${FORM_ERROR_FADE_MS}ms ease`;

  quizOptionsForm.insertBefore(errorEl, startQuizBtn);

  setTimeout(() => {
    errorEl.style.opacity = '0';
    setTimeout(() => errorEl.remove(), FORM_ERROR_FADE_MS);
  }, FORM_ERROR_DISPLAY_MS);
}

// ============================================
// Reset back to the setup screen
// ============================================
function resetToStart() {
  questionsContainer.innerHTML = '';
  quizOptionsForm.reset();

  // the custom selects (category/difficulty) don't respond to form.reset(),
  // so put their visible labels and hidden inputs back to their defaults
  resetCustomSelect('categorySelect', 'categoryMenu', '', 'fa-shuffle', 'Random Category');
  resetCustomSelect('difficultySelect', 'difficultyOptions', 'easy', 'fa-face-smile', 'Easy Mode');

  quizOptionsForm.classList.remove('hidden');
  currentQuiz = null;
}

function resetCustomSelect(wrapperId, hiddenInputId, value, iconClass, label) {
  const wrapper = document.getElementById(wrapperId);
  if (!wrapper) return;

  const hiddenInput = document.getElementById(hiddenInputId);
  const trigger = wrapper.querySelector('.custom-select-trigger');
  const textSpan = trigger.querySelector('.custom-select-text');
  const iconSpan = trigger.querySelector('.custom-select-icon');

  wrapper.dataset.value = value;
  if (hiddenInput) hiddenInput.value = value;
  textSpan.textContent = label;
  iconSpan.innerHTML = `<i class="fa-solid ${iconClass}"></i>`;

  wrapper.querySelectorAll('.custom-select-option').forEach((opt) => {
    opt.classList.toggle('selected', opt.dataset.value === value);
  });
}

// ============================================
// Start the quiz
// ============================================
async function startQuiz() {
  const validation = validateForm();
  if (!validation.isValid) {
    showFormError(validation.error);
    return;
  }

  const playerName = playerNameInput.value.trim() || 'Player';
  const category = categoryInput.value;
  const difficulty = difficultyOptions.value;
  const numberOfQuestions = Number(questionsNumber.value);

  currentQuiz = new Quiz(category, difficulty, numberOfQuestions, playerName);

  quizOptionsForm.classList.add('hidden');
  showLoading();

  try {
    await currentQuiz.getQuestions();
    hideLoading();

    if (!currentQuiz.questions || currentQuiz.questions.length === 0) {
      showError('No questions were found for these settings. Please try again.');
      return;
    }

    const firstQuestion = new Question(currentQuiz, questionsContainer, resetToStart);
    firstQuestion.displayQuestion();
  } catch (err) {
    hideLoading();
    showError(err.message || 'Failed to load questions. Please try again.');
  }
}

// ============================================
// Event Listeners
// ============================================
startQuizBtn.addEventListener('click', startQuiz);

questionsNumber.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    startQuiz();
  }
});
