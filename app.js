/**
 * App — Main application controller.
 * Manages mode switching, page transitions, voice events,
 * and the premium landing page particle grid background.
 */
class App {
  constructor() {
    this.voiceEngine = new VoiceEngine();
    this.kitkat = new KitkatMode(this.voiceEngine);
    this.sahay = new SahayMode(this.voiceEngine);
    this.canvas = new CanvasMode(this.voiceEngine);
    this.currentMode = null;
    this.modes = {
      kitkat: this.kitkat,
      sahay: this.sahay,
      canvas: this.canvas
    };
  }

  init() {
    // 1. Initialise Voice Engine
    this.voiceEngine.init();

    // 2. Setup Landing Page Cards
    this.setupLandingPage();

    // 3. Setup Navigation / Back Buttons
    this.setupBackButtons();

    // 4. Setup Voice Orbs
    this.setupVoiceOrbs();

    // 5. Setup Voice Engine Callbacks
    this.setupVoiceCallbacks();

    // 6. Setup Settings Modal
    this.setupSettingsModal();

    // 7. Draw Premium Particle Grid Background
    this.initParticles();
  }

  /* ────────────────────────────────────────────────────────
     Setup Events
     ──────────────────────────────────────────────────────── */

  setupSettingsModal() {
    const trigger = document.getElementById('settings-trigger');
    const modal = document.getElementById('settings-modal');
    const closeBtn = document.querySelector('.close-modal');
    const saveBtn = document.getElementById('btn-save-settings');
    const clearBtn = document.getElementById('btn-clear-settings');
    const keyInput = document.getElementById('gemini-api-key');

    // Load saved key
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey && keyInput) {
      keyInput.value = savedKey;
    }

