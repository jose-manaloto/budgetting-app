const RECEIPT_END_MARKERS =
  /^(total|sub\s*total|subtotal|gst|tax|vat|amount\s*due|balance\s*due|change|rounding|eftpos|visa|mastercard|cash|debit|credit|thank\s*you|qty|gratuity|tip)/i;
const PRICE_ONLY_LINE = /^[\s$€£NZD]*[\d.,]+\s*$/i;
const HEADER_SKIP =
  /^(welcome|receipt|invoice|tax\s*invoice|abn|phone|tel|www\.|http|date|time|store|branch|operator|server|table|order)/i;
const PRICED_SEGMENT =
  /(.+?)\s+[$€£NZD]*\s*(\d{1,4}[.,]\d{2})(?=\s+.+?\s+[$€£NZD]*\s*\d{1,4}[.,]\d{2}|\s*$)/gi;
const TRAILING_PRICE = /^(.+?)\s+[$€£NZD]*\s*(\d{1,4}[.,]\d{2})$/i;

function normalizeLine(line: string) {
  return line.replace(/\s+/g, " ").trim();
}

function stripTrailingPrice(line: string) {
  return line.replace(/\s{2,}[$€£]?\s*[\d.,]+\s*$/, "").trim();
}

function formatPrice(price: string) {
  const normalized = price.replace(/,/g, ".");
  const value = Number(normalized);

  if (Number.isNaN(value)) {
    return price;
  }

  return value.toFixed(2);
}

function cleanItemName(name: string) {
  return name
    .replace(/\s*[@x×]\s*/gi, " × ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatItemLine(name: string, price?: string | null) {
  const cleanedName = cleanItemName(name);

  if (!cleanedName) {
    return "";
  }

  if (!price) {
    return cleanedName;
  }

  return `${cleanedName} · $${formatPrice(price)}`;
}

function extractPricedSegments(line: string) {
  const segments: Array<{ name: string; price?: string }> = [];
  const matches = [...line.matchAll(PRICED_SEGMENT)];

  if (matches.length > 0) {
    for (const match of matches) {
      segments.push({
        name: match[1],
        price: match[2]
      });
    }

    return segments;
  }

  const trailingMatch = line.match(TRAILING_PRICE);
  if (trailingMatch) {
    return [{ name: trailingMatch[1], price: trailingMatch[2] }];
  }

  const stripped = stripTrailingPrice(line);
  if (stripped) {
    return [{ name: stripped }];
  }

  return [];
}

export function formatReceiptItems(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter(Boolean);

  const formatted: string[] = [];

  for (const line of lines) {
    const segments = extractPricedSegments(line);

    for (const segment of segments) {
      const formattedLine = formatItemLine(segment.name, segment.price);

      if (formattedLine.length >= 2) {
        formatted.push(formattedLine);
      }
    }
  }

  return formatted.join("\n");
}

export function parseReceiptItemLines(text: string) {
  return formatReceiptItems(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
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

    const segments = extractPricedSegments(line);

    for (const segment of segments) {
      const itemLine = formatItemLine(segment.name, segment.price);

      if (itemLine.length >= 2) {
        items.push(itemLine);
      }
    }
  }

  return formatReceiptItems(items.join("\n"));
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
