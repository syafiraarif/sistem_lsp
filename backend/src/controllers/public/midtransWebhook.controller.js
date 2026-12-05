const crypto = require("crypto");
const Pembayaran = require("../../models/pembayaran.model");
require("dotenv").config();

exports.handleNotification = async (req, res) => {
  try {
    const notification = req.body;

    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status,
      payment_type,
      settlement_time,
    } = notification;

    // 1. Verifikasi Signature Key Midtrans (Keamanan Kritis)
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    const expectedSignature = crypto
      .createHash("sha512")
      .update(`${order_id}${status_code}${gross_amount}${serverKey}`)
      .digest("hex");

    if (signature_key !== expectedSignature) {
      console.warn(`INVALID MIDTRANS SIGNATURE untuk Order ID: ${order_id}`);
      return res.status(403).json({ status: "error", message: "Invalid signature" });
    }

    // 2. Cari transaksi di database
    const pembayaran = await Pembayaran.findOne({ where: { order_id } });
    if (!pembayaran) {
      return res.status(404).json({ status: "error", message: "Order ID tidak ditemukan" });
    }

    // Idempotency: jika sudah paid, jangan timpa ulang
    if (pembayaran.status === "paid") {
      return res.status(200).json({ status: "ok", message: "Already paid" });
    }

    // 3. Mapping status Midtrans ke status database LSP
    let updatedStatus = pembayaran.status;
    if (transaction_status === "capture") {
      if (fraud_status === "accept") {
        updatedStatus = "paid";
      }
    } else if (transaction_status === "settlement") {
      updatedStatus = "paid";
    } else if (["cancel", "deny"].includes(transaction_status)) {
      updatedStatus = "cancelled";
    } else if (transaction_status === "expire") {
      updatedStatus = "expired";
    } else if (transaction_status === "pending") {
      updatedStatus = "pending";
    }

    // 4. Update record pembayaran
    await pembayaran.update({
      status: updatedStatus,
      metode_pembayaran: payment_type || pembayaran.metode_pembayaran,
      waktu_pembayaran:
        updatedStatus === "paid"
          ? settlement_time
            ? new Date(settlement_time)
            : new Date()
          : pembayaran.waktu_pembayaran,
      midtrans_response: JSON.stringify(notification),
    });

    return res.status(200).json({ status: "ok" });
  } catch (err) {
    console.error("MIDTRANS WEBHOOK ERROR:", err);
    return res.status(500).json({ status: "error", message: err.message });
  }
};