    if (trigger && modal) {
      trigger.addEventListener('click', () => {
        modal.classList.add('active');
      });
    }

    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => {
        modal.classList.remove('active');
      });
    }

    if (modal) {
      window.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('active');
        }
      });
    }

    if (saveBtn && keyInput && modal) {
      saveBtn.addEventListener('click', () => {
        const key = keyInput.value.trim();
        if (key) {
          localStorage.setItem('gemini_api_key', key);
          alert('Settings saved! SAHAY is now running on Gemini API. ⚡');
        } else {
          localStorage.removeItem('gemini_api_key');
        }
        modal.classList.remove('active');
      });
    }

    if (clearBtn && keyInput && modal) {
      clearBtn.addEventListener('click', () => {
        localStorage.removeItem('gemini_api_key');
        keyInput.value = '';
        alert('API Key cleared. SAHAY will run in local rule-based mode.');
        modal.classList.remove('active');
      });
    }
  }

  /**
   * Global HTTP POST helper to call Gemini 2.5 Flash via REST API.
   * Supports multi-turn chat history.
   * @param {Array} history Conversation array: [{role: 'user'|'model', parts: [{text: string}]}]
   * @param {string} systemInstruction System guidelines defining the character profile
   */
  async callGeminiChat(history, systemInstruction) {
    const apiKey = localStorage.getItem('gemini_api_key');
    if (!apiKey) {
      throw new Error('API key missing');
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const body = {
      contents: history,
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 600
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `HTTP status ${response.status}`);
    }

    const data = await response.json();
    if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
      throw new Error('Invalid API response structure');
    }
    return data.candidates[0].content.parts[0].text;
  }

  setupLandingPage() {
    const cards = document.querySelectorAll('.mode-card');
    cards.forEach(card => {
      card.addEventListener('click', () => {
        const mode = card.getAttribute('data-mode');
        this.switchMode(mode);
      });
    });
  }

  setupBackButtons() {
    const backButtons = document.querySelectorAll('.back-btn');
    backButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        this.goToLanding();
      });
    });
  }

  setupVoiceOrbs() {
    const orbs = [
      { id: 'kitkat-orb', mode: 'kitkat' },
      { id: 'sahay-orb', mode: 'sahay' },
      { id: 'canvas-orb', mode: 'canvas' }
    ];

    orbs.forEach(orbInfo => {
      const orbEl = document.getElementById(orbInfo.id);
      if (orbEl) {
        orbEl.addEventListener('click', () => {
          if (orbInfo.mode !== this.currentMode) return;

          if (this.voiceEngine.isListening) {
            this.voiceEngine.stopListening();
          } else {
            this.voiceEngine.startListening();
          }
        });
      }
    });
  }

  setupVoiceCallbacks() {
    this.voiceEngine.onStart = () => {
      const activeOrb = document.getElementById(`${this.currentMode}-orb`);
      const activeStatus = document.getElementById(`${this.currentMode}-status`);

      if (activeOrb) {
        activeOrb.classList.add('listening');
      }
      if (activeStatus) {
        activeStatus.textContent = 'Sun raha hoon... 🎙️';
        activeStatus.style.opacity = '1';
      }
    };

    this.voiceEngine.onEnd = () => {
      const activeOrb = document.getElementById(`${this.currentMode}-orb`);
      const activeStatus = document.getElementById(`${this.currentMode}-status`);

      if (activeOrb) {
        activeOrb.classList.remove('listening');
      }

      if (activeStatus) {
        activeStatus.style.opacity = '0.7';
        if (this.currentMode === 'kitkat') {
          activeStatus.textContent = 'Kitkat sun rahi hai... 🩷';
        } else if (this.currentMode === 'sahay') {
          activeStatus.textContent = 'SAHAY ready hai, boss ⚡';
        } else if (this.currentMode === 'canvas') {
          activeStatus.textContent = 'Bolo kya banana hai... 🎨';
        }
      }
    };

    this.voiceEngine.onResult = (transcript) => {
      const activeModeInstance = this.modes[this.currentMode];
      if (activeModeInstance && activeModeInstance.handleVoiceInput) {
        activeModeInstance.handleVoiceInput(transcript);
      }
    };
  }

  /* ────────────────────────────────────────────────────────
     Navigation / Mode Transitions
     ──────────────────────────────────────────────────────── */

  switchMode(modeName) {
    if (this.currentMode) {
      this.modes[this.currentMode].deactivate();
    }

    // Stop speaking & listening
    this.voiceEngine.stopListening();
    if (this.voiceEngine.synthesis) {
      this.voiceEngine.synthesis.cancel();
    }

    // Update active page class
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.classList.remove('active'));

    const targetPage = document.getElementById(`${modeName}-mode`);
    if (targetPage) {
      targetPage.classList.add('active');
    }

    this.currentMode = modeName;

    // Activate the mode class
    if (this.modes[modeName]) {
      this.modes[modeName].activate();
    }
  }

  goToLanding() {
    if (this.currentMode) {
      this.modes[this.currentMode].deactivate();
    }

    this.voiceEngine.stopListening();
    if (this.voiceEngine.synthesis) {
      this.voiceEngine.synthesis.cancel();
    }

    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.classList.remove('active'));

    const landing = document.getElementById('landing-page');
    if (landing) {
      landing.classList.add('active');
    }

    this.currentMode = null;
  }

  /* ────────────────────────────────────────────────────────
     Decorative Particles
     ──────────────────────────────────────────────────────── */

  initParticles() {
    const container = document.getElementById('particles-bg');
    if (!container) return;

    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d');

    let w = canvas.width = container.clientWidth;
    let h = canvas.height = container.clientHeight;

    window.addEventListener('resize', () => {
      w = canvas.width = container.clientWidth;
      h = canvas.height = container.clientHeight;
    });

    const particleCount = 65;
    const particles = [];

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        radius: Math.random() * 1.8 + 0.8,
        speedX: (Math.random() - 0.5) * 0.4,
        speedY: (Math.random() - 0.5) * 0.4,
        color: i % 3 === 0 ? 'rgba(255, 107, 157, 0.25)' : // kitkat pink
               i % 3 === 1 ? 'rgba(0, 255, 136, 0.25)' :   // sahay green
                             'rgba(74, 158, 255, 0.25)'    // canvas blue
      });
    }

    function animate() {
      ctx.clearRect(0, 0, w, h);

      // Draw very faint hud grid in background
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.012)';
      ctx.lineWidth = 1;
      const gridSize = 100;
      for (let x = 0; x < w; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Draw & update particles
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;

        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;

        ctx.fillStyle = p.color;
        ctx.shadowBlur = 3;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Draw connections
        particles.forEach(p2 => {
          const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (dist < 110) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.025 * (1 - dist / 110)})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        });
      });

      requestAnimationFrame(animate);
    }

    animate();
  }
}

// Initialise App when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
  window.appInstance = app; // Expose for testing if needed
});
