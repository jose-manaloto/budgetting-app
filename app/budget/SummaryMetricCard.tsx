import { SettleUpContent } from "@/app/budget/SettleUpContent";
import type { DebtSettlement } from "@/lib/settle-debts";

type SummaryMetricCardProps = {
  archivedAt?: Date | null;
  leftLabel: string;
  leftValue: string;
  rightLabel: string;
  rightValue: string;
  className?: string;
  groupId?: string;
  settlements?: DebtSettlement[];
  userToneById?: Map<string, number>;
};

export function SummaryMetricCard({
  archivedAt = null,
  leftLabel,
  leftValue,
  rightLabel,
  rightValue,
  className = "",
  groupId,
  settlements,
  userToneById
}: SummaryMetricCardProps) {
  const showSettlements = groupId && settlements && userToneById;

  return (
    <article className={`summary-metric-card ${className}`.trim()}>
      <div className="summary-metric-card__metrics">
        <div className="summary-metric-card__metric">
          <span className="summary-metric-card__label">{leftLabel}</span>
          <strong className="summary-metric-card__value">{leftValue}</strong>
        </div>
        <div aria-hidden="true" className="summary-metric-card__divider" />
        <div className="summary-metric-card__metric">
          <span className="summary-metric-card__label">{rightLabel}</span>
          <strong className="summary-metric-card__value summary-metric-card__value--owing">{rightValue}</strong>
        </div>
      </div>
      {showSettlements ? (
        <div className="summary-metric-card__settlements">
          <p className="summary-metric-card__settlements-label">Settle up</p>
          <SettleUpContent
            archivedAt={archivedAt}
            emptyMessage="Everyone is settled."
            groupId={groupId}
            settlements={settlements}
            userToneById={userToneById}
          />
        </div>
      ) : null}
    </article>
  );
}
