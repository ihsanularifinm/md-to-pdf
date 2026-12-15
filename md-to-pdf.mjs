#!/usr/bin/env node
/**
 * Konversi file Markdown (.md) beserta diagram Mermaid ke PDF (A4) dan/atau DOCX (Word)
 * menggunakan Google Chrome / Microsoft Edge / Chromium headless.
 *
 * Cara pakai:
 *   node md-to-pdf.mjs <input.md> [output] [--format pdf|docx|both] [--docx] [--both] [--no-page-break]
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const rawArgs = process.argv.slice(2);
const noPageBreak = rawArgs.includes("--no-page-break");

let format = "pdf";
const positionalArgs = [];
for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];
  if (arg === "--no-page-break") continue;
  if (arg === "--docx") {
    format = "docx";
  } else if (arg === "--both") {
    format = "both";
  } else if (arg === "--format" && rawArgs[i + 1]) {
    format = rawArgs[++i].toLowerCase();
  } else if (arg.startsWith("--format=")) {
    format = arg.split("=")[1].toLowerCase();
  } else if (!arg.startsWith("--")) {
    positionalArgs.push(arg);
  }
}

if (!["pdf", "docx", "both"].includes(format)) {
  console.error("Format tidak valid. Pilih: pdf, docx, atau both.");
  process.exit(1);
}

const inputArg = positionalArgs[0];
if (!inputArg) {
  console.error(
    "Cara pakai: node md-to-pdf.mjs <input.md> [output] [--format pdf|docx|both] [--no-page-break]"
  );
  process.exit(1);
}

const inputPath = path.resolve(inputArg);
if (!fs.existsSync(inputPath)) {
  console.error(`File tidak ditemukan: ${inputPath}`);
  process.exit(1);
}

// Auto-deteksi format dari ekstensi argumen output jika user tidak memberi flag --format
if (positionalArgs[1] && format === "pdf" && /\.docx$/i.test(positionalArgs[1])) {
  format = "docx";
}

const baseNoExt = inputPath.replace(/\.md$/i, "");
const customBase = positionalArgs[1]
  ? path.resolve(positionalArgs[1]).replace(/\.(pdf|docx)$/i, "")
  : null;
const pdfOutputPath =
  format === "pdf" && positionalArgs[1]
    ? path.resolve(positionalArgs[1])
    : format === "both" && customBase
      ? `${customBase}.pdf`
      : `${baseNoExt}.pdf`;
const docxOutputPath =
  format === "docx" && positionalArgs[1]
    ? path.resolve(positionalArgs[1])
    : format === "both" && customBase
      ? `${customBase}.docx`
      : `${baseNoExt}.docx`;

function findBrowser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
          ]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/usr/bin/microsoft-edge",
          ];

  return candidates.find((p) => fs.existsSync(p));
}

const browserPath = findBrowser();
if (!browserPath) {
  console.error(
    "Chrome/Edge/Chromium tidak ditemukan. Set environment variable CHROME_PATH ke lokasi binary browser Anda."
  );
  process.exit(1);
}

const mdContent = fs.readFileSync(inputPath, "utf8");
const docTitle = path
  .basename(inputPath, path.extname(inputPath))
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;");

const pageBreakCss = noPageBreak
  ? ""
  : `
    h2:not(:first-of-type) {
      page-break-before: always;
      break-before: page;
      margin-top: 0;
    }
    hr:has(+ h2) {
      display: none;
    }
`;

const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${docTitle}</title>
  <!-- HTML sementara ditulis di folder temp: path gambar/tautan relatif diarahkan ke folder file .md -->
  <base href="${pathToFileURL(path.dirname(inputPath) + path.sep).href}" />
  <style>
    @page {
      size: A4;
      margin: 13mm 14mm 14mm 14mm;
    }
    * { box-sizing: border-box; }
    img {
      max-width: 100%;
      height: auto;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #1f2937;
      font-size: 10pt;
      line-height: 1.52;
      max-width: 100%;
      margin: 0;
      padding: 0;
      background: #ffffff;
    }
    h1 {
      font-size: 18pt;
      color: #0f172a;
      border-bottom: 2px solid #2563eb;
      padding-bottom: 6px;
      margin-top: 0;
      margin-bottom: 12px;
    }
    h2 {
      font-size: 13pt;
      color: #1e3a8a;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin-top: 18px;
      margin-bottom: 8px;
      page-break-after: avoid;
      break-after: avoid;
    }${pageBreakCss}
    h3 {
      font-size: 10.8pt;
      color: #1e293b;
      margin-top: 12px;
      margin-bottom: 5px;
      page-break-after: avoid;
      break-after: avoid;
    }
    h3 + p {
      page-break-after: avoid;
      break-after: avoid;
    }
    p { margin: 0 0 8px 0; }
    blockquote {
      margin: 10px 0;
      padding: 9px 13px;
      background: #eff6ff;
      border-left: 4px solid #2563eb;
      border-radius: 0 6px 6px 0;
      color: #1e3a8a;
      page-break-inside: avoid;
    }
    blockquote p:last-child { margin-bottom: 0; }
    hr {
      border: none;
      border-top: 1px solid #e2e8f0;
      margin: 14px 0;
    }
    ul, ol {
      margin: 5px 0 10px 0;
      padding-left: 20px;
    }
    li { margin-bottom: 3px; }
    li:has(> input[type="checkbox"]) {
      list-style: none;
      margin-left: -16px;
    }
    li input[type="checkbox"] {
      transform: scale(1.1);
      margin-right: 6px;
      vertical-align: middle;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 14px 0;
      font-size: 9.2pt;
    }
    thead {
      display: table-header-group;
    }
    tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
    }
    th[align="right"], td[align="right"] {
      text-align: right;
    }
    th[align="center"], td[align="center"] {
      text-align: center;
    }
    th {
      background: #f1f5f9;
      color: #0f172a;
      font-weight: 600;
    }
    code {
      font-family: Consolas, "Courier New", monospace;
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 4px;
      font-size: 9pt;
      color: #0f172a;
    }
    pre {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 9px 11px;
      overflow-x: auto;
      page-break-inside: avoid;
    }
    pre code {
      background: transparent;
      padding: 0;
    }
    .mermaid-container {
      margin: 10px 0 14px 0;
      padding: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      text-align: center;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .mermaid-container svg {
      max-width: 100%;
      max-height: 225mm;
      width: auto !important;
      height: auto !important;
    }
  </style>
</head>
<body>
  <div id="content">Memuat dokumen...</div>

  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
  <script>
    const rawMd = ${JSON.stringify(mdContent).replace(/</g, "\\u003c")};
    marked.setOptions({ gfm: true, breaks: false });

    const renderer = new marked.Renderer();
    const defaultCode = renderer.code.bind(renderer);
    renderer.code = function (token) {
      const lang = (token.lang || "").trim().toLowerCase();
      const text = token.text || "";
      if (lang === "mermaid") {
        return '<div class="mermaid-container"><div class="mermaid">' +
          text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") +
          '</div></div>';
      }
      return defaultCode(token);
    };

    document.getElementById("content").innerHTML = marked.parse(rawMd, { renderer });

    mermaid.initialize({
      startOnLoad: false,
      theme: "default",
      securityLevel: "loose",
      flowchart: { useMaxWidth: true, htmlLabels: true, curve: "basis" }
    });

    mermaid.run({ querySelector: ".mermaid" });
  </script>
</body>
</html>`;

if (format === "pdf" || format === "both") {
  const stamp = Date.now();
  const tmpHtml = path.join(os.tmpdir(), `md-to-pdf-${stamp}.html`);
  const tmpPdf = path.join(os.tmpdir(), `md-to-pdf-${stamp}.pdf`);
  fs.writeFileSync(tmpHtml, html, "utf8");

  try {
    execFileSync(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--no-pdf-header-footer",
        "--virtual-time-budget=10000",
        `--print-to-pdf=${tmpPdf}`,
        pathToFileURL(tmpHtml).href,
      ],
      { stdio: "inherit" }
    );

    if (!fs.existsSync(tmpPdf)) {
      console.error("Gagal membuat PDF. Pastikan browser berjalan normal.");
      process.exit(1);
    }

    try {
      fs.mkdirSync(path.dirname(pdfOutputPath), { recursive: true });
      fs.copyFileSync(tmpPdf, pdfOutputPath);
      console.log(`PDF berhasil dibuat: ${pdfOutputPath}`);
    } catch (err) {
      console.error(
        `Gagal menyimpan ke ${pdfOutputPath}. Tutup file PDF tersebut jika sedang dibuka di aplikasi lain.`
      );
      console.error(err.message);
      process.exit(1);
    }
  } finally {
    if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml);
    if (fs.existsSync(tmpPdf)) fs.unlinkSync(tmpPdf);
  }
}

if (format === "docx" || format === "both") {
  fs.mkdirSync(path.dirname(docxOutputPath), { recursive: true });
  const { exportMarkdownToDocx } = await import("./docx-exporter.mjs");
  await exportMarkdownToDocx({
    mdContent,
    outputPath: docxOutputPath,
    browserPath,
    noPageBreak,
    baseDir: path.dirname(inputPath),
  });
}
