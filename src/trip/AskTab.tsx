import { ArrowClockwise, Copy, Microphone, PaperPlaneRight, PencilSimple, Plus, SpeakerHigh, Stop as StopIcon, X } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { answerFromTrip } from '../../shared/answers';
import { formatDate, sortStops } from '../../shared/time';
import type { DayForecast, Place, Trip } from '../../shared/types';
import { api, RequestError, useHealth } from '../lib/api';
import { loadChat, planFromSentence, saveChat, type Message } from '../lib/chat';
import { applyEdits, describeEdit } from '../lib/edits';
import { calm } from '../lib/motion';
import { hush, LANGUAGES, speak, useDictation } from '../lib/speech';
import { changeTrip } from '../lib/store';
import { toast } from '../lib/toast';
import { Mark } from '../ui/Logo';
import { Orb } from '../ui/Orb';
import { Problem } from '../ui/bits';

const PROMPTS = ['Show the whole plan', 'Will it rain on us?', 'How much is left in the budget?'];
type Language = (typeof LANGUAGES)[number];

const asText = (trip: Trip): string => trip.days.map((d, i) => `Day ${i + 1}, ${formatDate(d.date)}\n${sortStops(d.stops).map((s) => `${s.start} ${s.title}`).join('\n')}`).join('\n\n');

/** The plan inside a reply. It is always the current plan, so an old reply never shows stale times. */
const PlanReply = ({ trip, onPick }: { trip: Trip; onPick?: ((dayIndex: number, stopId: string) => void) | undefined }) => (
  <div className="plan-reply">
    {trip.days.map((d, i) => (
      <section key={d.date} aria-label={`Day ${i + 1}`}>
        <h3>Day {i + 1}<span>{formatDate(d.date)}</span></h3>
        <ul>{sortStops(d.stops).map((s) => <li key={s.id}>{onPick ? <button type="button" onClick={() => onPick(i, s.id)}><span className="mono">{s.start}</span>{s.title}</button> : <><span className="mono">{s.start}</span>{s.title}</>}</li>)}</ul>
        {d.stops.length === 0 && <p className="hint">Nothing planned yet.</p>}
      </section>
    ))}
  </div>
);

