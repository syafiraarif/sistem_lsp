const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const {
  FrAk04,
  FrAk03,
  FrAk03Detail,
  PesertaJadwal,
  Jadwal,
  Skema,
  Tuk,
  ProfileAsesi,
  ProfileAsesor,
  JadwalAsesor,
} = require("../../models");

const KOMPONEN_AK03_DEFAULT = [
  "Saya mendapatkan penjelasan yang cukup memadai mengenai proses asesmen/uji kompetensi",
  "Saya diberikan kesempatan untuk mempelajari standar kompetensi yang akan diujikan dan menilai diri sendiri terhadap pencapaiannya",
  "Asesor memberikan kesempatan untuk mendiskusikan/menegosiasikan metoda, instrumen dan sumber asesmen serta jadwal asesmen",
  "Asesor berusaha menggali seluruh bukti pendukung yang sesuai dengan latar belakang pelatihan dan pengalaman yang saya miliki",
  "Saya sepenuhnya diberikan kesempatan untuk mendemonstrasikan kompetensi yang saya miliki selama asesmen",
  "Saya mendapatkan penjelasan yang memadai mengenai keputusan asesmen",
  "Asesor memberikan umpan balik yang mendukung setelah asesmen serta tindak lanjut",
  "Asesor bersama saya mempelajari semua dokumen asesmen serta menandatanganinya",
  "Saya mendapatkan jaminan kerahasiaan hasil asesmen serta penjelasan penanganan dokumen asesmen",
  "Asesor menggunakan keterampilan komunikasi yang efektif selama asesmen",
];

const getAsesorByJadwal = async (id_jadwal) => {
  if (!id_jadwal) return null;
  const jadwalAsesor = await JadwalAsesor.findOne({
    where: { id_jadwal, jenis_tugas: "asesor_penguji", status: "aktif" },
  });
  if (!jadwalAsesor) return null;
  const idAsesor = jadwalAsesor.id_asesor || jadwalAsesor.id_user;
  if (!idAsesor) return null;
  return ProfileAsesor.findByPk(idAsesor);
};

// Mendukung pencarian berdasarkan id_peserta maupun fallback id_user
const getPesertaContext = async (idParam) => {
  let peserta = await PesertaJadwal.findOne({
    where: { id_peserta: idParam },
    include: [
      {
        model: Jadwal,
        as: "jadwal",
        include: [
          { model: Skema, as: "skema" },
          { model: Tuk, as: "tuk" },
        ],
      },
      { model: ProfileAsesi, as: "profileAsesi" },
    ],
  });

  if (!peserta) {
    peserta = await PesertaJadwal.findOne({
      where: { id_user: idParam },
      order: [["id_peserta", "DESC"]],
      include: [
        {
          model: Jadwal,
          as: "jadwal",
          include: [
            { model: Skema, as: "skema" },
            { model: Tuk, as: "tuk" },
          ],
        },
        { model: ProfileAsesi, as: "profileAsesi" },
      ],
    });
  }

  if (!peserta) return null;

  let asesor = null;
  if (peserta.id_asesor) {
    asesor = await ProfileAsesor.findByPk(peserta.id_asesor);
  }
  if (!asesor) {
    asesor = await getAsesorByJadwal(peserta.id_jadwal);
  }
  return { peserta, asesor };
};

const formatTanggal = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const normalizeFilePath = (value) => {
  if (!value) return "";
  const stringValue = String(value);
  if (path.isAbsolute(stringValue) && fs.existsSync(stringValue)) return stringValue;
  const cleaned = stringValue.replace(/^[/\\]+/, "");
  const candidates = [
    path.join(process.cwd(), cleaned),
    path.join(process.cwd(), "uploads", cleaned.replace(/^uploads[/\\]/, "")),
    path.join(process.cwd(), "public", cleaned),
    path.join(__dirname, "../../../", cleaned),
    path.join(__dirname, "../../../frontend/src/assets", cleaned),
    path.join(__dirname, "../../../frontend/src/assets/images", cleaned),
  ];
  return candidates.find((filePath) => fs.existsSync(filePath)) || "";
};

