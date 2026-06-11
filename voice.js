/**
 * VoiceEngine — handles speech recognition (Web Speech API) and
 * text-to-speech synthesis with Hindi / Hinglish preference.
 */
class VoiceEngine {
  constructor() {
    this.recognition = null;
    this.synthesis = window.speechSynthesis;
    this.isListening = false;

    // Callbacks – set by the active mode / app controller
    this.onResult = null;   // (transcript: string) => void
    this.onStart = null;    // () => void
    this.onEnd = null;      // () => void

    this.hindiVoice = null;
  }

  /* ── Initialisation ────────────────────────────────────── */

  init() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn('SpeechRecognition API not supported in this browser.');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = 'hi-IN';
    this.recognition.continuous = false;
    this.recognition.interimResults = false;

    // ── Recognition events ──
    this.recognition.onstart = () => {
      this.isListening = true;
      if (this.onStart) this.onStart();
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (this.onEnd) this.onEnd();
    };

    this.recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (this.onResult) this.onResult(transcript);
    };

    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      this.isListening = false;
      if (this.onEnd) this.onEnd();
    };

    // ── Find Hindi voice ──
    this._findHindiVoice();

    // Voices may load asynchronously in some browsers
    if (this.synthesis.onvoiceschanged !== undefined) {
      this.synthesis.onvoiceschanged = () => this._findHindiVoice();
    }
  }

  /** Scan available voices for a Hindi voice; fall back to first available. */
  _findHindiVoice() {
    const voices = this.synthesis.getVoices();
    if (!voices.length) return;

    this.hindiVoice =
      voices.find((v) => v.lang.startsWith('hi')) ||
      voices[0] ||
      null;
  }

  /* ── Listening controls ────────────────────────────────── */

  startListening() {
    if (!this.recognition) {
      console.warn('Recognition not initialised.');
      return;
    }
    if (this.isListening) return;

    try {
      this.recognition.start();
    } catch (err) {
      console.error('Could not start recognition:', err);
    }
  }

  stopListening() {
    if (!this.recognition) return;
    if (!this.isListening) return;

    try {
      this.recognition.stop();
    } catch (err) {
      console.error('Could not stop recognition:', err);
    }
  }

  /* ── Text-to-Speech ────────────────────────────────────── */

  /**
   * Speak the given text using the selected Hindi voice.
   * @param {string}   text     Text to speak.
   * @param {Function} callback Called when utterance finishes.
   */
  speak(text, callback) {
    if (!this.synthesis) return;

    // Cancel any ongoing speech
    this.synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    if (this.hindiVoice) {
      utterance.voice = this.hindiVoice;
    }

    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onend = () => {
      if (callback) callback();
    };

    utterance.onerror = (e) => {
      console.error('Speech synthesis error:', e);
      if (callback) callback();
    };

    this.synthesis.speak(utterance);
  }
}
