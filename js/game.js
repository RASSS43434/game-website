import { Player, Ball, Hoop, Springboard, PowerUp } from './entities.js';
import { ParticleSystem, SoundManager, formatTime, randomRange } from './utils.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
    this.groundY = this.H - 50;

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
    this.powerUpTimer = 7;
    this.powerUps = [];
    this.shake = 0;
    this.message = '';
    this.messageTimer = 0;

    this.aiJumpTimer = 0;
    this.aiKickTimer = 0;

    this.p1 = null;
    this.p2 = null;
    this.ball = null;
    this.hoopL = new Hoop(40, 150, 'left');
    this.hoopR = new Hoop(this.W - 110, 150, 'right');
    this.springL = new Springboard(100, this.groundY);
    this.springR = new Springboard(this.W - 154, this.groundY);

    this.controls = {
      p1: { left: 'a', right: 'd', jump: 'w', kick: ' ' },
      p2: { left: 'arrowleft', right: 'arrowright', jump: 'arrowup', kick: 'enter' }
    };

    this._bindInput();
  }

  _bindInput() {
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
      }
      if (e.key === '/') this.keys['enter'] = true;
    });
    window.addEventListener('keyup', e => {
      const k = e.key.toLowerCase();
      this.keys[k] = false;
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
    this.powerUpTimer = 5 + Math.random() * 4;
    this.shake = 0;
    this.message = '';
    this.messageTimer = 0;
    this.aiJumpTimer = 0;
    this.aiKickTimer = 0;

    this.p1 = new Player(150, this.groundY - 85, '#2196f3', 'left');
    this.p2 = new Player(this.W - 198, this.groundY - 85, '#f44336', 'right');
    this.ball = new Ball(this.W / 2, 160);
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

  showMessage(text, duration = 1.6) {
    this.message = text;
    this.messageTimer = duration;
  }

  updateAI(dt) {
    const p = this.p2;
    const ball = this.ball;

    // Clear AI keys every frame so they don't stick
    this.keys['arrowleft'] = false;
    this.keys['arrowright'] = false;
    this.keys['arrowup'] = false;
    this.keys['enter'] = false;

    if (p.frozen > 0) return;

    const settings = {
      easy:   { speed: 0.72, react: 0.5,  jumpRate: 0.4,  kickRange: 58, predict: 8 },
      medium: { speed: 0.95, react: 0.75, jumpRate: 0.65, kickRange: 65, predict: 14 },
      hard:   { speed: 1.15, react: 0.92, jumpRate: 0.85, kickRange: 72, predict: 20 }
    }[this.difficulty] || { speed: 0.95, react: 0.75, jumpRate: 0.65, kickRange: 65, predict: 14 };

    p.speed = p.baseSpeed * settings.speed;

    const predictX = ball.x + ball.vx * settings.predict;
    const distToBall = Math.abs(predictX - p.centerX);

    if (Math.random() < settings.react) {
      if (predictX < p.centerX - 22) {
        this.keys['arrowleft'] = true;
      } else if (predictX > p.centerX + 22) {
        this.keys['arrowright'] = true;
      }
    }

    this.aiJumpTimer -= dt;
    const ballAbove = ball.y < p.y + 10;
    const closeEnough = distToBall < 95;
    const canJump = p.onGround && this.aiJumpTimer <= 0;

    if (canJump && ballAbove && closeEnough && Math.random() < settings.jumpRate) {
      this.keys['arrowup'] = true;
      this.aiJumpTimer = 0.6 + Math.random() * 0.5;
    }

    if (canJump && Math.abs(p.centerX - (this.springR.x + 27)) < 40 && ball.y < 280) {
      if (Math.random() < 0.4) {
        this.keys['arrowup'] = true;
        this.aiJumpTimer = 0.8;
      }
    }

    this.aiKickTimer -= dt;
    const kickDist = dist(p.centerX, p.centerY, ball.x, ball.y);
    if (kickDist < settings.kickRange && this.aiKickTimer <= 0 && p.kickCooldown <= 0) {
      this.keys['enter'] = true;
      this.aiKickTimer = 0.35 + Math.random() * 0.25;
    }
  }

  update(dt) {
    if (this.vsAI) this.updateAI(dt);

    const j1 = this.p1.update(dt, this.keys, this.controls.p1, this.groundY, this.W);
    const j2 = this.p2.update(dt, this.keys, this.controls.p2, this.groundY, this.W);
    if (j1 === 'jump') this.sound.play('jump');
    if (j2 === 'jump') this.sound.play('jump');

    this.p1.separateFrom(this.p2);

    if (this.keys[this.controls.p1.kick] && this.p1.tryKick(this.ball)) {
      this.sound.play('kick');
      this.particles.emit(this.ball.x, this.ball.y, 10, '#64b5f6', 5);
    }
    if ((this.keys[this.controls.p2.kick] || this.keys['/']) && this.p2.tryKick(this.ball)) {
      this.sound.play('kick');
      this.particles.emit(this.ball.x, this.ball.y, 10, '#e57373', 5);
    }

    const bounced = this.ball.update(this.groundY, this.W);
    if (bounced) this.sound.play('bounce');

    this.ball.collidePlayer(this.p1);
    this.ball.collidePlayer(this.p2);

    if (this.springL.check(this.p1) || this.springL.check(this.p2)) {
      this.sound.play('jump');
      this.particles.emit(this.springL.x + 27, this.springL.y, 12, '#ff9800', 6);
    }
    if (this.springR.check(this.p1) || this.springR.check(this.p2)) {
      this.sound.play('jump');
      this.particles.emit(this.springR.x + 27, this.springR.y, 12, '#ff9800', 6);
    }
    this.springL.update(dt);
    this.springR.update(dt);

    this.hoopL.update();
    this.hoopR.update();

    if (this.hoopR.checkScore(this.ball)) {
      this.score.p1++;
      this.sound.play('score');
      this.particles.emit(this.hoopR.x + 35, this.hoopR.y + 12, 28, '#64b5f6', 7);
      this.shake = 14;
      this.showMessage('PLAYER 1 SCORES!');
      this.ball.reset(this.W, this.H);
      this.checkWinCondition();
    }
    if (this.hoopL.checkScore(this.ball)) {
      this.score.p2++;
      this.sound.play('score');
      this.particles.emit(this.hoopL.x + 35, this.hoopL.y + 12, 28, '#e57373', 7);
      this.shake = 14;
      this.showMessage('PLAYER 2 SCORES!');
      this.ball.reset(this.W, this.H);
      this.checkWinCondition();
    }

    this.powerUpTimer -= dt;
    if (this.powerUpTimer <= 0 && this.powerUps.length < 2) {
      this.powerUps.push(new PowerUp(
        randomRange(200, this.W - 200),
        randomRange(90, 230),
        PowerUp.randomType()
      ));
      this.powerUpTimer = 8 + Math.random() * 6;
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
        const target = d1 <= d2 ? this.p1 : this.p2;
        if (pu.type === 'freeze') {
          (target === this.p1 ? this.p2 : this.p1).frozen = 3.2;
        } else {
          target.applyPowerup(pu.type, 7);
        }
        this.sound.play('powerup');
        this.particles.emit(pu.x, pu.y, 16, '#ffeb3b', 5);
        this.showMessage({
          speed: 'SPEED BOOST!',
          superJump: 'SUPER JUMP!',
          big: 'BIG HEAD!',
          freeze: 'FROZEN!'
        }[pu.type] || 'POWER-UP!', 1.3);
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
    if (this.shake > 0) this.shake *= 0.88;
    if (this.messageTimer > 0) this.messageTimer -= dt;
  }

  checkWinCondition() {
    if (this.matchTime === 0 && (this.score.p1 >= 7 || this.score.p2 >= 7)) {
      this.endMatch();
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
    const sx = this.shake > 0.4 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0.4 ? (Math.random() - 0.5) * this.shake : 0;

    ctx.save();
    ctx.translate(sx, sy);

    const grad = ctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, '#0a1a2e');
    grad.addColorStop(0.55, '#153a5c');
    grad.addColorStop(1, '#0a1a2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 45; i++) {
      const cx = (i * 24 + 15) % this.W;
      const cy = 36 + Math.sin(i * 1.9) * 9;
      ctx.beginPath();
      ctx.arc(cx, cy, 9 + (i % 4) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#5d4037';
    ctx.fillRect(0, this.groundY, this.W, this.H - this.groundY);

    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.W / 2, this.groundY);
    ctx.lineTo(this.W / 2, this.H);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(this.W / 2, this.groundY + 28, 42, Math.PI, 0);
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
      ctx.globalAlpha = Math.min(1, this.messageTimer * 2.2);
      ctx.font = 'bold 38px Segoe UI, Arial';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 5;
      ctx.strokeText(this.message, this.W / 2, 95);
      ctx.fillStyle = '#ffeb3b';
      ctx.fillText(this.message, this.W / 2, 95);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  loop(timestamp) {
    if (!this.running || this.paused) return;

    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.04);
    this.lastTime = timestamp;

    this.update(dt);
    this.draw();

    window.dispatchEvent(new CustomEvent('gamehud', {
      detail: {
        score: this.score,
        time: this.matchTime > 0 ? formatTime(this.timeLeft) : `${this.score.p1} – ${this.score.p2}`
      }
    }));

    requestAnimationFrame(t => this.loop(t));
  }
}
