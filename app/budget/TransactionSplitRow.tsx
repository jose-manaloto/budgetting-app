import { TogglePaidForm } from "@/app/budget/TogglePaidForm";
import { formatCurrency } from "@/lib/currency";

type TransactionSplitRowProps = {
  branch: "mid" | "last";
  groupId: string;
  isPaid: boolean;
  percentage: number;
  shareCents: number;
  splitId: string;
  tone: number;
  username: string;
};

export function TransactionSplitRow({
  branch,
  groupId,
  isPaid,
  percentage,
  shareCents,
  splitId,
  tone,
  username
}: TransactionSplitRowProps) {
  return (
    <div className="transaction-split-row">
      <p className="transaction-split-label">
        <span aria-hidden="true" className="split-directory-branch">
          {branch === "last" ? "└─" : "├─"}
        </span>
        <span className="transaction-split-user" data-tone={tone}>
          {username}
        </span>{" "}
        <span className="transaction-split-verb">{isPaid ? "paid" : "owes"}</span>{" "}
        <span className="transaction-split-amount">
          {formatCurrency(shareCents)}{" "}
          <span className="transaction-split-percent">({percentage}%)</span>
        </span>
      </p>
      <TogglePaidForm compact groupId={groupId} isPaid={isPaid} splitId={splitId} />
    </div>
  );
}