export const AskTab = ({ trip, forecast, places, onClose, onPick }: { trip: Trip; forecast: DayForecast[]; places: Place[]; onClose?: () => void; onPick?: (dayIndex: number, stopId: string) => void }) => {
  const health = useHealth();
  const navigate = useNavigate();
  const ai = health.data?.ai ?? false;
  const [messages, setMessages] = useState<Message[]>(() => loadChat(trip));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'' | 'answer' | 'trip'>('');
  const [problem, setProblem] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [language, setLanguage] = useState<Language>(LANGUAGES[0]);
  const next = useRef(messages.reduce((n, m) => Math.max(n, m.id), 0) + 1);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const mic = useDictation(language.code, useCallback((t: string) => setText(t), []));
  useEffect(() => hush, []);
  useEffect(() => { saveChat(trip.id, messages); }, [messages, trip.id]);
  const count = useRef(messages.length);
  useEffect(() => {
    // Follows new messages only. Opening a saved chat starts at its beginning.
    if (messages.length > count.current || busy) log.current?.scrollTo({ top: log.current.scrollHeight, behavior: calm() ? 'auto' : 'smooth' });
    count.current = messages.length;
  }, [messages, busy]);

  const say = (t: string): void => { if (!speak(t, language.code, setSpeaking)) toast(`This device has no ${language.name} voice installed.`); };
  const copy = (m: Message): void => { void navigator.clipboard?.writeText(m.plan ? `${m.text}\n\n${asText(trip)}` : m.text).then(() => toast('Copied'), () => toast('Copying is blocked in this browser.')); };
  const reply = (message: Omit<Message, 'id' | 'role'>): void => setMessages((m) => [...m, { id: next.current++, role: 'assistant', ...message }]);

  const ask = async (question: string, before = messages): Promise<void> => {
    const q = question.trim();
    if (!q || busy) return;
    const history = before.slice(-10).map(({ role, text: t }) => ({ role, text: t.slice(0, 4000) }));
    setMessages([...before, { id: next.current++, role: 'user', text: q }]);
    setText('');
    setProblem('');
    try {
      setBusy('trip');
      const made = await planFromSentence(q);
      if (made && 'trip' in made) return void navigate(`/trip/${made.trip.id}/ask`, { viewTransition: true });
      if (made && !ai) return reply({ text: `I could not find a town called ${made.missing}. Check the spelling, or name a larger place nearby.` });
      if (/\b(whole|full|entire) plan\b|\bitinerary\b|\ball days\b/i.test(q) && !/\b(change|make|add|remove|move)\b/i.test(q)) return reply({ text: `This is your plan for ${trip.destination.name}.`, plan: true });
      if (!ai) return reply({ text: answerFromTrip(trip, forecast, q) });
      setBusy('answer');
      const { reply: answer, edits } = await api.assistant({ trip, message: q, language: language.name, history });
      reply({ text: answer, ...(edits.length ? { edits } : {}) });
    } catch (error) {
      setProblem(error instanceof RequestError ? error.message : 'No answer. Try again.');
      setText(q);
      setMessages(before);
    } finally {
      setBusy('');
    }
  };
  const settle = (id: number, done: 'applied' | 'dismissed'): void => setMessages((m) => m.map((x) => (x.id === id ? { ...x, done } : x)));
  /** Asks the question above this reply again, from the same point in the chat. */
  const again = (id: number): void => {
    const at = messages.findIndex((m) => m.id === id);
    const question = messages.slice(0, at).findLastIndex((m) => m.role === 'user');
    if (question >= 0) void ask(messages[question]?.text ?? '', messages.slice(0, question));
  };
  return (
    <div className="ask-tab">
      <header>
        <Orb state={mic.listening ? 'listening' : busy ? 'thinking' : speaking ? 'speaking' : 'idle'} />
        <h2>Ask SAFAR</h2>
        {messages.length > 0 && <button type="button" className="icon" aria-label="Start a new chat" title="New chat" onClick={() => { setMessages([]); setProblem(''); field.current?.focus(); }}><Plus /></button>}
        {onClose && <button type="button" className="icon" aria-label="Close the assistant" onClick={onClose}><X /></button>}
      </header>
      <div ref={log} className="chat" role="log" aria-live="polite" tabIndex={0} aria-label="Chat">
        {messages.length === 0 && <div className="chat-start"><p>Ask about your {trip.destination.name} trip, tell me what to change, or describe a new one.</p><button type="button" className="chip" onClick={() => { setText('Plan 3 days in Hampi for 4 people under \u20b915,000'); field.current?.focus(); }}>Plan 3 days in Hampi for 4 people</button></div>}
        {messages.map((m) => (
          <article key={m.id} className={`message ${m.role}`} aria-label={m.role === 'user' ? 'You' : 'SAFAR'}>
            <header>{m.role === 'assistant' && <span className="face"><Mark size={18} /></span>}<b>{m.role === 'user' ? 'You' : 'SAFAR'}</b></header>
            <div className="bubble">
              <p lang={m.role === 'assistant' && ai ? language.code : undefined}>{m.text}</p>
              {m.plan && <PlanReply trip={trip} onPick={onPick} />}
              {m.edits && <div className="edits"><ul>{m.edits.map((e, i) => <li key={i}>{describeEdit(trip, e, places)}</li>)}</ul>{m.done ? <p className="hint">{m.done === 'applied' ? 'Changes made.' : 'Left as it was.'}</p> : <p className="actions"><button type="button" className="button small" onClick={() => { const list = m.edits ?? []; changeTrip(trip.id, (t) => applyEdits(t, list, places), 'Changes made'); settle(m.id, 'applied'); }}>Make changes</button><button type="button" className="button small quiet" onClick={() => settle(m.id, 'dismissed')}>Leave it</button></p>}</div>}
            </div>
            <div className="message-tools">
              {m.role === 'user' && <button type="button" className="icon" aria-label="Edit this question" title="Edit" onClick={() => { setText(m.text); field.current?.focus(); }}><PencilSimple /></button>}
              {m.role === 'assistant' && <><button type="button" className="icon" aria-label="Copy" title="Copy" onClick={() => copy(m)}><Copy /></button><button type="button" className="icon" aria-label="Ask again" title="Ask again" disabled={Boolean(busy)} onClick={() => again(m.id)}><ArrowClockwise /></button><button type="button" className="icon" aria-label="Read aloud" title="Read aloud" onClick={() => say(m.text)}><SpeakerHigh /></button></>}
            </div>
          </article>
        ))}
        {busy && <p className="typing" role="status"><span className="face"><Mark size={18} /></span><i /><i /><i /><span>{busy === 'trip' ? 'Looking at the map' : 'Thinking'}</span></p>}
      </div>
      <div className="prompts" role="group" aria-label="Suggestions">{PROMPTS.map((p) => <button key={p} type="button" className="chip" disabled={Boolean(busy)} onClick={() => void ask(p)}>{p}</button>)}</div>
      {(problem || mic.problem) && <Problem>{problem || mic.problem}</Problem>}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
        <label className="sr" htmlFor="question">Your question</label>
        <textarea ref={field} id="question" rows={2} maxLength={1000} placeholder={mic.listening ? 'Listening' : 'Ask, change the plan, or describe a new trip'} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(text); } }} />
        <div className="composer-tools">
          {mic.supported && <button type="button" className="icon" aria-pressed={mic.listening} aria-label={mic.listening ? 'Stop listening' : 'Speak your question'} onClick={mic.toggle}>{mic.listening ? <StopIcon /> : <Microphone />}</button>}
          {(ai || mic.supported) && <label><span className="sr">Language</span><select value={language.code} onChange={(e) => setLanguage(LANGUAGES.find((l) => l.code === e.target.value) ?? LANGUAGES[0])}>{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label>}
          <button type="submit" className="button" disabled={!text.trim() || Boolean(busy)} aria-label="Send"><PaperPlaneRight aria-hidden="true" weight="fill" /></button>
        </div>
      </form>
      <p className="hint">{ai ? 'Your trip and question are sent to Google Gemini. ' : health.data ? `The AI assistant is off because ${health.data.aiState === 'key_refused' ? 'Google refused the Gemini key on this server' : 'this server has no Gemini key'}. New trips still work, and questions are answered from the trip, in English. ` : ''}{mic.supported && 'Voice uses your browser, which may send audio to its maker.'}</p>
    </div>
  );
};
