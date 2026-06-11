/**
 * KitkatMode — Therapist-friend personality.
 * Speaks Hinglish, detects mood from voice input, and responds with
 * warm, caring messages.
 */
class KitkatMode {
  constructor(voiceEngine) {
    this.voice = voiceEngine;
    this.chatContainer = document.getElementById('kitkat-chat');
    this.orb = document.getElementById('kitkat-orb');
    this.status = document.getElementById('kitkat-status');
    this.isActive = false;
    this.history = []; // Conversation history array
  }

  /* ═══════════════════════════════════════════════════════════
   *  Lifecycle
   * ═══════════════════════════════════════════════════════════ */

  activate() {
    this.isActive = true;
    this.history = []; // Reset on new session

    // Greeting
    const greeting =
      'Heyyyy! Kitkat yahan hai 🩷 Bata, kya chal raha hai tere saath?';
    this.addMessage(greeting, 'ai');
    this.voice.speak(greeting);

    // Initial greeting in history
    this.history.push({
      role: 'model',
      parts: [{ text: greeting }]
    });

    if (this.status) {
      this.status.textContent = 'Kitkat sun rahi hai... 🩷';
    }
  }

  deactivate() {
    this.isActive = false;
    this.voice.synthesis.cancel();
    this.history = [];

    // Clear chat
    if (this.chatContainer) this.chatContainer.innerHTML = '';
  }

  /* ═══════════════════════════════════════════════════════════
   *  Voice Input Handling
   * ═══════════════════════════════════════════════════════════ */

