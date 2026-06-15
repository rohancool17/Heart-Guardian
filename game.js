/* ==========================================
   THE HEART GUARDIAN CHALLENGE - GAME LOGIC
   ========================================== */

document.addEventListener('DOMContentLoaded', () => {
  // Game Configuration & State
  const CONFIG = {
    totalDuration: 60,       // total game time in seconds
    bonusTriggerTime: 20,    // transition to bonus round at 20s remaining
    bubbleSpawnRate: 1500,   // initial spawn rate in ms
    bubbleSpeedMin: 1.0,     // initial minimum speed (px/frame)
    bubbleSpeedMax: 2.2,     // initial maximum speed (px/frame)
    shieldDuration: 3000,    // duration of active shield in ms
    heartRadius: 75,         // approximate collision radius for heart
    bubbleRadius: 32         // approximate collision radius for bubbles
  };

  const STATE = {
    screen: 'START',         // START, PLAYING, BONUS, PROTECTED, RESULTS
    score: 0,
    timer: CONFIG.totalDuration,
    doctorName: '',
    soundEnabled: true,
    numloShieldActive: false,
    consivasShieldActive: false,
    numloShieldTimer: null,
    consivasShieldTimer: null,
    activeRisks: [],         // array of active risk bubble objects
    spawnInterval: null,
    gameLoopId: null,
    countdownInterval: null,
    bonusCompleted: {
      numlo: false,
      consivas: false
    }
  };

  // DOM Elements
  const screens = {
    start: document.getElementById('screen-start'),
    gameplay: document.getElementById('screen-gameplay'),
    bonus: document.getElementById('screen-bonus'),
    results: document.getElementById('screen-results')
  };

  const inputs = {
    doctorName: document.getElementById('doctor-name'),
    startBtn: document.getElementById('start-game-btn'),
    downloadBtn: document.getElementById('download-cert-btn'),
    replayBtn: document.getElementById('replay-btn'),
    soundToggle: document.getElementById('sound-toggle-btn')
  };

  const gameplayUI = {
    timerNumber: document.getElementById('timer-number'),
    timerRingProgress: document.querySelector('.timer-ring-progress'),
    scoreNumber: document.getElementById('score-number'),
    heartContainer: document.getElementById('game-heart-container'),
    heartSvg: document.getElementById('game-heart-svg'),
    risksLayer: document.getElementById('risks-layer'),
    numloRing: document.getElementById('numlo-shield-ring'),
    consivasRing: document.getElementById('consivas-shield-ring'),
    shieldAlert: document.getElementById('shield-alert-overlay'),
    alertTitle: document.getElementById('alert-title'),
    alertText: document.getElementById('alert-text'),
    alertIcon: document.getElementById('alert-icon-container'),
    shieldBadge: document.getElementById('heart-shield-badge'),
    shieldBadgeSvg: document.getElementById('shield-badge-svg')
  };

  const bonusUI = {
    dragNumlo: document.getElementById('drag-numlo'),
    dragConsivas: document.getElementById('drag-consivas'),
    dropBP: document.getElementById('drop-bp'),
    dropLipid: document.getElementById('drop-lipid')
  };

  // Canvas Particle System
  const canvas = document.getElementById('particle-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];

  function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // Web Audio Synthesizer
  let audioCtx = null;
  let heartbeatInterval = null;

  function initAudio() {
    if (audioCtx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
  }

  function playSound(type) {
    if (!STATE.soundEnabled) return;
    initAudio();
    if (!audioCtx) return;

    // Resume context if suspended (browser security)
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;

    switch (type) {
      case 'heartbeat': {
        // Double low beat
        const playBeat = (time, pitch) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.frequency.setValueAtTime(pitch, time);
          gain.gain.setValueAtTime(0.5, time);
          gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
          osc.start(time);
          osc.stop(time + 0.16);
        };
        playBeat(now, 75);
        playBeat(now + 0.22, 72);
        break;
      }
      case 'tap': {
        // High frequency short ping
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.08);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'shield': {
        // High tech electronic sweep
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(1000, now + 0.3);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case 'impact': {
        // Dull thud
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.25);
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case 'success': {
        // Bright musical chime
        const playTone = (freq, delay, duration) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.frequency.setValueAtTime(freq, now + delay);
          gain.gain.setValueAtTime(0.1, now + delay);
          gain.gain.exponentialRampToValueAtTime(0.005, now + delay + duration);
          osc.start(now + delay);
          osc.stop(now + delay + duration);
        };
        playTone(523.25, 0, 0.2); // C5
        playTone(659.25, 0.1, 0.2); // E5
        playTone(783.99, 0.2, 0.4); // G5
        break;
      }
      case 'triumph': {
        // Extended triumphant chord progression
        const chord = [261.63, 329.63, 392.00, 523.25]; // C major chord
        chord.forEach((freq) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.6);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
          osc.start(now);
          osc.stop(now + 0.8);
        });
        break;
      }
    }
  }

  function startHeartbeatSound() {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    heartbeatInterval = setInterval(() => {
      if (STATE.screen === 'PLAYING' || STATE.screen === 'PROTECTED') {
        playSound('heartbeat');
      }
    }, 800); // sync with heart animation duration (0.8s)
  }

  function stopHeartbeatSound() {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
  }

  // Toggle Sound Button handler
  inputs.soundToggle.addEventListener('click', () => {
    STATE.soundEnabled = !STATE.soundEnabled;
    const icons = inputs.soundToggle.querySelectorAll('.sound-icon');
    if (STATE.soundEnabled) {
      icons[0].classList.remove('hidden');
      icons[1].classList.add('hidden');
      initAudio();
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    } else {
      icons[0].classList.add('hidden');
      icons[1].classList.remove('hidden');
    }
  });

  // ==========================================
  // STATE TRANSITIONS
  // ==========================================
  function setScreen(newScreen) {
    STATE.screen = newScreen;
    
    // Deactivate all screens
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    
    // Activate current screen
    if (newScreen === 'START') {
      screens.start.classList.add('active');
      stopHeartbeatSound();
    } else if (newScreen === 'PLAYING') {
      screens.gameplay.classList.add('active');
      startHeartbeatSound();
      resizeCanvas();
    } else if (newScreen === 'BONUS') {
      screens.bonus.classList.add('active');
      stopHeartbeatSound();
    } else if (newScreen === 'RESULTS') {
      screens.results.classList.add('active');
      stopHeartbeatSound();
      // Set name on certificate
      document.getElementById('cert-doctor-name').textContent = STATE.doctorName;
    }
  }

  // ==========================================
  // PARTICLES CONTROLLER
  // ==========================================
  class Particle {
    constructor(x, y, color) {
      this.x = x;
      this.y = y;
      this.color = color;
      this.radius = Math.random() * 4 + 2;
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.alpha = 1;
      this.decay = Math.random() * 0.02 + 0.015;
    }

    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy += 0.08; // subtle gravity
      this.alpha -= this.decay;
    }

    draw() {
      ctx.save();
      ctx.globalAlpha = this.alpha;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function spawnExplosion(x, y, color) {
    for (let i = 0; i < 15; i++) {
      particles.push(new Particle(x, y, color));
    }
  }

  function spawnSuccessSparkles() {
    const w = canvas.width;
    const h = canvas.height;
    for (let i = 0; i < 40; i++) {
      particles.push(new Particle(
        Math.random() * w,
        Math.random() * (h * 0.6),
        Math.random() > 0.5 ? '#d4af37' : '#06b6d4'
      ));
    }
  }

  function updateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Update and draw existing particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.update();
      if (p.alpha <= 0) {
        particles.splice(i, 1);
      } else {
        p.draw();
      }
    }

    // Special background sparks in protected phase
    if (STATE.screen === 'PROTECTED' && Math.random() < 0.25) {
      const heartCenter = getHeartCenter();
      if (heartCenter) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 90 + Math.random() * 30;
        const sparkX = heartCenter.x + Math.cos(angle) * dist;
        const sparkY = heartCenter.y + Math.sin(angle) * dist;
        particles.push(new Particle(sparkX, sparkY, Math.random() > 0.5 ? '#06b6d4' : '#ef4444'));
      }
    }
  }

  // ==========================================
  // GAMEPLAY ENGINE (PHASE 1)
  // ==========================================
  function startGame() {
    STATE.score = 0;
    STATE.timer = CONFIG.totalDuration;
    STATE.activeRisks = [];
    STATE.bonusCompleted.numlo = false;
    STATE.bonusCompleted.consivas = false;
    particles = [];
    
    updateScoreUI();
    updateTimerUI();
    setScreen('PLAYING');
    
    // Spawn loops
    startSpawning();
    
    // Game loops
    if (STATE.gameLoopId) cancelAnimationFrame(STATE.gameLoopId);
    gameLoop();
    
    // Timer countdown
    if (STATE.countdownInterval) clearInterval(STATE.countdownInterval);
    STATE.countdownInterval = setInterval(decrementTimer, 1000);
  }

  function startSpawning() {
    if (STATE.spawnInterval) clearInterval(STATE.spawnInterval);
    
    // Gradually speed up spawning
    let currentSpawnRate = CONFIG.bubbleSpawnRate;
    
    const tick = () => {
      if (STATE.screen !== 'PLAYING') return;
      spawnRisk();
      
      // Calculate new rate
      const timeElapsed = CONFIG.totalDuration - STATE.timer;
      const rateMultiplier = Math.max(0.4, 1 - (timeElapsed / CONFIG.totalDuration) * 0.6);
      currentSpawnRate = CONFIG.bubbleSpawnRate * rateMultiplier;
      
      clearInterval(STATE.spawnInterval);
      STATE.spawnInterval = setInterval(tick, currentSpawnRate);
    };
    
    STATE.spawnInterval = setInterval(tick, currentSpawnRate);
  }

  function spawnRisk() {
    const riskTypes = [
      { type: 'high-bp', label: 'HIGH BP', color: '#f59e0b' },
      { type: 'high-tg', label: 'HIGH TG', color: '#ec4899' },
      { type: 'high-ldl', label: 'HIGH LDL', color: '#f43f5e' },
      { type: 'stress', label: 'STRESS', color: '#3b82f6' },
      { type: 'diabetes', label: 'DIABETES', color: '#a855f7' }
    ];
    
    const risk = riskTypes[Math.floor(Math.random() * riskTypes.length)];
    const id = 'risk-' + Date.now() + '-' + Math.floor(Math.random()*1000);
    
    // Spawn along borders
    const playAreaW = gameplayUI.risksLayer.clientWidth;
    const playAreaH = gameplayUI.risksLayer.clientHeight;
    
    let startX, startY;
    const edge = Math.floor(Math.random() * 4); // 0: top, 1: right, 2: bottom, 3: left
    
    const buffer = 40;
    if (edge === 0) {
      startX = Math.random() * playAreaW;
      startY = -buffer;
    } else if (edge === 1) {
      startX = playAreaW + buffer;
      startY = Math.random() * playAreaH;
    } else if (edge === 2) {
      startX = Math.random() * playAreaW;
      startY = playAreaH + buffer;
    } else {
      startX = -buffer;
      startY = Math.random() * playAreaH;
    }
    
    // Create DOM element
    const el = document.createElement('div');
    el.id = id;
    el.className = `risk-bubble risk-${risk.type}`;
    el.style.left = `${startX}px`;
    el.style.top = `${startY}px`;
    el.innerHTML = `<span>${risk.label}</span>`;
    
    gameplayUI.risksLayer.appendChild(el);
    
    // Calculate speed based on elapsed time
    const timeRatio = (CONFIG.totalDuration - STATE.timer) / CONFIG.totalDuration;
    const currentMinSpeed = CONFIG.bubbleSpeedMin + timeRatio * 1.5;
    const currentMaxSpeed = CONFIG.bubbleSpeedMax + timeRatio * 2.0;
    const speed = Math.random() * (currentMaxSpeed - currentMinSpeed) + currentMinSpeed;
    
    const riskObj = {
      id: id,
      type: risk.type,
      color: risk.color,
      x: startX,
      y: startY,
      speed: speed,
      dom: el
    };
    
    // Tap event handler
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      handleRiskTap(riskObj);
    });
    
    STATE.activeRisks.push(riskObj);
  }

  function handleRiskTap(risk) {
    // Spawn particles & Sound
    spawnExplosion(risk.x, risk.y, risk.color);
    playSound('tap');
    
    // Remove bubble DOM and entry
    removeRiskObj(risk);
    
    // Score update
    updateScore(10);
    
    // Trigger branding effects
    if (risk.type === 'high-bp') {
      activateShield('numlo');
    } else if (risk.type === 'high-tg' || risk.type === 'high-ldl') {
      activateShield('consivas');
    }
  }

  function removeRiskObj(risk) {
    if (risk.dom && risk.dom.parentNode) {
      risk.dom.parentNode.removeChild(risk.dom);
    }
    const index = STATE.activeRisks.findIndex(r => r.id === risk.id);
    if (index !== -1) {
      STATE.activeRisks.splice(index, 1);
    }
  }

  function getHeartCenter() {
    const heartRect = gameplayUI.heartContainer.getBoundingClientRect();
    const parentRect = canvas.getBoundingClientRect();
    
    return {
      x: (heartRect.left + heartRect.width / 2) - parentRect.left,
      y: (heartRect.top + heartRect.height / 2) - parentRect.top
    };
  }

  function updateScore(points) {
    STATE.score = Math.max(0, STATE.score + points);
    updateScoreUI();
  }

  function updateScoreUI() {
    const formatted = STATE.score.toString().padStart(2, '0');
    gameplayUI.scoreNumber.textContent = formatted;
  }

  function updateTimerUI() {
    gameplayUI.timerNumber.textContent = STATE.timer;
    
    // Update circle progress dashoffset
    const total = 201; // 2 * PI * 32
    const offset = total - (STATE.timer / CONFIG.totalDuration) * total;
    gameplayUI.timerRingProgress.style.strokeDashoffset = offset;
    
    // Turn timer ring red at low time
    if (STATE.timer <= 15) {
      gameplayUI.timerRingProgress.style.stroke = '#ef4444';
    } else {
      gameplayUI.timerRingProgress.style.stroke = '#ff2e63';
    }
  }

  function decrementTimer() {
    STATE.timer--;
    
    if (STATE.timer < 0) {
      STATE.timer = 0;
    }
    
    updateTimerUI();
    
    if (STATE.timer === CONFIG.bonusTriggerTime && STATE.screen === 'PLAYING') {
      transitionToBonusRound();
    } else if (STATE.timer === 0) {
      endGameAndShowResults();
    }
  }

  // Active Shields system
  function activateShield(brand) {
    playSound('shield');
    
    if (brand === 'numlo') {
      STATE.numloShieldActive = true;
      gameplayUI.numloRing.classList.remove('hidden');
      
      clearTimeout(STATE.numloShieldTimer);
      STATE.numloShieldTimer = setTimeout(() => {
        STATE.numloShieldActive = false;
        gameplayUI.numloRing.classList.add('hidden');
        checkActiveBadge();
      }, CONFIG.shieldDuration);
      
      showShieldAlert('numlo', 'NUMLO SHIELD ACTIVATED!', 'Protecting against uncontrolled hypertension.');
      
    } else if (brand === 'consivas') {
      STATE.consivasShieldActive = true;
      gameplayUI.consivasRing.classList.remove('hidden');
      
      clearTimeout(STATE.consivasShieldTimer);
      STATE.consivasShieldTimer = setTimeout(() => {
        STATE.consivasShieldActive = false;
        gameplayUI.consivasRing.classList.add('hidden');
        checkActiveBadge();
      }, CONFIG.shieldDuration);
      
      showShieldAlert('consivas', 'CONSIVAS SHIELD ACTIVATED!', 'Protecting against dyslipidemia care.');
    }
    checkActiveBadge();
  }

  function checkActiveBadge() {
    gameplayUI.shieldBadge.className = 'heart-shield-badge';
    
    if (STATE.numloShieldActive && STATE.consivasShieldActive) {
      gameplayUI.shieldBadge.classList.add('numlo-active', 'consivas-active');
      gameplayUI.shieldBadge.classList.remove('hidden');
      gameplayUI.shieldBadgeSvg.innerHTML = `
        <path fill="currentColor" d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4Z"/>
      `;
    } else if (STATE.numloShieldActive) {
      gameplayUI.shieldBadge.classList.add('numlo-active');
      gameplayUI.shieldBadge.classList.remove('hidden');
      gameplayUI.shieldBadgeSvg.innerHTML = `
        <path fill="currentColor" d="M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1M12,3L19,6.11V11C19,15.19 16.03,19.16 12,20.88C7.97,19.16 5,15.19 5,11V6.11L12,3M12,5A5,5 0 0,0 7,10A5,5 0 0,0 12,15A5,5 0 0,0 17,10A5,5 0 0,0 12,5Z"/>
      `;
    } else if (STATE.consivasShieldActive) {
      gameplayUI.shieldBadge.classList.add('consivas-active');
      gameplayUI.shieldBadge.classList.remove('hidden');
      gameplayUI.shieldBadgeSvg.innerHTML = `
        <path fill="currentColor" d="M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1M12,3L19,6.11V11C19,15.19 16.03,19.16 12,20.88C7.97,19.16 5,15.19 5,11V6.11L12,3M12,5A5,5 0 0,0 7,10A5,5 0 0,0 12,15A5,5 0 0,0 17,10A5,5 0 0,0 12,5Z"/>
      `;
    } else {
      gameplayUI.shieldBadge.classList.add('hidden');
    }
  }

  let alertHideTimeout = null;
  function showShieldAlert(brand, title, text) {
    // Clear any pending hides
    clearTimeout(alertHideTimeout);
    
    // Set card styles
    gameplayUI.shieldAlert.classList.remove('hidden');
    const card = gameplayUI.shieldAlert.querySelector('.shield-alert-card');
    
    card.className = 'shield-alert-card glass-panel';
    card.classList.add(`${brand}-border`);
    
    gameplayUI.alertTitle.textContent = title;
    gameplayUI.alertText.textContent = text;
    
    // SVG Icons
    if (brand === 'numlo') {
      gameplayUI.alertIcon.innerHTML = `
        <svg viewBox="0 0 24 24" width="28" height="28" fill="#06b6d4">
          <path d="M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1Z"/>
        </svg>
      `;
    } else {
      gameplayUI.alertIcon.innerHTML = `
        <svg viewBox="0 0 24 24" width="28" height="28" fill="#ef4444">
          <path d="M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1Z"/>
        </svg>
      `;
    }
    
    // Auto-hide after 2.5 seconds
    alertHideTimeout = setTimeout(() => {
      gameplayUI.shieldAlert.classList.add('hidden');
    }, 2500);
  }

  // MAIN RUNNING LOOP
  function gameLoop() {
    if (STATE.screen !== 'PLAYING' && STATE.screen !== 'PROTECTED') return;

    // Update Particles
    updateParticles();
    
    // Update risks
    const heartCenter = getHeartCenter();
    
    if (heartCenter) {
      for (let i = STATE.activeRisks.length - 1; i >= 0; i--) {
        const risk = STATE.activeRisks[i];
        
        // Direction vector to heart center
        const dx = heartCenter.x - risk.x;
        const dy = heartCenter.y - risk.y;
        const distance = Math.sqrt(dx*dx + dy*dy);
        
        if (distance < (CONFIG.heartRadius + CONFIG.bubbleRadius)) {
          // COLLISION with heart!
          handleHeartCollision(risk);
        } else {
          // Move towards center
          const vx = (dx / distance) * risk.speed;
          const vy = (dy / distance) * risk.speed;
          
          risk.x += vx;
          risk.y += vy;
          
          // Update DOM positions
          risk.dom.style.left = `${risk.x}px`;
          risk.dom.style.top = `${risk.y}px`;
        }
      }
    }
    
    STATE.gameLoopId = requestAnimationFrame(gameLoop);
  }

  function handleHeartCollision(risk) {
    let blocked = false;
    
    if (STATE.screen === 'PROTECTED') {
      // In fully protected phase, everything is blocked
      blocked = true;
    } else {
      // Check active shields based on risk type
      if (risk.type === 'high-bp' && STATE.numloShieldActive) {
        blocked = true;
      } else if ((risk.type === 'high-tg' || risk.type === 'high-ldl') && STATE.consivasShieldActive) {
        blocked = true;
      }
    }

    if (blocked) {
      // Shield block! Play chime, particles, add points
      spawnExplosion(risk.x, risk.y, '#06b6d4');
      playSound('tap');
      updateScore(15); // Bonus score for blocking!
    } else {
      // Impact! Flash heart red, play thud, reduce score
      playSound('impact');
      spawnExplosion(risk.x, risk.y, '#ef4444');
      
      // Flash red overlay on heart container
      gameplayUI.heartContainer.style.transform = 'scale(0.85)';
      gameplayUI.heartSvg.style.filter = 'drop-shadow(0 0 20px #ef4444) brightness(1.5)';
      
      setTimeout(() => {
        gameplayUI.heartContainer.style.transform = '';
        gameplayUI.heartSvg.style.filter = '';
      }, 150);
      
      updateScore(-5); // penalty
    }

    removeRiskObj(risk);
  }

  // ==========================================
  // PHASE 2: BONUS ROUND TRANSITION
  // ==========================================
  function transitionToBonusRound() {
    // Pause intervals
    clearInterval(STATE.spawnInterval);
    if (STATE.countdownInterval) clearInterval(STATE.countdownInterval);
    
    // Clear remaining bubbles from screen
    STATE.activeRisks.forEach(risk => {
      if (risk.dom && risk.dom.parentNode) {
        risk.dom.parentNode.removeChild(risk.dom);
      }
    });
    STATE.activeRisks = [];
    
    // Shift screen
    setScreen('BONUS');
    setupPointerDrag();
  }

  // ==========================================
  // BONUS DRAG & DROP SYSTEM (Unified Mouse/Touch)
  // ==========================================
  function setupPointerDrag() {
    // Reset drop zone state
    bonusUI.dropBP.classList.remove('completed', 'hovered');
    bonusUI.dropLipid.classList.remove('completed', 'hovered');
    bonusUI.dropBP.innerHTML = `
      <div class="zone-glow cyan-glow"></div>
      <div class="zone-label-box">
        <span class="label-heading">HYPERTENSION</span>
        <span class="label-sub">BP ZONE</span>
      </div>
    `;
    bonusUI.dropLipid.innerHTML = `
      <div class="zone-glow red-glow"></div>
      <div class="zone-label-box">
        <span class="label-heading">DYSLIPIDEMIA</span>
        <span class="label-sub">LIPID ZONE</span>
      </div>
    `;
    
    bonusUI.dragNumlo.classList.remove('hidden');
    bonusUI.dragConsivas.classList.remove('hidden');
    
    STATE.bonusCompleted.numlo = false;
    STATE.bonusCompleted.consivas = false;
    
    // Attach Pointer events for mobile/tablet drag stability
    enableUnifiedDrag(bonusUI.dragNumlo, bonusUI.dropBP, 'numlo');
    enableUnifiedDrag(bonusUI.dragConsivas, bonusUI.dropLipid, 'consivas');
  }

  function enableUnifiedDrag(dragEl, dropZoneEl, shieldName) {
    let startX = 0, startY = 0;
    let originalLeft = dragEl.style.left;
    let originalTop = dragEl.style.top;
    let originalTransform = dragEl.style.transform;
    let originalPosition = dragEl.style.position;
    
    // Get initial rect bounds
    const dragRect = dragEl.getBoundingClientRect();
    
    dragEl.onpointerdown = (e) => {
      e.preventDefault();
      
      // Active dragging class
      dragEl.classList.add('dragging');
      playSound('tap');
      
      // Save pointers
      startX = e.clientX;
      startY = e.clientY;
      
      dragEl.setPointerCapture(e.pointerId);
      
      dragEl.onpointermove = (moveEv) => {
        moveEv.preventDefault();
        
        // Calculate offset delta
        const dx = moveEv.clientX - startX;
        const dy = moveEv.clientY - startY;
        
        // Apply dragging position offset
        dragEl.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`;
        
        // Check collision / hover overlap with drop zone
        const dropRect = dropZoneEl.getBoundingClientRect();
        const itemRect = dragEl.getBoundingClientRect();
        
        // Overlap bounding box check
        const isHovering = !(
          itemRect.right < dropRect.left ||
          itemRect.left > dropRect.right ||
          itemRect.bottom < dropRect.top ||
          itemRect.top > dropRect.bottom
        );
        
        if (isHovering) {
          dropZoneEl.classList.add('hovered');
        } else {
          dropZoneEl.classList.remove('hovered');
        }
      };
      
      dragEl.onpointerup = (upEv) => {
        dragEl.classList.remove('dragging');
        dragEl.releasePointerCapture(upEv.pointerId);
        
        // Clean handlers
        dragEl.onpointermove = null;
        dragEl.onpointerup = null;
        
        const dropRect = dropZoneEl.getBoundingClientRect();
        const itemRect = dragEl.getBoundingClientRect();
        
        const isDroppedCorrectly = !(
          itemRect.right < dropRect.left ||
          itemRect.left > dropRect.right ||
          itemRect.bottom < dropRect.top ||
          itemRect.top > dropRect.bottom
        );
        
        if (isDroppedCorrectly) {
          // Locked inside Drop zone
          dropZoneEl.classList.remove('hovered');
          dropZoneEl.classList.add('completed');
          dragEl.classList.add('hidden');
          
          // Custom SVG icon rendering locked in
          if (shieldName === 'numlo') {
            dropZoneEl.innerHTML = `
              <svg viewBox="0 0 60 70" width="50" height="60" style="filter: drop-shadow(0 0 10px var(--color-numlo))">
                <path d="M30,5 L52,15 L48,48 L30,65 L12,48 L8,15 Z" fill="#0c0b11" stroke="#06b6d4" stroke-width="3"/>
                <text x="30" y="38" font-size="10" font-weight="800" text-anchor="middle" fill="#06b6d4" font-family="'Outfit', sans-serif">Numlo</text>
              </svg>
            `;
            STATE.bonusCompleted.numlo = true;
          } else {
            dropZoneEl.innerHTML = `
              <svg viewBox="0 0 60 70" width="50" height="60" style="filter: drop-shadow(0 0 10px var(--color-consivas))">
                <path d="M30,5 L52,15 L48,48 L30,65 L12,48 L8,15 Z" fill="#0c0b11" stroke="#ef4444" stroke-width="3"/>
                <text x="30" y="38" font-size="9" font-weight="800" text-anchor="middle" fill="#ef4444" font-family="'Outfit', sans-serif">Consivas</text>
              </svg>
            `;
            STATE.bonusCompleted.consivas = true;
          }
          
          playSound('success');
          
          // Spawn drop particles
          const zoneCenter = getElementCenterInCanvas(dropZoneEl);
          if (zoneCenter) {
            spawnExplosion(zoneCenter.x, zoneCenter.y, shieldName === 'numlo' ? '#06b6d4' : '#ef4444');
          }
          
          checkBonusRoundStatus();
          
        } else {
          // Snap back
          dragEl.style.transform = originalTransform;
        }
      };
    };
  }

  function getElementCenterInCanvas(el) {
    const rect = el.getBoundingClientRect();
    const parentRect = canvas.getBoundingClientRect();
    return {
      x: (rect.left + rect.width / 2) - parentRect.left,
      y: (rect.top + rect.height / 2) - parentRect.top
    };
  }

  function checkBonusRoundStatus() {
    if (STATE.bonusCompleted.numlo && STATE.bonusCompleted.consivas) {
      // Bonus complete triumph!
      setTimeout(() => {
        playSound('triumph');
        spawnSuccessSparkles();
        
        // Show success alert overlay for 1.5 seconds, then resume playing with protected defense
        const banner = document.createElement('div');
        banner.className = 'shield-alert-overlay';
        banner.style.top = '50%';
        banner.style.transform = 'translate(-50%, -50%)';
        banner.innerHTML = `
          <div class="shield-alert-card glass-panel" style="max-width: 400px; text-align: center; padding: 24px; border: 2.5px solid var(--color-gold); box-shadow: var(--shadow-neon-gold)">
            <h3 style="color: var(--color-gold); font-family: var(--font-display); font-size: 18px; margin-bottom: 8px;">PATIENT FULLY PROTECTED!</h3>
            <p style="font-size: 13px; color: var(--color-text-main);">Double Shield Defense Activated. Final score countdown initiated.</p>
          </div>
        `;
        document.body.appendChild(banner);
        
        setTimeout(() => {
          document.body.removeChild(banner);
          startProtectedPhase();
        }, 2000);
      }, 500);
    }
  }

  // ==========================================
  // PHASE 3: FINAL PROTECTED COUNTDOWN
  // ==========================================
  function startProtectedPhase() {
    setScreen('PLAYING');
    STATE.screen = 'PROTECTED';
    
    // Set timer to 10 seconds remaining
    STATE.timer = 10;
    updateTimerUI();
    
    // Activate BOTH shields persistently
    STATE.numloShieldActive = true;
    STATE.consivasShieldActive = true;
    
    gameplayUI.numloRing.classList.remove('hidden');
    gameplayUI.consivasRing.classList.remove('hidden');
    checkActiveBadge();
    
    // Animate golden pulse style on heart
    gameplayUI.heartContainer.classList.add('protected-gold-heart');
    gameplayUI.heartSvg.style.filter = 'drop-shadow(0 0 25px var(--color-gold))';
    
    // Spawn massive rapid waves of risks automatically
    let autoWaves = setInterval(() => {
      if (STATE.screen !== 'PROTECTED') {
        clearInterval(autoWaves);
        return;
      }
      spawnRisk();
    }, 450);
    
    // Resume loop
    startHeartbeatSound();
    gameLoop();
    
    // Resume countdown timer
    STATE.countdownInterval = setInterval(() => {
      decrementTimer();
      if (STATE.timer === 0) {
        clearInterval(autoWaves);
      }
    }, 1000);
  }

  // ==========================================
  // RESULTS & CUSTOM CERTIFICATE CANVAS EXPORT
  // ==========================================
  function endGameAndShowResults() {
    if (STATE.countdownInterval) clearInterval(STATE.countdownInterval);
    if (STATE.gameLoopId) cancelAnimationFrame(STATE.gameLoopId);
    stopHeartbeatSound();
    
    // Clean remaining elements
    gameplayUI.risksLayer.innerHTML = '';
    STATE.activeRisks = [];
    
    // Reset heart rings
    gameplayUI.numloRing.classList.add('hidden');
    gameplayUI.consivasRing.classList.add('hidden');
    gameplayUI.heartSvg.style.filter = '';
    gameplayUI.heartContainer.classList.remove('protected-gold-heart');
    
    setScreen('RESULTS');
    playSound('triumph');
  }

  // Setup Start Game button click
  inputs.startBtn.addEventListener('click', () => {
    let name = inputs.doctorName.value.trim();
    if (!name) {
      name = "Dr. Ankit Sharma"; // Default fallback
    }
    STATE.doctorName = name;
    
    // Enable audio context
    initAudio();
    startGame();
  });

  // Replay handler
  inputs.replayBtn.addEventListener('click', () => {
    setScreen('START');
  });

  // Certificate Download Handler
  inputs.downloadBtn.addEventListener('click', () => {
    generateCertificateImage();
  });

  function generateCertificateImage() {
    // Render the certificate on a hidden high-resolution canvas, then download as image.
    const canvasCert = document.createElement('canvas');
    canvasCert.width = 1200;
    canvasCert.height = 800;
    const certCtx = canvasCert.getContext('2d');
    
    // Background Dark Navy Color
    certCtx.fillStyle = '#0c0b11';
    certCtx.fillRect(0, 0, canvasCert.width, canvasCert.height);
    
    // Radial Background Glow
    const bgGlow = certCtx.createRadialGradient(600, 400, 50, 600, 400, 600);
    bgGlow.addColorStop(0, '#21152b');
    bgGlow.addColorStop(1, '#0c0b11');
    certCtx.fillStyle = bgGlow;
    certCtx.fillRect(0, 0, canvasCert.width, canvasCert.height);

    // ECG grid lines detail
    certCtx.strokeStyle = 'rgba(239, 68, 68, 0.04)';
    certCtx.lineWidth = 1;
    for (let x = 0; x < canvasCert.width; x += 40) {
      certCtx.beginPath();
      certCtx.moveTo(x, 0);
      certCtx.lineTo(x, canvasCert.height);
      certCtx.stroke();
    }
    for (let y = 0; y < canvasCert.height; y += 40) {
      certCtx.beginPath();
      certCtx.moveTo(0, y);
      certCtx.lineTo(canvasCert.width, y);
      certCtx.stroke();
    }

    // Outer Gold frame borders
    certCtx.strokeStyle = '#d4af37';
    certCtx.lineWidth = 4;
    certCtx.strokeRect(30, 30, canvasCert.width - 60, canvasCert.height - 60);
    
    certCtx.strokeStyle = 'rgba(212, 175, 55, 0.4)';
    certCtx.lineWidth = 1.5;
    certCtx.strokeRect(40, 40, canvasCert.width - 80, canvasCert.height - 80);

    // Decorative corner anchors
    const drawCorner = (cx, cy, rotateAngle) => {
      certCtx.save();
      certCtx.translate(cx, cy);
      certCtx.rotate(rotateAngle);
      certCtx.fillStyle = '#d4af37';
      certCtx.fillRect(-15, -15, 30, 6);
      certCtx.fillRect(-15, -15, 6, 30);
      certCtx.restore();
    };
    drawCorner(30, 30, 0);
    drawCorner(1170, 30, Math.PI / 2);
    drawCorner(1170, 770, Math.PI);
    drawCorner(30, 770, -Math.PI / 2);

    // Headers - Certificate tag
    certCtx.fillStyle = '#9ca3af';
    certCtx.font = '800 16px "Outfit", sans-serif';
    certCtx.textAlign = 'center';
    certCtx.letterSpacing = '5px';
    certCtx.fillText("HEART PROTECTOR CHALLENGE", 600, 100);

    // Red Shield badge in center top
    certCtx.save();
    certCtx.translate(600, 200);
    // Shield path
    certCtx.fillStyle = '#8c002c';
    certCtx.strokeStyle = '#d4af37';
    certCtx.lineWidth = 3.5;
    certCtx.beginPath();
    certCtx.moveTo(0, -50);
    certCtx.lineTo(35, -35);
    certCtx.lineTo(28, 5);
    certCtx.lineTo(0, 30);
    certCtx.lineTo(-28, 5);
    certCtx.lineTo(-35, -35);
    certCtx.closePath();
    certCtx.fill();
    certCtx.stroke();
    
    // Heart inside badge
    certCtx.fillStyle = '#ff4b5c';
    certCtx.beginPath();
    certCtx.moveTo(0, -10);
    certCtx.bezierCurveTo(-10, -25, -25, -15, -22, 5);
    certCtx.bezierCurveTo(-20, 20, 0, 28, 0, 28);
    certCtx.bezierCurveTo(0, 28, 20, 20, 22, 5);
    certCtx.bezierCurveTo(25, -15, 10, -25, 0, -10);
    certCtx.closePath();
    certCtx.fill();

    // White ECG beat inside badge heart
    certCtx.strokeStyle = '#ffffff';
    certCtx.lineWidth = 2.5;
    certCtx.lineJoin = 'round';
    certCtx.lineCap = 'round';
    certCtx.beginPath();
    certCtx.moveTo(-15, 2);
    certCtx.lineTo(-8, 2);
    certCtx.lineTo(-6, -2);
    certCtx.lineTo(-4, 6);
    certCtx.lineTo(-2, -8);
    certCtx.lineTo(0, 10);
    certCtx.lineTo(2, 2);
    certCtx.lineTo(15, 2);
    certCtx.stroke();
    certCtx.restore();

    // Award Title
    certCtx.fillStyle = '#ffffff';
    certCtx.font = '800 32px "Outfit", sans-serif';
    certCtx.letterSpacing = '3px';
    certCtx.fillText("HEART PROTECTOR AWARD", 600, 280);

    // Stars
    certCtx.fillStyle = '#d4af37';
    certCtx.font = '24px "Outfit", sans-serif';
    certCtx.fillText("★ ★ ★ ★ ★", 600, 320);

    // Present text
    certCtx.fillStyle = '#9ca3af';
    certCtx.font = '500 18px "Montserrat", sans-serif';
    certCtx.fillText("This badge is proudly awarded to", 600, 390);

    // Doctor Name
    certCtx.fillStyle = '#d4af37';
    certCtx.font = '800 52px "Outfit", sans-serif';
    certCtx.fillText(STATE.doctorName, 600, 470);

    // Wishes
    certCtx.fillStyle = '#ff2e63';
    certCtx.font = '800 24px "Outfit", sans-serif';
    certCtx.letterSpacing = '3px';
    certCtx.fillText("HAPPY DOCTOR'S DAY!", 600, 535);

    // Appreciation description
    certCtx.fillStyle = '#9ca3af';
    certCtx.font = '500 18px "Montserrat", sans-serif';
    certCtx.fillText("Thank you for protecting countless hearts every day.", 600, 580);
    
    // score detail
    certCtx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    certCtx.font = '600 15px "Outfit", sans-serif';
    certCtx.fillText(`FINAL CHALLENGE SCORE: ${STATE.score}`, 600, 620);

    // Footer lines
    certCtx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    certCtx.lineWidth = 1;
    certCtx.beginPath();
    certCtx.moveTo(200, 660);
    certCtx.lineTo(1000, 660);
    certCtx.stroke();

    // Brand Footers
    certCtx.fillStyle = '#06b6d4';
    certCtx.font = '800 24px "Outfit", sans-serif';
    certCtx.textAlign = 'right';
    certCtx.fillText("Numlo®", 550, 715);
    certCtx.fillStyle = '#9ca3af';
    certCtx.font = '700 10px "Montserrat", sans-serif';
    certCtx.fillText("PRECISION IN BP CONTROL", 550, 730);

    certCtx.fillStyle = '#ef4444';
    certCtx.font = '800 24px "Outfit", sans-serif';
    certCtx.textAlign = 'left';
    certCtx.fillText("Consivas®", 650, 715);
    certCtx.fillStyle = '#9ca3af';
    certCtx.font = '700 10px "Montserrat", sans-serif';
    certCtx.fillText("COMPREHENSIVE DYSLIPIDEMIA CARE", 650, 730);

    // Render Appreciation Footer Text
    certCtx.fillStyle = '#9ca3af';
    certCtx.font = '800 12px "Outfit", sans-serif';
    certCtx.textAlign = 'center';
    certCtx.letterSpacing = '1px';
    certCtx.fillText("THANK YOU DOCTOR FOR PROTECTING MILLIONS OF HEARTS. TODAY AND EVERY DAY.", 600, 765);

    // Save and Trigger download
    const dataUrl = canvasCert.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `Heart_Guardian_Badge_${STATE.doctorName.replace(/\s+/g, '_')}.png`;
    link.href = dataUrl;
    link.click();
  }
});
