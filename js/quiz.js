/**
 * ============================================
 * QUIZ CLASS
 * ============================================
 *
 * This class manages the entire quiz game state.
 */

const API_BASE_URL = 'https://opentdb.com/api.php';
const HIGH_SCORES_KEY = 'quizHighScores';
const MAX_HIGH_SCORES = 10;

export default class Quiz {
  constructor(category, difficulty, numberOfQuestions, playerName) {
    this.category = category;
    this.difficulty = difficulty;
    this.numberOfQuestions = numberOfQuestions;
    this.playerName = playerName || 'Player';

    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;
  }

  /**
   * Fetch questions from the Open Trivia DB API.
   * @returns {Promise<Array>} the raw question objects
   */
  async getQuestions() {
    const url = this.buildApiUrl();
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error('Network error while fetching questions.');
    }

    const data = await response.json();

    // response_code: 0 = success, anything else = problem on OpenTDB's side
    // (1 = not enough questions for these filters, 2 = invalid parameter, ...)
    if (data.response_code !== 0) {
      throw new Error(
        'Could not find enough questions for these settings. Try a different category, difficulty, or fewer questions.'
      );
    }

    this.questions = data.results;
    return this.questions;
  }

  /**
   * Build the Open Trivia DB request URL from the current settings.
   * @returns {string}
   */
  buildApiUrl() {
    const params = new URLSearchParams({
      amount: String(this.numberOfQuestions),
    });

    if (this.category) params.set('category', this.category);
    if (this.difficulty) params.set('difficulty', this.difficulty);

    return `${API_BASE_URL}?${params.toString()}`;
  }

  incrementScore() {
    this.score += 1;
  }

  /**
   * @returns {object|null} the current question's raw data, or null if out of range
   */
  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0 || this.currentQuestionIndex >= this.questions.length) {
      return null;
    }
    return this.questions[this.currentQuestionIndex];
  }

  /**
   * Advance to the next question.
   * @returns {boolean} true if there is another question, false if the quiz is complete
   */
  nextQuestion() {
    this.currentQuestionIndex += 1;
    return !this.isComplete();
  }

  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }

  getScorePercentage() {
    if (this.numberOfQuestions === 0) return 0;
    return Math.round((this.score / this.numberOfQuestions) * 100);
  }

  /**
   * Persist the current run to localStorage's high score table.
   */
  saveHighScore() {
    const highScores = this.getHighScores();

    highScores.push({
      name: this.playerName,
      score: this.score,
      total: this.numberOfQuestions,
      percentage: this.getScorePercentage(),
      difficulty: this.difficulty || 'mixed',
      date: new Date().toISOString(),
    });

    highScores.sort((a, b) => b.percentage - a.percentage);
    const trimmed = highScores.slice(0, MAX_HIGH_SCORES);

    try {
      localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(trimmed));
    } catch {
      // localStorage might be unavailable (private mode, quota, etc.) — fail silently
    }
  }

  /**
   * @returns {Array} saved high scores, or [] if none / on error
   */
  getHighScores() {
    try {
      const raw = localStorage.getItem(HIGH_SCORES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  /**
   * @returns {boolean} whether this run deserves a spot on the leaderboard
   */
  isHighScore() {
    const highScores = this.getHighScores();
    if (highScores.length < MAX_HIGH_SCORES) return true;

    const lowest = [...highScores].sort((a, b) => a.percentage - b.percentage)[0];
    return this.getScorePercentage() > lowest.percentage;
  }

  /**
   * Build the results screen HTML (score, leaderboard, play again button).
   * Score is saved to localStorage BEFORE the leaderboard is read, so a
   * new high score shows up in its rightful position immediately.
   * @returns {string}
   */
  endQuiz() {
    const percentage = this.getScorePercentage();
    const qualifiesAsHighScore = this.isHighScore();

    if (qualifiesAsHighScore) {
      this.saveHighScore();
    }

    const highScores = this.getHighScores();

    const medalClass = (rank) => {
      if (rank === 1) return 'gold';
      if (rank === 2) return 'silver';
      if (rank === 3) return 'bronze';
      return '';
    };

    const leaderboardItems = highScores
      .map(
        (entry, i) => `
          <li class="leaderboard-item ${medalClass(i + 1)}">
            <span class="leaderboard-rank">#${i + 1}</span>
            <span class="leaderboard-name">${escapeHtml(entry.name)}</span>
            <span class="leaderboard-score">${entry.percentage}%</span>
          </li>`
      )
      .join('');

    return `
      <div class="game-card results-card">
        <h2 class="results-title">Quiz Complete!</h2>
        <p class="results-score-display">${this.score}/${this.numberOfQuestions}</p>
        <p class="results-percentage">${percentage}% Accuracy</p>

        ${
          qualifiesAsHighScore
            ? `<div class="new-record-badge">
                <i class="fa-solid fa-star"></i> New High Score!
               </div>`
            : ''
        }

        <div class="leaderboard">
          <h4 class="leaderboard-title">
            <i class="fa-solid fa-trophy"></i> Leaderboard
          </h4>
          <ul class="leaderboard-list">
            ${leaderboardItems || '<li class="leaderboard-item">No scores yet — be the first!</li>'}
          </ul>
        </div>

        <div class="action-buttons">
          <button class="btn-restart">
            <i class="fa-solid fa-rotate-right"></i> Play Again
          </button>
        </div>
      </div>
    `;
  }
}

/** Minimal escaping so a player name can never break the results markup */
function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
