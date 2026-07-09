type SummaryMetricCardProps = {
  leftLabel: string;
  leftValue: string;
  rightLabel: string;
  rightValue: string;
  className?: string;
};

export function SummaryMetricCard({
  leftLabel,
  leftValue,
  rightLabel,
  rightValue,
  className = ""
}: SummaryMetricCardProps) {
  return (
    <article className={`summary-metric-card ${className}`.trim()}>
      <div className="summary-metric-card__metric">
        <span className="summary-metric-card__label">{leftLabel}</span>
        <strong className="summary-metric-card__value">{leftValue}</strong>
      </div>
      <div aria-hidden="true" className="summary-metric-card__divider" />
      <div className="summary-metric-card__metric">
        <span className="summary-metric-card__label">{rightLabel}</span>
        <strong className="summary-metric-card__value summary-metric-card__value--owing">{rightValue}</strong>
      </div>
    </article>
  );
}
