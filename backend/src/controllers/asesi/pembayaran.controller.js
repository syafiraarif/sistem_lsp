const { Op } = require("sequelize");
const { snap, coreApi } = require("../../config/midtrans");

const Skema = require("../../models/skema.model");
const BiayaUji = require("../../models/biayaUji.model");
const Pembayaran = require("../../models/pembayaran.model");
const PesertaJadwal = require("../../models/pesertaJadwal.model");
const Jadwal = require("../../models/jadwal.model");
const User = require("../../models/user.model");
const ProfileAsesi = require("../../models/profileAsesi.model");
const response = require("../../utils/response.util");

const safeNumber = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
};

const findPesertaByUserAndSkema = async ({ id_user, id_skema, id_peserta = null }) => {
  return await PesertaJadwal.findOne({
    where: {
      id_user,
      ...(id_peserta ? { id_peserta } : {}),
    },
    include: [
      {
        model: Jadwal,
        as: "jadwal",
        where: { id_skema },
      },
    ],
    order: [["id_peserta", "DESC"]],
  });
};

const buildBelumBayarPayload = ({ id_user, id_peserta = null, id_skema }) => ({
  id_pembayaran: null,
  order_id: null,
  id_user: id_user || null,
  id_peserta: id_peserta || null,
  id_skema: safeNumber(id_skema),
  status: "belum bayar",
  metode_pembayaran: null,
  nominal: 0,
  snap_token: null,
  snap_redirect_url: null,
  waktu_batas: null,
  waktu_pembayaran: null,
});

/* ===============================
1. GET DETAIL PEMBAYARAN
GET /api/asesi/pembayaran/:id_skema/detail
================================ */
exports.getDetailPembayaran = async (req, res) => {
  try {
    const { id_skema } = req.params;
    if (!id_skema) return response.error(res, "ID skema wajib diisi", 400);

    const skema = await Skema.findByPk(id_skema, {
      attributes: ["id_skema", "judul_skema", "kode_skema"],
    });
    if (!skema) return response.error(res, "Skema tidak ditemukan", 404);

    const biaya = await BiayaUji.findOne({
      where: { id_skema },
      order: [["id_biaya", "DESC"]],
    });

    return response.success(res, "Detail pembayaran", {
      skema: skema.judul_skema,
      kode_skema: skema.kode_skema,
      harga: Number(biaya?.nominal || 0),
    });
  } catch (err) {
    console.error("GET DETAIL PEMBAYARAN ERROR:", err);
    return response.error(res, err.message);
  }
};

/* ===============================
2. BUAT TRANSAKSI MIDTRANS SNAP
POST /api/asesi/pembayaran/create-transaction
================================ */
exports.createMidtransTransaction = async (req, res) => {
  try {
    const id_user = req.user.id_user;
    const id_skema = safeNumber(req.body.id_skema);
    const id_peserta = safeNumber(req.body.id_peserta);

    if (!id_skema) {
      return response.error(res, "ID skema wajib diisi", 400);
    }

    const skema = await Skema.findByPk(id_skema);
    if (!skema) return response.error(res, "Skema tidak ditemukan", 404);

    const peserta = await findPesertaByUserAndSkema({ id_user, id_skema, id_peserta });
    if (!peserta) {
      return response.error(res, "Kamu belum memilih jadwal untuk skema ini", 400);
    }

    const biaya = await BiayaUji.findOne({
      where: { id_skema },
      order: [["id_biaya", "DESC"]],
    });
    if (!biaya || Number(biaya.nominal) <= 0) {
      return response.error(res, "Biaya uji untuk skema ini belum diatur", 404);
    }

    // Cek transaksi aktif yang sudah ada
    const existing = await Pembayaran.findOne({
      where: {
        id_user,
        id_peserta: peserta.id_peserta,
        id_skema,
        status: { [Op.in]: ["pending", "paid"] },
      },
      order: [["id_pembayaran", "DESC"]],
    });

    if (existing) {
      if (existing.status === "paid") {
        return response.error(res, "Pembayaran untuk jadwal ini sudah lunas", 409);
      }

      if (existing.snap_token && existing.waktu_batas && new Date(existing.waktu_batas) > new Date()) {
        return response.success(res, "Melanjutkan transaksi pembayaran yang aktif", existing);
      } else {
        await existing.update({ status: "expired" });
      }
    }

    // Ambil data profil asesi untuk Customer Details Midtrans
    const user = await User.findByPk(id_user, {
      include: [{ model: ProfileAsesi, as: "profileAsesi" }],
    });

    const grossAmount = Math.round(Number(biaya.nominal));
    const orderId = `LSP-${peserta.id_peserta}-${Date.now()}`;
    const waktuBatas = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 jam

    const parameter = {
      transaction_details: {
        order_id: orderId,
        gross_amount: grossAmount,
      },
      item_details: [
        {
          id: `SKEMA-${skema.id_skema}`,
          price: grossAmount,
          quantity: 1,
          name: `Uji Kompetensi: ${skema.judul_skema}`.substring(0, 50),
        },
      ],
      customer_details: {
        first_name: user?.profileAsesi?.nama_lengkap || user?.username || "Asesi LSP",
        email: user?.email || "asesi@lsp.id",
        phone: user?.profileAsesi?.no_hp || "08123456789",
      },
      expiry: {
        unit: "hours",
        duration: 24,
      },
    };

    // Jika APP_URL diisi di backend/.env (misal URL ngrok atau domain deploy),
    // arahkan webhook khusus transaksi LSP ini tanpa mengganggu web lain di akun Midtrans yang sama
    const options = process.env.APP_URL
      ? {
          headers: {
            "X-Override-Notification": `${process.env.APP_URL}/api/public/midtrans/notification`,
          },
        }
      : undefined;

    const transaction = await snap.createTransaction(parameter, options);

    const pembayaran = await Pembayaran.create({
      order_id: orderId,
      id_user,
      id_peserta: peserta.id_peserta,
      id_skema,
      metode_pembayaran: "midtrans_snap",
      nominal: grossAmount,
      snap_token: transaction.token,
      snap_redirect_url: transaction.redirect_url,
      status: "pending",
      waktu_batas: waktuBatas,
    });

    return response.success(res, "Transaksi Midtrans berhasil dibuat", pembayaran);
  } catch (err) {
    console.error("CREATE MIDTRANS TRANSACTION ERROR:", err);
    return response.error(res, err.message || "Gagal membuat transaksi pembayaran", 500);
  }
};

