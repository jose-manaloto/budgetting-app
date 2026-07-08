const MAX_PDF_PAGES = 3;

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

export async function scanReceiptFile(file: File, onProgress?: (message: string) => void) {
  assertReceiptFile(file);

  const { createWorker } = await import("tesseract.js");
  const sources = isReceiptPdf(file) ? await pdfFileToImageBlobs(file, onProgress) : [file];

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
