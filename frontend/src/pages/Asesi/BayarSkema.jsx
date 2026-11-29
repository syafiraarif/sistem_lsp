// frontend/src/pages/asesi/BayarSkema.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import SidebarAsesi from "../../components/sidebar/SidebarAsesi";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle,
  Clock,
  CreditCard,
  Loader2,
  QrCode,
  RefreshCcw,
  ShieldCheck,
  UploadCloud,
  Wallet,
  Info
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:3000/api";
const APP_BASE = API_BASE.replace("/api", "");

const normalizePaymentStatus = (status) => {
  const value = String(status || "belum bayar")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

  if (["rejected", "ditolak"].includes(value)) return "ditolak";
  if (["menunggu_validasi", "menunggu_persetujuan"].includes(value)) return "menunggu_validasi";
  if (["unpaid", "belum_bayar"].includes(value)) return "belum bayar";
  return value;
};

const formatMetodePembayaran = (value) => {
  const labels = {
    tunai: "Tunai",
    transfer_rekening: "Transfer Rekening",
    qris: "QRIS",
    virtual_account: "Virtual Account",
  };
  return labels[value] || (value ? String(value).replaceAll("_", " ") : "Belum dipilih");
};

export default function BayarSkema() {
  const { id_skema, id_peserta } = useParams();
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [skemaJudul, setSkemaJudul] = useState("");
  const [kodeSkema, setKodeSkema] = useState("");
  const [harga, setHarga] = useState(0);
  const [tujuanTransfer, setTujuanTransfer] = useState([]);
  const [qris, setQris] = useState(null);
  const [virtualAccount, setVirtualAccount] = useState(null);
  const [metode, setMetode] = useState("");
  const [jalurPembayaran, setJalurPembayaran] = useState("");
  const [selectedTujuan, setSelectedTujuan] = useState("");
  const [buktiBayar, setBuktiBayar] = useState(null);
  const [statusPembayaran, setStatusPembayaran] = useState("belum bayar");
  const [idPembayaran, setIdPembayaran] = useState(null);
  const [waktuBatas, setWaktuBatas] = useState(null);
  const [nominalTerdaftar, setNominalTerdaftar] = useState(null);
  const [buktiBayarTersimpan, setBuktiBayarTersimpan] = useState("");
  const [catatanAdmin, setCatatanAdmin] = useState("");
  const [waktuPembayaran, setWaktuPembayaran] = useState(null);
  const [error, setError] = useState("");
  
  const requestRunningRef = useRef(false);
  
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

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
        setError("ID pendaftaran jadwal tidak ditemukan. Silakan kembali ke Skema Sertifikasi dan tekan Lakukan Pembayaran dari jadwal yang dipilih.");
        return;
      }

      const participantQuery = `?id_peserta=${encodeURIComponent(id_peserta)}`;
      const detailRes = await axios.get(`${API_BASE}/asesi/pembayaran/${id_skema}/detail${participantQuery}`, { headers });
      const detail = detailRes.data?.data || {};

      setSkemaJudul(detail.skema || "-");
      setKodeSkema(detail.kode_skema || "-");
      setHarga(Number(detail.harga || 0));
      setTujuanTransfer(Array.isArray(detail.tujuan_transfer) ? detail.tujuan_transfer : []);
      setQris(detail.qris || null);
      setVirtualAccount(detail.virtual_account || null);

      const statusRes = await axios.get(`${API_BASE}/asesi/pembayaran/${id_skema}/status${participantQuery}`, { headers });
      const statusData = statusRes.data?.data || {};
      const normalizedStatus = normalizePaymentStatus(statusData.status);

      setStatusPembayaran(normalizedStatus);
      setIdPembayaran(statusData.id_pembayaran || null);
      setWaktuBatas(statusData.waktu_batas || null);
      setMetode(statusData.metode_pembayaran || "");
      setJalurPembayaran(statusData.jalur_pembayaran || "");
      setSelectedTujuan(statusData.id_tujuan_transfer ? String(statusData.id_tujuan_transfer) : "");
      setNominalTerdaftar(statusData.nominal !== undefined && statusData.nominal !== null ? Number(statusData.nominal) : null);
      setBuktiBayarTersimpan(statusData.bukti_bayar || "");
      setCatatanAdmin(statusData.catatan_admin || "");
      setWaktuPembayaran(statusData.waktu_pembayaran || null);
      setBuktiBayar(null);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Gagal mengambil data pembayaran.");
      setStatusPembayaran("belum bayar");
      setIdPembayaran(null);
      setWaktuBatas(null);
      setNominalTerdaftar(null);
      setBuktiBayarTersimpan("");
      setCatatanAdmin("");
      setWaktuPembayaran(null);
    } finally {
      requestRunningRef.current = false;
      setLoading(false);
    }
  };

  const formatRupiah = (value) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
  
  const formatTanggal = (date) => {
    if (!date) return "-";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "-";
    return parsed.toLocaleString("id-ID", {
      day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
    });
  };

  const selectedTujuanData = tujuanTransfer.find((item) => String(item.id_tujuan_transfer) === String(selectedTujuan));

  const handleMetode = (value) => {
    setMetode(value);
    setJalurPembayaran("");
    setSelectedTujuan("");
    setBuktiBayar(null);
  };

  const handleBuktiChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setBuktiBayar(null);
      return;
    }
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      alert("Bukti bayar harus berupa JPG, PNG, JPEG, atau PDF.");
      e.target.value = "";
      setBuktiBayar(null);
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      alert("Ukuran bukti bayar maksimal 3 MB.");
      e.target.value = "";
      setBuktiBayar(null);
      return;
    }
    setBuktiBayar(file);
  };

  const validateSubmit = () => {
    if (!metode) { alert("Silakan pilih metode pembayaran."); return false; }
    if (metode === "transfer_rekening") {
      if (!jalurPembayaran) { alert("Silakan pilih jalur pembayaran."); return false; }
      if (!selectedTujuan) { alert("Silakan pilih tujuan pembayaran."); return false; }
    }
    if (["transfer_rekening", "qris", "virtual_account"].includes(metode)) {
      if (!buktiBayar) { alert("Silakan upload bukti pembayaran."); return false; }
    }
    return true;
  };

  const handleSubmit = async () => {
    if (statusPembayaran === "menunggu_validasi" || statusPembayaran === "paid") {
      return;
    }

    if (statusPembayaran === "pending") {
      if (!idPembayaran) {
        alert("Data transaksi belum ditemukan. Silakan refresh halaman.");
        return;
      }
      if (!buktiBayar) {
        alert("Pembayaran sudah dibuat. Silakan pilih dan unggah bukti pembayaran terlebih dahulu.");
        return;
      }

      try {
        setSubmitLoading(true);
        const formData = new FormData();
        formData.append("bukti_bayar", buktiBayar);
        await axios.put(`${API_BASE}/asesi/pembayaran/${idPembayaran}/upload-bukti`, formData, {
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
        });
        alert("Bukti pembayaran berhasil dikirim. Pembayaran menunggu validasi Admin.");
        await fetchData();
      } catch (err) {
        console.error(err);
        alert(err.response?.data?.message || err.response?.data?.error || "Gagal mengunggah bukti pembayaran.");
      } finally {
        setSubmitLoading(false);
      }
      return;
    }

    if (!validateSubmit()) return;

    try {
      setSubmitLoading(true);
      const payload = {
        id_skema: Number(id_skema),
        id_peserta: Number(id_peserta),
        metode_pembayaran: metode,
        jalur_pembayaran: metode === "tunai" ? "tunai" : metode === "qris" ? "qris" : metode === "virtual_account" ? "virtual_account" : jalurPembayaran,
        id_tujuan_transfer: metode === "transfer_rekening" ? selectedTujuan : null,
      };

      const submitRes = await axios.post(`${API_BASE}/asesi/pembayaran/submit`, payload, { headers });
      const newIdPembayaran = submitRes.data?.data?.id_pembayaran;

      if (buktiBayar && newIdPembayaran) {
        const formData = new FormData();
        formData.append("bukti_bayar", buktiBayar);
        await axios.put(`${API_BASE}/asesi/pembayaran/${newIdPembayaran}/upload-bukti`, formData, {
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
        });
      }

      alert(metode === "tunai"
        ? "Pengajuan pembayaran tunai berhasil dibuat. Menunggu validasi Admin."
        : "Pembayaran berhasil diajukan. Menunggu validasi Admin.");
      await fetchData();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || err.response?.data?.error || "Gagal mengajukan pembayaran.");
    } finally {
      setSubmitLoading(false);
    }
  };

  const statusView = {
    "belum bayar": {
      title: "Belum Bayar",
      desc: "Silakan pilih metode pembayaran dan upload bukti bayar.",
      className: "bg-slate-50 border-slate-200",
      textColor: "text-[#071E3D]",
      icon: <CreditCard size={20} />,
      iconBg: "bg-slate-200 text-slate-500"
    },
    pending: {
      title: "Menunggu Bukti Pembayaran",
      desc: "Metode pembayaran sudah dipilih. Silakan unggah bukti transaksi agar Admin dapat memvalidasi pembayaran.",
      className: "bg-amber-50 border-amber-200",
      textColor: "text-amber-800",
      icon: <Clock size={20} />,
      iconBg: "bg-amber-100 text-amber-600"
    },
    menunggu_validasi: {
      title: "Menunggu Validasi Admin",
      desc: "Bukti pembayaran sudah dikirim. Rincian transaksi tetap dapat dilihat, tetapi metode dan bukti tidak dapat diubah selama proses validasi.",
      className: "bg-blue-50 border-blue-200",
      textColor: "text-blue-800",
      icon: <Clock size={20} />,
      iconBg: "bg-blue-100 text-blue-600"
    },
    paid: {
      title: "Pembayaran Diterima",
      desc: "Pembayaran divalidasi. Silakan kembali ke Jadwal Saya untuk lanjut APL01.",
      className: "bg-emerald-50 border-emerald-200",
      textColor: "text-emerald-800",
      icon: <CheckCircle size={20} />,
      iconBg: "bg-emerald-100 text-emerald-600"
    },
    ditolak: {
      title: "Pembayaran Ditolak",
      desc: "Pembayaran ditolak admin. Silakan ajukan ulang dengan bukti valid.",
      className: "bg-red-50 border-red-200",
      textColor: "text-red-800",
      icon: <AlertCircle size={20} />,
      iconBg: "bg-red-100 text-red-600"
    },
  };

  const currentStatus = statusView[statusPembayaran] || statusView["belum bayar"];
  const isWaitingValidation = statusPembayaran === "menunggu_validasi";
  const isPaid = statusPembayaran === "paid";
  const isPaymentPendingProof = statusPembayaran === "pending";
  const isReadOnly = isWaitingValidation || isPaid;
  const canChooseMethod = statusPembayaran === "belum bayar" || statusPembayaran === "ditolak";
  const registeredAmount = nominalTerdaftar !== null ? nominalTerdaftar : harga;
  const uploadedProofUrl = buktiBayarTersimpan
    ? (/^https?:\/\//i.test(buktiBayarTersimpan)
      ? buktiBayarTersimpan
      : `${APP_BASE}/${String(buktiBayarTersimpan).replace(/^\/+/, "")}`)
    : "";

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      <SidebarAsesi isOpen={isOpen} setIsOpen={setIsOpen} />

      <main className="flex-1 p-4 md:p-6 lg:p-8 transition-all duration-300 overflow-x-hidden min-w-0">
        <div className="mx-auto w-full max-w-[1500px] space-y-6">
          {/* HEADER HALAMAN */}
          <section className="rounded-xl border border-[#071E3D]/10 bg-white p-6 shadow-sm md:p-8">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#CC6B27]">Pembayaran Sertifikasi</p>
                <h1 className="mt-1 break-words text-2xl font-black leading-tight text-[#071E3D] md:text-3xl">
                  Pembayaran <span className="text-[#CC6B27]">Skema Sertifikasi</span>
                </h1>
                <p className="mt-2 max-w-3xl text-[13px] font-medium leading-relaxed text-[#182D4A]/70">
                  Ikuti langkah pembayaran berikut, unggah bukti transaksi, lalu pantau proses validasi oleh Admin LSP.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={fetchData}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#CC6B27] px-4 py-2.5 text-[12px] font-bold text-white shadow-sm transition-colors hover:bg-[#a8561f] disabled:opacity-50"
                >
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCcw size={15} />}
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/asesi/jadwal-saya")}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#071E3D]/15 bg-white px-4 py-2.5 text-[12px] font-bold text-[#071E3D] transition-colors hover:bg-[#071E3D]/5"
                >
                  <ArrowLeft size={15} /> Jadwal Saya
                </button>
              </div>
            </div>
          </section>

          {error && <ErrorAlert message={error} onRetry={fetchData} />}

          {/* RINGKASAN PEMBAYARAN - FULL WIDTH DI BAGIAN ATAS */}
          <section className="w-full overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="flex flex-col gap-1 border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 text-white md:px-6">
              <div className="flex items-center gap-2">
                <CreditCard size={18} className="text-[#CC6B27]" />
                <h2 className="text-[14px] font-black uppercase tracking-wide">Ringkasan Pembayaran</h2>
              </div>
              <p className="text-[11px] font-medium text-white/65">Periksa kembali rincian tagihan sebelum mengirim bukti pembayaran.</p>
            </div>

            <div className="p-5 md:p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <SummaryTile label="Skema Sertifikasi" value={skemaJudul || "-"} />
                <SummaryTile label="Kode Skema" value={kodeSkema || "-"} />
                <SummaryTile label="Metode Pembayaran" value={formatMetodePembayaran(metode)} />
                <SummaryTile label="Status Pembayaran" value={currentStatus.title} status={statusPembayaran} />
              </div>

              <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[#CC6B27]/20 bg-[#CC6B27]/5 p-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#182D4A]/55">Total yang harus dibayar</p>
                  <p className="mt-1 text-[12px] font-medium text-[#182D4A]/70">{isPaid ? "Nominal pembayaran yang telah disetujui." : isWaitingValidation ? "Nominal yang sedang diperiksa oleh Admin LSP." : "Pastikan nominal pembayaran sesuai dengan tagihan."}</p>
                </div>
                <p className="whitespace-nowrap text-2xl font-black text-[#CC6B27] md:text-[28px]">{formatRupiah(registeredAmount)}</p>
              </div>
            </div>
          </section>

          {/* FORM PEMBAYARAN + ALUR VALIDASI DALAM SATU CARD */}
          <section className="w-full overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 text-white md:px-6">
              <div className="flex items-center gap-2">
                <Wallet size={18} className="text-[#CC6B27]" />
                <h2 className="text-[14px] font-black uppercase tracking-wide">Form Pembayaran</h2>
              </div>
              <p className="mt-1 text-[11px] font-medium text-white/65">Selesaikan pembayaran secara berurutan agar proses validasi berjalan lancar.</p>
            </div>

            <div className="space-y-7 p-5 md:p-6 lg:p-7">
              {/* STATUS PEMBAYARAN */}
              <div className={`flex w-full min-w-0 flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start ${currentStatus.className}`}>
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${currentStatus.iconBg}`}>
                  {currentStatus.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className={`text-[14px] font-black ${currentStatus.textColor}`}>{currentStatus.title}</h3>
                  <p className={`mt-1 text-[12px] font-medium leading-relaxed opacity-85 ${currentStatus.textColor}`}>{currentStatus.desc}</p>
                  {waktuBatas && (
                    <p className={`mt-2 text-[11px] font-bold ${currentStatus.textColor}`}>
                      Batas waktu: {formatTanggal(waktuBatas)}
                    </p>
                  )}
                </div>
              </div>

              {/* METODE PEMBAYARAN DAN RINCIAN TRANSAKSI */}
              <div className="space-y-6">
                {canChooseMethod && (
                  <PaymentStep number="1" title={statusPembayaran === "ditolak" ? "Pilih Metode Pembayaran Ulang" : "Pilih Metode Pembayaran"}>
                    <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <ChoiceButton active={metode === "tunai"} icon={<Wallet size={20} />} title="Tunai" desc="Bayar langsung" onClick={() => handleMetode("tunai")} />
                      <ChoiceButton active={metode === "transfer_rekening"} icon={<CreditCard size={20} />} title="Transfer" desc="Bank / E-wallet" onClick={() => handleMetode("transfer_rekening")} />
                      <ChoiceButton active={metode === "qris"} icon={<QrCode size={20} />} title="QRIS" desc="Scan kode QR" onClick={() => handleMetode("qris")} />
                      <ChoiceButton active={metode === "virtual_account"} icon={<BadgeCheck size={20} />} title="Virtual Account" desc="Pembayaran melalui VA" onClick={() => handleMetode("virtual_account")} />
                    </div>
                  </PaymentStep>
                )}

                {metode && (
                  <PaymentStep number={canChooseMethod ? "2" : "1"} title={isReadOnly ? "Rincian Metode Pembayaran" : "Detail Pembayaran"}>
                    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <PaymentBox label="Metode Pembayaran" value={formatMetodePembayaran(metode)} highlight />
                      {metode === "transfer_rekening" && (
                        <>
                          <PaymentBox label="Jalur Pembayaran" value={jalurPembayaran ? jalurPembayaran.replaceAll("-", " ").toUpperCase() : "Belum dipilih"} />
                          <PaymentBox label="Tujuan Transfer" value={selectedTujuanData ? `${selectedTujuanData.nama_bank} - ${selectedTujuanData.nomor_rekening}` : "Tujuan transfer tersimpan tidak tersedia"} subValue={selectedTujuanData ? `a.n ${selectedTujuanData.atas_nama}` : "Hubungi Admin LSP jika membutuhkan rincian rekening."} />
                        </>
                      )}
                    </div>

                    {metode === "transfer_rekening" && canChooseMethod && (
                      <>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          {["m-banking", "atm", "e-wallet"].map((item) => (
                            <ChoiceButton key={item} active={jalurPembayaran === item} title={item.replace("-", " ")} desc="Pilih jalur ini" onClick={() => setJalurPembayaran(item)} small />
                          ))}
                        </div>
                        {jalurPembayaran && (
                          <div className="mt-4 w-full min-w-0">
                            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-[#071E3D]">Tujuan Pembayaran</label>
                            <select
                              value={selectedTujuan}
                              onChange={(e) => setSelectedTujuan(e.target.value)}
                              className="w-full appearance-none rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-4 py-3 text-[13px] font-semibold text-[#071E3D] transition-all focus:border-[#CC6B27] focus:outline-none focus:ring-2 focus:ring-[#CC6B27]/10"
                            >
                              <option value="">-- Pilih tujuan pembayaran --</option>
                              {tujuanTransfer.map((item) => (
                                <option key={item.id_tujuan_transfer} value={item.id_tujuan_transfer}>
                                  {item.nama_bank} - {item.nomor_rekening} (a.n {item.atas_nama})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        {selectedTujuanData && (
                          <PaymentBox label="Tujuan Transfer Terpilih" value={`${selectedTujuanData.nama_bank} - ${selectedTujuanData.nomor_rekening}`} subValue={`a.n ${selectedTujuanData.atas_nama}`} />
                        )}
                      </>
                    )}

                    {metode === "qris" && (
                      <div className="rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-5 text-center md:p-6">
                        <div className="inline-block rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                          <img
                            src={`${APP_BASE}${qris?.image_url || "/uploads/qris/qris.png"}`}
                            alt="QRIS"
                            className="mx-auto max-h-64 object-contain"
                            onError={(e) => { e.currentTarget.style.display = "none"; }}
                          />
                        </div>
                        <p className="mx-auto mt-4 max-w-2xl text-[12px] font-medium leading-relaxed text-[#182D4A]/65">
                          {isReadOnly ? "Kode QR yang digunakan pada transaksi ini." : "Buka aplikasi mobile banking atau e-wallet, scan kode QR di atas, lalu bayar sesuai nominal tagihan."}
                        </p>
                      </div>
                    )}

                    {metode === "virtual_account" && (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <PaymentBox label="Nomor Virtual Account" value={virtualAccount?.nomor_va || "-"} highlight />
                        <PaymentBox label="Atas Nama" value={virtualAccount?.atas_nama || "LSP Terdaftar"} />
                      </div>
                    )}

                    {metode === "tunai" && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                        <div className="flex gap-3">
                          <Info size={20} className="shrink-0 text-amber-600" />
                          <p className="text-[12px] font-medium leading-relaxed text-amber-800">
                            Silakan lakukan pembayaran tunai kepada Admin atau panitia di lokasi TUK. Status validasi akan diperbarui setelah Admin memeriksa pembayaran.
                          </p>
                        </div>
                      </div>
                    )}

                    {waktuPembayaran && (
                      <p className="mt-3 text-[11px] font-medium text-[#182D4A]/60">Waktu pengajuan: {formatTanggal(waktuPembayaran)}</p>
                    )}
                  </PaymentStep>
                )}

                {canChooseMethod && metode === "tunai" && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[12px] font-medium leading-relaxed text-amber-800">
                    Setelah pengajuan dikirim, pembayaran tunai akan langsung masuk ke tahap validasi Admin.
                  </div>
                )}

                {((canChooseMethod || isPaymentPendingProof) && ["transfer_rekening", "qris", "virtual_account"].includes(metode)) && (
                  <PaymentStep number={canChooseMethod ? "3" : "2"} title="Unggah Bukti Pembayaran">
                    <label className="group flex w-full min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#071E3D]/20 bg-[#FAFAFA] p-6 text-center transition-colors hover:border-[#CC6B27] hover:bg-[#CC6B27]/5">
                      <UploadCloud size={28} className="mb-2 text-[#CC6B27] transition-transform group-hover:scale-110" />
                      <span className="w-full truncate px-2 text-[13px] font-bold text-[#071E3D]">
                        {buktiBayar ? "File Siap Diunggah" : "Pilih file bukti pembayaran"}
                      </span>
                      <span className="mt-1 w-full truncate px-2 text-[11px] text-[#182D4A]/55">
                        {buktiBayar ? buktiBayar.name : "JPG, PNG, JPEG, atau PDF · Maksimal 3 MB"}
                      </span>
                      <input type="file" accept="image/png,image/jpeg,image/jpg,application/pdf" className="hidden" onChange={handleBuktiChange} />
                    </label>
                    {isPaymentPendingProof && (
                      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] font-medium leading-relaxed text-amber-800">
                        Transaksi sudah dibuat, tetapi bukti pembayaran belum terkirim. Unggah bukti di sini untuk melanjutkan ke validasi Admin.
                      </p>
                    )}
                  </PaymentStep>
                )}

                {isReadOnly && buktiBayarTersimpan && uploadedProofUrl && (
                  <div className="rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#182D4A]/55">Bukti Pembayaran Terkirim</p>
                    <a href={uploadedProofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-[12px] font-bold text-[#CC6B27] underline underline-offset-2 hover:text-[#a8561f]">
                      <UploadCloud size={15} /> Lihat Bukti Pembayaran
                    </a>
                  </div>
                )}
              </div>

              {/* ALUR VALIDASI DIGABUNG DALAM CARD FORM */}
              <div className="rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-4 md:p-5">
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="flex items-center gap-2 text-[13px] font-black text-[#071E3D]">
                      <ShieldCheck size={17} className="text-[#CC6B27]" />
                      Alur Pembayaran dan Validasi
                    </h3>
                    <p className="mt-1 text-[11px] font-medium text-[#182D4A]/60">Ikuti tahapan berikut sampai akses asesmen dibuka.</p>
                  </div>
                  <span className="mt-1 inline-flex w-fit rounded-full border border-[#071E3D]/10 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#182D4A]/65 sm:mt-0">
                    {isPaid ? "Selesai" : isWaitingValidation ? "Tahap 3 dari 4" : isPaymentPendingProof ? "Tahap 2 dari 4" : statusPembayaran === "ditolak" ? "Perlu perbaikan" : "Tahap 1 dari 4"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <ValidationStep
                    number="1"
                    title="Pilih metode"
                    description="Tentukan cara pembayaran yang akan digunakan."
                    state={metode ? "done" : "current"}
                  />
                  <ValidationStep
                    number="2"
                    title="Bayar dan unggah bukti"
                    description="Lakukan pembayaran, lalu kirim bukti transaksi."
                    state={isPaid || isWaitingValidation ? "done" : isPaymentPendingProof || statusPembayaran === "ditolak" ? "current" : metode ? "current" : "waiting"}
                  />
                  <ValidationStep
                    number="3"
                    title="Validasi Admin"
                    description="Admin LSP memeriksa bukti pembayaran Anda."
                    state={isPaid ? "done" : isWaitingValidation ? "current" : statusPembayaran === "ditolak" ? "rejected" : "waiting"}
                  />
                  <ValidationStep
                    number="4"
                    title="Akses asesmen"
                    description="APL.01 terbuka setelah pembayaran disetujui."
                    state={isPaid ? "done" : "waiting"}
                  />
                </div>

                {statusPembayaran === "ditolak" && (
                  <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-[11px] font-medium leading-relaxed text-red-700">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    Pembayaran sebelumnya ditolak. Periksa kembali bukti pembayaran dan ajukan ulang.
                  </div>
                )}
                {isWaitingValidation && (
                  <div className="mt-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-[11px] font-medium leading-relaxed text-blue-800">
                    <Clock size={16} className="mt-0.5 shrink-0" />
                    Bukti pembayaran sudah dikirim. Kamu tetap dapat melihat nominal, metode, dan bukti transaksi di halaman ini. Perubahan pembayaran dinonaktifkan sampai Admin LSP menyelesaikan validasi. Menu Asesmen akan terbuka setelah status berubah menjadi Diterima.
                  </div>
                )}
                {catatanAdmin && statusPembayaran === "ditolak" && (
                  <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-[11px] font-medium leading-relaxed text-red-700">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <span><strong>Catatan Admin:</strong> {catatanAdmin}</span>
                  </div>
                )}
                {statusPembayaran === "paid" && (
                  <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[11px] font-medium leading-relaxed text-emerald-800">
                    <CheckCircle size={16} className="mt-0.5 shrink-0" />
                    Pembayaran telah disetujui. Anda sudah dapat melanjutkan tahapan asesmen melalui menu Asesmen.
                  </div>
                )}
              </div>

              {/* TOMBOL AKSI MENYESUAIKAN STATUS PEMBAYARAN */}
              <div className="flex flex-col gap-3 border-t border-[#071E3D]/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-2xl text-[11px] font-medium leading-relaxed text-[#182D4A]/60">
                  {isWaitingValidation
                    ? "Tidak ada tindakan yang perlu dilakukan. Silakan pantau status validasi pembayaran di halaman ini."
                    : isPaid
                      ? "Pembayaran sudah disetujui. Kamu dapat melanjutkan tahapan asesmen."
                      : isPaymentPendingProof
                        ? "Unggah bukti transaksi agar pembayaran dapat diperiksa oleh Admin LSP."
                        : "Pastikan metode, nominal, dan bukti pembayaran sudah benar sebelum mengirim pengajuan."}
                </p>

                {isWaitingValidation ? (
                  <div className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-6 py-3.5 text-[12px] font-bold text-blue-700 sm:w-auto">
                    <Clock size={16} /> Menunggu Validasi Admin
                  </div>
                ) : isPaid ? (
                  <button
                    type="button"
                    onClick={() => navigate("/asesi/jadwal-saya")}
                    className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3.5 text-[12px] font-bold uppercase tracking-wide text-white shadow-sm transition-colors hover:bg-emerald-700 sm:w-auto"
                  >
                    <CheckCircle size={16} /> Lanjut ke Asesmen
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitLoading || !metode || (isPaymentPendingProof && !buktiBayar)}
                    className={`inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg px-6 py-3.5 text-[12px] font-bold uppercase tracking-wide shadow-sm transition-colors sm:w-auto ${
                      submitLoading || !metode || (isPaymentPendingProof && !buktiBayar)
                        ? "cursor-not-allowed bg-slate-200 text-slate-500"
                        : "bg-[#CC6B27] text-white shadow-[#CC6B27]/20 hover:bg-[#a8561f]"
                    }`}
                  >
                    {submitLoading ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
                    {submitLoading
                      ? "Memproses..."
                      : isPaymentPendingProof
                        ? "Kirim Bukti Pembayaran"
                        : statusPembayaran === "ditolak"
                          ? "Ajukan Ulang Pembayaran"
                          : "Ajukan Pembayaran"}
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

// --- SUB COMPONENTS ---

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-5">
      <div className="bg-white rounded-xl border border-[#071E3D]/10 shadow-lg p-8 text-center max-w-sm w-full">
        <Loader2 className="animate-spin text-[#CC6B27] mx-auto mb-4" size={36} />
        <h2 className="text-[#071E3D] font-black text-lg">Memuat Data Pembayaran</h2>
        <p className="text-[#182D4A]/70 text-sm mt-1 font-medium">Harap tunggu sebentar.</p>
      </div>
    </div>
  );
}

function ChoiceButton({ active, icon, title, desc, onClick, small }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border p-4 text-left transition-all w-full flex flex-col items-start min-w-0 ${
        active
          ? "bg-[#CC6B27]/5 border-[#CC6B27] ring-1 ring-[#CC6B27]"
          : "bg-white border-[#071E3D]/10 hover:border-[#CC6B27]/40 hover:bg-[#FAFAFA]"
      } ${small ? "min-h-[85px] p-3" : "min-h-[110px]"}`}
    >
      <div className={`${active ? "text-[#CC6B27]" : "text-[#182D4A]/50"} shrink-0`}>
        {icon}
      </div>
      <div className="mt-auto w-full pt-3">
        <h4 className={`font-bold text-[12px] uppercase tracking-wide truncate w-full ${active ? "text-[#071E3D]" : "text-[#071E3D]"}`}>
          {title}
        </h4>
        <p className={`text-[10px] mt-0.5 font-medium truncate w-full ${active ? "text-[#CC6B27]" : "text-[#182D4A]/50"}`}>
          {desc}
        </p>
      </div>
    </button>
  );
}

