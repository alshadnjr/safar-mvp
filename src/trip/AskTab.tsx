import { Microphone, PaperPlaneRight, SpeakerHigh, Stop as StopIcon } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { answerFromTrip } from '../../shared/answers';
import type { DayForecast, Edit, Place, Trip } from '../../shared/types';
import { api, RequestError, useHealth } from '../lib/api';
import { applyEdits, describeEdit } from '../lib/edits';
import { hush, LANGUAGES, speak, useDictation } from '../lib/speech';
import { changeTrip } from '../lib/store';
import { toast } from '../lib/toast';
import { Problem } from '../ui/bits';

interface Message { id: number; role: 'user' | 'assistant'; text: string; edits?: Edit[]; done?: 'applied' | 'dismissed' }
const PROMPTS = ['What is the plan for day 1?', 'Will it rain on us?', 'How much is left in the budget?'];
type Language = (typeof LANGUAGES)[number];

export const AskTab = ({ trip, forecast, places }: { trip: Trip; forecast: DayForecast[]; places: Place[] }) => {
  const health = useHealth();
  const ai = health.data?.ai ?? false;
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [language, setLanguage] = useState<Language>(LANGUAGES[0]);
  const next = useRef(1);
  const end = useRef<HTMLDivElement>(null);
  const mic = useDictation(language.code, useCallback((t: string) => setText(t), []));
  useEffect(() => hush, []);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [messages]);

  const say = (t: string): void => { if (!speak(t, language.code)) toast(`This device has no ${language.name} voice installed.`); };
  const ask = async (question: string): Promise<void> => {
    const q = question.trim();
    if (!q || busy) return;
    const history = messages.slice(-10).map(({ role, text: t }) => ({ role, text: t }));
    setMessages((m) => [...m, { id: next.current++, role: 'user', text: q }]);
    setText('');
    setProblem('');
    if (!ai) return setMessages((m) => [...m, { id: next.current++, role: 'assistant', text: answerFromTrip(trip, forecast, q) }]);
    setBusy(true);
    try {
      const { reply, edits } = await api.assistant({ trip, message: q, language: language.name, history });
      setMessages((m) => [...m, { id: next.current++, role: 'assistant', text: reply, ...(edits.length ? { edits } : {}) }]);
    } catch (error) {
      setProblem(error instanceof RequestError ? error.message : 'No answer. Try again.');
      setText(q);
      setMessages((m) => m.slice(0, -1));
    } finally {
      setBusy(false);
    }
  };
  const settle = (id: number, done: 'applied' | 'dismissed'): void => setMessages((m) => m.map((x) => (x.id === id ? { ...x, done } : x)));
  return (
    <div className="ask-tab">
      <header><h2>Ask about this trip</h2>{ai && <label>Language<select value={language.code} onChange={(e) => setLanguage(LANGUAGES.find((l) => l.code === e.target.value) ?? LANGUAGES[0])}>{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label>}</header>
      {health.data && !ai && <p className="hint">The AI assistant is off because this server has no Gemini key. Questions about the plan, rain and budget are answered from the trip itself, in English.</p>}
      <div className="chat" role="log" aria-live="polite">
        {messages.length === 0 && <div className="prompts">{PROMPTS.map((p) => <button key={p} type="button" className="chip" onClick={() => void ask(p)}>{p}</button>)}</div>}
        {messages.map((m) => (
          <div key={m.id} className={`message ${m.role}`}>
            <p lang={m.role === 'assistant' ? language.code : undefined}><span className="sr">{m.role === 'user' ? 'You: ' : 'SAFAR: '}</span>{m.text}</p>
            {m.role === 'assistant' && <button type="button" className="icon" aria-label="Read aloud" onClick={() => say(m.text)}><SpeakerHigh /></button>}
            {m.edits && <div className="edits"><ul>{m.edits.map((e, i) => <li key={i}>{describeEdit(trip, e, places)}</li>)}</ul>{m.done ? <p className="hint">{m.done === 'applied' ? 'Changes made.' : 'Left as it was.'}</p> : <p className="actions"><button type="button" className="button small" onClick={() => { const list = m.edits ?? []; changeTrip(trip.id, (t) => applyEdits(t, list, places), 'Changes made'); settle(m.id, 'applied'); }}>Make changes</button><button type="button" className="button small quiet" onClick={() => settle(m.id, 'dismissed')}>Leave it</button></p>}</div>}
          </div>
        ))}
        {busy && <p className="hint" role="status">Thinking</p>}
        <div ref={end} />
      </div>
      {(problem || mic.problem) && <Problem>{problem || mic.problem}</Problem>}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
        <label className="sr" htmlFor="question">Your question</label>
        <input id="question" autoComplete="off" maxLength={1000} placeholder={mic.listening ? 'Listening' : 'Ask or tell SAFAR what to change'} value={text} onChange={(e) => setText(e.target.value)} />
        {mic.supported && <button type="button" className="icon" aria-pressed={mic.listening} aria-label={mic.listening ? 'Stop listening' : 'Speak your question'} onClick={mic.toggle}>{mic.listening ? <StopIcon /> : <Microphone />}</button>}
        <button type="submit" className="button" disabled={!text.trim() || busy} aria-label="Send"><PaperPlaneRight aria-hidden="true" /></button>
      </form>
      <p className="hint">{ai && 'Your trip and question are sent to Google Gemini. '}{mic.supported && 'Voice input uses your browser, which may send audio to its maker.'}</p>
    </div>
  );
};
