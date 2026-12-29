import { useCallback, useEffect, useState } from 'react';

export interface VoiceSettings {
  rate: number;
  voiceURI: string;
  autoRead: boolean;
}

const STORAGE_KEY = 'fl_cbt_voice_settings';

export function useVoiceAssistant() {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [settings, setSettings] = useState<VoiceSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<VoiceSettings>;
        return {
          rate: typeof parsed.rate === 'number' ? Math.min(1.6, Math.max(0.7, parsed.rate)) : 1.0,
          voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '',
          autoRead: Boolean(parsed.autoRead),
        };
      }
    } catch {
      // Ignore storage read failure
    }
    return { rate: 1.0, voiceURI: '', autoRead: false };
  });

  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      const englishVoices = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
      setVoices(englishVoices.length > 0 ? englishVoices : all);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [isSupported]);

  const updateSettings = useCallback((patch: Partial<VoiceSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write failure
      }
      return next;
    });
  }, []);

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setActiveId(null);
  }, [isSupported]);

  const speak = useCallback(
    (text: string, id = 'default') => {
      if (!isSupported || !text.trim()) return;
      if (isSpeaking && activeId === id) {
        stop();
        return;
      }
      window.speechSynthesis.cancel();
      const cleanText = text
        .replace(/_{2,}/g, ' blank ')
        .replace(/₦/g, 'Naira ')
        .replace(/→/g, ' gives ')
        .replace(/∩/g, ' intersection ');

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = settings.rate;
      utterance.lang = 'en-NG';
      if (settings.voiceURI) {
        const chosen = voices.find((v) => v.voiceURI === settings.voiceURI);
        if (chosen) utterance.voice = chosen;
      }
      utterance.onstart = () => {
        setIsSpeaking(true);
        setActiveId(id);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setActiveId(null);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setActiveId(null);
      };
      window.speechSynthesis.speak(utterance);
    },
    [activeId, isSpeaking, isSupported, settings.rate, settings.voiceURI, stop, voices]
  );

  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  return {
    isSupported,
    isSpeaking,
    activeId,
    voices,
    settings,
    updateSettings,
    speak,
    stop,
  };
}