function PaymentStep({ number, title, children }) {
  return (
    <div className="w-full min-w-0">
      <h3 className="font-black text-[#071E3D] text-[14px] flex items-center mb-3">
        <span className="flex shrink-0 w-6 h-6 items-center justify-center rounded-full bg-[#CC6B27]/10 text-[#CC6B27] text-[11px] mr-2.5">
          {number}
        </span>
        <span className="truncate">{title}</span>
      </h3>
      <div className="w-full min-w-0">
        {children}
      </div>
    </div>
  );
}

function PaymentBox({ label, value, subValue, highlight }) {
  return (
    <div className={`mt-2 rounded-xl border p-4 w-full min-w-0 ${highlight ? "bg-[#CC6B27]/5 border-[#CC6B27]/20" : "bg-[#FAFAFA] border-[#071E3D]/10"}`}>
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#182D4A]/50 truncate w-full">
        {label}
      </p>
      <p className={`font-black text-[15px] mt-1 break-words whitespace-normal ${highlight ? "text-[#CC6B27]" : "text-[#071E3D]"}`}>
        {value}
      </p>
      {subValue && (
        <p className="text-[12px] font-semibold text-[#182D4A]/60 mt-0.5 truncate w-full">{subValue}</p>
      )}
    </div>
  );
}

