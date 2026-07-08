import { TransactionSplitRow } from "@/app/budget/TransactionSplitRow";
import { getUserPillTone } from "@/lib/user-colors";

type SplitDirectorySplit = {
  id: string;
  isPaid: boolean;
  percentage: number;
  user: {
    id: string;
    username: string;
  };
};

type TransactionSplitDirectoryProps = {
  amountCents: number;
  groupId: string;
  splits: SplitDirectorySplit[];
  userToneById: Map<string, number>;
};

export function TransactionSplitDirectory({
  amountCents,
  groupId,
  splits,
  userToneById
}: TransactionSplitDirectoryProps) {
  return (
    <div className="split-directory">
      <p className="split-directory-root">
        Splits<span className="split-directory-root-slash">/</span>
      </p>
      <ul className="split-directory-list">
        {splits.map((split, index) => (
          <li className="split-directory-entry" key={split.id}>
            <TransactionSplitRow
              branch={index === splits.length - 1 ? "last" : "mid"}
              groupId={groupId}
              isPaid={split.isPaid}
              percentage={split.percentage}
              shareCents={Math.round((amountCents * split.percentage) / 100)}
              splitId={split.id}
              tone={getUserPillTone(split.user.id, userToneById)}
              username={split.user.username}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
