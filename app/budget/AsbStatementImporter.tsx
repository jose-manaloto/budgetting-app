"use client";

import { useState, type ChangeEvent } from "react";
import { importAsbStatementAction } from "@/app/actions";
import { FormModal } from "@/app/budget/FormModal";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";
import { readAsbCsv, type AsbCharge } from "@/lib/asb-csv";

type SplitUser = {
  id: string;
  username: string;
};

type AsbStatementImporterProps = {
  currentUserId: string;
  groupId: string;
  groupName: string;
  users: SplitUser[];
};

const currencyFormatter = new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD" });

function formatStatementDate(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function AsbStatementImporter({ currentUserId, groupId, groupName, users }: AsbStatementImporterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [charges, setCharges] = useState<AsbCharge[]>([]);
  const [fileName, setFileName] = useState("");
  const [payerId, setPayerId] = useState(users.find((user) => user.id === currentUserId)?.id ?? users[0]?.id ?? "");
  const [isReading, setIsReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setCharges([]);
      setFileName("");
      setError("This CSV is over 25 MB. Export a shorter date range from ASB.");
      return;
    }

    setIsReading(true);
    setError(null);
    setCharges([]);
    setFileName("");
    try {
      const parsedCharges = await readAsbCsv(file);
      if (parsedCharges.length > 2000) {
        throw new Error("Import 2,000 charges or fewer at a time. Export a shorter date range from ASB.");
      }
      setCharges(parsedCharges);
      setFileName(file.name);
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : "Could not read this ASB CSV.");
    } finally {
      setIsReading(false);
    }
  }

  const percentages = users.map((_, index) => Math.floor(100 / users.length) + (index < 100 % users.length ? 1 : 0));

  return (
    <>
      <button
        className="button button-secondary button-small"
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={users.length === 0}
      >
        <Icon name="scan" />
        Import CSV
      </button>
      <FormModal
        description="Choose an ASB transaction or debit card CSV. Debit and purchase rows are imported; credits, refunds, and payments are skipped."
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        size="wide"
        title={`Import ASB charges to ${groupName}`}
      >
        <div className="asb-import-content">
          <label className="asb-file-picker">
            <input accept=".csv,text/csv" className="asb-file-picker__input" type="file" onChange={onFileChange} />
            <span aria-hidden="true" className="asb-file-picker__icon">
              <Icon name="upload" />
            </span>
            <span className="asb-file-picker__copy">
              <strong>Choose an ASB CSV</strong>
              <span>CSV exports up to 25 MB</span>
            </span>
            <span aria-hidden="true" className="asb-file-picker__cta">Browse files</span>
          </label>
          {fileName ? <p className="asb-file-selected"><span>Selected:</span><strong>{fileName}</strong></p> : null}
          <p className="muted asb-import-privacy">The CSV is read in your browser. Only the listed charge details are sent to this budget.</p>
          {isReading ? <p className="muted">Reading CSV…</p> : null}
          {error ? <div className="message message-error">{error}</div> : null}
          {charges.length > 0 ? (
            <>
              <div className="message">
                Found {charges.length} debit {charges.length === 1 ? "transaction" : "transactions"} in {fileName}.
                Exact matches already in this group will be skipped.
              </div>
              <div className="asb-import-preview">
                <table className="table">
                  <thead>
                    <tr><th>Date</th><th>Description</th><th>Amount</th></tr>
                  </thead>
                  <tbody>
                    {charges.slice(0, 10).map((charge, index) => (
                      <tr key={`${charge.date}-${charge.amountCents}-${index}`}>
                        <td>{formatStatementDate(charge.date)}</td>
                        <td>{charge.description}</td>
                        <td>{currencyFormatter.format(charge.amountCents / 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {charges.length > 10 ? <p className="muted">Showing the first 10. All {charges.length} charges will be imported.</p> : null}
              </div>
              <form action={importAsbStatementAction} className="asb-import-form">
                <input name="groupId" type="hidden" value={groupId} />
                <input name="charges" type="hidden" value={JSON.stringify(charges)} />
                {users.map((user, index) => (
                  <span key={user.id}>
                    <input name="splitUserId" type="hidden" value={user.id} />
                    <input name={`split-${user.id}`} type="hidden" value={percentages[index]} />
                  </span>
                ))}
                <label>
                  Paid by
                  <select name="paidByUserId" value={payerId} onChange={(event) => setPayerId(event.target.value)} required>
                    {users.map((user) => <option key={user.id} value={user.id}>{user.username}</option>)}
                  </select>
                </label>
                <p className="muted">Each charge will be split evenly across the group: {users.map((user, index) => `${user.username} ${percentages[index]}%`).join(" · ")}.</p>
                <div className="row-actions">
                  <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
                    Cancel
                  </button>
                  <SubmitButton loadingText="Importing…">
                    <Icon name="add" />
                    Import {charges.length} {charges.length === 1 ? "charge" : "charges"}
                  </SubmitButton>
                </div>
              </form>
            </>
          ) : null}
        </div>
      </FormModal>
    </>
  );
}