function SummaryTile({ label, value, status }) {
  const normalized = String(status || "").toLowerCase();
  const tone = normalized === "paid"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : normalized === "menunggu_validasi" || normalized === "pending"
      ? "border-blue-200 bg-blue-50 text-blue-700"
      : normalized === "ditolak" || normalized === "rejected"
        ? "border-red-200 bg-red-50 text-red-700"
        : "border-[#071E3D]/10 bg-[#FAFAFA] text-[#071E3D]";

  return (
    <div className="min-w-0 rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
      <p className="text-[10px] font-black uppercase tracking-wider text-[#182D4A]/55">{label}</p>
      <p className={`mt-2 break-words text-[13px] font-black capitalize ${status ? tone + " inline-flex rounded-md border px-2.5 py-1" : "text-[#071E3D]"}`}>{value}</p>
    </div>
  );
}

function ValidationStep({ number, title, description, state = "waiting" }) {
  const styles = {
    done: "border-emerald-200 bg-emerald-50 text-emerald-700",
    current: "border-[#CC6B27]/30 bg-[#CC6B27]/5 text-[#071E3D]",
    waiting: "border-[#071E3D]/10 bg-white text-[#182D4A]/55",
    rejected: "border-red-200 bg-red-50 text-red-700",
  };
  const markerStyles = {
    done: "bg-emerald-600 text-white",
    current: "bg-[#CC6B27] text-white",
    waiting: "bg-slate-200 text-slate-500",
    rejected: "bg-red-500 text-white",
  };

  return (
    <div className={`flex min-w-0 gap-3 rounded-lg border p-3 ${styles[state] || styles.waiting}`}>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${markerStyles[state] || markerStyles.waiting}`}>
        {state === "done" ? <CheckCircle size={15} /> : state === "rejected" ? <AlertCircle size={15} /> : number}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-black leading-snug">{title}</p>
        <p className="mt-1 text-[10px] font-medium leading-relaxed opacity-75">{description}</p>
        <p className="mt-2 text-[9px] font-black uppercase tracking-wider opacity-70">
          {state === "done" ? "Selesai" : state === "current" ? "Sedang dilakukan" : state === "rejected" ? "Perlu diperbaiki" : "Menunggu"}
        </p>
      </div>
    </div>
  );
}


function ErrorAlert({ message, onRetry }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-600 flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full min-w-0">
      <div className="flex items-start gap-3 min-w-0">
        <AlertCircle size={20} className="shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="font-bold text-[14px]">Perhatian</p>
          <p className="mt-1 text-[12px] font-medium text-red-600/80 leading-relaxed truncate whitespace-normal">
            {message}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-500 px-4 py-2.5 text-[11px] font-bold tracking-wide text-white transition-all hover:bg-red-600 shrink-0"
      >
        <RefreshCcw size={14} /> Coba Lagi
      </button>
    </div>
  );
}