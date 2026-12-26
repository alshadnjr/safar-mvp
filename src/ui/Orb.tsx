export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking';
/** The assistant's presence. Its shape says what is happening; the button beside it says it in words. */
export const Orb = ({ state }: { state: OrbState }) => <span className={`orb ${state}`} aria-hidden="true"><i /><i /><i /></span>;
