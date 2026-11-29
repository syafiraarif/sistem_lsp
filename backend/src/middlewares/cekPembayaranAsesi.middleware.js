const {
  PesertaJadwal,
  Jadwal,
  Pembayaran,
  Apl01Asesmen,
  Apl02,
  Apl02Detail,
  Apl02Bukti,
} = require("../models");

const getIdUser = (req) => Number(req.user?.id_user || req.user?.id || 0);

const getIdPesertaFromRequest = async (req) => {
  const directId =
    req.params?.id_peserta ||
    req.body?.id_peserta ||
    req.query?.id_peserta;

  if (directId) return Number(directId);

  const idApl01 = req.params?.id_apl01 || req.body?.id_apl01;
  if (idApl01) {
    const apl01 = await Apl01Asesmen.findByPk(idApl01);
    return apl01?.id_peserta ? Number(apl01.id_peserta) : null;
  }

  const idApl02 = req.params?.id_apl02 || req.body?.id_apl02;
  if (idApl02) {
    const apl02 = await Apl02.findByPk(idApl02);
    return apl02?.id_peserta ? Number(apl02.id_peserta) : null;
  }

  const idDetail = req.body?.id_detail;
  if (idDetail) {
    const detail = await Apl02Detail.findByPk(idDetail);
    if (!detail) return null;
    const apl02 = await Apl02.findByPk(detail.id_apl02);
    return apl02?.id_peserta ? Number(apl02.id_peserta) : null;
  }

  const idBukti = req.params?.id_bukti;
  if (idBukti) {
    const bukti = await Apl02Bukti.findByPk(idBukti);
    if (!bukti) return null;
    const detail = await Apl02Detail.findByPk(bukti.id_detail);
    if (!detail) return null;
    const apl02 = await Apl02.findByPk(detail.id_apl02);
    return apl02?.id_peserta ? Number(apl02.id_peserta) : null;
  }

  return null;
};

const requirePaidAsesi = async (req, res, next) => {
  try {
    const id_user = getIdUser(req);
    if (!id_user) {
      return res.status(401).json({
        success: false,
        message: "Sesi Asesi tidak valid. Silakan login kembali.",
      });
    }

    const id_peserta = await getIdPesertaFromRequest(req);
    if (!id_peserta) {
      return res.status(400).json({
        success: false,
        message: "ID peserta wajib disertakan untuk mengakses tahapan asesmen.",
      });
    }

    const peserta = await PesertaJadwal.findOne({
      where: { id_peserta, id_user },
    });

    if (!peserta) {
      return res.status(404).json({
        success: false,
        message: "Pendaftaran jadwal tidak ditemukan atau bukan milik akun Anda.",
      });
    }

    const jadwal = await Jadwal.findByPk(peserta.id_jadwal);
    if (!jadwal) {
      return res.status(404).json({
        success: false,
        message: "Jadwal sertifikasi tidak ditemukan.",
      });
    }

    const requestedIdSkema = Number(
      req.params?.id_skema || req.body?.id_skema || req.query?.id_skema || 0
    );
    if (requestedIdSkema && requestedIdSkema !== Number(jadwal.id_skema)) {
      return res.status(403).json({
        success: false,
        code: "SCHEDULE_MISMATCH",
        message: "Skema pada permintaan tidak sesuai dengan jadwal peserta yang dipilih.",
      });
    }

    const requestedIdJadwal = Number(req.params?.id_jadwal || 0);
    if (requestedIdJadwal && requestedIdJadwal !== Number(peserta.id_jadwal)) {
      return res.status(403).json({
        success: false,
        code: "SCHEDULE_MISMATCH",
        message: "Jadwal pada permintaan tidak sesuai dengan pendaftaran peserta.",
      });
    }

    const pembayaran = await Pembayaran.findOne({
      where: {
        id_user,
        id_peserta,
        id_skema: jadwal.id_skema,
        status: "paid",
      },
      order: [["id_pembayaran", "DESC"]],
    });

    if (!pembayaran) {
      return res.status(403).json({
        success: false,
        code: "PAYMENT_REQUIRED",
        message:
          "Akses asesmen belum tersedia. Selesaikan pembayaran jadwal ini dan tunggu persetujuan Admin terlebih dahulu.",
        data: {
          id_peserta,
          id_jadwal: peserta.id_jadwal,
          id_skema: jadwal.id_skema,
        },
      });
    }

    req.asesiPeserta = peserta;
    req.asesiPembayaran = pembayaran;
    return next();
  } catch (err) {
    console.error("CEK PEMBAYARAN ASESI ERROR:", err);
    return res.status(500).json({
      success: false,
      message: "Gagal memeriksa status pembayaran sebelum membuka asesmen.",
    });
  }
};

const requireAnyPaidAsesi = async (req, res, next) => {
  try {
    const id_user = getIdUser(req);
    if (!id_user) {
      return res.status(401).json({
        success: false,
        message: "Sesi Asesi tidak valid. Silakan login kembali.",
      });
    }

    const requestedIdPeserta = Number(
      req.query?.id_peserta || req.params?.id_peserta || 0
    );
    const wherePembayaran = {
      id_user,
      status: "paid",
    };

    if (requestedIdPeserta) {
      wherePembayaran.id_peserta = requestedIdPeserta;
    }

    const pembayaran = await Pembayaran.findOne({
      where: wherePembayaran,
      order: [["id_pembayaran", "DESC"]],
    });

    if (!pembayaran || !pembayaran.id_peserta) {
      return res.status(403).json({
        success: false,
        code: "PAYMENT_REQUIRED",
        message:
          "Hasil asesmen belum tersedia karena belum ada pembayaran untuk jadwal ini yang disetujui Admin.",
      });
    }

    const peserta = await PesertaJadwal.findOne({
      where: {
        id_peserta: pembayaran.id_peserta,
        id_user,
      },
    });

    if (!peserta) {
      return res.status(403).json({
        success: false,
        code: "PAYMENT_REQUIRED",
        message: "Pendaftaran jadwal tidak ditemukan untuk pembayaran yang disetujui.",
      });
    }

    if (!req.query.id_peserta && !req.params.id_peserta) {
      req.query.id_peserta = String(peserta.id_peserta);
    }

    req.asesiPeserta = peserta;
    req.asesiPembayaran = pembayaran;
    return next();
  } catch (err) {
    console.error("CEK PEMBAYARAN ASESI ERROR:", err);
    return res.status(500).json({
      success: false,
      message: "Gagal memeriksa status pembayaran Asesi.",
    });
  }
};

module.exports = {
  requirePaidAsesi,
  requireAnyPaidAsesi,
};
