const Pembayaran = require("../../models/pembayaran.model");
const Skema = require("../../models/skema.model");
const { coreApi } = require("../../config/midtrans");
const response = require("../../utils/response.util");

exports.getAll = async (req, res) => {
  try {
    const data = await Pembayaran.findAll({
      include: [
        {
          model: Skema,
          as: "skema",
          required: false,
          attributes: ["id_skema", "kode_skema", "judul_skema"],
        },
      ],
      order: [["id_pembayaran", "DESC"]],
    });

    return response.success(res, "List pembayaran", data);
  } catch (err) {
    console.error("GET ALL PEMBAYARAN ERROR:", err);
    return response.error(res, err.message);
  }
};

exports.syncMidtransStatus = async (req, res) => {
  try {
    const pembayaran = await Pembayaran.findByPk(req.params.id);
    if (!pembayaran || !pembayaran.order_id) {
      return response.error(res, "Transaksi Midtrans tidak ditemukan", 404);
    }

    const midtransStatus = await coreApi.transaction.status(pembayaran.order_id);
    const txStatus = midtransStatus.transaction_status;

    let newStatus = pembayaran.status;
    if (["capture", "settlement"].includes(txStatus)) {
      newStatus = "paid";
    } else if (txStatus === "expire") {
      newStatus = "expired";
    } else if (["cancel", "deny"].includes(txStatus)) {
      newStatus = "cancelled";
    }

    await pembayaran.update({
      status: newStatus,
      metode_pembayaran: midtransStatus.payment_type || pembayaran.metode_pembayaran,
      waktu_pembayaran: newStatus === "paid" ? new Date() : pembayaran.waktu_pembayaran,
      midtrans_response: JSON.stringify(midtransStatus),
    });

    return response.success(res, `Status disinkronkan: ${newStatus}`, pembayaran);
  } catch (err) {
    console.error("SYNC MIDTRANS ERROR:", err);
    return response.error(res, err.message);
  }
};