const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Pembayaran = sequelize.define(
  "pembayaran",
  {
    id_pembayaran: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    order_id: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    id_user: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    id_peserta: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    id_skema: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    metode_pembayaran: {
      type: DataTypes.STRING(50),
      allowNull: true,
      defaultValue: "midtrans_snap",
    },
    nominal: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    snap_token: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    snap_redirect_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    waktu_pembayaran: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    waktu_batas: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("pending", "paid", "expired", "cancelled"),
      defaultValue: "pending",
    },
    midtrans_response: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "pembayaran",
    timestamps: false,
  }
);

module.exports = Pembayaran;