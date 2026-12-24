import { Player, Ball, Hoop, Springboard, PowerUp } from './entities.js';
import { ParticleSystem, SoundManager, formatTime, randomRange } from './utils.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
    this.groundY = this.H - 48;

    this.particles = new ParticleSystem();
    this.sound = new SoundManager();

    this.keys = {};
    this.running = false;
    this.paused = false;
    this.vsAI = true;
    this.difficulty = 'medium';
    this.matchTime = 90;
    this.timeLeft = 90;
    this.score = { p1: 0, p2: 0 };
    this.lastTime = 0;
    this.powerUpTimer = 8;
    this.powerUps = [];
    this.shake = 0;
    this.message = '';
    this.messageTimer = 0;

    this.p1 = new Player(140, this.groundY - 78, '#2196f3', 'left');
    this.p2 = new Player(this.W - 182, this.groundY - 78, '#f44336', 'right');
    this.ball = new Ball(this.W / 2, 180);
    this.hoopL = new Hoop(42, 155, 'left');
    this.hoopR = new Hoop(this.W - 110, 155, 'right');
    this.springL = new Springboard(95, this.groundY);
    this.springR = new Springboard(this.W - 145, this.groundY);

    this.controls = {
      p1: { left: 'a', right: 'd', jump: 'w', kick: ' ' },
      p2: { left: 'arrowleft', right: 'arrowright', jump: 'arrowup', kick: 'enter' }
    };

    this._bindInput();
  }

  _bindInput() {
    window.addEventListener('keydown', e => {
      this.keys[e.key.toLowerCase()] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
      if (e.key === '/') this.keys['enter'] = true;
    });
    window.addEventListener('keyup', e => {
      this.keys[e.key.toLowerCase()] = false;
      if (e.key === '/') this.keys['enter'] = false;
    });
  }

  start({ vsAI = true, difficulty = 'medium', matchTime = 90 } = {}) {
    this.vsAI = vsAI;
    this.difficulty = difficulty;
    this.matchTime = matchTime;
    this.timeLeft = matchTime > 0 ? matchTime : 9999;
    this.score = { p1: 0, p2: 0 };
    this.powerUps = [];
    this.powerUpTimer = 6 + Math.random() * 4;
    this.shake = 0;
    this.message = '';
    this.messageTimer = 0;

    this.p1 = new Player(140, this.groundY - 78, '#2196f3', 'left');
    this.p2 = new Player(this.W - 182, this.groundY - 78, '#f44336', 'right');
    this.ball.reset(this.W, this.H);

    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.sound.init();

    requestAnimationFrame(t => this.loop(t));
  }

  stop() {
    this.running = false;
  }

  togglePause() {
    this.paused = !this.paused;
    if (!this.paused) {
      this.lastTime = performance.now();
      requestAnimationFrame(t => this.loop(t));
    }
  }

  showMessage(text, duration = 1.8) {
    this.message = text;
    this.messageTimer = duration;
  }

  updateAI(dt) {
    const p = this.p2;
    const ball = this.ball;
    const dx = ball.x - p.centerX;
    const distToBall = Math.abs(dx);

    const difficulties = {
      easy:   { speedMul: 0.75, reaction: 0.55, jumpChance: 0.35, kickRange: 55 },
      medium: { speedMul: 0.95, reaction: 0.78, jumpChance: 0.6,  kickRange: 62 },
      hard:   { speedMul: 1.12, reaction: 0.95, jumpChance: 0.85, kickRange: 70 }
    };
    const settings = difficulties[this.difficulty] || difficulties.medium;

    const predictX = ball.x + ball.vx * 12;
    const targetX = predictX;

    if (Math.random() < settings.reaction) {
      if (targetX < p.centerX - 18) {
        this.keys['arrowleft'] = true;
        this.keys['arrowright'] = false;
      } else if (targetX > p.centerX + 18) {
        this.keys['arrowright'] = true;
        this.keys['arrowleft'] = false;
      } else {
        this.keys['arrowleft'] = false;
        this.keys['arrowright'] = false;
      }
    }

    const shouldJump =
      ball.y < p.y - 10 && distToBall < 90 && p.onGround && Math.random() < settings.jumpChance;

    this.keys['arrowup'] = shouldJump;

    if (distToBall < settings.kickRange && Math.abs(ball.y - p.centerY) < 55 && p.kickCooldown <= 0) {
      this.keys['enter'] = true;
      setTimeout(() => { this.keys['enter'] = false; }, 80);
    }

    p.speed = 5.2 * settings.speedMul;
  }

  update(dt) {
    if (this.vsAI) this.updateAI(dt);

    const j1 = this.p1.update(dt, this.keys, this.controls.p1, this.groundY, this.W);
    const j2 = this.p2.update(dt, this.keys, this.controls.p2, this.groundY, this.W);
    if (j1 === 'jump') this.sound.play('jump');
    if (j2 === 'jump') this.sound.play('jump');

    if (this.keys[this.controls.p1.kick] && this.p1.tryKick(this.ball)) {
      this.sound.play('kick');
      this.particles.emit(this.ball.x, this.ball.y, 8, '#64b5f6', 5);
    }
    if ((this.keys[this.controls.p2.kick] || this.keys['/']) && this.p2.tryKick(this.ball)) {
      this.sound.play('kick');
      this.particles.emit(this.ball.x, this.ball.y, 8, '#e57373', 5);
    }

    const bounce = this.ball.update(dt, this.groundY, this.W);
    if (bounce === 'bounce') this.sound.play('bounce');

    this.ball.collidePlayer(this.p1);
    this.ball.collidePlayer(this.p2);

    if (this.springL.check(this.p1) || this.springL.check(this.p2)) {
      this.sound.play('jump');
      this.particles.emit(this.springL.x + 25, this.springL.y, 10, '#ff9800', 6);
    }
    if (this.springR.check(this.p1) || this.springR.check(this.p2)) {
      this.sound.play('jump');
      this.particles.emit(this.springR.x + 25, this.springR.y, 10, '#ff9800', 6);
    }
    this.springL.update(dt);
    this.springR.update(dt);

    this.hoopL.update();
    this.hoopR.update();

    if (this.hoopR.checkScore(this.ball)) {
      this.score.p1++;
      this.sound.play('score');
      this.particles.emit(this.hoopR.x + 34, this.hoopR.y + 10, 25, '#64b5f6', 7);
      this.shake = 12;
      this.showMessage('PLAYER 1 SCORES!');
      this.ball.reset(this.W, this.H);
      this.checkWinCondition();
    }
    if (this.hoopL.checkScore(this.ball)) {
      this.score.p2++;
      this.sound.play('score');
      this.particles.emit(this.hoopL.x + 34, this.hoopL.y + 10, 25, '#e57373', 7);
      this.shake = 12;
      this.showMessage('PLAYER 2 SCORES!');
      this.ball.reset(this.W, this.H);
      this.checkWinCondition();
    }

    this.powerUpTimer -= dt;
    if (this.powerUpTimer <= 0 && this.powerUps.length < 2) {
      const px = randomRange(180, this.W - 180);
      const py = randomRange(80, 220);
      this.powerUps.push(new PowerUp(px, py, PowerUp.randomType()));
      this.powerUpTimer = 9 + Math.random() * 7;
    }

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.update(dt);
      if (pu.life <= 0) {
        this.powerUps.splice(i, 1);
        continue;
      }
      if (pu.check(this.ball)) {
        const d1 = Math.abs(this.p1.centerX - pu.x);
        const d2 = Math.abs(this.p2.centerX - pu.x);
        const target = d1 < d2 ? this.p1 : this.p2;
        if (pu.type === 'freeze') {
          const other = target === this.p1 ? this.p2 : this.p1;
          other.frozen = 3.5;
        } else {
          target.applyPowerup(pu.type, 7);
        }
        this.sound.play('powerup');
        this.particles.emit(pu.x, pu.y, 15, '#ffeb3b', 5);
        this.showMessage(this.powerUpLabel(pu.type), 1.4);
        this.powerUps.splice(i, 1);
      }
    }

    if (this.matchTime > 0) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.endMatch();
      }
    }

    this.particles.update();
    if (this.shake > 0) this.shake *= 0.9;
    if (this.messageTimer > 0) this.messageTimer -= dt;
  }

  powerUpLabel(type) {
    return {
      speed: 'SPEED BOOST!',
      superJump: 'SUPER JUMP!',
      big: 'BIG HEAD!',
      freeze: 'FROZEN!'
    }[type] || 'POWER-UP!';
  }

  checkWinCondition() {
    if (this.matchTime === 0) {
      if (this.score.p1 >= 7 || this.score.p2 >= 7) {
        this.endMatch();
      }
    }
  }

  endMatch() {
    this.running = false;
    const winner =
      this.score.p1 > this.score.p2 ? 'Player 1 Wins!' :
      this.score.p2 > this.score.p1 ? 'Player 2 Wins!' :
      "It's a Tie!";
    window.dispatchEvent(new CustomEvent('gameend', {
      detail: { winner, score: { ...this.score } }
    }));
  }

  draw() {
    const ctx = this.ctx;
    const sx = this.shake > 0.5 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0.5 ? (Math.random() - 0.5) * this.shake : 0;

    ctx.save();
    ctx.translate(sx, sy);

    const grad = ctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, '#0d2137');
    grad.addColorStop(0.6, '#1a3a5c');
    grad.addColorStop(1, '#0d2137');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);

    // Crowd silhouette
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 40; i++) {
      const cx = (i * 27 + 10) % this.W;
      const cy = 40 + Math.sin(i * 1.7) * 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 10 + (i % 3) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Court floor
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(0, this.groundY, this.W, this.H - this.groundY);

    // Court lines
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.W / 2, this.groundY - 8);
    ctx.lineTo(this.W / 2, this.H);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(this.W / 2, this.groundY + 30, 40, Math.PI, 0);
    ctx.stroke();

    this.hoopL.draw(ctx);
    this.hoopR.draw(ctx);
    this.springL.draw(ctx);
    this.springR.draw(ctx);

    for (const pu of this.powerUps) pu.draw(ctx);

    this.p1.draw(ctx);
    this.p2.draw(ctx);
    this.ball.draw(ctx);
    this.particles.draw(ctx);

    if (this.messageTimer > 0) {
      ctx.globalAlpha = Math.min(1, this.messageTimer * 2);
      ctx.font = 'bold 36px Segoe UI, Arial';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffeb3b';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 4;
      ctx.strokeText(this.message, this.W / 2, 100);
      ctx.fillText(this.message, this.W / 2, 100);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  loop(timestamp) {
    if (!this.running || this.paused) return;

    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    this.update(dt);
    this.draw();

    window.dispatchEvent(new CustomEvent('gamehud', {
      detail: {
        score: this.score,
        time: this.matchTime > 0 ? formatTime(this.timeLeft) : `${this.score.p1} - ${this.score.p2}`
      }
    }));

    requestAnimationFrame(t => this.loop(t));
  }
}
