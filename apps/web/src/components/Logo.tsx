interface LogoProps {
  /** Sizes the mark, e.g. "h-7 w-7". */
  className?: string;
  /** Render the "DevFolio" wordmark next to the mark. */
  withWordmark?: boolean;
  wordmarkClassName?: string;
}

const D =
  'M11 7H20C28 7 31 12 31 20C31 28 28 33 20 33H11ZM18 13.5V26.5H19.5C22.7 26.5 23.6 24.6 23.6 20C23.6 15.4 22.7 13.5 19.5 13.5Z';

/** A condensed D printed slightly out of register. */
export function LogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="4 3 32 34" className={className} fillRule="evenodd" aria-hidden="true">
      <path d={D} transform="translate(-3.2 1.4)" fill="#00A0DC" />
      <path d={D} transform="translate(3.2 -1.4)" fill="#D1006A" />
      <path d={D} fill="#12161B" />
    </svg>
  );
}

export function Logo({
  className = 'h-7 w-7',
  withWordmark = false,
  wordmarkClassName = 'font-display text-xl font-extrabold text-content',
}: LogoProps) {
  if (!withWordmark) return <LogoMark className={className} />;
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark className={className} />
      <span className={wordmarkClassName}>DevFolio</span>
    </span>
  );
}
