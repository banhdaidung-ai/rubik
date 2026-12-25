// Vietnamese Text-to-Speech helper using Web Speech API

class VoiceCoach {
  public enabled = false;

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public speak(text: string, interrupt = true): void {
    if (!this.enabled || !this.isSupported()) return;
    try {
      const synth = window.speechSynthesis;
      if (interrupt) {
        synth.cancel();
      }
      // Strip decorative emojis so TTS reads clean Vietnamese
      const cleaned = text
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleaned) return;

      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.lang = 'vi-VN';
      utter.rate = 1.02;
      utter.pitch = 1.08;

      const voices = synth.getVoices();
      const viVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ?? null;
      if (viVoice) {
        utter.voice = viVoice;
      }

      synth.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  public stop(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export const voice = new VoiceCoach();
