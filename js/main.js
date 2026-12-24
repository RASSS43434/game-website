import { Game } from './game.js';
import { TouchControls } from './touch.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);
let touchControls = null;

const menu = document.getElementById('menu');
const gameScreen = document.getElementById('game-screen');
const pauseOverlay = document.getElementById('pause-overlay');
const winnerOverlay = document.getElementById('winner-overlay');
const scoreP1 = document.getElementById('score-p1');
const scoreP2 = document.getElementById('score-p2');
const timerEl = document.getElementById('timer');
const winnerText = document.getElementById('winner-text');
const finalScore = document.getElementById('final-score');
const highScoreEl = document.getElementById('high-score');

let settings = {
  mode: 'ai',
  difficulty: 'medium',
  matchTime: 90
};

function getHighScore() {
  return parseInt(localStorage.getItem('bh_highscore') || '0', 10);
}

function updateHighScoreDisplay() {
  if (highScoreEl) {
    highScoreEl.textContent = `Best Score: ${getHighScore()}`;
  }
}

function saveHighScore(score) {
  const current = getHighScore();
  if (score > current) {
    localStorage.setItem('bh_highscore', score.toString());
    updateHighScoreDisplay();
    return true;
  }
  return false;
}

updateHighScoreDisplay();

document.querySelectorAll('[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    settings.mode = btn.dataset.mode;
    startGame();
  });
});

document.querySelectorAll('[data-diff]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-diff]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    settings.difficulty = btn.dataset.diff;
  });
});

document.querySelectorAll('[data-time]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-time]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    settings.matchTime = parseInt(btn.dataset.time, 10);
  });
});

function startGame() {
  menu.classList.remove('active');
  gameScreen.classList.add('active');
  pauseOverlay.classList.add('hidden');
  winnerOverlay.classList.add('hidden');

  if (touchControls) touchControls.destroy();
  touchControls = new TouchControls(game);

  game.start({
    vsAI: settings.mode === 'ai',
    difficulty: settings.difficulty,
    matchTime: settings.matchTime
  });
}

function showMenu() {
  game.stop();
  if (touchControls) {
    touchControls.destroy();
    touchControls = null;
  }
  gameScreen.classList.remove('active');
  menu.classList.add('active');
  pauseOverlay.classList.add('hidden');
  winnerOverlay.classList.add('hidden');
  updateHighScoreDisplay();
}

document.getElementById('pause-btn').addEventListener('click', () => {
  if (!game.running) return;
  game.togglePause();
  pauseOverlay.classList.toggle('hidden', !game.paused);
});

document.getElementById('resume-btn').addEventListener('click', () => {
  game.togglePause();
  pauseOverlay.classList.add('hidden');
});

document.getElementById('restart-btn').addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  startGame();
});

document.getElementById('menu-btn').addEventListener('click', showMenu);

document.getElementById('play-again-btn').addEventListener('click', () => {
  winnerOverlay.classList.add('hidden');
  startGame();
});

document.getElementById('back-menu-btn').addEventListener('click', showMenu);

const fsBtn = document.getElementById('fullscreen-btn');
if (fsBtn) {
  fsBtn.addEventListener('click', () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    }
  });
}

window.addEventListener('gamehud', e => {
  scoreP1.textContent = e.detail.score.p1;
  scoreP2.textContent = e.detail.score.p2;
  timerEl.textContent = e.detail.time;
});

window.addEventListener('gameend', e => {
  const { winner, score } = e.detail;
  winnerText.textContent = winner;

  let extra = '';
  if (settings.mode === 'ai') {
    const playerScore = score.p1;
    const isNew = saveHighScore(playerScore);
    extra = isNew ? ` 🎉 New Best: ${playerScore}!` : ` (Best: ${getHighScore()})`;
  }

  finalScore.textContent = `${score.p1} - ${score.p2}${extra}`;
  winnerOverlay.classList.remove('hidden');
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (gameScreen.classList.contains('active') && game.running) {
      game.togglePause();
      pauseOverlay.classList.toggle('hidden', !game.paused);
    }
  }
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) {
    e.preventDefault();
  }
}, { passive: false });