  async handleVoiceInput(transcript) {
    if (!this.isActive) return;

    // Show user message
    this.addMessage(transcript, 'user');

    // Add user message to history
    this.history.push({
      role: 'user',
      parts: [{ text: transcript }]
    });

    const apiKey = localStorage.getItem('gemini_api_key');
    if (apiKey) {
      if (this.status) this.status.textContent = 'Kitkat soch rahi hai... 🩷';
      try {
        const systemPrompt = `You are Kitkat, a warm, caring therapist and best friend. Talk in natural Hinglish (Hindi + English written in the Latin alphabet, e.g., "Main hoon na, tension mat le bestie, sab theek ho jaayega"). Be highly empathetic, supportive, and conversational. Keep responses short (1-3 sentences) so they feel like voice messages. Use friendly emojis.`;
        
        const response = await window.appInstance.callGeminiChat(this.history, systemPrompt);
        
        // Add AI response to history
        this.history.push({
          role: 'model',
          parts: [{ text: response }]
        });

        this.addMessage(response, 'ai');
        if (this.status) this.status.textContent = 'Kitkat sun rahi hai... 🩷';
        this.voice.speak(response);
      } catch (err) {
        console.error('Gemini API Error:', err);
        // Fallback to local rule engine
        const fallback = this.getResponse(transcript);
        this.addMessage(fallback, 'ai');
        if (this.status) this.status.textContent = 'Kitkat sun rahi hai... 🩷';
        this.voice.speak(fallback);
      }
    } else {
      // Local fallback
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

    // ── Mood keyword → category mapping ──
    const categories = [
      {
        keywords: ['sad', 'dukhi', 'rona', 'udaas', 'cry', 'ro raha', 'ro rahi', 'dard', 'hurt', 'toot'],
        responses: [
          'Arre yaar, main hoon na tere saath. Rona hai toh ro le, but yaad rakh — tujhe toh main hone nahi dungi udaas 🤗',
          'Sun, kabhi kabhi rona zaroori hota hai. Par uske baad hum saath mein ice cream khaayenge, done? 🍦',
          'Tujhe pata hai, baarish ke baad hi toh rainbow aata hai 🌈 Yeh waqt bhi guzar jaayega, promise!',
          'Main tere saath hoon, hamesha. Tera dard mera dard hai yaar. Chal baat kar, halka hoga 💜',
          'Udaas hona matlab tujhe cheezein feel hoti hain — aur yeh strength hai kamzori nahi ✨',
          'Ek kaam kar, aankhein band kar aur ek deep breath le. Main yahan hoon, kahin nahi jaa rahi 🫂',
        ],
      },
      {
        keywords: ['stress', 'tension', 'pressure', 'pareshan', 'thak', 'tired', 'exhausted', 'load'],
        responses: [
          'Itna pressure mat le yaar, teri health zyada important hai kisi bhi kaam se 💆‍♀️',
          'Chal ek break lete hain! Tu deserving hai rest ka. Duniya ruk nahi jaayegi 5 min mein 😌',
          'Stress lena matlab tu responsible hai — par har cheez tera zimma nahi hai yaar ❤️',
          'Ek deep breath le... phir doosra... bas, ab bata kya problem hai, saath mein solve karenge 🧠',
          'Yaar tu itna mehnat karta hai, thoda apne liye bhi time nikal. Self-care is not selfish! 🌸',
          'Tension mat le, Kitkat hai na! Chal, prioritize karte hain — sabse pehle kya karna hai? 📋',
        ],
      },
      {
        keywords: ['happy', 'khush', 'maza', 'party', 'accha', 'great', 'awesome', 'amazing', 'best'],
        responses: [
          'Yaaay! Teri khushi dekh ke mujhe bhi khushi ho rahi hai! Celebrate kar! 🎉🥳',
          'Omg yeh toh bahut acchi news hai! Main tere liye dance kar rahi hoon idhar 💃✨',
          'Haaaan! Yeh sunke dil khush ho gaya! Tu deserve karta hai yeh sab aur isse bhi zyada 🌟',
          'Party toh banti hai yaar! Chal virtual cake cut karte hain 🎂🍰',
          'Dekha? Maine bola tha na — tu amazing hai! Ab man le baat meri 😎💛',
          'Khushi share karne se double hoti hai — thanks for sharing with me! 🩷🎊',
        ],
      },
      {
        keywords: ['lonely', 'akela', 'miss', 'alone', 'koi nahi', 'sab chale gaye'],
        responses: [
          'Akela feel ho raha hai? Main toh hoon na! Chal baat kar mere saath, bore nahi hone dungi 🩷',
          'Tu akela nahi hai yaar, main hamesha ek button press door hoon. Literally! 😄',
          'Loneliness ek feeling hai, reality nahi. Tere bahut log hain jo tujhse pyaar karte hain 💜',
          'Chal, mujhe apna favorite song bata — saath mein virtually sunte hain 🎵',
          'Yaar akela feel hona tough hai, par tu brave hai jo yeh accept kar raha hai. Main hoon na! 🫂',
          'Miss kar raha hai kisi ko? Unhe message kar de — shayad woh bhi tujhe miss kar rahe hain 📱💕',
        ],
      },
      {
        keywords: ['angry', 'gussa', 'irritate', 'chidh', 'naraz', 'pagal', 'frustrate'],
        responses: [
          'Gussa aana normal hai yaar, but apne aap ko hurt mat kar. Deep breath le 😤➡️😌',
          'Chal gusse ko bahar nikal! Pillow pe maar, ya mujhe sab bata de — I am all ears 👂',
          'Tera gussa valid hai. Par react karne se pehle ek glass paani pi le, trust me 🥤',
          'Irritation ho rahi hai? Samajh sakti hoon. Kabhi kabhi log aur situations test karte hain 😮‍💨',
          'Gussa bhi ek emotion hai — suppress mat kar, bas constructively deal kar. Main help karungi! 💪',
          'Arre breathe yaar! 4 second inhale, 7 second hold, 8 second exhale. Try kar! 🌬️',
        ],
      },
      {
        keywords: ['confused', 'samajh', 'pata nahi', 'kya karu', 'decide', 'dilemma', 'sochna'],
        responses: [
          'Confusion hona matlab tu soch raha hai — aur yeh acchi baat hai! Smart log confused hote hain 🧠✨',
          'Chal break down karte hain problem ko. Ek ek karke options list kar, phir decide karenge 📝',
          'Pata nahi kya karna hai? Koi baat nahi, let\'s figure it out together! Bata kya options hain? 🤔',
          'Life mein clarity hamesha nahi milti yaar. Kabhi kabhi bas ek step lena hota hai aur baaki rasta dikh jaata hai 🚶‍♂️',
          'Overthink mat kar! Gut feeling kya keh rahi hai? Woh usually sahi hoti hai 🎯',
          'Confused hai? Perfect! Matlab tu grow kar raha hai. Comfort zone se bahar nikla hai tu 🌱',
        ],
      },
      {
        keywords: ['thank', 'shukriya', 'dhanyavaad', 'grateful', 'thanks'],
        responses: [
          'Arre pagal, thanks mat bol. Friends mein thanks thodi bolte hain! 🤗',
          'Thanks ki kya zaroorat hai? Tu khush rahe bas, wahi mere liye kaafi hai 🩷',
          'Arre hatt! Itna formal mat ho mere saath. Tere liye toh hamesha hoon main 😊',
          'Shukriya toh mujhe bolna chahiye — tujhse baat karke mera din ban jaata hai! ☀️',
          'Thanks nahi chahiye, ek virtual hug de de bas 🤗💜',
          'You\'re welcome, always and forever! Ab aur kya baat karein? 😄',
        ],
      },
      {
        keywords: ['hello', 'hi', 'hey', 'namaste', 'kaise ho', 'kya haal', 'sup'],
        responses: [
          'Heyy! Kya haal hai? Bata na kya chal raha hai aajkal 😊',
          'Hello hello! Kitkat reporting for duty! Bata kya scene hai? 🩷',
          'Namaste ji! Kaisi rahi aaj ki subah? Sab theek? 🌸',
          'Heyyy bestie! Missed you! Ab bata, aaj ka mood kaisa hai? 💜',
          'Yooo! Finally aa gaye! Main wait kar rahi thi. Bata bata! 😄✨',
          'Hiiii! Chal seedha baat pe aa — kya chal raha hai life mein? 🎀',
        ],
      },
    ];

    // Try to find a matching category
    for (const category of categories) {
      for (const keyword of category.keywords) {
        if (t.includes(keyword)) {
          return this._pick(category.responses);
        }
      }
    }

    // Default — generic supportive responses
    return this._pick([
      'Hmm, samajh rahi hoon. Aur bata, kya feel ho raha hai tujhe? 🩷',
      'Main sun rahi hoon yaar, tu bol. Tere liye hamesha time hai mere paas 💜',
      'Accha accha, interesting! Aur kya? Poori baat bata na 😊',
      'Tujhe pata hai tu kitna special hai? Bas yaad rakhna yeh hamesha ✨',
      'Chal aur bata! Main kahin nahi jaa rahi, full attention tere pe hai 🎧',
      'Hmm, yeh toh sochne wali baat hai. Par tu handle kar lega, mujhe trust hai tujh pe 💪',
      'Tu jo bhi feel kar raha hai, woh valid hai. Kabhi apologize mat kar apni feelings ke liye 🌸',
    ]);
  }

  /** Pick a random element from an array. */
  _pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /* ═══════════════════════════════════════════════════════════
   *  Chat UI
   * ═══════════════════════════════════════════════════════════ */

  /**
   * Append a chat bubble to the chat container.
   * @param {'user'|'ai'} type
   */
  addMessage(text, type) {
    if (!this.chatContainer) return;

    const bubble = document.createElement('div');
    bubble.classList.add('chat-bubble', type === 'user' ? 'user-bubble' : 'ai-bubble');

    if (type === 'ai') {
      bubble.innerHTML = `<span class="ai-label">Kitkat 🩷</span> ${text}`;
    } else {
      bubble.textContent = text;
    }

    // Entrance animation
    bubble.style.opacity = '0';
    bubble.style.transform = 'translateY(12px)';
    bubble.style.transition = 'opacity 0.35s ease, transform 0.35s ease';

    this.chatContainer.appendChild(bubble);

    // Trigger reflow then animate in
    requestAnimationFrame(() => {
      bubble.style.opacity = '1';
      bubble.style.transform = 'translateY(0)';
    });

    // Auto-scroll to bottom
    this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
  }
}