const safeText = (value) => {
  if (value === undefined || value === null || value === "") return "-";
  return String(value);
};

// Helper gambar PDF yang sama untuk FR.AK.04 & FR.AK.03
const createPdfHelpers = (doc, LEFT, CONTENT_WIDTH) => {
  const drawCell = (x, y, width, height, text = "", options = {}) => {
    const {
      fontSize = 7.5,
      bold = false,
      align = "left",
      valign = "center",
      padding = 5,
      fill = null,
      lineWidth = 0.7,
    } = options;

    if (fill) {
      doc.save().fillColor(fill).rect(x, y, width, height).fill().restore();
    }
    doc
      .save()
      .lineWidth(lineWidth)
      .strokeColor("#000000")
      .rect(x, y, width, height)
      .stroke()
      .restore();

    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(fontSize).fillColor("#000000");

    const value = safeText(text);
    const textWidth = Math.max(width - padding * 2, 8);
    const textHeight = doc.heightOfString(value, { width: textWidth, align, lineGap: 1 });
    let textY = y + padding;
    if (valign === "center") textY = y + Math.max(padding, (height - textHeight) / 2);
    if (valign === "bottom") textY = y + height - textHeight - padding;

    doc.text(value, x + padding, textY, {
      width: textWidth,
      height: Math.max(height - padding * 2, 8),
      align,
      lineGap: 1,
    });
  };

  const drawCheckbox = (x, y, width, height, checked) => {
    const boxSize = 9.5;
    const boxX = x + (width - boxSize) / 2;
    const boxY = y + (height - boxSize) / 2;
    doc
      .save()
      .lineWidth(0.8)
      .strokeColor("#000000")
      .rect(boxX, boxY, boxSize, boxSize)
      .stroke()
      .restore();

    if (checked) {
      doc
        .save()
        .lineWidth(1.1)
        .lineCap("round")
        .lineJoin("round")
        .strokeColor("#000000")
        .moveTo(boxX + 1.5, boxY + 5)
        .lineTo(boxX + 4.2, boxY + 7.5)
        .lineTo(boxX + 8, boxY + 2)
        .stroke()
        .restore();
    }
  };

  const drawSignature = (value, x, y, width, height) => {
    const signaturePath = normalizeFilePath(value);
    if (!signaturePath) return;
    try {
      const imageWidth = Math.min(125, width - 16);
      const imageHeight = Math.min(55, height - 12);
      const imageX = x + (width - imageWidth) / 2;
      const imageY = y + (height - imageHeight) / 2;
      doc.image(signaturePath, imageX, imageY, {
        fit: [imageWidth, imageHeight],
        align: "center",
        valign: "center",
      });
    } catch {
      // Abaikan jika file ttd tidak valid
    }
  };

  // Header Logo LSP & BNSP sesuai contoh screenshot
  const drawLspBnspHeader = (startY) => {
    let y = startY;
    const lspLogoPath =
      normalizeFilePath("logo-lsp.png") || normalizeFilePath("logo.png");
    const bnspLogoPath = normalizeFilePath("logo-bnsp.png");

    if (lspLogoPath) {
      try {
        doc.image(lspLogoPath, LEFT, y, { fit: [210, 44], align: "left", valign: "center" });
      } catch {}
    } else {
      doc.font("Helvetica-Bold").fontSize(10).fillColor("#0F4C81")
        .text("PUSTAKA ILMIAH ELEKTRONIK", LEFT, y + 6, { width: 230 });
      doc.font("Helvetica-Bold").fontSize(8).fillColor("#D97706")
        .text("Lembaga Sertifikasi Profesi", LEFT + 24, y + 19, { width: 200 });
    }

    if (bnspLogoPath) {
      try {
        doc.image(bnspLogoPath, LEFT + CONTENT_WIDTH - 95, y, {
          fit: [95, 44],
          align: "right",
          valign: "center",
        });
      } catch {}
    } else {
      doc.font("Helvetica-Bold").fontSize(15).fillColor("#000000")
        .text("BNSP", LEFT + CONTENT_WIDTH - 95, y + 6, { width: 95, align: "right" });
      doc.font("Helvetica").fontSize(5.5).fillColor("#000000")
        .text("BADAN NASIONAL SERTIFIKASI PROFESI", LEFT + CONTENT_WIDTH - 115, y + 24, {
          width: 115,
          align: "right",
        });
    }

    doc.fillColor("#000000");
    return y + 50;
  };

  return { drawCell, drawCheckbox, drawSignature, drawLspBnspHeader };
};

