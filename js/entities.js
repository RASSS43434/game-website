import { clamp, dist, randomRange, lerp } from './utils.js';

export class Player {
  constructor(x, y, color, side) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.w = 48;
    this.h = 85;
    this.color = color;
    this.side = side;
    this.facing = side === 'left' ? 1 : -1;
    this.onGround = true;
    this.kickCooldown = 0;
    this.baseJump = 14;
    this.baseSpeed = 5.5;
    this.jumpPower = this.baseJump;
    this.speed = this.baseSpeed;
    this.headSize = 28;
    this.eyeOffset = 0;
    this.mouthOpen = 0;
    this.powerups = { speed: 0, superJump: 0, big: 0 };
    this.frozen = 0;
  }

  get centerX() { return this.x + this.w / 2; }
  get centerY() { return this.y + 26; }
  get footY() { return this.y + this.h; }

  applyPowerup(type, duration = 7) {
    this.powerups[type] = duration;
    if (type === 'big') this.headSize = 38;
    if (type === 'speed') this.speed = 8.2;
    if (type === 'superJump') this.jumpPower = 18;
  }

  updatePowerups(dt) {
    for (const key of Object.keys(this.powerups)) {
      if (this.powerups[key] > 0) {
        this.powerups[key] -= dt;
        if (this.powerups[key] <= 0) {
          this.powerups[key] = 0;
          if (key === 'big') this.headSize = 28;
          if (key === 'speed') this.speed = this.baseSpeed;
          if (key === 'superJump') this.jumpPower = this.baseJump;
        }
      }
    }
    if (this.frozen > 0) this.frozen -= dt;
  }

  update(dt, keys, controls, groundY, canvasW) {
    this.updatePowerups(dt);

    if (this.frozen > 0) {
      this.vx *= 0.85;
      this.vy += 0.65;
      this.x += this.vx;
      this.y += this.vy;
      if (this.y + this.h >= groundY) {
        this.y = groundY - this.h;
        this.vy = 0;
        this.onGround = true;
      }
      return null;
    }

    if (keys[controls.left]) {
      this.vx = -this.speed;
      this.facing = -1;
    } else if (keys[controls.right]) {
      this.vx = this.speed;
      this.facing = 1;
    } else {
      this.vx *= 0.78;
      if (Math.abs(this.vx) < 0.15) this.vx = 0;
    }

    let jumped = false;
    if (keys[controls.jump] && this.onGround) {
      this.vy = -this.jumpPower;
      this.onGround = false;
      jumped = true;
    }

    this.vy += 0.62;
    if (this.vy > 16) this.vy = 16;

    this.x += this.vx;
    this.y += this.vy;

    if (this.y + this.h >= groundY) {
      this.y = groundY - this.h;
      this.vy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    this.x = clamp(this.x, 8, canvasW - this.w - 8);

    if (this.kickCooldown > 0) this.kickCooldown -= 1;

    this.eyeOffset = lerp(this.eyeOffset, this.vx * 0.35, 0.2);
    this.mouthOpen = this.kickCooldown > 8 ? 1 : lerp(this.mouthOpen, 0, 0.12);

    return jumped ? 'jump' : null;
  }

  tryKick(ball) {
    if (this.kickCooldown > 0 || this.frozen > 0) return false;
    const d = dist(this.centerX, this.centerY, ball.x, ball.y);
    if (d < 72) {
      const power = 13.5 + (this.powerups.superJump > 0 ? 2.5 : 0);
      ball.vx = this.facing * power + this.vx * 0.35 + randomRange(-0.8, 0.8);
      ball.vy = -9.5 - Math.random() * 2.5;
      this.kickCooldown = 14;
      this.mouthOpen = 1;
      return true;
    }
    return false;
  }

  separateFrom(other) {
    const dx = this.centerX - other.centerX;
    const dy = this.centerY - other.centerY;
    const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
    const minDist = 46;
    if (d < minDist) {
      const push = (minDist - d) * 0.5;
      const nx = dx / d;
      const ny = dy / d;
      this.x += nx * push;
      other.x -= nx * push;
      if (Math.abs(ny) > 0.3) {
        this.y += ny * push * 0.3;
        other.y -= ny * push * 0.3;
      }
    }
  }

  draw(ctx) {
    const cx = this.centerX;
    const headY = this.y + 22;

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, this.footY + 3, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.color;
    const swing = Math.sin(Date.now() / 90 + this.x * 0.05) * (Math.abs(this.vx) > 0.8 ? 7 : 0);
    ctx.fillRect(this.x + 10, this.y + 55, 12, 30 + swing * 0.25);
    ctx.fillRect(this.x + 26, this.y + 55, 12, 30 - swing * 0.25);

    ctx.fillStyle = '#111';
    ctx.fillRect(this.x + 7, this.y + 82, 17, 8);
    ctx.fillRect(this.x + 25, this.y + 82, 17, 8);

    ctx.fillStyle = this.color;
    ctx.fillRect(this.x + 9, this.y + 38, 30, 26);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(this.side === 'left' ? '1' : '2', cx, this.y + 57);

    ctx.fillStyle = this.color;
    const armAngle = this.kickCooldown > 4 ? -0.9 * this.facing : 0.15;
    ctx.save();
    ctx.translate(cx, this.y + 42);
    ctx.rotate(armAngle);
    ctx.fillRect(-5, 0, 10, 24);
    ctx.restore();

    const hs = this.headSize;
    ctx.beginPath();
    ctx.arc(cx, headY, hs, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcc80';
    ctx.fill();
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = this.side === 'left' ? '#3e2723' : '#1a1a1a';
    ctx.beginPath();
    ctx.arc(cx, headY - 10, hs * 0.82, Math.PI, 0);
    ctx.fill();

    const eyeY = headY - 5;
    const look = this.eyeOffset;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx - 9 + look, eyeY, 6, 0, Math.PI * 2);
    ctx.arc(cx + 9 + look, eyeY, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(cx - 9 + look * 1.3, eyeY + 1, 3, 0, Math.PI * 2);
    ctx.arc(cx + 9 + look * 1.3, eyeY + 1, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (this.mouthOpen > 0.4) {
      ctx.arc(cx, headY + 11, 8, 0.15, Math.PI - 0.15);
    } else {
      ctx.moveTo(cx - 7, headY + 13);
      ctx.quadraticCurveTo(cx, headY + 17, cx + 7, headY + 13);
    }
    ctx.stroke();

    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'center';
    if (this.powerups.speed > 0) {
      ctx.fillStyle = '#00e676';
      ctx.fillText('⚡', cx, this.y - 6);
    }
    if (this.powerups.superJump > 0) {
      ctx.fillStyle = '#ea80fc';
      ctx.fillText('↑↑', cx, this.y - 20);
    }
    if (this.powerups.big > 0) {
      ctx.fillStyle = '#ffeb3b';
      ctx.fillText('BIG', cx, this.y - 6);
    }
    if (this.frozen > 0) {
      ctx.fillStyle = 'rgba(100,180,255,0.45)';
      ctx.beginPath();
      ctx.arc(cx, headY, hs + 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export class Ball {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.r = 16;
    this.gravity = 0.5;
    this.bounce = 0.72;
    this.friction = 0.985;
    this.spin = 0;
    this.trail = [];
  }

  reset(w, h) {
    this.x = w / 2;
    this.y = h * 0.32;
    this.vx = randomRange(-2, 2);
    this.vy = -2.5;
    this.spin = 0;
    this.trail = [];
  }

  update(groundY, canvasW) {
    this.vy += this.gravity;
    this.vx *= this.friction;
    this.x += this.vx;
    this.y += this.vy;
    this.spin += this.vx * 0.07;

    this.trail.push({ x: this.x, y: this.y, life: 1 });
    if (this.trail.length > 10) this.trail.shift();
    for (const t of this.trail) t.life -= 0.09;

    let bounced = false;
    if (this.y + this.r > groundY) {
      this.y = groundY - this.r;
      this.vy *= -this.bounce;
      this.vx *= 0.9;
      if (Math.abs(this.vy) < 1.5) this.vy = 0;
      bounced = true;
    }

    if (this.y - this.r < 8) {
      this.y = this.r + 8;
      this.vy *= -0.5;
    }

    if (this.x - this.r < 6) {
      this.x = this.r + 6;
      this.vx *= -0.7;
    }
    if (this.x + this.r > canvasW - 6) {
      this.x = canvasW - this.r - 6;
      this.vx *= -0.7;
    }

    return bounced;
  }

  collidePlayer(player) {
    const d = dist(this.x, this.y, player.centerX, player.centerY);
    const minDist = this.r + player.headSize * 0.85;
    if (d < minDist && d > 0.1) {
      const nx = (this.x - player.centerX) / d;
      const ny = (this.y - player.centerY) / d;
      const overlap = minDist - d;

      this.x += nx * overlap * 0.7;
      this.y += ny * overlap * 0.7;

      const relVx = this.vx - player.vx;
      const relVy = this.vy - player.vy;
      const velN = relVx * nx + relVy * ny;

      if (velN < 0) {
        const impulse = -(1 + 0.68) * velN;
        this.vx += impulse * nx + player.vx * 0.3;
        this.vy += impulse * ny + player.vy * 0.2;
      }
      return true;
    }
    return false;
  }

  draw(ctx) {
    for (const t of this.trail) {
      if (t.life <= 0) continue;
      ctx.globalAlpha = t.life * 0.3;
      ctx.fillStyle = '#ff9800';
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.r * 0.55 * t.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.spin);

    ctx.beginPath();
    ctx.arc(0, 0, this.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ff9800';
    ctx.fill();
    ctx.strokeStyle = '#e65100';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, this.r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-this.r, 0);
    ctx.lineTo(this.r, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -this.r);
    ctx.lineTo(0, this.r);
    ctx.stroke();

    ctx.restore();
  }
}

export class Hoop {
  constructor(x, y, side) {
    this.x = x;
    this.y = y;
    this.w = 70;
    this.side = side;
    this.netSway = 0;
  }

  checkScore(ball) {
    const inX = ball.x > this.x + 8 && ball.x < this.x + this.w - 8;
    const inY = ball.y > this.y - 2 && ball.y < this.y + 24;
    if (inX && inY && ball.vy > 1.2) {
      this.netSway = 10;
      return true;
    }
    return false;
  }

  update() {
    this.netSway *= 0.88;
  }

  draw(ctx) {
    const isLeft = this.side === 'left';

    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(isLeft ? this.x - 14 : this.x + this.w + 2, this.y - 50, 14, 72);
    ctx.strokeStyle = '#ccc';
    ctx.lineWidth = 2;
    ctx.strokeRect(isLeft ? this.x - 14 : this.x + this.w + 2, this.y - 50, 14, 72);

    ctx.strokeStyle = '#e53935';
    ctx.lineWidth = 3;
    const sqX = isLeft ? this.x - 10 : this.x + this.w - 2;
    ctx.strokeRect(sqX, this.y - 30, 10, 14);

    ctx.strokeStyle = '#ff5722';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + this.w, this.y);
    ctx.stroke();

    ctx.strokeStyle = '#eceff1';
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const nx = this.x + t * this.w;
      const sway = Math.sin(t * Math.PI + Date.now() / 180) * this.netSway * 0.45;
      ctx.beginPath();
      ctx.moveTo(nx, this.y + 3);
      ctx.quadraticCurveTo(nx + sway, this.y + 20, nx + sway * 0.4, this.y + 38);
      ctx.stroke();
    }
    for (let row = 1; row <= 3; row++) {
      ctx.beginPath();
      ctx.moveTo(this.x + 5, this.y + row * 11);
      ctx.lineTo(this.x + this.w - 5, this.y + row * 11);
      ctx.stroke();
    }
  }
}

export class Springboard {
  constructor(x, groundY) {
    this.x = x;
    this.y = groundY - 10;
    this.w = 54;
    this.h = 12;
    this.cooldown = 0;
    this.bounceAnim = 0;
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
    this.bounceAnim *= 0.82;
  }

  check(player) {
    if (this.cooldown > 0) return false;
    const inX = player.centerX > this.x && player.centerX < this.x + this.w;
    const onTop = player.footY >= this.y - 6 && player.footY <= this.y + 14 && player.vy >= -1;
    if (inX && onTop) {
      player.vy = -19;
      player.onGround = false;
      this.cooldown = 3.8;
      this.bounceAnim = 1;
      return true;
    }
    if (inX && player.onGround && player.footY >= this.y - 2) {
      player.vy = -19;
      player.onGround = false;
      this.cooldown = 3.8;
      this.bounceAnim = 1;
      return true;
    }
    return false;
  }

  draw(ctx) {
    const c = this.bounceAnim * 7;
    ctx.fillStyle = this.cooldown > 0 ? '#78909c' : '#ff9800';
    ctx.fillRect(this.x, this.y + c, this.w, this.h - c);
    ctx.fillStyle = '#e65100';
    ctx.fillRect(this.x + 5, this.y + 3 + c, this.w - 10, 5);
  }
}

export class PowerUp {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.r = 17;
    this.life = 11;
    this.bob = Math.random() * Math.PI * 2;
  }

  static randomType() {
    return ['speed', 'superJump', 'big', 'freeze'][Math.floor(Math.random() * 4)];
  }

  update(dt) {
    this.life -= dt;
    this.bob += dt * 3.2;
  }

  check(ball) {
    return dist(this.x, this.y, ball.x, ball.y) < this.r + ball.r;
  }

  draw(ctx) {
    const yy = this.y + Math.sin(this.bob) * 7;
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.life / 2.5);

    ctx.beginPath();
    ctx.arc(this.x, yy, this.r + 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,235,59,0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(this.x, yy, this.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffeb3b';
    ctx.fill();
    ctx.strokeStyle = '#f57f17';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#222';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icons = { speed: '⚡', superJump: '↑', big: '⬤', freeze: '❄' };
    ctx.fillText(icons[this.type] || '?', this.x, yy);
    ctx.restore();
  }
}
