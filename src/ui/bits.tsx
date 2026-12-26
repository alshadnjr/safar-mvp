import { Bank, Bed, DotsThreeCircle, ForkKnife, ShoppingBag, X, type Icon } from '@phosphor-icons/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { dismissToast, holdToast, releaseToast, useToast } from '../lib/toast';
import type { Kind, Setting } from '../../shared/types';

export const KIND_ICON: Record<Kind, Icon> = { sight: Bank, food: ForkKnife, shop: ShoppingBag, stay: Bed, other: DotsThreeCircle };
export const KIND_NAME: Record<Kind, string> = { sight: 'Sights', food: 'Food', shop: 'Shopping', stay: 'Stays', other: 'Other' };
export const SETTING_NAME: Record<Setting, string> = { outdoor: 'Outdoors', indoor: 'Indoors', mixed: 'Partly covered' };

export const Dialog = ({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  return (
    <dialog ref={ref} className={wide ? 'dialog wide' : 'dialog'} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">
        <header><h2>{title}</h2><button type="button" className="icon" onClick={onClose} aria-label="Close"><X /></button></header>
        {children}
      </div>
    </dialog>
  );
};

export const ToastHost = () => {
  const toast = useToast();
  return (
    <div role="status" aria-live="polite" className="toast-host">
      {toast && (
        <div className="toast" key={toast.id} onMouseEnter={holdToast} onMouseLeave={releaseToast} onFocus={holdToast} onBlur={releaseToast}>
          <span>{toast.text}</span>
          {toast.action && <button type="button" onClick={() => { const run = toast.action?.run; dismissToast(); run?.(); }}>{toast.action.label}</button>}
        </div>
      )}
    </div>
  );
};

export const Problem = ({ children, retry }: { children: ReactNode; retry?: () => void }) => (
  <p className="problem" role="alert"><span>{children}</span>{retry && <button type="button" className="link" onClick={retry}>Try again</button>}</p>
);

export const Segmented = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) => (
  <fieldset className="segmented">
    <legend className="sr">{label}</legend>
    {options.map((o) => (
      <label key={o.value}><input type="radio" name={label} checked={value === o.value} onChange={() => onChange(o.value)} /><span>{o.label}</span></label>
    ))}
  </fieldset>
);

export const Stepper = ({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) => (
  <div className="stepper" role="group" aria-label={label}>
    <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}>&minus;</button>
    <output aria-live="polite">{value}</output>
    <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}>+</button>
  </div>
);