exports.getFrAk04ByPeserta = async (req, res) => {
  try {
    const idParam = Number(req.params.id_peserta);
    if (!idParam) {
      return res.status(400).json({ success: false, message: "ID peserta wajib diisi." });
    }

    const context = await getPesertaContext(idParam);
    if (!context) {
      return res.status(404).json({ success: false, message: "Peserta tidak ditemukan." });
    }

    const { peserta, asesor } = context;
    const realIdPeserta = peserta.id_peserta;
    const profile = peserta.profileAsesi;
    const jadwal = peserta.jadwal;
    const skema = jadwal?.skema;
    const tuk = jadwal?.tuk;

    const data = await FrAk04.findOne({ where: { id_peserta: realIdPeserta } });
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: "FR.AK.04 belum diisi oleh Asesi." });
    }

    const dataAk03 = await FrAk03.findOne({
      where: { id_peserta: realIdPeserta },
      include: [{ model: FrAk03Detail, as: "detailAk03" }],
    });

    return res.status(200).json({
      success: true,
      message: "Data FR.AK.04 & FR.AK.03 berhasil diambil.",
      data: {
        id_fr_ak04: data.id_fr_ak04,
        id_peserta: realIdPeserta,
        id_jadwal: data.id_jadwal,
        id_skema: data.id_skema,
        id_tuk: data.id_tuk,
        tanggal_asesmen: data.tanggal_asesmen,
        proses_banding_dijelaskan: data.proses_banding_dijelaskan,
        diskusi_dengan_asesor: data.diskusi_dengan_asesor,
        melibatkan_orang_lain: data.melibatkan_orang_lain,
        alasan_banding: data.alasan_banding,
        ttd_asesi: data.ttd_asesi || profile?.ttd_path || null,
        nama_asesi: profile?.nama_lengkap || "-",
        nik: profile?.nik || "-",
        nama_asesor: asesor?.nama_lengkap || "-",
        kode_asesor: asesor?.no_reg_asesor || "-",
        nama_skema: skema?.judul_skema || "-",
        kode_skema: skema?.kode_skema || "-",
        nama_tuk: tuk?.nama_tuk || "-",
        skema: skema || {},
        tuk: tuk || {},
        jadwal: jadwal || {},
        peserta: peserta.toJSON(),
        profileAsesi: profile?.toJSON() || null,
        fr_ak03: dataAk03 ? dataAk03.toJSON() : null,
        is_submitted: true,
        can_submit: false,
      },
    });
  } catch (err) {
    console.error("GET FR.AK.04 ADMIN ERROR:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.generatePdfFrAk04 = async (req, res) => {
  try {
    const idParam = Number(req.params.id_peserta);
    if (!idParam) {
      return res.status(400).json({ success: false, message: "ID peserta wajib diisi." });
    }

    const context = await getPesertaContext(idParam);
    if (!context) {
      return res.status(404).json({ success: false, message: "Data peserta tidak ditemukan." });
    }

    const realIdPeserta = context.peserta.id_peserta;
    const data = await FrAk04.findOne({ where: { id_peserta: realIdPeserta } });
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: "Data FR.AK.04 belum diisi oleh Asesi." });
    }

    const PAGE_WIDTH = 595.28;
    const PAGE_HEIGHT = 841.89;
    const LEFT = 42;
    const RIGHT = 42;
    const TOP = 26;
    const CONTENT_WIDTH = PAGE_WIDTH - LEFT - RIGHT;

    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      bufferPages: true,
      info: {
        Title: `FR.AK.04 - ${context.peserta.profileAsesi?.nama_lengkap || "Asesi"}`,
      },
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=FR-AK-04-${realIdPeserta}.pdf`
    );
    doc.pipe(res);

    const { drawCell, drawCheckbox, drawSignature, drawLspBnspHeader } =
      createPdfHelpers(doc, LEFT, CONTENT_WIDTH);

    const contextProfile = context.peserta.profileAsesi;
    const namaAsesi = contextProfile?.nama_lengkap || "-";
    const namaAsesor = context.asesor?.nama_lengkap || "-";
    const namaSkema = context.peserta.jadwal?.skema?.judul_skema || "-";
    const kodeSkema = context.peserta.jadwal?.skema?.kode_skema || "-";

    let currentY = drawLspBnspHeader(TOP);

    doc
      .font("Helvetica-Bold")
      .fontSize(10.5)
      .fillColor("#000000")
      .text("FR.AK.04. BANDING ASESMEN", LEFT, currentY, {
        width: CONTENT_WIDTH,
        align: "left",
      });
    currentY += 18;

    // Tabel Identitas (Format baris menyatu seperti contoh FR.AK.04)
    const drawIdentitasRow = (label, value) => {
      const h = 21;
      doc.save().lineWidth(0.7).strokeColor("#000000").rect(LEFT, currentY, CONTENT_WIDTH, h).stroke().restore();
      doc.font("Helvetica").fontSize(8).fillColor("#000000")
        .text(`${label} : ${safeText(value)}`, LEFT + 6, currentY + 6.5, {
          width: CONTENT_WIDTH - 12,
          lineBreak: false,
        });
      currentY += h;
    };

    drawIdentitasRow("Nama Asesi", namaAsesi);
    drawIdentitasRow("Nama Asesor", namaAsesor);
    drawIdentitasRow("Tanggal Asesmen", formatTanggal(data.tanggal_asesmen));

    // Header Pertanyaan YA / TIDAK
    const yesWidth = 58;
    const noAnswerWidth = 58;
    const questionWidth = CONTENT_WIDTH - yesWidth - noAnswerWidth;

    drawCell(
      LEFT,
      currentY,
      questionWidth,
      24,
      "Jawablah dengan Ya atau Tidak pertanyaan-pertanyaan berikut ini :",
      { fontSize: 7.8, align: "left", padding: 6 }
    );
    drawCell(LEFT + questionWidth, currentY, yesWidth, 24, "YA", {
      fontSize: 7.8,
      align: "center",
    });
    drawCell(LEFT + questionWidth + yesWidth, currentY, noAnswerWidth, 24, "TIDAK", {
      fontSize: 7.8,
      align: "center",
    });
    currentY += 24;

    const questionRows = [
      {
        text: "Apakah Proses Banding telah dijelaskan kepada Anda?",
        value: data.proses_banding_dijelaskan,
      },
      {
        text: "Apakah Anda telah mendiskusikan Banding dengan Asesor?",
        value: data.diskusi_dengan_asesor,
      },
      {
        text: 'Apakah Anda mau melibatkan "orang lain" membantu Anda dalam Proses Banding?',
        value: data.melibatkan_orang_lain,
      },
    ];

    questionRows.forEach((item) => {
      const textHeight = doc.heightOfString(item.text, {
        width: questionWidth - 12,
        fontSize: 7.8,
      });
      const rowHeight = Math.max(28, textHeight + 12);

      drawCell(LEFT, currentY, questionWidth, rowHeight, item.text, {
        fontSize: 7.8,
        padding: 6,
      });
      drawCell(LEFT + questionWidth, currentY, yesWidth, rowHeight, "", {
        padding: 0,
      });
      drawCheckbox(
        LEFT + questionWidth,
        currentY,
        yesWidth,
        rowHeight,
        item.value === "ya"
      );
      drawCell(LEFT + questionWidth + yesWidth, currentY, noAnswerWidth, rowHeight, "", {
        padding: 0,
      });
      drawCheckbox(
        LEFT + questionWidth + yesWidth,
        currentY,
        noAnswerWidth,
        rowHeight,
        item.value === "tidak"
      );

      currentY += rowHeight;
    });

    // Blok Skema Sertifikasi
    const skemaBlockH = 54;
    doc
      .save()
      .lineWidth(0.7)
      .strokeColor("#000000")
      .rect(LEFT, currentY, CONTENT_WIDTH, skemaBlockH)
      .stroke()
      .restore();
    doc.font("Helvetica").fontSize(7.8).fillColor("#000000");
    doc.text(
      "Banding ini diajukan atas Keputusan Asesmen yang dibuat terhadap Skema Sertifikasi (Kualifikasi/Klaster/Okupasi) berikut :",
      LEFT + 6,
      currentY + 5,
      { width: CONTENT_WIDTH - 12 }
    );
    doc.text(`Skema Sertifikasi      : ${safeText(namaSkema)}`, LEFT + 6, currentY + 26, {
      width: CONTENT_WIDTH - 12,
    });
    doc.text(`No. Skema Sertifikasi : ${safeText(kodeSkema)}`, LEFT + 6, currentY + 39, {
      width: CONTENT_WIDTH - 12,
    });
    currentY += skemaBlockH;

    // Blok Alasan Banding
    const reasonText = data.alasan_banding || "-";
    const reasonHeight = Math.max(
      95,
      doc.heightOfString(reasonText, { width: CONTENT_WIDTH - 14, fontSize: 7.8 }) + 28
    );
    doc
      .save()
      .lineWidth(0.7)
      .strokeColor("#000000")
      .rect(LEFT, currentY, CONTENT_WIDTH, reasonHeight)
      .stroke()
      .restore();
    doc
      .font("Helvetica")
      .fontSize(7.8)
      .fillColor("#000000")
      .text("Banding ini diajukan atas alasan sebagai berikut :", LEFT + 6, currentY + 6, {
        width: CONTENT_WIDTH - 12,
      });
    doc.text(reasonText, LEFT + 6, currentY + 22, {
      width: CONTENT_WIDTH - 12,
      lineGap: 1.5,
    });
    currentY += reasonHeight;

    // Blok Hak Mengajukan Banding
    const hakH = 30;
    drawCell(
      LEFT,
      currentY,
      CONTENT_WIDTH,
      hakH,
      "Anda mempunyai hak mengajukan banding jika Anda menilai Proses Asesmen tidak sesuai SOP dan tidak memenuhi Prinsip Asesmen.",
      { fontSize: 7.8, padding: 6 }
    );
    currentY += hakH;

    // Blok Tanda Tangan Asesi & Tanggal
    const ttdH = 95;
    doc
      .save()
      .lineWidth(0.7)
      .strokeColor("#000000")
      .rect(LEFT, currentY, CONTENT_WIDTH, ttdH)
      .stroke()
      .restore();

    drawSignature(
      data.ttd_asesi || contextProfile?.ttd_path,
      LEFT + 95,
      currentY + 12,
      130,
      45
    );

    doc.font("Helvetica").fontSize(7.8).fillColor("#000000");
    doc.text(
      `Tanda tangan Asesi : ${namaAsesi !== "-" ? namaAsesi : ".................................................."}`,
      LEFT + 6,
      currentY + 58,
      { width: 270, lineBreak: false }
    );
    doc.text(
      `Tanggal : ${formatTanggal(data.tanggal_asesmen)}`,
      LEFT + 280,
      currentY + 58,
      { width: CONTENT_WIDTH - 286, lineBreak: false }
    );

    const pageRange = doc.bufferedPageRange();
    if (pageRange && pageRange.count > 1) {
      for (
        let pageIndex = pageRange.start;
        pageIndex < pageRange.start + pageRange.count;
        pageIndex += 1
      ) {
        doc.switchToPage(pageIndex);
        doc
          .font("Helvetica")
          .fontSize(6)
          .fillColor("#555555")
          .text(
            `Halaman ${pageIndex - pageRange.start + 1} dari ${pageRange.count}`,
            LEFT,
            PAGE_HEIGHT - 16,
            { width: CONTENT_WIDTH, align: "center", lineBreak: false }
          );
      }
    }

    doc.fillColor("#000000");
    doc.end();
  } catch (err) {
    console.error("GENERATE PDF FR.AK.04 ADMIN ERROR:", err);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }
};

exports.generatePdfFrAk03 = async (req, res) => {
  try {
    const idParam = Number(req.params.id_peserta);
    if (!idParam) {
      return res.status(400).json({ success: false, message: "ID peserta wajib diisi." });
    }

    const context = await getPesertaContext(idParam);
    if (!context) {
      return res.status(404).json({ success: false, message: "Data peserta tidak ditemukan." });
    }

    const realIdPeserta = context.peserta.id_peserta;
    const dataAk03 = await FrAk03.findOne({
      where: { id_peserta: realIdPeserta },
      include: [{ model: FrAk03Detail, as: "detailAk03" }],
    });

    if (!dataAk03) {
      return res
        .status(404)
        .json({ success: false, message: "Data FR.AK.03 belum diisi oleh Asesi." });
    }

    const PAGE_WIDTH = 595.28;
    const PAGE_HEIGHT = 841.89;
    const LEFT = 40;
    const RIGHT = 40;
    const TOP = 24;
    const CONTENT_WIDTH = PAGE_WIDTH - LEFT - RIGHT;

    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      bufferPages: true,
      info: {
        Title: `FR.AK.03 - ${context.peserta.profileAsesi?.nama_lengkap || "Asesi"}`,
      },
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=FR-AK-03-${realIdPeserta}.pdf`
    );
    doc.pipe(res);

    const { drawCell, drawCheckbox, drawLspBnspHeader } =
      createPdfHelpers(doc, LEFT, CONTENT_WIDTH);

    const profile = context.peserta.profileAsesi;
    const jadwal = context.peserta.jadwal;
    const skema = jadwal?.skema;
    const tuk = jadwal?.tuk;
    const namaAsesi = profile?.nama_lengkap || "-";
    const namaAsesor = context.asesor?.nama_lengkap || "-";
    const judulSkema = skema?.judul_skema || "-";
    const nomorSkema = skema?.kode_skema || "-";
    const namaTuk = tuk?.nama_tuk || "Sewaktu/Tempat Kerja/Mandiri*";

    let currentY = drawLspBnspHeader(TOP);

    doc
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .fillColor("#000000")
      .text("FR.AK.03. UMPAN BALIK DAN CATATAN ASESMEN", LEFT, currentY, {
        width: CONTENT_WIDTH,
        align: "left",
      });
    currentY += 15;

    // Tabel Header Identitas sesuai screenshot FR.AK.03
    const col1W = 120;
    const col2W = 55;
    const col3W = 14;
    const col4W = CONTENT_WIDTH - col1W - col2W - col3W;

    drawCell(LEFT, currentY, col1W, 28, "Skema Sertifikasi\n(KKNI/Okupasi/Klaster)", {
      fontSize: 7.2,
    });
    drawCell(LEFT + col1W, currentY, col2W, 14, "Judul", { fontSize: 7.2 });
    drawCell(LEFT + col1W + col2W, currentY, col3W, 14, ":", {
      fontSize: 7.2,
      align: "center",
      padding: 1,
    });
    drawCell(LEFT + col1W + col2W + col3W, currentY, col4W, 14, judulSkema, {
      fontSize: 7.2,
    });

    drawCell(LEFT + col1W, currentY + 14, col2W, 14, "Nomor", { fontSize: 7.2 });
    drawCell(LEFT + col1W + col2W, currentY + 14, col3W, 14, ":", {
      fontSize: 7.2,
      align: "center",
      padding: 1,
    });
    drawCell(LEFT + col1W + col2W + col3W, currentY + 14, col4W, 14, nomorSkema, {
      fontSize: 7.2,
    });
    currentY += 28;

    const drawMetaRow = (label, value) => {
      const h = 15;
      drawCell(LEFT, currentY, col1W + col2W, h, label, { fontSize: 7.2 });
      drawCell(LEFT + col1W + col2W, currentY, col3W, h, ":", {
        fontSize: 7.2,
        align: "center",
        padding: 1,
      });
      drawCell(LEFT + col1W + col2W + col3W, currentY, col4W, h, value, {
        fontSize: 7.2,
      });
      currentY += h;
    };

    drawMetaRow("TUK", namaTuk);
    drawMetaRow("Nama Asesor", namaAsesor);
    drawMetaRow("Nama Asesi", namaAsesi);

    // Tanggal Asesmen (Mulai / Selesai)
    drawCell(LEFT, currentY, col1W, 28, "Tanggal Asesmen", { fontSize: 7.2 });
    drawCell(LEFT + col1W, currentY, col2W, 14, "Mulai", { fontSize: 7.2 });
    drawCell(LEFT + col1W + col2W, currentY, col3W, 14, ":", {
      fontSize: 7.2,
      align: "center",
      padding: 1,
    });
    drawCell(
      LEFT + col1W + col2W + col3W,
      currentY,
      col4W,
      14,
      formatTanggal(jadwal?.tanggal_mulai || jadwal?.tanggal_asesmen),
      { fontSize: 7.2 }
    );

    drawCell(LEFT + col1W, currentY + 14, col2W, 14, "Selesai", { fontSize: 7.2 });
    drawCell(LEFT + col1W + col2W, currentY + 14, col3W, 14, ":", {
      fontSize: 7.2,
      align: "center",
      padding: 1,
    });
    drawCell(
      LEFT + col1W + col2W + col3W,
      currentY + 14,
      col4W,
      14,
      formatTanggal(jadwal?.tanggal_selesai || jadwal?.tanggal_asesmen),
      { fontSize: 7.2 }
    );
    currentY += 35;

    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor("#000000")
      .text(
        "Umpan balik dari Asesi (diisi oleh Asesi setelah pengambilan keputusan):",
        LEFT,
        currentY,
        { width: CONTENT_WIDTH }
      );
    currentY += 13;

    // Tabel Komponen
    const catatanColW = 135;
    const hasilColW = 68;
    const yaColW = hasilColW / 2;
    const tidakColW = hasilColW / 2;
    const kompColW = CONTENT_WIDTH - hasilColW - catatanColW;

    drawCell(LEFT, currentY, kompColW, 28, "KOMPONEN", {
      bold: true,
      fontSize: 7.5,
      align: "center",
    });
    drawCell(LEFT + kompColW, currentY, hasilColW, 14, "Hasil", {
      bold: true,
      fontSize: 7.2,
      align: "center",
      padding: 2,
    });
    drawCell(LEFT + kompColW, currentY + 14, yaColW, 14, "Ya", {
      fontSize: 7,
      align: "center",
      padding: 1,
    });
    drawCell(LEFT + kompColW + yaColW, currentY + 14, tidakColW, 14, "Tidak", {
      fontSize: 7,
      align: "center",
      padding: 1,
    });
    drawCell(
      LEFT + kompColW + hasilColW,
      currentY,
      catatanColW,
      28,
      "Catatan/Komentar Asesi",
      { bold: true, fontSize: 7.2, align: "center" }
    );
    currentY += 28;

    const details = Array.isArray(dataAk03.detailAk03) ? dataAk03.detailAk03 : [];
    const rowsToRender =
      details.length > 0
        ? details
        : KOMPONEN_AK03_DEFAULT.map((komponen, idx) => ({
            no: idx + 1,
            komponen,
            jawaban: null,
            catatan: "",
          }));

    rowsToRender.forEach((row, idx) => {
      const textKomp =
        row.komponen || row.pertanyaan || KOMPONEN_AK03_DEFAULT[idx] || "-";
      const textCatatan = row.catatan || row.komentar || "";
      const hKomp = doc.heightOfString(textKomp, { width: kompColW - 8, fontSize: 7 });
      const hCat = doc.heightOfString(textCatatan || "-", {
        width: catatanColW - 8,
        fontSize: 7,
      });
      const rowH = Math.max(24, Math.max(hKomp, hCat) + 8);

      const rawAns = String(row.jawaban ?? row.hasil ?? "").toLowerCase();
      const isYa = rawAns === "ya" || rawAns === "true" || rawAns === "1";
      const isTidak = rawAns === "tidak" || rawAns === "false" || rawAns === "0";

      drawCell(LEFT, currentY, kompColW, rowH, textKomp, {
        fontSize: 7,
        padding: 4,
      });
      drawCell(LEFT + kompColW, currentY, yaColW, rowH, "", { padding: 0 });
      drawCheckbox(LEFT + kompColW, currentY, yaColW, rowH, isYa);
      drawCell(LEFT + kompColW + yaColW, currentY, tidakColW, rowH, "", {
        padding: 0,
      });
      drawCheckbox(LEFT + kompColW + yaColW, currentY, tidakColW, rowH, isTidak);
      drawCell(LEFT + kompColW + hasilColW, currentY, catatanColW, rowH, textCatatan, {
        fontSize: 7,
        padding: 4,
      });

      currentY += rowH;
    });

    // Catatan/komentar lainnya
    const catatanLain =
      dataAk03.catatan_tambahan || dataAk03.catatan_lainnya || dataAk03.catatan || "";
    const boxLainH = Math.max(58, doc.heightOfString(catatanLain, { width: CONTENT_WIDTH - 12, fontSize: 7.5 }) + 26);

    doc
      .save()
      .lineWidth(0.7)
      .strokeColor("#000000")
      .rect(LEFT, currentY, CONTENT_WIDTH, boxLainH)
      .stroke()
      .restore();
    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor("#000000")
      .text("Catatan/komentar lainnya (apabila ada):", LEFT + 6, currentY + 5, {
        width: CONTENT_WIDTH - 12,
      });
    if (catatanLain) {
      doc.text(catatanLain, LEFT + 6, currentY + 18, {
        width: CONTENT_WIDTH - 12,
        lineGap: 1.5,
      });
    }

    const pageRange = doc.bufferedPageRange();
    if (pageRange && pageRange.count > 1) {
      for (
        let pageIndex = pageRange.start;
        pageIndex < pageRange.start + pageRange.count;
        pageIndex += 1
      ) {
        doc.switchToPage(pageIndex);
        doc
          .font("Helvetica")
          .fontSize(6)
          .fillColor("#555555")
          .text(
            `Halaman ${pageIndex - pageRange.start + 1} dari ${pageRange.count}`,
            LEFT,
            PAGE_HEIGHT - 16,
            { width: CONTENT_WIDTH, align: "center", lineBreak: false }
          );
      }
    }

    doc.fillColor("#000000");
    doc.end();
  } catch (err) {
    console.error("GENERATE PDF FR.AK.03 ADMIN ERROR:", err);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }
};