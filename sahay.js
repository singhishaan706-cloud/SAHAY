/**
 * SahayMode — Professional JARVIS-style Indian AI assistant.
 * Features a HUD canvas animation and Hinglish professional responses.
 */
class SahayMode {
  constructor(voiceEngine) {
    this.voice = voiceEngine;
    this.chatContainer = document.getElementById('sahay-chat');
    this.orb = document.getElementById('sahay-orb');
    this.status = document.getElementById('sahay-status');
    this.hudCanvas = document.getElementById('hud-canvas');
    this.hudCtx = null;
    this.hudAnimationId = null;
    this.isActive = false;
    this.history = []; // Conversation history

    // HUD state
    this._hudTime = 0;
  }

  /* ═══════════════════════════════════════════════════════════
   *  Lifecycle
   * ═══════════════════════════════════════════════════════════ */

  activate() {
    this.isActive = true;
    this.history = []; // Reset on new session
    this.startHUD();

    const greeting = 'SAHAY online hai, boss. Batao kya karna hai? ⚡';
    this.addMessage(greeting, 'ai');
    this.voice.speak(greeting);

    // Initial greeting in history
    this.history.push({
      role: 'model',
      parts: [{ text: greeting }]
    });

    if (this.status) {
      this.status.textContent = 'SAHAY ready hai, boss ⚡';
    }
  }

  deactivate() {
    this.isActive = false;
    this.stopHUD();
    this.voice.synthesis.cancel();
    this.history = [];

    if (this.chatContainer) this.chatContainer.innerHTML = '';
  }

  /* ═══════════════════════════════════════════════════════════
   *  HUD Animation  (JARVIS-style rotating arcs)
   * ═══════════════════════════════════════════════════════════ */

  startHUD() {
    if (!this.hudCanvas) return;

    this.hudCtx = this.hudCanvas.getContext('2d');
    this._resizeCanvas();

    // Resize on window change
    this._resizeHandler = () => this._resizeCanvas();
    window.addEventListener('resize', this._resizeHandler);

    const draw = () => {
      this._hudTime += 0.012; // ~60 fps tick
      this._drawHUD();
      this.hudAnimationId = requestAnimationFrame(draw);
    };
    draw();
  }

  stopHUD() {
    if (this.hudAnimationId) {
      cancelAnimationFrame(this.hudAnimationId);
      this.hudAnimationId = null;
    }
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
    if (this.hudCtx && this.hudCanvas) {
      this.hudCtx.clearRect(0, 0, this.hudCanvas.width, this.hudCanvas.height);
    }
  }

  _resizeCanvas() {
    if (!this.hudCanvas) return;
    const parent = this.hudCanvas.parentElement;
    if (parent) {
      this.hudCanvas.width = parent.clientWidth;
      this.hudCanvas.height = parent.clientHeight;
    }
  }

  _drawHUD() {
    const ctx = this.hudCtx;
    const W = this.hudCanvas.width;
    const H = this.hudCanvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const t = this._hudTime;

    ctx.clearRect(0, 0, W, H);

    const minDim = Math.min(W, H);

    // ── Arc ring definitions ──
    const rings = [
      { radius: minDim * 0.38, speed: 1,    arc: 1.2, dash: [8, 6],  width: 2,   alpha: 0.7  },
      { radius: minDim * 0.30, speed: -0.6, arc: 0.9, dash: [],      width: 1.5, alpha: 0.5  },
      { radius: minDim * 0.22, speed: 1.4,  arc: 1.5, dash: [4, 8],  width: 1,   alpha: 0.4  },
      { radius: minDim * 0.14, speed: -2,   arc: 0.7, dash: [],      width: 2,   alpha: 0.6  },
    ];

    for (const ring of rings) {
      const startAngle = t * ring.speed;
      const endAngle = startAngle + ring.arc;

      ctx.save();
      ctx.strokeStyle = `rgba(0, 255, 136, ${ring.alpha})`;
      ctx.lineWidth = ring.width;
      ctx.setLineDash(ring.dash);

      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, startAngle, endAngle);
      ctx.stroke();

      // Symmetric opposite arc for visual balance
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, startAngle + Math.PI, endAngle + Math.PI);
      ctx.stroke();

