const RECEIPT_END_MARKERS =
  /^(total|sub\s*total|subtotal|gst|tax|vat|amount\s*due|balance\s*due|change|rounding|eftpos|visa|mastercard|cash|debit|credit|thank\s*you|qty|gratuity|tip)/i;
const PRICE_ONLY_LINE = /^[\s$€£NZD]*[\d.,]+\s*$/i;
const HEADER_SKIP =
  /^(welcome|receipt|invoice|tax\s*invoice|abn|phone|tel|www\.|http|date|time|store|branch|operator|server|table|order)/i;

function normalizeLine(line: string) {
  return line.replace(/\s+/g, " ").trim();
}

function stripTrailingPrice(line: string) {
  return line.replace(/\s{2,}[$€£]?\s*[\d.,]+\s*$/, "").trim();
}

export function extractReceiptItems(ocrText: string) {
  const lines = ocrText
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter(Boolean);

  const items: string[] = [];
  let started = false;

  for (const line of lines) {
    if (RECEIPT_END_MARKERS.test(line)) {
      break;
    }

    if (!started) {
      if (HEADER_SKIP.test(line) || line.length < 3) {
        continue;
      }

      started = true;
    }

    if (PRICE_ONLY_LINE.test(line)) {
      continue;
    }

    if (!/[a-zA-Z]/.test(line)) {
      continue;
    }

    const itemLine = stripTrailingPrice(line);
    if (itemLine.length >= 2) {
      items.push(itemLine);
    }
  }

  return items.join("\n");
}

export function extractReceiptTotal(ocrText: string) {
  const lines = ocrText
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter(Boolean);

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    if (!/total/i.test(line)) {
      continue;
    }

    const match = line.match(/[$€£]?\s*([\d.,]+)\s*$/);
    if (match) {
      return match[1].replace(/,/g, "");
    }
  }

  return null;
}
