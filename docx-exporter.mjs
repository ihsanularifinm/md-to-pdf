import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * Baca dimensi (width, height) dari buffer gambar PNG, JPEG, GIF, atau BMP
 * tanpa dependency tambahan.
 */
function readImageDimensions(buf, type) {
  if (!buf || buf.length < 24) return null;

  if (type === "png") {
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    return null;
  }

  if (type === "gif") {
    const header = buf.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
    return null;
  }

  if (type === "bmp") {
    if (buf[0] === 0x42 && buf[1] === 0x4d && buf.length >= 26) {
      return { width: Math.abs(buf.readInt32LE(18)), height: Math.abs(buf.readInt32LE(22)) };
    }
    return null;
  }

  if (type === "jpg") {
    if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      while (offset < buf.length && buf[offset] === 0xff) offset++;
      if (offset >= buf.length) break;
      const marker = buf[offset++];
      // Standalone markers without length
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        continue;
      }
      if (offset + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(offset);
      if (segLen < 2 || offset + segLen > buf.length) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 < buf.length) {
        return {
          height: buf.readUInt16BE(offset + 3),
          width: buf.readUInt16BE(offset + 5),
        };
      }
      offset += segLen;
    }
    return null;
  }

  return null;
}

/**
 * Muat gambar lokal dari token Markdown `![alt](href)` relatif terhadap `baseDir`.
 * Mendukung PNG, JPEG/JPG, GIF, dan BMP.
 */
function loadLocalImage(href, baseDir) {
  if (!href || /^https?:\/\//i.test(href) || /^data:/i.test(href)) {
    return null;
  }

  let resolvedPath;
  try {
    if (/^file:\/\//i.test(href)) {
      resolvedPath = fileURLToPath(href);
    } else {
      const cleaned = href.split(/[?#]/)[0];
      let decoded = cleaned;
      try {
        decoded = decodeURIComponent(cleaned);
      } catch {
        // Biarkan apa adanya bila bukan percent-encoding valid
      }
      resolvedPath = path.isAbsolute(decoded)
        ? decoded
        : path.resolve(baseDir || process.cwd(), decoded);
    }
  } catch {
    return null;
  }

  if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
    console.warn(`Peringatan: gambar tidak ditemukan untuk DOCX: ${href}`);
    return null;
  }

  const ext = path.extname(resolvedPath).toLowerCase().replace(/^\./, "");
  const typeMap = { png: "png", jpg: "jpg", jpeg: "jpg", gif: "gif", bmp: "bmp" };
  const docxType = typeMap[ext];
  if (!docxType) {
    console.warn(`Peringatan: format gambar .${ext || "?"} belum didukung untuk DOCX: ${href}`);
    return null;
  }

  const buffer = fs.readFileSync(resolvedPath);
  const dims = readImageDimensions(buffer, docxType) || { width: 580, height: 360 };
  const maxW = 580;
  const maxH = 740;
  const ratio = Math.min(maxW / dims.width, maxH / dims.height, 1);

  return {
    buffer,
    type: docxType,
    width: Math.max(1, Math.round(dims.width * ratio)),
    height: Math.max(1, Math.round(dims.height * ratio)),
  };
}

/**
 * Render daftar blok kode Mermaid menjadi PNG resolusi 2x menggunakan
 * Chrome/Edge headless + HTML5 Canvas (tanpa Puppeteer/Playwright).
 */
function renderMermaidToPngs(browserPath, mermaidBlocks) {
  if (mermaidBlocks.length === 0) return [];

  const blocksHtml = mermaidBlocks
    .map(
      (code, i) =>
        `<div class="mermaid" data-idx="${i}">${code
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")}</div>`
    )
    .join("\n");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; padding: 16px; background: #ffffff; font-family: Arial, sans-serif; }
  </style>
</head>
<body>
  ${blocksHtml}
  <script id="mermaid-out" type="application/json">[]</script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
  <script>
    (async () => {
      mermaid.initialize({
        startOnLoad: false,
        theme: "default",
        securityLevel: "loose",
        flowchart: { useMaxWidth: false, htmlLabels: false, curve: "basis" }
      });

      await mermaid.run({ querySelector: ".mermaid" });

      const svgs = Array.from(document.querySelectorAll(".mermaid svg"));
      const results = [];

      for (const svg of svgs) {
        svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        const rect = svg.getBoundingClientRect();
        const vb = svg.viewBox && svg.viewBox.baseVal;
        const rawW = Math.ceil((vb && vb.width > 0 ? vb.width : rect.width) || 800);
        const rawH = Math.ceil((vb && vb.height > 0 ? vb.height : rect.height) || 600);

        svg.setAttribute("width", String(rawW));
        svg.setAttribute("height", String(rawH));

        const xml = new XMLSerializer().serializeToString(svg);
        const dataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);

        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = dataUrl;
        });

        const scale = 2;
        const pad = 16;
        const canvas = document.createElement("canvas");
        canvas.width = (rawW + pad * 2) * scale;
        canvas.height = (rawH + pad * 2) * scale;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, pad, pad, rawW, rawH);

        const pngBase64 = canvas.toDataURL("image/png").split(",")[1];
        results.push({ width: rawW + pad * 2, height: rawH + pad * 2, base64: pngBase64 });
      }

      document.getElementById("mermaid-out").textContent = JSON.stringify(results);
    })();
  </script>
