const RECEIPT_END_MARKERS =
  /^(paid\s+with\b|includes\s+gst\b|sub\s*total|subtotal|thank\s*you|change\b|gratuity|tip\b|rounding\b)/i;
const PRICE_ONLY_LINE = /^[\s$€£NZD]*[\d.,]+\s*$/i;
const HEADER_SKIP =
  /^(welcome|below\s+is|thank\s+you\s+for|receipt|invoice|tax\s*invoice|abn|phone|tel|www\.|http|date|time|store|branch|operator|server|table|order|gst\s+number|site:|transaction\s+reference)/i;
const MONEY_AMOUNT = /[$€£]?\s*(\d{1,4}(?:[.,]\d{2,3}))(?:\s*\/\s*[a-z]+)?/i;
const PRICED_SEGMENT =
  /(.+?)\s+[$€£NZD]*\s*(\d{1,4}(?:[.,]\d{2,3})(?:\s*\/\s*[a-z]+)?)(?=\s+.+?\s+[$€£NZD]*\s*\d{1,4}(?:[.,]\d{2,3})|\s*$)/gi;
const TRAILING_PRICE = /^(.+?)\s+[$€£NZD]*\s*(\d{1,4}(?:[.,]\d{2,3})(?:\s*\/\s*[a-z]+)?)$/i;
const TRAILING_UNIT = /^(.+?)\s+(\d+(?:[.,]\d+)?\s*[a-z]{1,4})$/i;

const TOTAL_LINE_CHECKS: Array<{ priority: number; test: (line: string) => boolean }> = [
  { priority: 1, test: (line) => /^(?:grand\s+)?total\b/i.test(line) && !/sub\s*total/i.test(line) },
  { priority: 2, test: (line) => /^paid\s+with\b/i.test(line) },
  { priority: 3, test: (line) => /^amount\s+(?:due|paid)\b/i.test(line) },
  { priority: 4, test: (line) => /^balance\s+due\b/i.test(line) },
  { priority: 5, test: (line) => /\btotal\b/i.test(line) && !/sub\s*total/i.test(line) }
];

function normalizeLine(line: string) {
  return line.replace(/\s+/g, " ").trim();
}

function stripTrailingPrice(line: string) {
  return line.replace(/\s{2,}[$€£]?\s*[\d.,]+(?:\s*\/\s*[a-z]+)?\s*$/i, "").trim();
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

  if (/^\d+(?:[.,]\d+)?\s*\/\s*[a-z]+$/i.test(price)) {
    return `${cleanedName} · $${price.replace(/\s+/g, "")}`;
  }

  if (/^\d+(?:[.,]\d+)?\s*[a-z]{1,4}$/i.test(price)) {
    return `${cleanedName} · ${price.replace(/\s+/g, "")}`;
  }

  return `${cleanedName} · $${formatPrice(price)}`;
}

function lineHasPrice(line: string) {
  return MONEY_AMOUNT.test(line) || TRAILING_UNIT.test(line);
}

function extractTrailingAmount(line: string) {
  const moneyMatch = line.match(/[$€£]?\s*(\d{1,4}(?:[.,]\d{2}))\s*$/);
  return moneyMatch ? moneyMatch[1] : null;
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
    return [{ name: trailingMatch[1], price: trailingMatch[2].replace(/\s+/g, "") }];
  }

  const unitMatch = line.match(TRAILING_UNIT);
  if (unitMatch) {
    return [{ name: unitMatch[1], price: unitMatch[2].replace(/\s+/g, "") }];
  }

  const stripped = stripTrailingPrice(line);
  if (stripped) {
    return [{ name: stripped }];
  }

  return [];
}

function shouldStartItems(line: string) {
  if (HEADER_SKIP.test(line) || line.length < 3) {
    return false;
  }

  return lineHasPrice(line) || /^date\s+and\s+time:/i.test(line);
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
      if (!shouldStartItems(line)) {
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

  return items.join("\n");
}

export function extractReceiptTotal(ocrText: string) {
  const lines = ocrText
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter(Boolean);

  const candidates: Array<{ priority: number; amount: string }> = [];

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];

    for (const { priority, test } of TOTAL_LINE_CHECKS) {
      if (!test(line)) {
        continue;
      }

      const amount = extractTrailingAmount(line);
      if (amount) {
        candidates.push({ priority, amount });
      }

      break;
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((left, right) => left.priority - right.priority);
  return candidates[0].amount.replace(/,/g, "");
}
