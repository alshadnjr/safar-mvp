import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTrips } from '../lib/store';
import { toggleTheme } from '../lib/theme';

export const Palette = ({ onClose }: { onClose: () => void }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const trips = useTrips();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  const here = /^\/trip\/([^/]+)/.exec(pathname)?.[1];
  const go = (to: string) => () => { void navigate(to, { viewTransition: true }); };
  const commands = [
    ...(here ? ([['Plan', ''], ['Map', '/map'], ['Weather', '/weather'], ['Budget', '/budget'], ['Ask', '/ask']] as const).map(([name, tab]) => ({ name: `Go to ${name}`, group: 'This trip', run: go(`/trip/${here}${tab}`) })) : []),
    ...trips.map((t) => ({ name: t.destination.name, group: 'Trips', run: go(`/trip/${t.id}`) })),
    { name: 'Plan a trip', group: 'Actions', run: go('/new') },
    { name: 'All trips', group: 'Actions', run: go('/trips') },
    { name: 'Explore places', group: 'Actions', run: go('/explore') },
    { name: 'Switch light or dark theme', group: 'Actions', run: toggleTheme },
  ].filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const choose = (index: number): void => {
    const command = commands[index];
    if (!command) return;
    onClose();
    command.run();
  };
  return (
    <dialog ref={ref} className="palette" aria-label="Command menu" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <input role="combobox" aria-expanded="true" aria-controls="commands" aria-activedescendant={commands[active] ? `command-${active}` : undefined} aria-label="Search commands and trips" placeholder="Go to a trip or action" value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(active + 1, commands.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(active - 1, 0)); }
          if (e.key === 'Enter') choose(active);
        }} />
      <ul id="commands" role="listbox" aria-label="Commands">
        {commands.map((c, i) => <li key={`${c.group}${c.name}${i}`} id={`command-${i}`} role="option" aria-selected={i === active} onMouseMove={() => setActive(i)} onClick={() => choose(i)}><b>{c.name}</b><span>{c.group}</span></li>)}
      </ul>
      {commands.length === 0 && <p className="hint">Nothing matches that.</p>}
    </dialog>
  );
};