      ctx.restore();
    }

    // ── Tick marks on outer ring ──
    const outerR = minDim * 0.38;
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 255, 136, 0.2)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 36; i++) {
      const angle = (i * Math.PI * 2) / 36 + t * 0.3;
      const inner = outerR - 4;
      const outer = outerR + 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.stroke();
    }
    ctx.restore();

    // ── Pulsing center dot ──
    const pulse = 3 + Math.sin(t * 4) * 2;
    const glowAlpha = 0.6 + Math.sin(t * 4) * 0.3;

    ctx.save();
    ctx.fillStyle = `rgba(0, 255, 136, ${glowAlpha})`;
    ctx.shadowColor = '#00FF88';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ── Small orbiting dot ──
    const orbitR = minDim * 0.25;
    const orbX = cx + Math.cos(t * 2) * orbitR;
    const orbY = cy + Math.sin(t * 2) * orbitR;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 255, 136, 0.8)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════
   *  Voice Input Handling
   * ═══════════════════════════════════════════════════════════ */

  async handleVoiceInput(transcript) {
    if (!this.isActive) return;

    this.addMessage(transcript, 'user');

    // Add user message to history
    this.history.push({
      role: 'user',
      parts: [{ text: transcript }]
    });

    const apiKey = localStorage.getItem('gemini_api_key');
    if (apiKey) {
      if (this.status) this.status.textContent = 'SAHAY processing... ⚡';
      try {
        const systemPrompt = `You are SAHAY, a highly professional, efficient JARVIS-like Indian AI assistant. Speak in clean, system-oriented Hinglish (a mix of Hindi and English in Latin script, e.g. "Systems online, boss. Bataiye kya kaam karna hai?"). Keep responses crisp, smart, intelligent, and useful. Use professional emojis.`;

        const response = await window.appInstance.callGeminiChat(this.history, systemPrompt);

        // Add AI response to history
        this.history.push({
          role: 'model',
          parts: [{ text: response }]
        });

        this.addMessage(response, 'ai');
        if (this.status) this.status.textContent = 'SAHAY ready hai, boss ⚡';
        this.voice.speak(response);
      } catch (err) {
        console.error('Gemini API Error:', err);
        const fallback = this.getResponse(transcript);
        this.addMessage(fallback, 'ai');
        if (this.status) this.status.textContent = 'SAHAY ready hai, boss ⚡';
        this.voice.speak(fallback);
      }
    } else {
      const response = this.getResponse(transcript);
      this.addMessage(response, 'ai');
      this.voice.speak(response);
    }
  }

  /* ═══════════════════════════════════════════════════════════
   *  Response Engine
   * ═══════════════════════════════════════════════════════════ */

  getResponse(transcript) {
    const t = transcript.toLowerCase();

    // ── Time ──
    if (this._match(t, ['time', 'samay', 'baj', 'kitne baje', 'waqt'])) {
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      const period = hours >= 12 ? 'PM' : 'AM';
      const h12 = hours % 12 || 12;
      return `Boss, abhi time hai ${h12}:${minutes} ${period} ⏰`;
    }

    // ── Date ──
    if (this._match(t, ['date', 'tarikh', 'din', 'aaj kya hai', 'kaunsa din'])) {
      const now = new Date();
      const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
      const dateStr = now.toLocaleDateString('hi-IN', options);
      return `Aaj ki tarikh: ${dateStr} 📅`;
    }

    // ── Identity ──
    if (this._match(t, ['naam', 'name', 'kaun', 'kaun hai', 'tum kaun', 'kya hai tu'])) {
      return 'Main hoon SAHAY — tumhara personal AI assistant. Har kaam mein ready hoon tumhare saath 🤖⚡';
    }

    // ── Jokes ──
    if (this._match(t, ['joke', 'mazak', 'hasa', 'funny', 'hansi'])) {
      return this._pick([
        'Ek AI se poochha — "Tum insaan ban sakte ho?" AI bola — "Pehle insaan toh insaan ban jaayein!" 😂',
        'Teacher: Beta, AI kya hai? Student: Mummy ka naya boyfriend — har sawaal ka jawab deta hai! 🤣',
        'Mujhse koi bola — "Tum smart nahi ho!" Main bola — "Bhai, main literally Artificial INTELLIGENCE hoon!" 😎',
        'WiFi chala gaya toh AI bola — "Meri jaan nikal gayi!" 📶😂',
        'Programmer ka breakup ho gaya. Girlfriend boli — "It\'s not you, it\'s your code!" 💔😂',
        'AI se poochha — "Pyaar kya hai?" AI bola — "404 Error: Emotion not found!" 🤖❤️',
      ]);
    }

    // ── Motivation ──
    if (this._match(t, ['motivat', 'himmat', 'inspire', 'hosla', 'haar', 'give up'])) {
      return this._pick([
        'Boss, mushkilein aati hain sabki zindagi mein — par champions wohi bante hain jo rukne se inkaar karte hain 🔥',
        'Har successful insaan ne failure dekha hai. Tera time aa raha hai, bas ruk mat! 💪⚡',
        'Tu woh hai jo 100 logon mein se uth ke kuch karne aaya hai. Proud hona chahiye tujhe khud pe! 🌟',
        'Remember — diamond bhi pressure mein hi banta hai. Tu bhi chamkega! 💎',
        'Abhi mushkil lag raha hai, par future mein tu aaj ko yaad karke muskurayega. Keep going! 🚀',
        'Haar tab hoti hai jab tu koshish karna chhod de. Aur tu woh nahi karega, I know it! 🏆',
      ]);
    }

    // ── Capabilities ──
    if (this._match(t, ['kya kar sakta', 'help', 'madad', 'capability', 'features', 'kya kya'])) {
      return 'Boss, main yeh sab kar sakta hoon: ⚡\n' +
        '• Time aur date bata sakta hoon 🕐\n' +
        '• Jokes suna sakta hoon 😂\n' +
        '• Motivation de sakta hoon 💪\n' +
        '• Tumse Hinglish mein baat kar sakta hoon 🗣️\n' +
        '• Voice commands samajh sakta hoon 🎤\n' +
        'Bas bol do, SAHAY ready hai!';
    }

    // ── Weather (generic — no API) ──
    if (this._match(t, ['weather', 'mausam', 'barish', 'garmi', 'thand', 'dhoop'])) {
      return this._pick([
        'Boss, mausam ka exact data toh mere paas nahi hai abhi, par bahar dekh ke bata do — main mentally note kar lunga! 🌤️',
        'Weather API abhi connected nahi hai boss, par mera suggestion — chhata saath rakh lo, just in case! ☂️😄',
        'Mausam jaisa bhi ho, SAHAY toh hamesha sunny hai! ☀️😎',
      ]);
    }

    // ── Greetings (time-aware) ──
    if (this._match(t, ['good morning', 'subah', 'suprabhat'])) {
      return 'Good morning boss! Aaj ka din productive banate hain. Batao agenda kya hai? ☀️🚀';
    }
    if (this._match(t, ['good evening', 'shaam', 'sandhya'])) {
      return 'Good evening boss! Din kaisa raha? Ab relax karo, SAHAY sambhal lega! 🌆✨';
    }
    if (this._match(t, ['good night', 'raat', 'soja', 'neend'])) {
      return 'Good night boss! Achhi neend lo, kal phir se duniya hilayenge! 🌙💤';
    }
    if (this._match(t, ['hello', 'hi', 'hey', 'namaste', 'kaise ho'])) {
      return this._pick([
        'Hello boss! SAHAY hazir hai. Kya karna hai aaj? ⚡',
        'Namaste boss! Systems all green. Batao command! 🫡',
        'Hey boss! Ready for action. Kya scene hai? 🚀',
      ]);
    }

    // ── Default ──
    return this._pick([
      'Samajh gaya boss. Aur koi command hai? Main ready hoon ⚡',
      'Noted, boss. Aur batao kya karna hai? 🫡',
      'Roger that! SAHAY hamesha teri service mein hai 🤖',
      'Boss, yeh interesting hai. Kuch aur help chahiye? 💡',
      'Copy that! Aur kuch kaam hai toh bol, main hoon na 🚀',
      'Hmm, samajh gaya. Koi aur query ho toh bata dena boss! ⚡',
    ]);
  }

  /** Check if text contains any of the given keywords */
  _match(text, keywords) {
    return keywords.some((kw) => text.includes(kw));
  }

  /** Pick a random element */
  _pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /* ═══════════════════════════════════════════════════════════
   *  Chat UI
   * ═══════════════════════════════════════════════════════════ */

  addMessage(text, type) {
    if (!this.chatContainer) return;

    const bubble = document.createElement('div');
    bubble.classList.add('chat-bubble', type === 'user' ? 'user-bubble' : 'ai-bubble');

    if (type === 'ai') {
      // Preserve newlines in capability list etc.
      const html = text.replace(/\n/g, '<br>');
      bubble.innerHTML = `<span class="ai-label">SAHAY ⚡</span> ${html}`;
    } else {
      bubble.textContent = text;
    }

    // Entrance animation
    bubble.style.opacity = '0';
    bubble.style.transform = 'translateY(12px)';
    bubble.style.transition = 'opacity 0.35s ease, transform 0.35s ease';

    this.chatContainer.appendChild(bubble);

    requestAnimationFrame(() => {
      bubble.style.opacity = '1';
      bubble.style.transform = 'translateY(0)';
    });

    this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
  }
}
