import { writeFileSync } from "node:fs";
import JSZip from "jszip";
import * as XLSX from "xlsx";

const dir = new URL("./", import.meta.url);
const out = (name, data) => writeFileSync(new URL(name, dir), data);

out("candidates.csv", `Candidate Name,Mobile Number,Email ID,Current City,Total Experience,Current Company
Ravi Kumar,98765 01234,ravi.kumar@example.com,Pune,4 years,Skill Up Pvt Ltd
Anita Desai,+91 91234 56789,anita.d@example.com,Bangalore,6,Freelance
Ravi K,9876501234,ravi.other@example.com,Pune,4,Skill Up Pvt Ltd
`);

out("odd-headers.csv", `Person,Cell,Town
Meera Iyer,9000011111,Chennai
`);

const sheet = XLSX.utils.json_to_sheet([
  { Name: "Farhan Ali", Phone: "9811122233", Email: "farhan@example.com", Location: "Delhi", Experience: "8 years", Qualification: "MBA" },
]);
const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, sheet, "Candidates");
out("candidates.xlsx", XLSX.write(book, { type: "buffer", bookType: "xlsx" }));

const resume = [
  "PRIYA SHARMA",
  "Ahmedabad, Gujarat | +91 98765 43210 | priya.sharma@example.com",
  "Work Experience",
  "Communication Trainer | Bright Minds Academy",
  "Jan 2019 - Present",
  "Education",
  "M.A. in English, Gujarat University",
  "B.Com (Hons), St. Xavier's College",
  "Skills",
  "Soft Skills, Corporate Training, Public Speaking",
  "Certifications",
  "Train The Trainer",
];

function pdf(lines) {
  const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const stream = `BT /F1 11 Tf 14 TL 50 780 Td ${lines.map((l) => `(${esc(l)}) Tj T*`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((o, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return body;
}
out("priya-sharma.pdf", pdf(resume));

const docxLines = resume.map((l) => l.replace("PRIYA SHARMA", "SUNIL MEHTA").replace("98765 43210", "99887 76655").replace("priya.sharma", "sunil.mehta").replace("Ahmedabad", "Surat"));
const zip = new JSZip();
zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
const xmlEsc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${docxLines.map((l) => `<w:p><w:r><w:t xml:space="preserve">${xmlEsc(l)}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`);
out("sunil-mehta.docx", await zip.generateAsync({ type: "nodebuffer" }));
console.log("fixtures written");
