import mammoth from "mammoth";
import Papa from "papaparse";
import * as pdfjs from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import * as XLSX from "xlsx";

pdfjs.GlobalWorkerOptions.workerSrc = worker;

type Kind = "csv" | "xlsx" | "pdf" | "docx" | "doc";

export function kindOf(name: string): Kind | undefined {
  const ext = name.toLowerCase().split(".").pop();
  if (ext === "csv") return "csv";
  if (ext === "xlsx" || ext === "xls") return "xlsx";
  if (ext === "pdf" || ext === "docx" || ext === "doc") return ext;
  return undefined;
}

export async function readRows(file: File, kind: "csv" | "xlsx"): Promise<Record<string, unknown>[]> {
  if (kind === "csv") {
    const { data } = Papa.parse<Record<string, unknown>>(await file.text(), { header: true, skipEmptyLines: true });
    return data;
  }
  const book = XLSX.read(await file.arrayBuffer());
  return XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: "" });
}

export async function readText(file: File, kind: "pdf" | "docx" | "doc"): Promise<string> {
  const buffer = await file.arrayBuffer();
  if (kind === "docx") return (await mammoth.extractRawText({ arrayBuffer: buffer })).value;
  if (kind === "doc") return legacyDocText(buffer);
  const pdf = await pdfjs.getDocument({ data: buffer }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    let line = "";
    const lines: string[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      line += item.str;
      if (item.hasEOL) {
        lines.push(line);
        line = "";
      }
    }
    if (line) lines.push(line);
    pages.push(lines.join("\n"));
  }
  return pages.join("\n");
}

function legacyDocText(buffer: ArrayBuffer) {
  const latin = new TextDecoder("latin1").decode(buffer);
  const utf16 = new TextDecoder("utf-16le").decode(buffer);
  const runs = (s: string) => s.match(/[\x20-\x7E\r\n\t]{6,}/g) ?? [];
  const best = [runs(latin), runs(utf16)].sort((a, b) => b.join("").length - a.join("").length)[0];
  return best.join("\n").replace(/\r/g, "\n");
}
