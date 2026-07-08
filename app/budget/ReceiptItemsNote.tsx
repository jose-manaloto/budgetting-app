import { parseReceiptItemLines } from "@/lib/receipt-ocr";

type ReceiptItemsNoteProps = {
  items: string;
};

export function ReceiptItemsNote({ items }: ReceiptItemsNoteProps) {
  const lines = parseReceiptItemLines(items);

  if (lines.length === 0) {
    return null;
  }

  return (
    <ul className="receipt-items-list">
      {lines.map((line, index) => (
        <li key={`${index}-${line}`}>{line}</li>
      ))}
    </ul>
  );
}
