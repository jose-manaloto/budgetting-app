type NudgetLogoProps = {
  showWordmark?: boolean;
  className?: string;
};

export function NudgetLogo({ showWordmark = true, className = "" }: NudgetLogoProps) {
  return (
    <span className={`nudget-brand ${className}`.trim()}>
      <svg className="nudget-mark" aria-hidden="true" viewBox="0 0 32 32">
        <rect className="nudget-mark-bg" x="2" y="2" width="28" height="28" rx="8" />
        <path className="nudget-mark-letter" d="M10 9v14M10 9l12 14M22 9v14" />
      </svg>
      {showWordmark ? <span className="nudget-wordmark">Nudget</span> : null}
    </span>
  );
}
