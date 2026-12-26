export const Mark = ({ size = 28 }: { size?: number }) => (
  <svg width={(size * 345) / 256} height={size} viewBox="0 0 345 256" aria-hidden="true" className="mark">
    <path fillRule="evenodd" d="M128 0a85 85 0 0 0-85 85c0 24 8 43 20 62l69 109 70-109c8-14 11-33 11-62A85 85 0 0 0 128 0Zm2 37a46 46 0 0 1 42 28c-18 8-40 32-51 45-2 4-3 8-3 17A46 46 0 0 1 130 37Z" />
    <path d="M6 192l28-38 18 5 10-12M54 192l26-23M214 82l22 18 34-10 69 102M180 192l54-46 38 24" />
  </svg>
);
export const Logo = () => (
  <span className="logo"><Mark /><span>SAFAR</span></span>
);
