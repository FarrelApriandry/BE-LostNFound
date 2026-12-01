import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

export interface BastPdfData {
  claimId: string;
  bastNumber: string;
  handoverAt: Date;
  securityPostName: string;
  securityPostLocation: string;
  itemId: string;
  itemTitle: string;
  itemCategory: string;
  itemLocation: string;
  finderName: string;
  finderIdentityNumber: string;
  storageLockerNumber: string | null;
  claimantName: string;
  claimantUserType: string;
  claimantIdentityNumber: string;
  claimantPhone: string;
  proofDescription: string;
  hasIdPhoto: boolean;
  hasHandoverPhoto: boolean;
  officerName: string;
  officerIdentityNumber: string;
  officerNotes: string | null;
}

/**
 * Generates an official BAST number matching SRS Bab 9.2: BAST/LNF/{TAHUN}/{BULAN}/{KODE}.
 */
export function formatBastNumber(date: Date, itemId: string): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const code = itemId.slice(0, 8).toUpperCase();
  return `BAST/LNF/${year}/${month}/${code}`;
}

/**
 * Strips characters outside standard WinAnsi range so StandardFonts never throw.
 */
function toWinAnsiSafe(input: string): string {
  return input.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = toWinAnsiSafe(text);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${currentLine} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Renders an official Digital BAST PDF document matching SRS Bab 9.2 specification
 * using pure-JS pdf-lib (fully compatible with Bun & Vercel serverless bundles).
 */
export async function generateBastPdfBuffer(data: BastPdfData): Promise<Buffer> {
  const pdfDoc = await pdfDocCreate(data);
  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

async function pdfDocCreate(data: BastPdfData): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  // A4: 595.28 x 841.89 pt
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 50;
  const contentWidth = pageWidth - margin * 2;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawCentered = (text: string, font: PDFFont, size: number, gap = 4) => {
    const safe = toWinAnsiSafe(text);
    const width = font.widthOfTextAtSize(safe, size);
    ensureSpace(size + gap);
    page.drawText(safe, {
      x: (pageWidth - width) / 2,
      y,
      size,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    y -= size + gap;
  };

  const drawWrapped = (
    text: string,
    font: PDFFont,
    size: number,
    indent = 0,
    lineGap = 4
  ) => {
    const lines = wrapText(text, font, size, contentWidth - indent);
    for (const line of lines) {
      ensureSpace(size + lineGap);
      page.drawText(line, {
        x: margin + indent,
        y,
        size,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= size + lineGap;
    }
  };

  const drawKeyValue = (label: string, value: string, indent = 12) => {
    const safeLabel = `${label.padEnd(18, " ")}: `;
    const labelWidth = fontRegular.widthOfTextAtSize(safeLabel, 10);
    const lines = wrapText(value, fontRegular, 10, contentWidth - indent - labelWidth);

    ensureSpace(14);
    page.drawText(safeLabel, {
      x: margin + indent,
      y,
      size: 10,
      font: fontRegular,
      color: rgb(0.15, 0.15, 0.15),
    });

    if (lines.length > 0) {
      page.drawText(lines[0], {
        x: margin + indent + labelWidth,
        y,
        size: 10,
        font: fontRegular,
        color: rgb(0.1, 0.1, 0.1),
      });
    }
    y -= 14;

    for (let i = 1; i < lines.length; i++) {
      ensureSpace(14);
      page.drawText(lines[i], {
        x: margin + indent + labelWidth,
        y,
        size: 10,
        font: fontRegular,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= 14;
    }
  };

  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(data.handoverAt);

  // Header
  drawCentered("BERITA ACARA SERAH TERIMA BARANG TEMUAN", fontBold, 14, 5);
  drawCentered("UNIT KEAMANAN & KETERTIBAN KAMPUS", fontBold, 11, 4);
  drawCentered("SISTEM LOST & FOUND TERPADU", fontRegular, 10, 8);

  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1.5,
    color: rgb(0.15, 0.15, 0.15),
  });
  y -= 18;

  // Metadata
  drawKeyValue("No. Registrasi", data.bastNumber, 0);
  drawKeyValue("Tanggal & Waktu", `${formattedDate} WIB`, 0);
  drawKeyValue(
    "Lokasi Serah Terima",
    `${data.securityPostName} (${data.securityPostLocation})`,
    0
  );
  y -= 8;

  drawWrapped(
    "Telah dilaksanakan verifikasi kepemilikan dan serah terima fisik barang temuan sebagai berikut:",
    fontRegular,
    10
  );
  y -= 8;

  // Section I
  drawWrapped("I. DATA BARANG", fontBold, 11, 0, 5);
  drawKeyValue("- ID Barang", data.itemId);
  drawKeyValue("- Nama Barang", data.itemTitle);
  drawKeyValue("- Kategori", data.itemCategory);
  drawKeyValue("- Lokasi Temuan", data.itemLocation);
  drawKeyValue(
    "- Pelapor Awal",
    `${data.finderName} (ID: ${data.finderIdentityNumber})`
  );
  drawKeyValue(
    "- Nomor Loker Pos",
    data.storageLockerNumber || "Tidak tercatat"
  );
  y -= 8;

  // Section II
  drawWrapped("II. DATA PENERIMA / PEMILIK SAH", fontBold, 11, 0, 5);
  drawKeyValue("- Nama Lengkap", data.claimantName);
  drawKeyValue("- Status Civitas", data.claimantUserType.toUpperCase());
  drawKeyValue("- No. Identitas", data.claimantIdentityNumber);
  drawKeyValue("- No. Telepon/WA", data.claimantPhone);
  y -= 8;

  // Section III
  drawWrapped("III. BUKTI VERIFIKASI KEPEMILIKAN", fontBold, 11, 0, 5);
  drawKeyValue("- Metode Uji Bukti", data.proofDescription);
  drawKeyValue("- Status Uji", "SAH / TERVERIFIKASI PENUH");
  if (data.officerNotes) {
    drawKeyValue("- Catatan Petugas", data.officerNotes);
  }
  y -= 8;

  // Section IV
  drawWrapped("IV. DOKUMENTASI TERLAMPIR SISTEM", fontBold, 11, 0, 5);
  drawWrapped(
    `[${data.hasIdPhoto ? "v" : " "}] Foto Identitas Diri (KTM/Kartu Pegawai) Tersimpan di Arsip Terproteksi`,
    fontRegular,
    10,
    12
  );
  drawWrapped(
    `[${data.hasHandoverPhoto ? "v" : " "}] Foto Dokumentasi Serah Terima Fisik Barang di Pos Satpam`,
    fontRegular,
    10,
    12
  );
  y -= 12;

  drawWrapped(
    "Demikian Berita Acara Serah Terima ini dibuat secara digital dengan sebenar-benarnya melalui Sistem Lost & Found, dan memiliki kekuatan dokumentasi resmi pengamanan aset institusi.",
    fontRegular,
    10
  );
  y -= 24;

  // Signature blocks
  ensureSpace(90);
  const leftCenter = margin + 100;
  const rightCenter = pageWidth - margin - 100;

  const drawSignatureCol = (
    centerX: number,
    roleTitle: string,
    personName: string,
    idLine: string
  ) => {
    const safeTitle = toWinAnsiSafe(roleTitle);
    const safeName = toWinAnsiSafe(`( ${personName} )`);
    const safeId = toWinAnsiSafe(idLine);

    page.drawText(safeTitle, {
      x: centerX - fontBold.widthOfTextAtSize(safeTitle, 10) / 2,
      y,
      size: 10,
      font: fontBold,
    });
    page.drawText(safeName, {
      x: centerX - fontBold.widthOfTextAtSize(safeName, 10) / 2,
      y: y - 55,
      size: 10,
      font: fontBold,
    });
    page.drawText(safeId, {
      x: centerX - fontRegular.widthOfTextAtSize(safeId, 9) / 2,
      y: y - 70,
      size: 9,
      font: fontRegular,
    });
  };

  drawSignatureCol(
    leftCenter,
    "Penerima Barang,",
    data.claimantName,
    `NIM/NIP: ${data.claimantIdentityNumber}`
  );
  drawSignatureCol(
    rightCenter,
    "Petugas Satpam Pemeriksa,",
    data.officerName,
    `NRP/NIP: ${data.officerIdentityNumber}`
  );

  return doc;
}