/* ===============================
3. GET STATUS PEMBAYARAN (+ AUTO SYNC KE MIDTRANS JIKA PENDING)
GET /api/asesi/pembayaran/:id_skema/status
================================ */
exports.getStatusPembayaran = async (req, res) => {
  try {
    const id_user = req.user.id_user;
    const id_skema = safeNumber(req.params.id_skema);

    if (!id_skema) return response.error(res, "ID skema wajib diisi", 400);

    const requestedPesertaId = safeNumber(req.query.id_peserta);
    const peserta = await findPesertaByUserAndSkema({
      id_user,
      id_skema,
      id_peserta: requestedPesertaId,
    });

    if (!peserta) {
      return response.success(
        res,
        "Belum memilih jadwal untuk skema ini",
        buildBelumBayarPayload({ id_user, id_peserta: null, id_skema })
      );
    }

    const pembayaran = await Pembayaran.findOne({
      where: {
        id_user,
        id_peserta: peserta.id_peserta,
        id_skema,
      },
      order: [["id_pembayaran", "DESC"]],
    });

    if (!pembayaran) {
      return response.success(
        res,
        "Belum ada pembayaran untuk skema ini",
        buildBelumBayarPayload({ id_user, id_peserta: peserta.id_peserta, id_skema })
      );
    }

    // Fallback: cek langsung ke server Midtrans jika webhook belum masuk
    if (pembayaran.status === "pending" && pembayaran.order_id) {
      try {
        const midtransStatus = await coreApi.transaction.status(pembayaran.order_id);
        const txStatus = midtransStatus.transaction_status;
        const fraudStatus = midtransStatus.fraud_status;

        let newStatus = pembayaran.status;
        if (txStatus === "capture" || txStatus === "settlement") {
          if (fraudStatus === "accept" || !fraudStatus) newStatus = "paid";
        } else if (txStatus === "expire") {
          newStatus = "expired";
        } else if (["cancel", "deny"].includes(txStatus)) {
          newStatus = "cancelled";
        }

        if (newStatus !== pembayaran.status) {
          await pembayaran.update({
            status: newStatus,
            metode_pembayaran: midtransStatus.payment_type || pembayaran.metode_pembayaran,
            waktu_pembayaran: newStatus === "paid" ? new Date() : pembayaran.waktu_pembayaran,
            midtrans_response: JSON.stringify(midtransStatus),
          });
        }
      } catch (syncErr) {
        // Abaikan jika transaksi belum dipilih metode bayarnya di popup Midtrans (404 dari Midtrans)
      }
    }

    return response.success(res, "Status pembayaran", pembayaran);
  } catch (err) {
    console.error("GET STATUS PEMBAYARAN ERROR:", err);
    return response.error(res, "Gagal mengambil status pembayaran", 500);
  }
};