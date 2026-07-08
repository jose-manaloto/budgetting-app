"use client";

import { type ChangeEvent, useRef, useState } from "react";
import { extractReceiptItems, extractReceiptTotal } from "@/lib/receipt-ocr";
import { scanReceiptFile } from "@/lib/receipt-scan";
import { Icon } from "@/app/icons";

type ReceiptScannerProps = {
  onAmountDetected?: (amount: string) => void;
  onItemsExtracted: (items: string) => void;
};

export function ReceiptScanner({ onAmountDetected, onItemsExtracted }: ReceiptScannerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    setIsScanning(true);
    setError(null);
    setStatus("Preparing receipt scan...");

    try {
      const text = await scanReceiptFile(file, setStatus);
      const items = extractReceiptItems(text);

      if (!items) {
        throw new Error("Could not find item lines on this receipt. Try a clearer image or PDF.");
      }

      onItemsExtracted(items);

      const total = extractReceiptTotal(text);
      if (total && onAmountDetected) {
        onAmountDetected(total);
      }

      setStatus(items.split("\n").length === 1 ? "Found 1 item line." : `Found ${items.split("\n").length} item lines.`);
    } catch (scanError) {
      const message = scanError instanceof Error ? scanError.message : "Receipt scan failed.";
      setError(message);
      setStatus(null);
    } finally {
      setIsScanning(false);
    }
  }

  return (
    <div className="receipt-scanner">
      <input
        ref={inputRef}
        accept="image/*,application/pdf,.pdf"
        className="receipt-scanner-input"
        type="file"
        onChange={onFileChange}
      />
      <button
        className="button button-secondary button-small receipt-scanner-button"
        disabled={isScanning}
        type="button"
        onClick={() => inputRef.current?.click()}
      >
        <Icon name="scan" />
        {isScanning ? "Scanning..." : "Scan receipt"}
      </button>
      {status ? <p className="receipt-scanner-status muted">{status}</p> : null}
      {error ? <div className="message message-error">{error}</div> : null}
    </div>
  );
}
