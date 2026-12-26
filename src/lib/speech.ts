import { useCallback, useEffect, useRef, useState } from 'react';

export const LANGUAGES = [
  { name: 'English', label: 'English', code: 'en-IN' },
  { name: 'Hindi', label: 'हिन्दी', code: 'hi-IN' },
  { name: 'Kannada', label: 'ಕನ್ನಡ', code: 'kn-IN' },
  { name: 'Malayalam', label: 'മലയാളം', code: 'ml-IN' },
  { name: 'Tamil', label: 'தமிழ்', code: 'ta-IN' },
  { name: 'Telugu', label: 'తెలుగు', code: 'te-IN' },
] as const;

interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
  stop: () => void;
}
type RecognitionClass = new () => Recognition;
const Engine = (): RecognitionClass | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

/** Uses the speech engine built into the browser, so there is no model to host and no key. */
export const useDictation = (code: string, onText: (text: string) => void) => {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState('');
  const active = useRef<Recognition | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const toggle = useCallback(() => {
    if (active.current) return active.current.stop();
    const Class = Engine();
    if (!Class) return;
    const engine = new Class();
    engine.lang = code;
    engine.interimResults = true;
    engine.onresult = (event) => onText(Array.from(event.results, (r) => r[0]?.transcript ?? '').join(''));
    engine.onerror = (event) => setProblem(event.error === 'not-allowed' ? 'Microphone access is blocked. Allow it in the browser, or type.' : event.error === 'no-speech' ? 'Nothing heard. Try again.' : 'Voice input stopped. You can type instead.');
    engine.onend = () => {
      active.current = null;
      setListening(false);
    };
    setProblem('');
    active.current = engine;
    setListening(true);
    engine.start();
  }, [code, onText]);
  return { supported: Engine() !== undefined, listening, problem, toggle };
};

/** Returns false when the device has no voice for the language, instead of reading it in the wrong one. */
export const speak = (text: string, code: string, onChange: (speaking: boolean) => void): boolean => {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').startsWith(code.slice(0, 2)));
  if (!voice) return false;
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice;
  line.lang = voice.lang;
  line.onstart = () => onChange(true);
  line.onend = () => onChange(false);
  line.onerror = () => onChange(false);
  speechSynthesis.speak(line);
  return true;
};
export const hush = (): void => {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
};