</body>
</html>`;

  const tmpHtml = path.join(os.tmpdir(), `mermaid-png-${Date.now()}.html`);
  fs.writeFileSync(tmpHtml, html, "utf8");

  try {
    const dom = execFileSync(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--virtual-time-budget=12000",
        "--dump-dom",
        pathToFileURL(tmpHtml).href,
      ],
      { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 }
    );

    const match = dom.match(/<script id="mermaid-out" type="application\/json">([\s\S]*?)<\/script>/);
    if (!match) return [];
    const parsed = JSON.parse(match[1]);
    return parsed.map((item) => ({
      width: item.width,
      height: item.height,
      buffer: Buffer.from(item.base64, "base64"),
    }));
  } finally {
    if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml);
  }
}

export async function exportMarkdownToDocx({ mdContent, outputPath, browserPath, noPageBreak, baseDir }) {
  let docxPkg, markedPkg;
  try {
    docxPkg = await import("docx");
    markedPkg = await import("marked");
  } catch {
    console.error(
      "Untuk export .docx, jalankan 'pnpm install' (atau 'npm install') dulu di folder repo md-to-pdf."
    );
    process.exit(1);
  }

  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel,
    Table,
    TableRow,
    TableCell,
    WidthType,
    BorderStyle,
    ShadingType,
    AlignmentType,
    ImageRun,
    convertMillimetersToTwip,
  } = docxPkg;

  const { marked } = markedPkg;
  const tokens = marked.lexer(mdContent);

  // Kumpulkan semua blok mermaid dan render ke PNG sekali jalan
  const mermaidCodes = [];
  for (const t of tokens) {
    if (t.type === "code" && (t.lang || "").trim().toLowerCase() === "mermaid") {
      mermaidCodes.push(t.text);
    }
  }
  const mermaidPngs = renderMermaidToPngs(browserPath, mermaidCodes);
  let mermaidIdx = 0;

  const FONT_MAIN = "Segoe UI";
  const FONT_MONO = "Consolas";

  function decodeEntities(str) {
    return (str || "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function inlineToRuns(inlineTokens, style = {}) {
    if (!inlineTokens || inlineTokens.length === 0) return [];
    const runs = [];
    for (const tok of inlineTokens) {
      if (tok.type === "text") {
        if (tok.tokens && tok.tokens.length > 0) {
          runs.push(...inlineToRuns(tok.tokens, style));
        } else {
          runs.push(
            new TextRun({
              text: decodeEntities(tok.text),
              font: FONT_MAIN,
              size: 20, // 10pt
              color: style.color || "1F2937",
              bold: Boolean(style.bold),
              italics: Boolean(style.italics),
              strike: Boolean(style.strike),
            })
          );
        }
      } else if (tok.type === "strong") {
        runs.push(...inlineToRuns(tok.tokens, { ...style, bold: true }));
      } else if (tok.type === "em") {
        runs.push(...inlineToRuns(tok.tokens, { ...style, italics: true }));
      } else if (tok.type === "del") {
        runs.push(...inlineToRuns(tok.tokens, { ...style, strike: true }));
      } else if (tok.type === "codespan") {
        runs.push(
          new TextRun({
            text: decodeEntities(tok.text),
            font: FONT_MONO,
            size: 18,
            color: "0F172A",
            shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
            bold: Boolean(style.bold),
          })
        );
      } else if (tok.type === "link") {
        runs.push(
          ...inlineToRuns(tok.tokens || [{ type: "text", text: tok.text || tok.href }], {
            ...style,
            color: "2563EB",
          })
        );
      } else if (tok.type === "image") {
        const img = loadLocalImage(tok.href, baseDir);
        if (img) {
          runs.push(
            new ImageRun({
              data: img.buffer,
              transformation: { width: img.width, height: img.height },
              type: img.type,
            })
          );
        } else {
          runs.push(
            new TextRun({
              text: `[Gambar: ${decodeEntities(tok.text || tok.href || "")}]`,
              font: FONT_MAIN,
              size: 18,
              italics: true,
              color: "64748B",
            })
          );
        }
      } else if (tok.type === "br") {
        runs.push(new TextRun({ break: 1 }));
      } else if (tok.raw) {
        runs.push(
          new TextRun({
            text: decodeEntities(tok.raw),
            font: FONT_MAIN,
            size: 20,
            color: style.color || "1F2937",
          })
        );
      }
    }
    return runs;
  }

  const children = [];
  let h2Count = 0;

  function renderList(listToken, depth = 0) {
    const ordered = Boolean(listToken.ordered);
    let num = typeof listToken.start === "number" ? listToken.start : 1;

    for (const item of listToken.items) {
      const prefix = item.task
        ? item.checked
          ? "☑  "
          : "☐  "
        : ordered
          ? `${num++}. `
          : depth === 0
            ? "•  "
            : "◦  ";

      const indentLeft = convertMillimetersToTwip(6 + depth * 6);
      let wroteFirstLine = false;

      for (const sub of item.tokens || []) {
        if (sub.type === "text" || sub.type === "paragraph") {
          const runs = inlineToRuns(sub.tokens || [{ type: "text", text: sub.text }]);
          if (!wroteFirstLine) {
            runs.unshift(
              new TextRun({
                text: prefix,
                font: FONT_MAIN,
                size: 20,
                bold: ordered,
                color: item.task ? "2563EB" : "1F2937",
              })
            );
            wroteFirstLine = true;
          }
          children.push(
            new Paragraph({
              children: runs,
              indent: { left: indentLeft, hanging: convertMillimetersToTwip(4) },
              spacing: { after: 70, line: 276 },
            })
          );
        } else if (sub.type === "list") {
          renderList(sub, depth + 1);
        }
      }
    }
  }

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const nextToken = tokens[i + 1];

    if (t.type === "space") continue;

    if (t.type === "hr") {
      if (!noPageBreak && nextToken && nextToken.type === "heading" && nextToken.depth === 2) {
        continue;
      }
      children.push(
        new Paragraph({
          border: { bottom: { color: "E2E8F0", space: 1, style: BorderStyle.SINGLE, size: 6 } },
          spacing: { before: 120, after: 140 },
        })
      );
      continue;
    }

    if (t.type === "heading") {
      if (t.depth === 1) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: inlineToRuns(t.tokens, { bold: true, color: "0F172A" }).map(
              (r) => r
            ),
            border: { bottom: { color: "2563EB", space: 4, style: BorderStyle.SINGLE, size: 12 } },
            spacing: { before: 0, after: 180 },
          })
        );
      } else if (t.depth === 2) {
        const shouldBreak = !noPageBreak && h2Count > 0;
        h2Count++;
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            pageBreakBefore: shouldBreak,
            keepNext: true,
            children: [
              new TextRun({
                text: decodeEntities(t.text),
                font: FONT_MAIN,
                size: 26, // 13pt
                bold: true,
                color: "1E3A8A",
              }),
            ],
            border: { bottom: { color: "E2E8F0", space: 3, style: BorderStyle.SINGLE, size: 6 } },
            spacing: { before: shouldBreak ? 0 : 220, after: 140 },
          })
        );
      } else {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            keepNext: true,
            children: [
              new TextRun({
                text: decodeEntities(t.text),
                font: FONT_MAIN,
                size: 22, // 11pt
                bold: true,
                color: "1E293B",
              }),
            ],
            spacing: { before: 160, after: 80 },
          })
        );
      }
      continue;
    }

    if (t.type === "paragraph") {
      const nonEmptyTokens = (t.tokens || []).filter(
        (tk) => !(tk.type === "text" && !(tk.text || "").trim())
      );
      const isSingleImage = nonEmptyTokens.length === 1 && nonEmptyTokens[0].type === "image";
      if (isSingleImage) {
        const imgTok = nonEmptyTokens[0];
        const img = loadLocalImage(imgTok.href, baseDir);
        if (img) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 80, after: 120 },
              children: [
                new ImageRun({
                  data: img.buffer,
                  transformation: { width: img.width, height: img.height },
                  type: img.type,
                }),
              ],
            })
          );
          continue;
        }
      }
      children.push(
        new Paragraph({
          children: inlineToRuns(t.tokens),
          spacing: { after: 120, line: 276 },
        })
      );
      continue;
    }

    if (t.type === "blockquote") {
      for (const bTok of t.tokens || []) {
        if (bTok.type === "paragraph") {
          children.push(
            new Paragraph({
              children: inlineToRuns(bTok.tokens, { color: "1E3A8A" }),
              shading: { type: ShadingType.CLEAR, fill: "EFF6FF" },
              border: { left: { color: "2563EB", space: 10, style: BorderStyle.SINGLE, size: 18 } },
              indent: { left: convertMillimetersToTwip(4), right: convertMillimetersToTwip(4) },
              spacing: { before: 60, after: 100, line: 276 },
            })
          );
        }
      }
      continue;
    }

    if (t.type === "list") {
      renderList(t, 0);
      continue;
    }

    if (t.type === "table") {
      const headerRow = new TableRow({
        tableHeader: true,
        children: t.header.map(
          (cell) =>
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
              margins: { top: 100, bottom: 100, left: 130, right: 130 },
              children: [
                new Paragraph({
                  children: inlineToRuns(cell.tokens, { bold: true, color: "0F172A" }),
                  spacing: { after: 0 },
                }),
              ],
            })
        ),
      });

      const bodyRows = t.rows.map(
        (row) =>
          new TableRow({
            children: row.map(
              (cell) =>
                new TableCell({
                  margins: { top: 90, bottom: 90, left: 130, right: 130 },
                  children: [
                    new Paragraph({
                      children: inlineToRuns(cell.tokens),
                      spacing: { after: 0, line: 260 },
                    }),
                  ],
                })
            ),
          })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
          },
          rows: [headerRow, ...bodyRows],
        })
      );
      children.push(new Paragraph({ spacing: { after: 100 } }));
      continue;
    }

    if (t.type === "code") {
      if ((t.lang || "").trim().toLowerCase() === "mermaid") {
        const png = mermaidPngs[mermaidIdx++];
        if (png && png.buffer.length > 0) {
          const maxW = 580;
          const maxH = 760;
          const ratio = Math.min(maxW / png.width, maxH / png.height, 1);
          const dispW = Math.round(png.width * ratio);
          const dispH = Math.round(png.height * ratio);

          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 100, after: 140 },
              children: [
                new ImageRun({
                  data: png.buffer,
                  transformation: { width: dispW, height: dispH },
                  type: "png",
                }),
              ],
            })
          );
          continue;
        }
      }

      // Code block biasa
      const lines = (t.text || "").split("\n");
      const codeRuns = [];
      lines.forEach((line, idx) => {
        if (idx > 0) codeRuns.push(new TextRun({ break: 1 }));
        codeRuns.push(
          new TextRun({ text: line, font: FONT_MONO, size: 18, color: "0F172A" })
        );
      });
      children.push(
        new Paragraph({
          children: codeRuns,
          shading: { type: ShadingType.CLEAR, fill: "F8FAFC" },
          border: {
            top: { color: "E2E8F0", space: 4, style: BorderStyle.SINGLE, size: 4 },
            bottom: { color: "E2E8F0", space: 4, style: BorderStyle.SINGLE, size: 4 },
            left: { color: "E2E8F0", space: 6, style: BorderStyle.SINGLE, size: 4 },
            right: { color: "E2E8F0", space: 6, style: BorderStyle.SINGLE, size: 4 },
          },
          spacing: { before: 80, after: 120, line: 240 },
        })
      );
    }
  }

  const doc = new Document({
    styles: {
      default: {
        heading1: {
          run: { font: FONT_MAIN, size: 34, bold: true, color: "0F172A" },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(15),
              right: convertMillimetersToTwip(16),
              bottom: convertMillimetersToTwip(15),
              left: convertMillimetersToTwip(16),
            },
          },
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  try {
    fs.writeFileSync(outputPath, buffer);
    console.log(`DOCX berhasil dibuat: ${outputPath}`);
  } catch (err) {
    console.error(
      `Gagal menyimpan ke ${outputPath}. Tutup file DOCX tersebut jika sedang dibuka di Microsoft Word.`
    );
    console.error(err.message);
    process.exit(1);
  }
}
