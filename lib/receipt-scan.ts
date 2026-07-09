const MAX_PDF_PAGES = 3;
const PDF_TEXT_Y_TOLERANCE = 4;

type PdfTextItem = {
  str: string;
  transform: number[];
};

export function isReceiptPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

export function isReceiptImage(file: File) {
  return file.type.startsWith("image/");
}

export function assertReceiptFile(file: File) {
  if (isReceiptPdf(file) || isReceiptImage(file)) {
    return;
  }

  throw new Error("Choose a receipt image or PDF.");
}

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");

  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }

  return pdfjs;
}

function groupTextItemsIntoLines(items: PdfTextItem[]) {
  const positioned = items
    .filter((item) => item.str.trim())
    .map((item) => ({
      str: item.str.trim(),
      x: item.transform[4],
      y: item.transform[5]
    }));

  const lines: Array<{ y: number; parts: Array<{ x: number; str: string }> }> = [];

  for (const item of positioned) {
    const line = lines.find((entry) => Math.abs(entry.y - item.y) <= PDF_TEXT_Y_TOLERANCE);

    if (line) {
      line.parts.push({ x: item.x, str: item.str });
      continue;
    }

    lines.push({ y: item.y, parts: [{ x: item.x, str: item.str }] });
  }

  return lines
    .sort((left, right) => right.y - left.y)
    .map((line) =>
      line.parts
        .sort((left, right) => left.x - right.x)
        .map((part) => part.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter(Boolean);
}

function isUsablePdfText(text: string) {
  const trimmed = text.trim();

  return trimmed.length >= 40 && /[a-zA-Z]{3,}/.test(trimmed) && /\d/.test(trimmed);
}

async function extractPdfText(file: File, onProgress?: (message: string) => void) {
  const pdfjs = await loadPdfJs();
  onProgress?.("Reading PDF text...");
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const pageTexts: string[] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    onProgress?.(`Reading PDF page ${pageNumber} of ${pageCount}...`);
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const lines = groupTextItemsIntoLines(textContent.items as PdfTextItem[]);
    pageTexts.push(lines.join("\n"));
  }

  return pageTexts.join("\n").trim();
}

async function pdfFileToImageBlobs(file: File, onProgress?: (message: string) => void) {
  const pdfjs = await loadPdfJs();
  onProgress?.("Preparing PDF...");
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const blobs: Blob[] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    onProgress?.(`Rendering PDF page ${pageNumber} of ${pageCount}...`);
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Could not prepare this PDF for scanning.");
    }

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
      canvas,
      canvasContext: context,
      viewport
    }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) {
          resolve(result);
          return;
        }

        reject(new Error("Could not render this PDF page."));
      }, "image/png");
    });

    blobs.push(blob);
  }

  return blobs;
}

async function ocrSources(sources: Array<File | Blob>, onProgress?: (message: string) => void) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", undefined, {
    logger(message) {
      if (message.status === "recognizing text") {
        onProgress?.(`Reading receipt... ${Math.round((message.progress ?? 0) * 100)}%`);
      }
    }
  });

  let text = "";

  try {
    for (let index = 0; index < sources.length; index += 1) {
      if (sources.length > 1) {
        onProgress?.(`Reading page ${index + 1} of ${sources.length}...`);
      }

      const { data } = await worker.recognize(sources[index]);
      text += `${data.text}\n`;
    }
  } finally {
    await worker.terminate();
  }

  return text.trim();
}

export async function scanReceiptFile(file: File, onProgress?: (message: string) => void) {
  assertReceiptFile(file);

  if (isReceiptPdf(file)) {
    const nativeText = await extractPdfText(file, onProgress);

    if (isUsablePdfText(nativeText)) {
      onProgress?.("Using PDF text layer.");
      return nativeText;
    }

    onProgress?.("No text layer found, scanning with OCR...");
    const renderedPages = await pdfFileToImageBlobs(file, onProgress);
    return ocrSources(renderedPages, onProgress);
  }

  return ocrSources([file], onProgress);
}
