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
    <article className={`summary-metric-card hero-card ${className}`.trim()}>
      <div className="summary-metric-card__metric">
        <span>{leftLabel}</span>
        <strong>{leftValue}</strong>
      </div>
      <div className="summary-metric-card__metric">
        <span>{rightLabel}</span>
        <strong>{rightValue}</strong>
      </div>
    </article>
  );
}
