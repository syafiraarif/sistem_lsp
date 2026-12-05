// frontend/src/pages/admin/ValidasiPembayaran.jsx
import React, { useEffect, useState, useRef } from "react";
import Swal from "sweetalert2";
import api from "../../services/api";
import {
  CheckCircle,
  Clock,
  CreditCard,
  Loader2,
  XCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
} from "lucide-react";

const getPaginationItems = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = new Set([1, totalPages, currentPage]);
  if (currentPage - 1 > 1) pages.add(currentPage - 1);
  if (currentPage + 1 < totalPages) pages.add(currentPage + 1);

  const sorted = Array.from(pages).sort((a, b) => a - b);
  const result = [];

  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push("...");
    }
    result.push(sorted[i]);
  }

  return result;
};

export default function ValidasiPembayaran() {
  const tableTopRef = useRef(null);

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });

  const scrollToTableTop = () => {
    tableTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.get("/admin/pembayaran");
      setData(res.data?.data || []);
    } catch (err) {
      Swal.fire("Error", "Gagal memuat pembayaran", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const syncStatus = async (id) => {
    try {
      Swal.fire({
        title: "Sinkronisasi Midtrans...",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
      });
      const res = await api.put(`/admin/pembayaran/${id}/sync`);
      Swal.fire("Berhasil", res.data?.message || "Status diperbarui", "success");
      fetchData();
    } catch (error) {
      Swal.fire(
        "Gagal",
        error.response?.data?.message || "Gagal sinkronisasi dengan Midtrans",
        "error"
      );
    }
  };

  const filteredData = data.filter((item) => {
    const skemaTitle = item.skema?.judul_skema || item.Skema?.judul_skema || "";
    const metode = item.metode_pembayaran || "";
    const orderId = item.order_id || "";
    const searchLower = searchQuery.toLowerCase();

    return (
      skemaTitle.toLowerCase().includes(searchLower) ||
      metode.toLowerCase().includes(searchLower) ||
      orderId.toLowerCase().includes(searchLower) ||
      item.status.toLowerCase().includes(searchLower)
    );
  });

  const totalPages = Math.ceil(filteredData.length / pagination.limit) || 1;
  const currentPage = pagination.page > totalPages ? totalPages : pagination.page;
  const currentData = filteredData.slice(
    (currentPage - 1) * pagination.limit,
    currentPage * pagination.limit
  );
  const paginationItems = getPaginationItems(currentPage, totalPages);

  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, [searchQuery]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPagination((prev) => ({ ...prev, page: newPage }));
    scrollToTableTop();
  };

  const handleLimitChange = (newLimit) => {
    setPagination({ page: 1, limit: Number(newLimit) });
    scrollToTableTop();
  };

  const totalPending = data.filter((d) => d.status === "pending").length;
  const totalPaid = data.filter((d) => d.status === "paid").length;

  return (
    <div className="min-h-screen bg-[#FAFAFA] p-6 md:p-8">
      <div className="flex flex-col gap-6">
        {/* STAT CARDS */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <StatCard
            icon={<ClipboardList size={22} />}
            label="Total Data"
            value={`${data.length} Transaksi`}
            tone="navy"
          />
          <StatCard
            icon={<Clock size={22} />}
            label="Menunggu Pembayaran"
            value={`${totalPending} Data`}
            tone="orange"
          />
          <StatCard
            icon={<CheckCircle size={22} />}
            label="Pembayaran Lunas"
            value={`${totalPaid} Data`}
            tone="green"
          />
        </div>

        {/* CONTENT CARD */}
        <div
          ref={tableTopRef}
          className="scroll-mt-24 rounded-xl border border-[#071E3D]/10 bg-white p-6 shadow-sm"
        >
          <div className="mb-6 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <h4 className="m-0 flex items-center gap-2 text-[16px] font-bold text-[#071E3D]">
              <CreditCard size={18} className="text-[#CC6B27]" />
              Daftar Transaksi Pembayaran (Midtrans)
            </h4>

            <div className="group relative w-full sm:w-72">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#182D4A]/50 transition-colors group-focus-within:text-[#CC6B27]"
              />
              <input
                type="text"
                placeholder="Cari Order ID, Skema, atau Status..."
                className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] py-2.5 pl-10 pr-4 text-[13px] text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  scrollToTableTop();
                }}
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#071E3D]/10">
            <table className="w-full min-w-[900px] border-collapse bg-white text-left">
              <thead>
                <tr>
                  <th className="w-12 border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-center text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    No
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Skema & Order ID
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Metode & Nominal
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-center text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Status
                  </th>
                  <th className="w-40 border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-center text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Sinkronisasi
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="5" className="py-16 text-center">
                      <Loader2
                        className="mx-auto mb-3 animate-spin text-[#CC6B27]"
                        size={36}
                      />
                      <p className="text-[14px] font-medium text-[#182D4A]">
                        Memuat data pembayaran...
                      </p>
                    </td>
                  </tr>
                ) : currentData.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-16 text-center">
                      <CreditCard
                        size={48}
                        className="mx-auto mb-3 text-[#071E3D]/20"
                      />
                      <p className="text-[14px] font-medium text-[#182D4A]">
                        Data transaksi tidak ditemukan.
                      </p>
                    </td>
                  </tr>
                ) : (
                  currentData.map((item, index) => (
                    <tr
                      key={item.id_pembayaran}
                      className="border-b border-[#071E3D]/5 transition-colors hover:bg-[#CC6B27]/5"
                    >
                      <td className="px-4 py-3 text-center text-[13.5px] font-semibold text-[#071E3D]">
                        {(currentPage - 1) * pagination.limit + index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[13.5px] font-bold text-[#071E3D]">
                          {item.skema?.judul_skema || item.Skema?.judul_skema || "-"}
                        </div>
                        <div className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-[#182D4A]/50">
                          {item.order_id ? `Order: ${item.order_id}` : `ID Skema: ${item.id_skema}`}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[13.5px] font-bold text-green-600">
                          Rp {Number(item.nominal || 0).toLocaleString("id-ID")}
                        </div>
                        <div className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-[#182D4A]/60">
                          {item.metode_pembayaran?.replace(/_/g, " ") || "-"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.status !== "paid" && item.order_id ? (
                          <button
                            onClick={() => syncStatus(item.id_pembayaran)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-600 border border-blue-200 transition-colors hover:bg-blue-600 hover:text-white"
                            title="Cek Status ke Server Midtrans"
                          >
                            <RefreshCw size={13} /> Sync Status
                          </button>
                        ) : (
                          <span className="text-[12px] font-semibold text-slate-400">
                            -
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          {filteredData.length > 0 && (
            <div className="flex flex-col items-center justify-between gap-4 mt-4 text-[13px] font-medium text-[#182D4A] sm:flex-row">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span>Tampilkan</span>
                  <select
                    value={pagination.limit}
                    onChange={(e) => handleLimitChange(e.target.value)}
                    className="rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-2.5 py-1 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                </div>
                <span>
                  Menampilkan {(currentPage - 1) * pagination.limit + 1} -{" "}
                  {Math.min(currentPage * pagination.limit, filteredData.length)} dari{" "}
                  {filteredData.length} data
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#071E3D]/15 bg-white text-[#182D4A] transition-all hover:border-[#CC6B27]/40 hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] disabled:opacity-40 disabled:pointer-events-none"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                {paginationItems.map((item, idx) =>
                  item === "..." ? (
                    <span
                      key={`dots-${idx}`}
                      className="flex h-8 w-8 items-center justify-center text-[13px] font-bold text-[#182D4A]/60 select-none"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handlePageChange(item)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold transition-all ${
                        currentPage === item
                          ? "bg-[#071E3D] text-white shadow-sm"
                          : "border border-[#071E3D]/15 bg-white text-[#182D4A] hover:border-[#CC6B27]/40 hover:bg-[#CC6B27]/10 hover:text-[#CC6B27]"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#071E3D]/15 bg-white text-[#182D4A] transition-all hover:border-[#CC6B27]/40 hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] disabled:opacity-40 disabled:pointer-events-none"
                  disabled={currentPage >= totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const StatCard = ({ icon, label, value, tone = "orange" }) => {
  const tones = {
    orange: "bg-[#CC6B27]/10 text-[#CC6B27]",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-500",
    blue: "bg-blue-50 text-blue-600",
    navy: "bg-[#071E3D]/10 text-[#071E3D]",
  };

  return (
    <div className="flex items-center gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm">
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
        {icon}
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-[#182D4A]/60">{label}</p>
        <p className="mt-1 text-[20px] font-black text-[#071E3D]">{value}</p>
      </div>
    </div>
  );
};

function StatusBadge({ status }) {
  const map = {
    paid: "bg-green-50 text-green-700 border-green-200",
    expired: "bg-red-50 text-red-700 border-red-200",
    cancelled: "bg-red-50 text-red-700 border-red-200",
    pending: "bg-slate-50 text-[#182D4A]/70 border-slate-200",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
        map[status] || map.pending
      }`}
    >
      {status === "paid" && <CheckCircle size={12} />}
      {["expired", "cancelled"].includes(status) && <XCircle size={12} />}
      {status === "pending" && <Clock size={12} />}
      {(status || "pending").replace(/_/g, " ")}
    </span>
  );
}