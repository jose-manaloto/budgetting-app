"use client";

import { type FormEvent, useMemo, useRef, useState } from "react";
import { createTransactionAction } from "@/app/actions";
import { ReceiptScanner } from "@/app/budget/ReceiptScanner";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";

type SplitUser = {
  id: string;
  username: string;
  defaultPercentage: number;
};

type AddTransactionFormProps = {
  groupId: string;
  users: SplitUser[];
  currentUserId: string;
  defaultDate: string;
  redirectTo: string;
  onCancel?: () => void;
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
  onCancel
}: AddTransactionFormProps) {
  const initialTotal = useMemo(
    () => users.reduce((sum, user) => sum + user.defaultPercentage, 0),
    [users]
  );
  const [splitTotal, setSplitTotal] = useState(initialTotal);
  const [hasInvalidSplit, setHasInvalidSplit] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [receiptItems, setReceiptItems] = useState("");
  const amountRef = useRef<HTMLInputElement>(null);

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
    <form action={createTransactionAction} onInput={(event) => updateSplitTotal(event.currentTarget)} onSubmit={onSubmit}>
      <input name="groupId" type="hidden" value={groupId} />
      <input name="redirectTo" type="hidden" value={redirectTo} />
      <label>
        Description
        <input name="description" placeholder="Rent, power, groceries" required />
      </label>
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
          placeholder="Scan a receipt or paste item lines here"
          rows={4}
          value={receiptItems}
          onChange={(event) => setReceiptItems(event.target.value)}
        />
      </div>
      <label>
        Amount
        <input ref={amountRef} name="amount" inputMode="decimal" placeholder="120.50" required />
      </label>
      <label>
        Transaction date
        <input name="transactionDate" type="date" defaultValue={defaultDate} required />
      </label>
      <label>
        Paid by
        <select name="paidByUserId" required defaultValue={currentUserId}>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.username}
            </option>
          ))}
        </select>
      </label>

      <div className="split-grid">
        <div className="split-grid-header">
          <strong>Splits</strong>
          <span className={`split-total ${splitsAreValid ? "split-total-valid" : "split-total-invalid"}`}>
            Total: {splitTotal}%
          </span>
        </div>
        {users.map((user) => (
          <div className="split-row" key={user.id}>
            <span>{user.username}</span>
            <input name="splitUserId" type="hidden" value={user.id} />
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
          </div>
        ))}
      </div>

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
        <SubmitButton loadingText="Adding..." disabled={!splitsAreValid}>
          <Icon name="add" />
          Add transaction
        </SubmitButton>
      </div>
    </form>
  );
}
