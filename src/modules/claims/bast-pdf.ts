import PDFDocument from "pdfkit";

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
 * Renders an official Digital BAST PDF document matching SRS Bab 9.2 specification.
 */
export function generateBastPdfBuffer(data: BastPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const formattedDate = new Intl.DateTimeFormat("id-ID", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(data.handoverAt);

    // Header
    doc
      .font("Helvetica-Bold")
      .fontSize(14)
      .text("BERITA ACARA SERAH TERIMA BARANG TEMUAN", { align: "center" });
    doc
      .fontSize(11)
      .text("UNIT KEAMANAN & KETERTIBAN KAMPUS", { align: "center" });
    doc
      .font("Helvetica")
      .fontSize(10)
      .text("SISTEM LOST & FOUND TERPADU", { align: "center" });

    doc.moveDown(0.5);
    doc
      .moveTo(50, doc.y)
      .lineTo(545, doc.y)
      .lineWidth(1.5)
      .stroke();
    doc.moveDown(0.8);

    // Metadata
    const addMetaRow = (label: string, value: string) => {
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .text(`${label.padEnd(20, " ")}: `, { continued: true })
        .font("Helvetica")
        .text(value);
    };

    addMetaRow("No. Registrasi BAST", data.bastNumber);
    addMetaRow("Tanggal & Waktu", `${formattedDate} WIB`);
    addMetaRow(
      "Lokasi Penyerahan",
      `${data.securityPostName} (${data.securityPostLocation})`
    );

    doc.moveDown(0.8);
    doc
      .font("Helvetica")
      .fontSize(10)
      .text(
        "Telah dilaksanakan verifikasi kepemilikan dan serah terima fisik barang temuan sebagai berikut:"
      );
    doc.moveDown(0.8);

    // Section I
    doc.font("Helvetica-Bold").fontSize(11).text("I. DATA BARANG");
    doc.moveDown(0.2);
    doc.font("Helvetica").fontSize(10);
    doc.text(`   - ID Barang        : ${data.itemId}`);
    doc.text(`   - Nama Barang      : ${data.itemTitle}`);
    doc.text(`   - Kategori         : ${data.itemCategory}`);
    doc.text(`   - Lokasi Ditemukan : ${data.itemLocation}`);
    doc.text(
      `   - Pelapor Awal     : ${data.finderName} (ID: ${data.finderIdentityNumber})`
    );
    doc.text(
      `   - Nomor Loker Pos  : ${data.storageLockerNumber || "Tidak tercatat"}`
    );

    doc.moveDown(0.8);

    // Section II
    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("II. DATA PENERIMA / PEMILIK SAH");
    doc.moveDown(0.2);
    doc.font("Helvetica").fontSize(10);
    doc.text(`   - Nama Lengkap     : ${data.claimantName}`);
    doc.text(`   - Status Civitas   : ${data.claimantUserType.toUpperCase()}`);
    doc.text(`   - No. Identitas    : ${data.claimantIdentityNumber}`);
    doc.text(`   - No. Telepon/WA   : ${data.claimantPhone}`);

    doc.moveDown(0.8);

    // Section III
    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("III. BUKTI VERIFIKASI KEPEMILIKAN");
    doc.moveDown(0.2);
    doc.font("Helvetica").fontSize(10);
    doc.text(`   - Metode Uji Bukti : ${data.proofDescription}`);
    doc.text("   - Status Uji       : SAH / TERVERIFIKASI PENUH");
    if (data.officerNotes) {
      doc.text(`   - Catatan Petugas  : ${data.officerNotes}`);
    }

    doc.moveDown(0.8);

    // Section IV
    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("IV. DOKUMENTASI TERLAMPIR SISTEM");
    doc.moveDown(0.2);
    doc.font("Helvetica").fontSize(10);
    doc.text(
      `   [${data.hasIdPhoto ? "v" : " "}] Foto Identitas Diri (KTM/Kartu Pegawai) Tersimpan di Arsip Terproteksi`
    );
    doc.text(
      `   [${data.hasHandoverPhoto ? "v" : " "}] Foto Dokumentasi Serah Terima Fisik Barang di Pos Satpam`
    );

    doc.moveDown(1);
    doc.text(
      "Demikian Berita Acara Serah Terima ini dibuat secara digital dengan sebenar-benarnya melalui Sistem Lost & Found, dan memiliki kekuatan dokumentasi resmi pengamanan aset institusi.",
      { align: "justify" }
    );

    doc.moveDown(2);

    // Signatures
    const sigY = doc.y;
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .text("Penerima Barang,", 70, sigY, { width: 200, align: "center" });
    doc.text("Petugas Satpam Pemeriksa,", 325, sigY, {
      width: 200,
      align: "center",
    });

    const nameY = sigY + 60;
    doc
      .font("Helvetica-Bold")
      .text(`( ${data.claimantName} )`, 70, nameY, {
        width: 200,
        align: "center",
      });
    doc.text(`( ${data.officerName} )`, 325, nameY, {
      width: 200,
      align: "center",
    });

    doc
      .font("Helvetica")
      .fontSize(9)
      .text(`NIM/NIP: ${data.claimantIdentityNumber}`, 70, nameY + 15, {
        width: 200,
        align: "center",
      });
    doc.text(`NRP/NIP: ${data.officerIdentityNumber}`, 325, nameY + 15, {
      width: 200,
      align: "center",
    });

    doc.end();
  });
}
