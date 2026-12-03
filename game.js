/**
 * Retro NES Mario Flagpole Stage-Clear Canvas Engine
 * Pure static HTML5 Canvas pixel-art animation with zero external assets.
 */
(function () {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const hudScore = document.getElementById('hud-score');
  const hudCoins = document.getElementById('hud-coins');
  const hudTime = document.getElementById('hud-time');
  const startOverlay = document.getElementById('start-overlay');
  const victoryBanner = document.getElementById('victory-banner');
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const btnReplay = document.getElementById('btn-replay');
  const btnMute = document.getElementById('btn-mute');

  const W = canvas.width;  // 512
  const H = canvas.height; // 320
  const TILE = 16;
  const GROUND_Y = H - TILE * 2; // 288

  // Scene coordinates
  const POLE_X = 246;
  const POLE_TOP_Y = 86;
  const POLE_BOTTOM_Y = GROUND_Y - TILE; // 272 (top of base block)
  const CASTLE_X = 344;
  const CASTLE_DOOR_X = CASTLE_X + 40;

  // Classic NES palette for Mario sprite
  const MARIO_PALETTE = {
    R: '#e52521', // Red hat & shirt
    B: '#6b4200', // Brown hair & shoes
    S: '#f8b878', // Skin
    O: '#1e50d8', // Blue overalls
    Y: '#fac000', // Yellow buttons
  };

  // 12x16 pixel-art Mario sprites (each pixel rendered 2x2 => 24x32 on canvas)
  const SPRITE_IDLE = [
    '...RRRRR....',
    '..RRRRRRRRR.',
    '..BBBSSBS...',
    '.BSBSSSBS...',
    '.BSBBSSBBB..',
    '.BBSSSSBBB..',
    '...SSSSSS...',
    '..RRORRR....',
    '.RRRORRRR...',
    'RRRRORRRRR..',
    'SSROYOORSS..',
    'SSSOOOOSS...',
    'SSOOOOOOSS..',
    '..OOO..OOO..',
    '.BBB....BBB.',
    'BBBB....BBBB',
  ];

  const SPRITE_RUN1 = [
    '...RRRRR....',
    '..RRRRRRRRR.',
    '..BBBSSBS...',
    '.BSBSSSBS...',
    '.BSBBSSBBB..',
    '.BBSSSSBBB..',
    '...SSSSSS...',
    '..RRORRR....',
    '.RRRORRRSS..',
    'SSRRORRRSS..',
    'SSROYOORR...',
    '..OOOOOOO...',
    '.OOO...OOO..',
    'BBB.....BBB.',
    'BBB......BB.',
    '............',
  ];

  const SPRITE_JUMP = [
    '.........SS.',
    '...RRRRR.SS.',
    '..RRRRRRRRR.',
    '..BBBSSBS...',
    '.BSBSSSBS...',
    '.BSBBSSBBB..',
    '.BBSSSSBBB..',
    '...SSSSSS...',
    '..RRORRRR...',
    '.RRRORRRR...',
    'SSROYOORR...',
    'SSOOOOOOO...',
    '..OOOOOOO...',
    '.BBB...BBB..',
    'BBB.....BBB.',
    '............',
  ];

  const SPRITE_CLIMB = [
    '...RRRRR....',
    '..RRRRRRRRR.',
    '..BBBSSBS...',
    '.BSBSSSBS...',
    '.BSBBSSBBB..',
    '.BBSSSSBBB..',
    '...SSSSSS...',
    '..RRORRRSS..',
    '..RRORRRSS..',
    '..ROYOORR...',
    '..OOOOOO....',
    '..OOOOOO....',
    '..OOO.OOO...',
    '..BBB.BBB...',
    '..BBB.BBB...',
    '............',
  ];

  // Animation state
  let state = {
    phase: 'WAIT', // WAIT -> RUN -> JUMP -> SLIDE -> HOP -> WALK -> CASTLE -> FIREWORKS -> DONE
    timer: 0,
    score: 0,
    coins: 1,
    timeLeft: 300,
    mario: {
      x: 112,
      y: GROUND_Y - TILE * 5 - 32,
      vx: 0,
      vy: 0,
      facing: 1,
      sprite: SPRITE_IDLE,
      visible: true,
    },
    flagY: POLE_TOP_Y + 12,
    castleFlagY: GROUND_Y - 92,
    castleFlagTargetY: GROUND_Y - 122,
    popups: [],
    fireworks: [],
    clouds: [
      { x: 42, y: 42, scale: 1.0, speed: 7 },
      { x: 196, y: 28, scale: 1.25, speed: 5 },
      { x: 370, y: 46, scale: 0.9, speed: 6 },
    ],
    fireworkQueue: [],
    tickAccum: 0,
    lastTime: 0,
  };

  function pad(num, len) {
    return String(Math.floor(num)).padStart(len, '0');
  }

  function updateHUD() {
    hudScore.textContent = pad(state.score, 6);
    hudCoins.textContent = pad(state.coins, 2);
    hudTime.textContent = pad(state.timeLeft, 3);
  }

  function setStatus(text, isLive = false) {
    statusText.textContent = text;
    statusDot.classList.toggle('live', isLive);
  }

  function resetScene(autoStart = false) {
    window.RetroAudio.stopAll();
    victoryBanner.classList.add('hidden');

    state.phase = autoStart ? 'RUN' : 'WAIT';
    state.timer = 0;
    state.score = 0;
    state.coins = 1;
    state.timeLeft = 300;
    state.mario = {
      x: autoStart ? 104 : 122,
      y: GROUND_Y - TILE * 5 - 32,
      vx: 0,
      vy: 0,
      facing: 1,
      sprite: SPRITE_IDLE,
      visible: true,
    };
    state.flagY = POLE_TOP_Y + 12;
    state.castleFlagY = GROUND_Y - 92;
    state.popups = [];
    state.fireworks = [];
    state.fireworkQueue = [];
    state.tickAccum = 0;

    updateHUD();
    if (autoStart) {
      startOverlay.classList.add('hidden');
      setStatus('MARIO RUNNING TO FLAGPOLE...', false);
    } else {
      setStatus('READY TO CELEBRATE', false);
    }
  }

  function startCelebration() {
    window.RetroAudio.init();
    resetScene(true);
  }

  function spawnFirework(x, y, color) {
    const particles = [];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 38 + (i % 2) * 26;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.72,
        maxLife: 0.72,
        color,
      });
    }
    state.fireworks.push({ particles, flash: 0.12, x, y, color });
    window.RetroAudio.playFirework();
  }

  // ===== DRAWING HELPERS =====
  function drawSky() {
    ctx.fillStyle = '#5c94fc';
    ctx.fillRect(0, 0, W, H);
  }

  function drawCloud(x, y, scale) {
    const s = Math.round(8 * scale);
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(x, y, s * 4, s * 2);
    ctx.fillRect(x + s, y - s, s * 2, s);
    ctx.fillRect(x - s * 0.5, y + s * 0.5, s, s);
    ctx.fillRect(x + s * 3.5, y + s * 0.5, s, s);
    // Subtle light blue bottom highlight
    ctx.fillStyle = '#c8e0ff';
    ctx.fillRect(x, y + s * 1.5, s * 4, s * 0.5);
  }

  function drawHill(cx, baseY, width, height) {
    ctx.fillStyle = '#00a800';
    ctx.beginPath();
    ctx.moveTo(cx - width / 2, baseY);
    ctx.lineTo(cx - width * 0.12, baseY - height);
    ctx.lineTo(cx + width * 0.12, baseY - height);
    ctx.lineTo(cx + width / 2, baseY);
    ctx.closePath();
    ctx.fill();

    // Hill border outline
    ctx.strokeStyle = '#004800';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Classic NES decorative hill spots
    ctx.fillStyle = '#004800';
    ctx.fillRect(cx - 10, baseY - height * 0.55, 4, 8);
    ctx.fillRect(cx + 8, baseY - height * 0.35, 4, 8);
    ctx.fillRect(cx - 22, baseY - height * 0.25, 4, 8);
  }

  function drawBush(x, baseY, segments) {
    ctx.fillStyle = '#00c800';
    for (let i = 0; i < segments; i++) {
      const bx = x + i * 16;
      ctx.fillRect(bx, baseY - 12, 16, 12);
      ctx.fillRect(bx + 3, baseY - 16, 10, 4);
    }
    ctx.fillStyle = '#007800';
    ctx.fillRect(x + 2, baseY - 4, segments * 16 - 4, 4);
  }

  function drawGround() {
    for (let row = 0; row < 2; row++) {
      const y = GROUND_Y + row * TILE;
      for (let x = 0; x < W; x += TILE) {
        // Base brick color
        ctx.fillStyle = '#c84c0c';
        ctx.fillRect(x, y, TILE, TILE);
        // Top/left highlight
        ctx.fillStyle = '#fc9838';
        ctx.fillRect(x + 1, y + 1, TILE - 2, 2);
        ctx.fillRect(x + 1, y + 1, 2, TILE - 2);
        // Dark mortar lines
        ctx.fillStyle = '#000';
        ctx.fillRect(x, y + TILE - 1, TILE, 1);
        ctx.fillRect(x + TILE - 1, y, 1, TILE);
        ctx.fillRect(x, y + 8, TILE, 1);
        ctx.fillRect(x + 8, y, 1, 8);
        ctx.fillRect(x + 4, y + 8, 1, 8);
      }
    }
  }

  function drawHardBlock(x, y) {
    ctx.fillStyle = '#c84c0c';
    ctx.fillRect(x, y, TILE, TILE);
    // Bevel highlight
    ctx.fillStyle = '#fc9838';
    ctx.fillRect(x + 1, y + 1, TILE - 2, 2);
    ctx.fillRect(x + 1, y + 1, 2, TILE - 2);
    // Bevel shadow
    ctx.fillStyle = '#682000';
    ctx.fillRect(x + 2, y + TILE - 3, TILE - 3, 2);
    ctx.fillRect(x + TILE - 3, y + 2, 2, TILE - 3);
    // Black outer pixel border
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  }

  function drawStaircase() {
    // 5-step classic staircase leading up to top platform (2 tiles wide at top)
    const startCol = 3;
    const steps = 5;
    for (let s = 0; s < steps; s++) {
      const col = startCol + s;
      for (let h = 0; h <= s; h++) {
        drawHardBlock(col * TILE, GROUND_Y - (h + 1) * TILE);
      }
    }
    // Extra top platform column so Mario has a runway
    const topCol = startCol + steps;
    for (let h = 0; h < steps; h++) {
      drawHardBlock(topCol * TILE, GROUND_Y - (h + 1) * TILE);
    }
  }

  function drawFlagpole() {
    // Base hard block
    drawHardBlock(POLE_X - 8, POLE_BOTTOM_Y);

    // Pole shaft
    ctx.fillStyle = '#00a800';
    ctx.fillRect(POLE_X - 2, POLE_TOP_Y, 4, POLE_BOTTOM_Y - POLE_TOP_Y);
    ctx.fillStyle = '#80f060';
    ctx.fillRect(POLE_X - 2, POLE_TOP_Y, 1, POLE_BOTTOM_Y - POLE_TOP_Y);

    // Finial ball on top
    ctx.fillStyle = '#00a800';
    ctx.fillRect(POLE_X - 6, POLE_TOP_Y - 10, 12, 12);
    ctx.fillStyle = '#80f060';
    ctx.fillRect(POLE_X - 4, POLE_TOP_Y - 8, 4, 4);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeRect(POLE_X - 5.5, POLE_TOP_Y - 9.5, 11, 11);

    // Sliding Flag (pennant pointing left of pole)
    const fy = Math.round(state.flagY);
    ctx.fillStyle = '#fcfcfc';
    ctx.beginPath();
    ctx.moveTo(POLE_X - 2, fy);
    ctx.lineTo(POLE_X - 30, fy + 10);
    ctx.lineTo(POLE_X - 2, fy + 20);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Retro green emblem inside flag
    ctx.fillStyle = '#00a800';
    ctx.fillRect(POLE_X - 15, fy + 7, 6, 6);
    ctx.fillStyle = '#fac000';
    ctx.fillRect(POLE_X - 13, fy + 9, 2, 2);
  }

  function drawCastle() {
    const cx = CASTLE_X;
    const baseY = GROUND_Y;

    // Victory flag behind castle top (rises after Mario enters)
    const cfy = Math.round(state.castleFlagY);
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(cx + 43, cfy, 2, 34);
    ctx.fillStyle = '#e52521';
    ctx.fillRect(cx + 45, cfy, 18, 12);
    ctx.fillStyle = '#fac000';
    ctx.fillRect(cx + 51, cfy + 4, 5, 5);

    // Upper tower
    drawBrickArea(cx + 16, baseY - 96, 56, 40);
    // Upper crenellations (3 merlons)
    for (let i = 0; i < 3; i++) {
      drawBrickArea(cx + 16 + i * 20, baseY - 108, 14, 12);
    }

    // Upper windows
    ctx.fillStyle = '#000';
    ctx.fillRect(cx + 26, baseY - 82, 10, 14);
    ctx.fillRect(cx + 52, baseY - 82, 10, 14);

    // Lower main fortress body
    drawBrickArea(cx, baseY - 56, 88, 56);
    // Lower crenellations
    for (let i = 0; i < 5; i++) {
      drawBrickArea(cx + i * 19, baseY - 68, 12, 12);
    }

    // Archway door
    ctx.fillStyle = '#000';
    ctx.fillRect(cx + 32, baseY - 34, 24, 34);
    ctx.fillRect(cx + 36, baseY - 40, 16, 6);
  }

  function drawBrickArea(x, y, w, h) {
    ctx.fillStyle = '#b84010';
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#000';
    for (let by = y; by < y + h; by += 8) {
      ctx.fillRect(x, by, w, 1);
      const offset = ((by - y) / 8) % 2 === 0 ? 0 : 8;
      for (let bx = x + offset; bx < x + w; bx += 16) {
        ctx.fillRect(bx, by, 1, Math.min(8, y + h - by));
      }
    }
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawMario() {
    if (!state.mario.visible) return;
    const { x, y, facing, sprite } = state.mario;
    const pxSize = 2;
    const cols = sprite[0].length;

    for (let r = 0; r < sprite.length; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = sprite[r][c];
        const color = MARIO_PALETTE[ch];
        if (!color) continue;
        const drawCol = facing === 1 ? c : cols - 1 - c;
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x) + drawCol * pxSize, Math.round(y) + r * pxSize, pxSize, pxSize);
      }
    }
  }

  function drawPopups() {
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    state.popups.forEach((p) => {
      ctx.fillStyle = '#000';
      ctx.fillText(p.text, Math.round(p.x) + 1, Math.round(p.y) + 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, Math.round(p.x), Math.round(p.y));
    });
  }

  function drawFireworks() {
    state.fireworks.forEach((fw) => {
      if (fw.flash > 0) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(fw.x - 6, fw.y - 6, 12, 12);
      }
      fw.particles.forEach((p) => {
        if (p.life <= 0) return;
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
      });
      ctx.globalAlpha = 1;
    });
  }

  // ===== UPDATE LOOP =====
  function update(dt) {
    state.timer += dt;

    // Drift clouds gently
    state.clouds.forEach((c) => {
      c.x += c.speed * dt;
      if (c.x > W + 40) c.x = -60;
    });

    // Update popups
    state.popups.forEach((p) => {
      p.y -= 28 * dt;
      p.life -= dt;
    });
    state.popups = state.popups.filter((p) => p.life > 0);

    // Update fireworks
    state.fireworks.forEach((fw) => {
      fw.flash = Math.max(0, fw.flash - dt);
      fw.particles.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 40 * dt; // subtle gravity
        p.life -= dt;
      });
    });
    state.fireworks = state.fireworks.filter((fw) => fw.particles.some((p) => p.life > 0));

    const m = state.mario;

    switch (state.phase) {
      case 'WAIT': {
        // Gentle idle bob on top of stairs
        m.sprite = SPRITE_IDLE;
        m.y = GROUND_Y - TILE * 5 - 32 + Math.round(Math.sin(state.timer * 4) * 1.2);
        break;
      }

      case 'RUN': {
        // Short sprint on top platform before jumping to flagpole
        m.x += 95 * dt;
        m.sprite = Math.floor(state.timer * 14) % 2 === 0 ? SPRITE_RUN1 : SPRITE_IDLE;
        if (m.x >= 134) {
          state.phase = 'JUMP';
          state.timer = 0;
          m.vx = 185;
          m.vy = -255;
          m.sprite = SPRITE_JUMP;
          window.RetroAudio.playJump();
        }
        break;
      }

      case 'JUMP': {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.vy += 520 * dt; // gravity
        m.sprite = SPRITE_JUMP;

        // Grab the flagpole!
        if (m.x >= POLE_X - 20) {
          m.x = POLE_X - 20;
          m.vx = 0;
          m.vy = 0;
          m.sprite = SPRITE_CLIMB;
          state.phase = 'SLIDE';
          state.timer = 0;
          state.score += 5000;
          updateHUD();
          state.popups.push({ x: POLE_X + 24, y: m.y + 10, text: '5000', color: '#fac000', life: 1.4 });
          setStatus('PULLING DOWN THE FLAG!', false);
          window.RetroAudio.playFlagpoleSlide(1.05);
        }
        break;
      }

      case 'SLIDE': {
        const slideSpeed = 148;
        const marioTargetY = POLE_BOTTOM_Y - 32;
        const flagTargetY = POLE_BOTTOM_Y - 22;

        if (m.y < marioTargetY) {
          m.y = Math.min(marioTargetY, m.y + slideSpeed * dt);
        }
        if (state.flagY < flagTargetY) {
          state.flagY = Math.min(flagTargetY, state.flagY + slideSpeed * dt);
        }

        if (m.y >= marioTargetY && state.flagY >= flagTargetY) {
          state.phase = 'HOP';
          state.timer = 0;
          // Flip to right side of pole briefly
          m.x = POLE_X + 2;
          m.facing = -1;
        }
        break;
      }

      case 'HOP': {
        // Brief iconic pause on right side of pole, then hop down & cue Stage Clear music!
        if (state.timer >= 0.25 && m.facing === -1) {
          m.facing = 1;
          m.vx = 72;
          m.vy = -125;
          m.sprite = SPRITE_JUMP;
          setStatus('COURSE CLEAR! PLAYING FANFARE ♪', true);
          window.RetroAudio.playStageClear();
        }
        if (m.facing === 1) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.vy += 460 * dt;
          if (m.y >= GROUND_Y - 32) {
            m.y = GROUND_Y - 32;
            m.vx = 0;
            m.vy = 0;
            state.phase = 'WALK';
            state.timer = 0;
          }
        }
        break;
      }

      case 'WALK': {
        m.x += 78 * dt;
        m.sprite = Math.floor(state.timer * 12) % 2 === 0 ? SPRITE_RUN1 : SPRITE_IDLE;
        if (m.x >= CASTLE_DOOR_X - 8) {
          m.visible = false;
          state.phase = 'CASTLE';
          state.timer = 0;
          victoryBanner.classList.remove('hidden');
          setStatus('DEPLOY LIVE • STAGE CLEAR!', true);
        }
        break;
      }

      case 'CASTLE': {
        // Raise the small victory flag on top of the castle
        if (state.castleFlagY > state.castleFlagTargetY) {
          state.castleFlagY = Math.max(state.castleFlagTargetY, state.castleFlagY - 46 * dt);
        }

        // Rapidly tally remaining time into score
        if (state.timeLeft > 0) {
          const drop = Math.min(state.timeLeft, Math.ceil(160 * dt));
          state.timeLeft -= drop;
          state.score += drop * 50;
          updateHUD();

          state.tickAccum += dt;
          if (state.tickAccum >= 0.09) {
            state.tickAccum = 0;
            window.RetroAudio.playTick();
          }
        } else if (state.castleFlagY <= state.castleFlagTargetY) {
          state.phase = 'FIREWORKS';
          state.timer = 0;
          state.fireworkQueue = [
            { t: 0.15, x: 140, y: 78, color: '#fac000' },
            { t: 0.55, x: 292, y: 62, color: '#ff5252' },
            { t: 0.95, x: 430, y: 84, color: '#7cff7c' },
            { t: 1.35, x: 204, y: 90, color: '#ff90f0' },
            { t: 1.75, x: 356, y: 66, color: '#80f8ff' },
          ];
        }
        break;
      }

      case 'FIREWORKS': {
        while (state.fireworkQueue.length && state.timer >= state.fireworkQueue[0].t) {
          const fw = state.fireworkQueue.shift();
          spawnFirework(fw.x, fw.y, fw.color);
          state.score += 500;
          updateHUD();
        }
        if (state.fireworkQueue.length === 0 && state.timer >= 2.4) {
          state.phase = 'DONE';
        }
        break;
      }

      case 'DONE':
        break;
    }
  }

  function render() {
    drawSky();
    state.clouds.forEach((c) => drawCloud(Math.round(c.x), Math.round(c.y), c.scale));
    drawHill(56, GROUND_Y, 128, 56);
    drawHill(310, GROUND_Y, 108, 44);
    drawBush(192, GROUND_Y, 3);
    drawBush(448, GROUND_Y, 2);
    drawStaircase();
    drawFlagpole();
    drawCastle();
    drawMario();
    drawGround();
    drawFireworks();
    drawPopups();
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ===== EVENTS =====
  startOverlay.addEventListener('click', () => {
    startCelebration();
  });

  btnReplay.addEventListener('click', () => {
    startCelebration();
  });

  btnMute.addEventListener('click', () => {
    window.RetroAudio.init();
    const muted = window.RetroAudio.toggleMute();
    btnMute.textContent = muted ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
    btnMute.setAttribute('aria-pressed', String(muted));
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter' || e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      startCelebration();
    } else if (e.key === 'm' || e.key === 'M') {
      btnMute.click();
    }
  });

  // Boot
  resetScene(false);
  requestAnimationFrame(loop);
})();
