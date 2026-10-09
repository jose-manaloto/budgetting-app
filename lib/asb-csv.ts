export type AsbCharge = {
  date: string;
  description: string;
  amountCents: number;
};

function parseCsvRecords(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field.trim());
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z]/g, "");
}

function parseDate(value: string) {
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(value.trim());
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${yearText}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseDebitCardDate(value: string) {
  // This ASB debit-card export uses month/day/year dates such as 9/4/26.
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(value.trim());
  if (!match) return null;

  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]) < 100 ? 2000 + Number(match[3]) : Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseAmountCents(value: string) {
  const input = value.trim().replace(/^(?:NZ\$|\$)/i, "").replace(/,/g, "");
  const negative = input.startsWith("-") || (input.startsWith("(") && input.endsWith(")"));
  const normalized = input.replace(/^[+-]/, "").replace(/[()]/g, "");
  if (!/^[-+]?\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [dollars, cents = ""] = normalized.split(".");
  const amount = Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  return Number.isSafeInteger(amount) && amount > 0 ? (negative ? -amount : amount) : null;
}

export function parseAsbCsv(text: string): AsbCharge[] {
  const rows = parseCsvRecords(text.replace(/^\uFEFF/, ""));
  const headerIndex = rows.findIndex((row) => {
    const headers = row.map(normalizeHeader);
    const originalAsbFormat = headers.includes("dateoftransaction");
    const debitCardFormat = headers.includes("date") && headers.includes("uniqueid") && headers.includes("balance");
    return headers.includes("trantype") && headers.includes("amount") && (originalAsbFormat || debitCardFormat);
  });
  if (headerIndex < 0) {
    throw new Error("Could not find the ASB transaction header. Upload the CSV export with its column headings.");
  }

  const headers = rows[headerIndex].map(normalizeHeader);
  const isUpdatedDebitCardFormat = headers.includes("balance") && headers.includes("uniqueid");
  const transactionDateIndex = headers.indexOf("dateoftransaction");
  const processedDateIndex = headers.indexOf("dateprocessed");
  const debitCardDateIndex = headers.indexOf("date");
  const typeIndex = headers.indexOf("trantype");
  const amountIndex = headers.indexOf("amount");
  const descriptionIndex = headers.indexOf("description");
  const payeeIndex = headers.indexOf("payee");
  const memoIndex = headers.indexOf("memo");

  const charges: AsbCharge[] = [];
  for (const row of rows.slice(headerIndex + 1)) {
    const parsedAmount = parseAmountCents(row[amountIndex] ?? "");
    if (parsedAmount === null) continue;

    if (isUpdatedDebitCardFormat) {
      if (parsedAmount >= 0) continue;
    } else if ((row[typeIndex] ?? "").trim().toUpperCase() !== "DEBIT") {
      continue;
    }

    const date = isUpdatedDebitCardFormat
      ? parseDebitCardDate(row[debitCardDateIndex] ?? "")
      : parseDate(row[transactionDateIndex] ?? "") ?? parseDate(row[processedDateIndex] ?? "");
    const description = isUpdatedDebitCardFormat
      ? [row[payeeIndex], row[memoIndex]].filter(Boolean).join(" · ").replace(/\s+/g, " ").trim()
      : (row[descriptionIndex] || row[payeeIndex] || row[memoIndex] || "").replace(/\s+/g, " ").trim();
    if (date && description.length >= 2) {
      charges.push({ date, description: description.slice(0, 180), amountCents: Math.abs(parsedAmount) });
    }
  }

  if (charges.length === 0) {
    throw new Error("No debit card charges were found in this ASB CSV.");
  }
  return charges;
}

export async function readAsbCsv(file: File) {
  if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
    throw new Error("Choose an ASB transaction CSV file.");
  }
  return parseAsbCsv(await file.text());
}
