import { clamp, dist, randomRange, lerp } from './utils.js';

export class Player {
  constructor(x, y, color, side) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.w = 42;
    this.h = 78;
    this.color = color;
    this.side = side; // 'left' or 'right'
    this.facing = side === 'left' ? 1 : -1;
    this.onGround = true;
    this.kickCooldown = 0;
    this.jumpPower = 13.5;
    this.speed = 5.2;
    this.headSize = 24;
    this.eyeOffset = 0;
    this.mouthOpen = 0;
    this.powerups = {
      speed: 0,
      superJump: 0,
      big: 0,
      freeze: 0
    };
    this.frozen = 0;
    this.scoreAnim = 0;
  }

  get centerX() { return this.x + this.w / 2; }
  get centerY() { return this.y + 22; }
  get footY() { return this.y + this.h; }

  applyPowerup(type, duration = 6) {
    this.powerups[type] = duration;
    if (type === 'big') this.headSize = 32;
    if (type === 'speed') this.speed = 7.8;
    if (type === 'superJump') this.jumpPower = 17;
  }

  updatePowerups(dt) {
    for (const key of Object.keys(this.powerups)) {
      if (this.powerups[key] > 0) {
        this.powerups[key] -= dt;
        if (this.powerups[key] <= 0) {
          this.powerups[key] = 0;
          if (key === 'big') this.headSize = 24;
          if (key === 'speed') this.speed = 5.2;
          if (key === 'superJump') this.jumpPower = 13.5;
        }
      }
    }
    if (this.frozen > 0) this.frozen -= dt;
    if (this.scoreAnim > 0) this.scoreAnim -= dt;
  }

  update(dt, keys, controls, groundY, canvasW) {
    this.updatePowerups(dt);

    if (this.frozen > 0) {
      this.vx *= 0.9;
      this.vy += 0.6;
      this.x += this.vx;
      this.y += this.vy;
      if (this.y + this.h > groundY) {
        this.y = groundY - this.h;
        this.vy = 0;
        this.onGround = true;
      }
      return;
    }

    // Movement
    if (keys[controls.left]) {
      this.vx = -this.speed;
      this.facing = -1;
    } else if (keys[controls.right]) {
      this.vx = this.speed;
      this.facing = 1;
    } else {
      this.vx *= 0.82;
    }

    // Jump
    if (keys[controls.jump] && this.onGround) {
      this.vy = -this.jumpPower;
      this.onGround = false;
      return 'jump';
    }

    // Gravity & position
    this.vy += 0.58;
    this.x += this.vx;
    this.y += this.vy;

    // Ground
    if (this.y + this.h > groundY) {
      this.y = groundY - this.h;
      this.vy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    // Walls
    this.x = clamp(this.x, 12, canvasW - this.w - 12);

    if (this.kickCooldown > 0) this.kickCooldown -= dt * 60;

    // Visuals
    this.eyeOffset = lerp(this.eyeOffset, this.vx * 0.4, 0.15);
    this.mouthOpen = this.kickCooldown > 10 ? 1 : lerp(this.mouthOpen, 0, 0.1);

    return null;
  }

  tryKick(ball) {
    if (this.kickCooldown > 0 || this.frozen > 0) return false;
    const d = dist(this.centerX, this.centerY, ball.x, ball.y);
    if (d < 68) {
      const power = 14 + (this.powerups.superJump > 0 ? 3 : 0);
      const up = -10 - Math.random() * 3;
      ball.vx = this.facing * power + this.vx * 0.3 + randomRange(-1, 1);
      ball.vy = up;
      this.kickCooldown = 16;
      this.mouthOpen = 1;
      return true;
    }
    return false;
  }

  draw(ctx) {
    const cx = this.centerX;
    const headY = this.y + 18;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, this.footY + 2, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    ctx.fillStyle = this.color;
    const legSwing = Math.sin(Date.now() / 80 + this.x) * (Math.abs(this.vx) > 1 ? 6 : 0);
    ctx.fillRect(this.x + 8, this.y + 52, 11, 28 + legSwing * 0.3);
    ctx.fillRect(this.x + 24, this.y + 52, 11, 28 - legSwing * 0.3);

    // Shoes
    ctx.fillStyle = '#111';
    ctx.fillRect(this.x + 5, this.y + 76, 16, 7);
    ctx.fillRect(this.x + 22, this.y + 76, 16, 7);

    // Body / Jersey
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x + 7, this.y + 32, 28, 28);

    // Jersey number
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(this.side === 'left' ? '1' : '2', cx, this.y + 52);

    // Arms
    ctx.fillStyle = this.color;
    const armAngle = this.kickCooldown > 5 ? -0.8 * this.facing : 0.2;
    ctx.save();
    ctx.translate(cx, this.y + 38);
    ctx.rotate(armAngle);
    ctx.fillRect(-4, 0, 8, 22);
    ctx.restore();

    // Big Head
    const hs = this.headSize;
    ctx.beginPath();
    ctx.arc(cx, headY, hs, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcc80';
    ctx.fill();
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Hair
    ctx.fillStyle = this.side === 'left' ? '#3e2723' : '#212121';
    ctx.beginPath();
    ctx.arc(cx, headY - 8, hs * 0.85, Math.PI, 0);
    ctx.fill();

    // Eyes
    const eyeY = headY - 4;
    const lookX = this.eyeOffset;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx - 8 + lookX, eyeY, 5.5, 0, Math.PI * 2);
    ctx.arc(cx + 8 + lookX, eyeY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(cx - 8 + lookX * 1.4, eyeY + 1, 2.8, 0, Math.PI * 2);
    ctx.arc(cx + 8 + lookX * 1.4, eyeY + 1, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (this.mouthOpen > 0.5) {
      ctx.arc(cx, headY + 10, 7, 0.2, Math.PI - 0.2);
    } else {
      ctx.moveTo(cx - 6, headY + 12);
      ctx.quadraticCurveTo(cx, headY + 16, cx + 6, headY + 12);
    }
    ctx.stroke();

    // Power-up indicators
    if (this.powerups.speed > 0) {
      ctx.fillStyle = '#00e676';
      ctx.font = '11px Arial';
      ctx.fillText('⚡', cx, this.y - 8);
    }
    if (this.powerups.superJump > 0) {
      ctx.fillStyle = '#ea80fc';
      ctx.fillText('↑↑', cx, this.y - 20);
    }
    if (this.powerups.big > 0) {
      ctx.fillStyle = '#ffeb3b';
      ctx.fillText('BIG', cx, this.y - 8);
    }
    if (this.frozen > 0) {
      ctx.fillStyle = 'rgba(100, 180, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(cx, headY, hs + 6, 0, Math.PI * 2);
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
    this.r = 15;
    this.gravity = 0.48;
    this.bounce = 0.74;
    this.friction = 0.988;
    this.spin = 0;
    this.trail = [];
  }

  reset(w, h) {
    this.x = w / 2;
    this.y = h * 0.35;
    this.vx = randomRange(-2.5, 2.5);
    this.vy = -3;
    this.spin = 0;
    this.trail = [];
  }

  update(dt, groundY, canvasW) {
    this.vy += this.gravity;
    this.vx *= this.friction;
    this.x += this.vx;
    this.y += this.vy;
    this.spin += this.vx * 0.08;

    // Trail
    this.trail.push({ x: this.x, y: this.y, life: 1 });
    if (this.trail.length > 12) this.trail.shift();
    for (const t of this.trail) t.life -= 0.08;

    // Floor
    if (this.y + this.r > groundY) {
      this.y = groundY - this.r;
      this.vy *= -this.bounce;
      this.vx *= 0.92;
      if (Math.abs(this.vy) < 1.2) this.vy = 0;
      return 'bounce';
    }

    // Ceiling
    if (this.y - this.r < 10) {
      this.y = this.r + 10;
      this.vy *= -0.55;
    }

    // Walls
    if (this.x - this.r < 8) {
      this.x = this.r + 8;
      this.vx *= -0.75;
    }
    if (this.x + this.r > canvasW - 8) {
      this.x = canvasW - this.r - 8;
      this.vx *= -0.75;
    }

    return null;
  }

  collidePlayer(player) {
    const d = dist(this.x, this.y, player.centerX, player.centerY);
    const minDist = this.r + player.headSize * 0.9;
    if (d < minDist && d > 0) {
      const nx = (this.x - player.centerX) / d;
      const ny = (this.y - player.centerY) / d;
      const overlap = minDist - d;
      this.x += nx * overlap * 0.6;
      this.y += ny * overlap * 0.6;

      const relativeVx = this.vx - player.vx;
      const relativeVy = this.vy - player.vy;
      const velAlongNormal = relativeVx * nx + relativeVy * ny;

      if (velAlongNormal < 0) {
        const restitution = 0.65;
        const impulse = -(1 + restitution) * velAlongNormal;
        this.vx += impulse * nx;
        this.vy += impulse * ny;
        this.vx += player.vx * 0.25;
        this.vy += player.vy * 0.15;
      }
      return true;
    }
    return false;
  }

  draw(ctx) {
    // Trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      if (t.life <= 0) continue;
      ctx.globalAlpha = t.life * 0.35;
      ctx.fillStyle = '#ff9800';
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.r * 0.6 * t.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Ball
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

    // Lines
    ctx.beginPath();
    ctx.arc(0, 0, this.r * 0.65, 0, Math.PI * 2);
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
    this.w = 68;
    this.side = side;
    this.netSway = 0;
  }

  checkScore(ball) {
    const inX = ball.x > this.x + 6 && ball.x < this.x + this.w - 6;
    const inY = ball.y > this.y && ball.y < this.y + 22;
    const goingDown = ball.vy > 1.5;
    if (inX && inY && goingDown) {
      this.netSway = 8;
      return true;
    }
    return false;
  }

  update() {
    this.netSway *= 0.9;
  }

  draw(ctx) {
    const isLeft = this.side === 'left';

    // Backboard
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(isLeft ? this.x - 12 : this.x + this.w + 2, this.y - 48, 12, 70);
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 2;
    ctx.strokeRect(isLeft ? this.x - 12 : this.x + this.w + 2, this.y - 48, 12, 70);

    // Target square
    ctx.strokeStyle = '#e53935';
    ctx.lineWidth = 3;
    const sqX = isLeft ? this.x - 8 : this.x + this.w - 4;
    ctx.strokeRect(sqX, this.y - 28, 8, 12);

    // Rim
    ctx.strokeStyle = '#ff5722';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + this.w, this.y);
    ctx.stroke();

    // Net
    ctx.strokeStyle = '#eceff1';
    ctx.lineWidth = 1.8;
    const segments = 7;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const nx = this.x + t * this.w;
      const sway = Math.sin(t * Math.PI + Date.now() / 200) * this.netSway * 0.4;
      ctx.beginPath();
      ctx.moveTo(nx, this.y + 2);
      ctx.quadraticCurveTo(nx + sway, this.y + 18, nx + sway * 0.5, this.y + 36);
      ctx.stroke();
    }
    for (let row = 1; row <= 3; row++) {
      const yy = this.y + row * 10;
      ctx.beginPath();
      ctx.moveTo(this.x + 4, yy);
      ctx.lineTo(this.x + this.w - 4, yy);
      ctx.stroke();
    }
  }
}

