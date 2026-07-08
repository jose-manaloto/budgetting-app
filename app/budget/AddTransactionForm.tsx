"use client";

import { type FormEvent, useMemo, useRef, useState } from "react";
import { createTransactionAction, updateTransactionAction } from "@/app/actions";
import { DescriptionField } from "@/app/budget/DescriptionField";
import { ReceiptScanner } from "@/app/budget/ReceiptScanner";
import { UserSplitPill } from "@/app/budget/UserSplitPill";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { buildUserToneMap, getUserPillTone } from "@/lib/user-colors";

type SplitUser = {
  id: string;
  username: string;
  defaultPercentage: number;
};

type EditTransactionValues = {
  id: string;
  description: string;
  receiptItems: string | null;
  amount: string;
  transactionDate: string;
  paidByUserId: string;
};

type AddTransactionFormProps = {
  groupId: string;
  users: SplitUser[];
  currentUserId: string;
  defaultDate: string;
  redirectTo: string;
  onCancel?: () => void;
  transaction?: EditTransactionValues;
};

function readSplitTotal(users: SplitUser[], form: HTMLFormElement) {
  let total = 0;
  let hasInvalidValue = false;

  for (const user of users) {
    const field = form.elements.namedItem(`split-${user.id}`);

    if (!(field instanceof HTMLInputElement)) {
      hasInvalidValue = true;
      continue;
    }

    const value = Number(field.value);

    if (!Number.isInteger(value) || value < 0 || value > 100) {
      hasInvalidValue = true;
      continue;
    }

    total += value;
  }

  return { total, hasInvalidValue };
}

export function AddTransactionForm({
  groupId,
  users,
  currentUserId,
  defaultDate,
  redirectTo,
  onCancel,
  transaction
}: AddTransactionFormProps) {
  const isEditing = Boolean(transaction);
  const initialTotal = useMemo(
    () => users.reduce((sum, user) => sum + user.defaultPercentage, 0),
    [users]
  );
  const [splitTotal, setSplitTotal] = useState(initialTotal);
  const [hasInvalidSplit, setHasInvalidSplit] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [receiptItems, setReceiptItems] = useState(transaction?.receiptItems ?? "");
  const amountRef = useRef<HTMLInputElement>(null);
  const userToneById = useMemo(() => buildUserToneMap(users.map((user) => user.id)), [users]);

  function updateSplitTotal(form: HTMLFormElement) {
    const { total, hasInvalidValue } = readSplitTotal(users, form);
    setSplitTotal(total);
    setHasInvalidSplit(hasInvalidValue);
    setClientError(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const { total, hasInvalidValue } = readSplitTotal(users, form);

    if (hasInvalidValue) {
      event.preventDefault();
      setClientError("Split percentages must be whole numbers from 0 to 100.");
      return;
    }

    if (total !== 100) {
      event.preventDefault();
      setClientError(`Split percentages must total 100%. Current total: ${total}%.`);
    }
  }

  const splitsAreValid = !hasInvalidSplit && splitTotal === 100;

  return (
    <form
      action={isEditing ? updateTransactionAction : createTransactionAction}
      onInput={(event) => updateSplitTotal(event.currentTarget)}
      onSubmit={onSubmit}
    >
      <input name="groupId" type="hidden" value={groupId} />
      <input name="redirectTo" type="hidden" value={redirectTo} />
      {transaction ? <input name="transactionId" type="hidden" value={transaction.id} /> : null}
      <DescriptionField defaultValue={transaction?.description} />
      <div className="receipt-items-field">
        <div className="receipt-items-header">
          <span>Receipt items</span>
          <ReceiptScanner
            onAmountDetected={(amount) => {
              if (amountRef.current && !amountRef.current.value) {
                amountRef.current.value = amount;
              }
            }}
            onItemsExtracted={setReceiptItems}
          />
        </div>
        <textarea
          name="receiptItems"
          placeholder="Scan a receipt image or PDF, or paste item lines here"
          rows={4}
          value={receiptItems}
          onChange={(event) => setReceiptItems(event.target.value)}
        />
      </div>
      <label>
        Amount
        <input
          ref={amountRef}
          name="amount"
          inputMode="decimal"
          placeholder="120.50"
          required
          defaultValue={transaction?.amount}
        />
      </label>
      <label>
        Transaction date
        <input
          name="transactionDate"
          type="date"
          defaultValue={transaction?.transactionDate ?? defaultDate}
          required
        />
      </label>
      <label>
        Paid by
        <select name="paidByUserId" required defaultValue={transaction?.paidByUserId ?? currentUserId}>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.username}
            </option>
          ))}
        </select>
      </label>

      <section className="split-grid" aria-labelledby="split-grid-title">
        <div className="split-grid-header">
          <div>
            <h3 className="split-grid-title" id="split-grid-title">
              Splits
            </h3>
            <p className="split-grid-subtitle">Assign whole-number percentages that total 100%.</p>
          </div>
          <span
            className={`split-total-badge ${splitsAreValid ? "split-total-valid" : "split-total-invalid"}`.trim()}
          >
            {splitTotal}%
          </span>
        </div>

        <div className="split-progress" aria-hidden="true">
          <div
            className={`split-progress-bar ${
              splitsAreValid ? "split-progress-valid" : splitTotal > 100 ? "split-progress-invalid" : ""
            }`.trim()}
            style={{ width: `${Math.min(Math.max(splitTotal, 0), 100)}%` }}
          />
        </div>

        <div className="split-grid-table">
          <div className="split-grid-columns">
            <span>Member</span>
            <span>Share</span>
          </div>
          {users.map((user) => (
            <div className="split-row" key={user.id}>
              <UserSplitPill tone={getUserPillTone(user.id, userToneById)}>{user.username}</UserSplitPill>
              <input name="splitUserId" type="hidden" value={user.id} />
              <div className="split-percent-field">
                <input
                  aria-label={`${user.username} percentage`}
                  name={`split-${user.id}`}
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  defaultValue={user.defaultPercentage}
                  required
                />
                <span className="split-percent-suffix">%</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {clientError ? <div className="message message-error">{clientError}</div> : null}
      {!clientError && !splitsAreValid ? (
        <p className="split-hint">Adjust splits until the total reaches 100%.</p>
      ) : null}

      <div className={onCancel ? "modal-actions" : "row-actions"}>
        {onCancel ? (
          <button className="button button-secondary" type="button" onClick={onCancel}>
            <Icon name="cancel" />
            Cancel
          </button>
        ) : (
          <LoadingLink className="button button-secondary" href={`/budget/groups/${groupId}`}>
            <Icon name="cancel" />
            Cancel
          </LoadingLink>
        )}
        <SubmitButton loadingText={isEditing ? "Saving..." : "Adding..."} disabled={!splitsAreValid}>
          <Icon name={isEditing ? "save" : "add"} />
          {isEditing ? "Save changes" : "Add transaction"}
        </SubmitButton>
      </div>
    </form>
  );
}
