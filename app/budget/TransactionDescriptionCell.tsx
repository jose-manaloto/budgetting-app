"use client";

import { useState } from "react";
import { ReceiptItemsNote } from "@/app/budget/ReceiptItemsNote";
import { parseReceiptItemLines } from "@/lib/receipt-ocr";

type TransactionDescriptionCellProps = {
  createdBy: string;
  description: string;
  receiptItems: string | null;
};

export function TransactionDescriptionCell({
  createdBy,
  description,
  receiptItems
}: TransactionDescriptionCellProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const noteLines = receiptItems ? parseReceiptItemLines(receiptItems) : [];
  const hasNotes = noteLines.length > 0;
  const isLongDescription = description.length > 72;
  const isCollapsible = hasNotes || isLongDescription;

  return (
    <div className="transaction-description-cell">
      <strong
        className={`transaction-description-title ${!isExpanded && isLongDescription ? "is-clamped" : ""}`.trim()}
      >
        {description}
      </strong>
      {hasNotes && isExpanded ? <ReceiptItemsNote items={receiptItems!} /> : null}
      {isCollapsible ? (
        <button className="transaction-description-toggle" type="button" onClick={() => setIsExpanded((value) => !value)}>
          {isExpanded
            ? "Hide details"
            : hasNotes
              ? `Show ${noteLines.length} receipt item${noteLines.length === 1 ? "" : "s"}`
              : "Show full description"}
        </button>
      ) : null}
      <span className="muted">Created by {createdBy}</span>
    </div>
  );
}
