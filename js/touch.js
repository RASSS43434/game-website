// Mobile / touch controls

export class TouchControls {
  constructor(game) {
    this.game = game;
    this.active = false;
    this._createUI();
  }

  _createUI() {
    if (!('ontouchstart' in window) && !navigator.maxTouchPoints) return;

    this.active = true;
    const container = document.createElement('div');
    container.id = 'touch-controls';
    container.innerHTML = `
      <div class="touch-left">
        <button class="touch-btn" data-key="a">◀</button>
        <button class="touch-btn" data-key="d">▶</button>
      </div>
      <div class="touch-right">
        <button class="touch-btn jump" data-key="w">JUMP</button>
        <button class="touch-btn kick" data-key=" ">KICK</button>
      </div>
    `;
    document.getElementById('game-screen').appendChild(container);

    const style = document.createElement('style');
    style.textContent = `
      #touch-controls {
        position: absolute;
        bottom: 20px;
        left: 0;
        right: 0;
        display: flex;
        justify-content: space-between;
        padding: 0 16px;
        pointer-events: none;
        z-index: 30;
      }
      .touch-left, .touch-right {
        display: flex;
        gap: 12px;
        pointer-events: auto;
      }
      .touch-btn {
        width: 70px;
        height: 70px;
        border-radius: 50%;
        border: 3px solid rgba(255,255,255,0.4);
        background: rgba(0,0,0,0.45);
        color: white;
        font-size: 22px;
        font-weight: bold;
        display: flex;
        align-items: center;
        justify-content: center;
        user-select: none;
        -webkit-user-select: none;
        touch-action: manipulation;
      }
      .touch-btn.jump, .touch-btn.kick {
        width: 80px;
        height: 80px;
        font-size: 14px;
        border-radius: 16px;
      }
      .touch-btn:active, .touch-btn.active {
        background: rgba(255,152,0,0.7);
        transform: scale(0.92);
      }
      @media (min-width: 900px) {
        #touch-controls { display: none; }
      }
    `;
    document.head.appendChild(style);

    container.querySelectorAll('.touch-btn').forEach(btn => {
      const key = btn.dataset.key;

      const press = (e) => {
        e.preventDefault();
        this.game.keys[key] = true;
        btn.classList.add('active');
      };
      const release = (e) => {
        e.preventDefault();
        this.game.keys[key] = false;
        btn.classList.remove('active');
      };

      btn.addEventListener('touchstart', press, { passive: false });
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
      btn.addEventListener('mouseleave', release);
    });
  }

  destroy() {
    const el = document.getElementById('touch-controls');
    if (el) el.remove();
  }
}
