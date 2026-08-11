/**
 * ============================================
 * QUESTION CLASS
 * ============================================
 *
 * Handles displaying and interacting with a single question.
 */

import SoundEffects from './sound.js';

const QUESTION_SECONDS = 30;
const WARNING_THRESHOLD = 10;
const POST_ANSWER_DELAY = 1500; // ms to let the player see correct/wrong before moving on
const EXIT_ANIMATION_DURATION = 400; // ms, matches the 'exit' CSS transition

const DIFFICULTY_ICONS = {
  easy: 'fa-face-smile',
  medium: 'fa-face-meh',
  hard: 'fa-skull',
};

export default class Question {
  constructor(quiz, container, onQuizEnd) {
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd;

    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;

    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    this.difficulty = this.questionData.difficulty;
    this.wrongAnswers = this.questionData.incorrect_answers.map((a) => this.decodeHtml(a));

    this.allAnswers = this.shuffleAnswers();

    this.answered = false;
    this.timerInterval = null;
    this.timeRemaining = QUESTION_SECONDS;

    // bound once so add/removeEventListener refer to the same function
    this._onKeydown = this._onKeydown.bind(this);
  }

  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.documentElement.textContent;
  }

  shuffleAnswers() {
    const answers = [...this.wrongAnswers, this.correctAnswer];
    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    return answers;
  }

  getProgress() {
    return Math.round(((this.index + 1) / this.quiz.numberOfQuestions) * 100);
  }

  displayQuestion() {
    const difficultyIcon = DIFFICULTY_ICONS[this.difficulty] || 'fa-gauge-high';

    const answersHtml = this.allAnswers
      .map(
        (answer, i) => `
          <button class="answer-btn" data-answer="${escapeAttr(answer)}">
            <span class="answer-key">${i + 1}</span>
            <span class="answer-text">${escapeHtml(answer)}</span>
          </button>`
      )
      .join('');

    this.container.innerHTML = `
      <div class="game-card question-card">
        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt"></i> Progress</span>
            <span class="xp-value">Question ${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
          <div class="xp-bar">
            <div class="xp-bar-fill" style="width: ${this.getProgress()}%"></div>
          </div>
        </div>

        <div class="stats-row">
          <div class="stat-badge category">
            <i class="fa-solid fa-bookmark"></i>
            <span>${escapeHtml(this.category)}</span>
          </div>
          <div class="stat-badge difficulty ${this.difficulty}">
            <i class="fa-solid ${difficultyIcon}"></i>
            <span>${this.difficulty}</span>
          </div>
          <div class="stat-badge timer">
            <i class="fa-solid fa-stopwatch"></i>
            <span class="timer-value">${this.timeRemaining}</span>s
          </div>
          <div class="stat-badge counter">
            <i class="fa-solid fa-gamepad"></i>
            <span>${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
        </div>

        <h2 class="question-text">${escapeHtml(this.question)}</h2>

        <div class="answers-grid">
          ${answersHtml}
        </div>

        <p class="keyboard-hint">
          <i class="fa-regular fa-keyboard"></i> Press 1-4 to select
        </p>

        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>
    `;

    this.addEventListeners();
    this.startTimer();
  }

  addEventListeners() {
    this.container.querySelectorAll('.answer-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.checkAnswer(btn));
    });
    document.addEventListener('keydown', this._onKeydown);
  }

  removeEventListeners() {
    document.removeEventListener('keydown', this._onKeydown);
  }

  _onKeydown(e) {
    if (this.answered) return;
    const validKeys = ['1', '2', '3', '4'];
    if (!validKeys.includes(e.key)) return;

    const buttons = this.container.querySelectorAll('.answer-btn');
    const button = buttons[Number(e.key) - 1];
    if (button) this.checkAnswer(button);
  }

  startTimer() {
    const timerValueEl = this.container.querySelector('.timer-value');
    const timerBadgeEl = this.container.querySelector('.stat-badge.timer');

    this.timerInterval = setInterval(() => {
      this.timeRemaining -= 1;

      if (timerValueEl) timerValueEl.textContent = this.timeRemaining;
      if (timerBadgeEl) timerBadgeEl.classList.toggle('warning', this.timeRemaining <= WARNING_THRESHOLD);

      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.handleTimeUp();
      }
    }, 1000);
  }

  stopTimer() {
    clearInterval(this.timerInterval);
    this.timerInterval = null;
  }

  handleTimeUp() {
    this.answered = true;
    this.removeEventListeners();

    // no button was picked, so just reveal the right one and disable everything
    this.container.querySelectorAll('.answer-btn').forEach((btn) => {
      if (this._isCorrectButton(btn)) {
        btn.classList.add('correct');
      } else {
        btn.classList.add('disabled');
      }
      btn.disabled = true;
    });

    const card = this.container.querySelector('.question-card');
    if (card) {
      card.insertAdjacentHTML(
        'beforeend',
        `<div class="time-up-message"><i class="fa-solid fa-clock"></i> TIME'S UP!</div>`
      );
    }

    SoundEffects.wrong();
    this.animateQuestion(EXIT_ANIMATION_DURATION);
  }

  checkAnswer(choiceElement) {
    if (this.answered) return;

    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();

    const selectedAnswer = choiceElement.dataset.answer;
    const isCorrect = selectedAnswer.toLowerCase() === this.correctAnswer.toLowerCase();

    if (isCorrect) {
      choiceElement.classList.add('correct');
      this.quiz.incrementScore();
      SoundEffects.correct();
    } else {
      choiceElement.classList.add('wrong');
      this.highlightCorrectAnswer();
      SoundEffects.wrong();
    }

    this.container.querySelectorAll('.answer-btn').forEach((btn) => {
      btn.disabled = true;
      if (btn !== choiceElement && !btn.classList.contains('correct-reveal')) {
        btn.classList.add('disabled');
      }
    });

    this.animateQuestion(EXIT_ANIMATION_DURATION);
  }

  highlightCorrectAnswer() {
    const buttons = this.container.querySelectorAll('.answer-btn');
    buttons.forEach((btn) => {
      if (this._isCorrectButton(btn)) {
        btn.classList.remove('disabled');
        btn.classList.add('correct-reveal');
      }
    });
  }

  _isCorrectButton(btn) {
    return btn.dataset.answer.toLowerCase() === this.correctAnswer.toLowerCase();
  }

  getNextQuestion() {
    const hasMore = this.quiz.nextQuestion();

    if (hasMore) {
      const next = new Question(this.quiz, this.container, this.onQuizEnd);
      next.displayQuestion();
      return;
    }

    this.container.innerHTML = this.quiz.endQuiz();
    const restartBtn = this.container.querySelector('.btn-restart');
    if (restartBtn) {
      restartBtn.addEventListener('click', () => this.onQuizEnd());
    }
  }

  animateQuestion(duration) {
    setTimeout(() => {
      const card = this.container.querySelector('.question-card');
      if (card) card.classList.add('exit');

      setTimeout(() => this.getNextQuestion(), duration);
    }, POST_ANSWER_DELAY);
  }
}

/** Escape text placed between HTML tags */
function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** Escape text placed inside an HTML attribute (data-answer="...") */
function escapeAttr(str) {
  return escapeHtml(str).replaceAll('"', '&quot;');
}