export class Springboard {
  constructor(x, groundY) {
    this.x = x;
    this.y = groundY - 8;
    this.w = 50;
    this.h = 10;
    this.cooldown = 0;
    this.bounceAnim = 0;
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
    this.bounceAnim *= 0.85;
  }

  check(player) {
    if (this.cooldown > 0) return false;
    const inX = player.centerX > this.x && player.centerX < this.x + this.w;
    const onTop = player.footY >= this.y - 4 && player.footY <= this.y + 12 && player.vy >= 0;
    if (inX && onTop) {
      player.vy = -18;
      player.onGround = false;
      this.cooldown = 4.5;
      this.bounceAnim = 1;
      return true;
    }
    return false;
  }

  draw(ctx) {
    const compress = this.bounceAnim * 6;
    ctx.fillStyle = this.cooldown > 0 ? '#78909c' : '#ff9800';
    ctx.fillRect(this.x, this.y + compress, this.w, this.h - compress);
    ctx.fillStyle = '#e65100';
    ctx.fillRect(this.x + 4, this.y + 2 + compress, this.w - 8, 4);
  }
}

export class PowerUp {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.r = 16;
    this.life = 12;
    this.bob = Math.random() * Math.PI * 2;
    this.taken = false;
  }

  static randomType() {
    const types = ['speed', 'superJump', 'big', 'freeze'];
    return types[Math.floor(Math.random() * types.length)];
  }

  update(dt) {
    this.life -= dt;
    this.bob += dt * 3;
  }

  check(ball) {
    if (this.taken) return false;
    return dist(this.x, this.y, ball.x, ball.y) < this.r + ball.r;
  }

  draw(ctx) {
    const yy = this.y + Math.sin(this.bob) * 6;
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.life / 2);

    ctx.beginPath();
    ctx.arc(this.x, yy, this.r + 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 235, 59, 0.25)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(this.x, yy, this.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffeb3b';
    ctx.fill();
    ctx.strokeStyle = '#f57f17';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#333';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icons = { speed: '⚡', superJump: '↑', big: '⬤', freeze: '❄' };
    ctx.fillText(icons[this.type] || '?', this.x, yy);

    ctx.restore();
  }
}
