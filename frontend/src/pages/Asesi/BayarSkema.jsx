// frontend/src/pages/Asesi/BayarSkema.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import SidebarAsesi from "../../components/sidebar/SidebarAsesi";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Clock,
  CreditCard,
  Loader2,
  RefreshCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:3000/api";
const MIDTRANS_CLIENT_KEY = import.meta.env.VITE_MIDTRANS_CLIENT_KEY || "";
const MIDTRANS_SNAP_URL =
  import.meta.env.VITE_MIDTRANS_SNAP_URL ||
  "https://app.sandbox.midtrans.com/snap/snap.js";

const normalizePaymentStatus = (status) => {
  const value = String(status || "belum bayar")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

  if (["cancelled", "expired"].includes(value)) return value;
  if (["unpaid", "belum_bayar"].includes(value)) return "belum bayar";
  return value;
};

export default function BayarSkema() {
  const { id_skema, id_peserta } = useParams();
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [payLoading, setPayLoading] = useState(false);
  const [snapReady, setSnapReady] = useState(false);

  const [skemaJudul, setSkemaJudul] = useState("");
  const [kodeSkema, setKodeSkema] = useState("");
  const [harga, setHarga] = useState(0);

  const [statusPembayaran, setStatusPembayaran] = useState("belum bayar");
  const [orderId, setOrderId] = useState(null);
  const [snapToken, setSnapToken] = useState(null);
  const [metode, setMetode] = useState("");
  const [waktuBatas, setWaktuBatas] = useState(null);
  const [waktuPembayaran, setWaktuPembayaran] = useState(null);
  const [nominalTerdaftar, setNominalTerdaftar] = useState(null);
  const [error, setError] = useState("");

  const requestRunningRef = useRef(false);
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  // 1. Load Midtrans Snap.js secara dinamis
  useEffect(() => {
    const existingScript = document.querySelector(`script[src="${MIDTRANS_SNAP_URL}"]`);
    if (existingScript) {
      setSnapReady(true);
      return;
    }

    const script = document.createElement("script");
    script.src = MIDTRANS_SNAP_URL;
    script.setAttribute("data-client-key", MIDTRANS_CLIENT_KEY);
    script.async = true;
    script.onload = () => setSnapReady(true);
    script.onerror = () => setError("Gagal memuat library pembayaran Midtrans.");
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id_skema, id_peserta]);

  const fetchData = async () => {
    if (requestRunningRef.current) return;
    try {
      requestRunningRef.current = true;
      setLoading(true);
      setError("");

      if (!token) {
        navigate("/login");
        return;
      }

      if (!id_peserta) {
        setError("ID pendaftaran jadwal tidak ditemukan. Silakan kembali ke Jadwal Saya.");
        return;
      }

      const participantQuery = `?id_peserta=${encodeURIComponent(id_peserta)}`;
      const detailRes = await axios.get(
        `${API_BASE}/asesi/pembayaran/${id_skema}/detail${participantQuery}`,
        { headers }
      );
      const detail = detailRes.data?.data || {};

      setSkemaJudul(detail.skema || "-");
      setKodeSkema(detail.kode_skema || "-");
      setHarga(Number(detail.harga || 0));

      const statusRes = await axios.get(
        `${API_BASE}/asesi/pembayaran/${id_skema}/status${participantQuery}`,
        { headers }
      );
      const statusData = statusRes.data?.data || {};

      setStatusPembayaran(normalizePaymentStatus(statusData.status));
      setOrderId(statusData.order_id || null);
      setSnapToken(statusData.snap_token || null);
      setMetode(statusData.metode_pembayaran || "");
      setWaktuBatas(statusData.waktu_batas || null);
      setWaktuPembayaran(statusData.waktu_pembayaran || null);
      setNominalTerdaftar(
        statusData.nominal !== undefined && statusData.nominal !== null
          ? Number(statusData.nominal)
          : null
      );
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Gagal mengambil data pembayaran.");
    } finally {
      requestRunningRef.current = false;
      setLoading(false);
    }
  };

  const openSnapPopup = (tokenToUse) => {
    if (!window.snap) {
      alert("Layanan Midtrans belum siap. Silakan muat ulang halaman.");
      return;
    }

    window.snap.pay(tokenToUse, {
      onSuccess: async () => {
        await fetchData();
      },
      onPending: async () => {
        await fetchData();
      },
      onError: () => {
        alert("Terjadi kesalahan saat memproses pembayaran di Midtrans.");
      },
      onClose: async () => {
        await fetchData();
      },
    });
  };

  const handlePayNow = async () => {
    if (statusPembayaran === "paid") return;

    // Jika sudah ada snapToken pending yang masih valid, langsung buka popup
    if (statusPembayaran === "pending" && snapToken) {
      openSnapPopup(snapToken);
      return;
    }

    try {
      setPayLoading(true);
      const res = await axios.post(
        `${API_BASE}/asesi/pembayaran/create-transaction`,
        {
          id_skema: Number(id_skema),
          id_peserta: Number(id_peserta),
        },
        { headers }
      );

      const trx = res.data?.data;
      if (trx?.snap_token) {
        setSnapToken(trx.snap_token);
        setOrderId(trx.order_id);
        setStatusPembayaran("pending");
        openSnapPopup(trx.snap_token);
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Gagal membuat transaksi Midtrans.");
    } finally {
      setPayLoading(false);
    }
  };

  const formatRupiah = (value) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;

  const formatTanggal = (date) => {
    if (!date) return "-";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "-";
    return parsed.toLocaleString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const statusView = {
    "belum bayar": {
      title: "Belum Bayar",
      desc: "Klik tombol Bayar Sekarang untuk memilih metode pembayaran (Virtual Account, QRIS, E-Wallet, dll) melalui Midtrans.",
      className: "bg-slate-50 border-slate-200",
      textColor: "text-[#071E3D]",
      icon: <CreditCard size={20} />,
      iconBg: "bg-slate-200 text-slate-600",
    },
    pending: {
      title: "Menunggu Penyelesaian Pembayaran",
      desc: "Tagihan telah dibuat di Midtrans. Selesaikan pembayaran sebelum batas waktu berakhir; sistem akan memverifikasi otomatis.",
      className: "bg-amber-50 border-amber-200",
      textColor: "text-amber-800",
      icon: <Clock size={20} />,
      iconBg: "bg-amber-100 text-amber-600",
    },
    paid: {
      title: "Pembayaran Lunas (Terverifikasi Otomatis)",
      desc: "Pembayaran telah diterima oleh sistem. Anda sudah dapat melanjutkan pengisian APL.01.",
      className: "bg-emerald-50 border-emerald-200",
      textColor: "text-emerald-800",
      icon: <CheckCircle size={20} />,
      iconBg: "bg-emerald-100 text-emerald-600",
    },
    expired: {
      title: "Transaksi Kedaluwarsa",
      desc: "Batas waktu pembayaran telah habis. Silakan buat transaksi baru untuk melanjutkan.",
      className: "bg-red-50 border-red-200",
      textColor: "text-red-800",
      icon: <AlertCircle size={20} />,
      iconBg: "bg-red-100 text-red-600",
    },
    cancelled: {
      title: "Transaksi Dibatalkan",
      desc: "Transaksi dibatalkan. Silakan klik Buat Transaksi Ulang untuk membayar.",
      className: "bg-red-50 border-red-200",
      textColor: "text-red-800",
      icon: <AlertCircle size={20} />,
      iconBg: "bg-red-100 text-red-600",
    },
  };

  const currentStatus = statusView[statusPembayaran] || statusView["belum bayar"];
  const isPaid = statusPembayaran === "paid";
  const isPending = statusPembayaran === "pending";
  const registeredAmount = nominalTerdaftar && nominalTerdaftar > 0 ? nominalTerdaftar : harga;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-5">
        <div className="bg-white rounded-xl border border-[#071E3D]/10 shadow-lg p-8 text-center max-w-sm w-full">
          <Loader2 className="animate-spin text-[#CC6B27] mx-auto mb-4" size={36} />
          <h2 className="text-[#071E3D] font-black text-lg">Memuat Data Pembayaran</h2>
          <p className="text-[#182D4A]/70 text-sm mt-1 font-medium">Menghubungkan ke Payment Gateway...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      <SidebarAsesi isOpen={isOpen} setIsOpen={setIsOpen} />

      <main className="flex-1 p-4 md:p-6 lg:p-8 transition-all duration-300 overflow-x-hidden min-w-0">
        <div className="mx-auto w-full max-w-[1200px] space-y-6">
          {/* HEADER */}
          <section className="rounded-xl border border-[#071E3D]/10 bg-white p-6 shadow-sm md:p-8">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#CC6B27]">
                  Payment Gateway Terintegrasi
                </p>
                <h1 className="mt-1 text-2xl font-black text-[#071E3D] md:text-3xl">
                  Pembayaran <span className="text-[#CC6B27]">Skema Sertifikasi</span>
                </h1>
                <p className="mt-2 text-[13px] font-medium text-[#182D4A]/70">
                  Pembayaran diproses secara instan dan aman melalui Midtrans tanpa perlu unggah bukti transfer manual.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={fetchData}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#CC6B27] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#a8561f]"
                >
                  <RefreshCcw size={15} /> Cek Status
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/asesi/jadwal-saya")}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#071E3D]/15 bg-white px-4 py-2.5 text-[12px] font-bold text-[#071E3D] hover:bg-[#071E3D]/5"
                >
                  <ArrowLeft size={15} /> Jadwal Saya
                </button>
              </div>
            </div>
          </section>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700 text-[13px] font-semibold flex items-center gap-2">
              <AlertCircle size={18} /> {error}
            </div>
          )}

          {/* RINGKASAN TAGIHAN */}
          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-6 py-4 text-white">
              <h2 className="text-[14px] font-black uppercase tracking-wide flex items-center gap-2">
                <Wallet size={18} className="text-[#CC6B27]" /> Rincian Tagihan Uji Kompetensi
              </h2>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
                  <p className="text-[10px] font-black uppercase text-[#182D4A]/55">Skema Sertifikasi</p>
                  <p className="mt-1 text-[13px] font-black text-[#071E3D]">{skemaJudul}</p>
                </div>
                <div className="rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
                  <p className="text-[10px] font-black uppercase text-[#182D4A]/55">Kode Skema</p>
                  <p className="mt-1 text-[13px] font-black text-[#071E3D]">{kodeSkema}</p>
                </div>
                <div className="rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
                  <p className="text-[10px] font-black uppercase text-[#182D4A]/55">Order ID / Kanal</p>
                  <p className="mt-1 text-[13px] font-black text-[#071E3D] uppercase">
                    {orderId || "Belum dibuat"} {metode ? `(${metode.replace(/_/g, " ")})` : ""}
                  </p>
                </div>
                <div className="rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
                  <p className="text-[10px] font-black uppercase text-[#182D4A]/55">Status</p>
                  <p className="mt-1 text-[13px] font-black text-[#CC6B27] uppercase">{currentStatus.title}</p>
                </div>
              </div>

              {/* STATUS BOX */}
              <div className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start ${currentStatus.className}`}>
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${currentStatus.iconBg}`}>
                  {currentStatus.icon}
                </div>
                <div className="flex-1">
                  <h3 className={`text-[14px] font-black ${currentStatus.textColor}`}>{currentStatus.title}</h3>
                  <p className={`mt-1 text-[12px] font-medium ${currentStatus.textColor}`}>{currentStatus.desc}</p>
                  {waktuBatas && !isPaid && (
                    <p className={`mt-2 text-[11px] font-bold ${currentStatus.textColor}`}>
                      Batas waktu pembayaran: {formatTanggal(waktuBatas)}
                    </p>
                  )}
                  {waktuPembayaran && isPaid && (
                    <p className="mt-2 text-[11px] font-bold text-emerald-700">
                      Waktu lunas: {formatTanggal(waktuPembayaran)}
                    </p>
                  )}
                </div>
              </div>

              {/* TOTAL & TOMBOL AKSI */}
              <div className="flex flex-col gap-4 rounded-xl border border-[#CC6B27]/20 bg-[#CC6B27]/5 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#182D4A]/60">
                    Total Biaya Uji
                  </p>
                  <p className="text-2xl font-black text-[#CC6B27] md:text-3xl">
                    {formatRupiah(registeredAmount)}
                  </p>
                </div>

                {isPaid ? (
                  <button
                    type="button"
                    onClick={() => navigate("/asesi/jadwal-saya")}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3.5 text-[12px] font-bold uppercase tracking-wide text-white hover:bg-emerald-700"
                  >
                    <CheckCircle size={16} /> Lanjut Isi APL.01
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePayNow}
                    disabled={payLoading || !snapReady}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#CC6B27] px-6 py-3.5 text-[12px] font-bold uppercase tracking-wide text-white shadow-sm hover:bg-[#a8561f] disabled:opacity-50"
                  >
                    {payLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <ShieldCheck size={16} />
                    )}
                    {payLoading
                      ? "Memproses..."
                      : isPending
                      ? "Lanjutkan Pembayaran"
                      : "Bayar Sekarang via Midtrans"}
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}