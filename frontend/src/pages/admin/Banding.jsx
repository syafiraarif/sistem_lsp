import React, { useState, useEffect, useMemo } from "react";
import api from "../../services/api";
import { notifikasi } from "../../components/ui/notifikasi";
import {
  Search,
  Eye,
  X,
  Save,
  Gavel,
  FileText,
  CheckCircle,
  Clock,
  Loader2,
  ClipboardList,
  BadgeCheck,
  Inbox,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  AlertCircle,
  User,
  Edit,
} from "lucide-react";

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50, 100];

const getPaginationItems = (currentPage, totalPages) => {
  if (totalPages <= 1) return [1];
  if (totalPages === 2) return [1, 2];

  if (currentPage === 1 || currentPage === totalPages) {
    return [1, "...", totalPages];
  }

  const items = [1];
  if (currentPage > 2) items.push("...");
  items.push(currentPage);
  if (currentPage < totalPages - 1) items.push("...");
  items.push(totalPages);

  return items;
};

const Banding = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [pagination, setPagination] = useState({ page: 1, limit: 10 });
  const [showModal, setShowModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState({ ak04: false, ak03: false });

  // Modal Preview Form FR.AK.04 & FR.AK.03
  const [showFormModal, setShowFormModal] = useState(false);
  const [activeFormTab, setActiveFormTab] = useState("ak04"); // "ak04" | "ak03"
  const [loadingForm, setLoadingForm] = useState(false);
  const [formDetailData, setFormDetailData] = useState(null);

  const [formUpdate, setFormUpdate] = useState({
    status_progress: "diajukan",
    keputusan: "belum_diputuskan",
    catatan_komite: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const filteredData = useMemo(() => {
    if (!Array.isArray(data)) return [];
    const lowerTerm = searchTerm.trim().toLowerCase();
    if (!lowerTerm) return data;

    return data.filter((item) => {
      const ket = item.isi_banding?.toLowerCase() || "";
      const emailUser = item.user?.email?.toLowerCase() || "";
      const namaUser = (
        item.user?.profileAsesi?.nama_lengkap ||
        item.user?.username ||
        ""
      ).toLowerCase();
      return (
        emailUser.includes(lowerTerm) ||
        namaUser.includes(lowerTerm) ||
        ket.includes(lowerTerm)
      );
    });
  }, [searchTerm, data]);

  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, [searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / pagination.limit));

  useEffect(() => {
    if (pagination.page > totalPages) {
      setPagination((prev) => ({ ...prev, page: totalPages }));
    }
  }, [pagination.page, totalPages]);

  const currentData = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit;
    return filteredData.slice(start, start + pagination.limit);
  }, [filteredData, pagination.page, pagination.limit]);

  const paginationItems = useMemo(
    () => getPaginationItems(pagination.page, totalPages),
    [pagination.page, totalPages]
  );

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await api.get("/admin/banding");
      const result = Array.isArray(response.data?.data) ? response.data.data : [];
      setData(result);
    } catch (error) {
      console.error("Error fetching banding:", error);
      notifikasi.gagal("Error", "Gagal memuat data banding");
    } finally {
      setLoading(false);
    }
  };

  const handleDetailClick = (item) => {
    setSelectedItem(item);
    setFormUpdate({
      status_progress: item.status_progress || "diajukan",
      keputusan: item.keputusan || "belum_diputuskan",
      catatan_komite: item.catatan_komite || "",
    });
    setShowModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      await api.put(`/admin/banding/${selectedItem.id_banding}`, formUpdate);
      notifikasi.sukses("Berhasil", "Keputusan banding telah diperbarui");
      setShowModal(false);
      fetchData();
    } catch (error) {
      console.error("Update error:", error);
      notifikasi.gagal(
        "Gagal",
        error.response?.data?.message || "Terjadi kesalahan saat update status"
      );
    }
  };

  const handleViewFormDetail = async (initialTab = "ak04") => {
    const targetId = selectedItem?.id_peserta || selectedItem?.id_user;
    if (!targetId) {
      notifikasi.info("Info", "Asesi belum terdaftar pada jadwal asesmen.");
      return;
    }

    setActiveFormTab(initialTab);
    setLoadingForm(true);
    setShowFormModal(true);
    setFormDetailData(null);

    try {
      const res = await api.get(`/admin/fr-ak04/${targetId}`);
      setFormDetailData(res.data?.data || null);
    } catch (error) {
      console.error("Get detail form error:", error);
      setShowFormModal(false);
      notifikasi.info(
        "Dokumen Belum Tersedia",
        error.response?.data?.message ||
          "Asesi belum mengisi formulir FR.AK.04 / FR.AK.03 pada jadwal asesmen."
      );
    } finally {
      setLoadingForm(false);
    }
  };

  const handleDownloadPdf = async (type = "ak04") => {
    const targetId = selectedItem?.id_peserta || selectedItem?.id_user;
    if (!targetId) {
      notifikasi.info("Info", "Data referensi peserta tidak ditemukan untuk pengajuan ini.");
      return;
    }

    const endpoint =
      type === "ak03"
        ? `/admin/fr-ak03/pdf/${targetId}`
        : `/admin/fr-ak04/pdf/${targetId}`;
    const filename =
      type === "ak03" ? `FR-AK-03-${targetId}.pdf` : `FR-AK-04-${targetId}.pdf`;

    setDownloadingPdf((prev) => ({ ...prev, [type]: true }));
    try {
      const response = await api.get(endpoint, { responseType: "blob" });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error(`Download PDF ${type} error:`, error);
      notifikasi.info(
        "Dokumen Belum Tersedia",
        type === "ak03"
          ? "Formulir FR.AK.03 belum diisi atau tidak tersedia untuk peserta ini."
          : "Asesi mengajukan banding melalui menu banding tanpa mengisi formulir FR.AK.04."
      );
    } finally {
      setDownloadingPdf((prev) => ({ ...prev, [type]: false }));
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "selesai":
        return (
          <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-green-600">
            Selesai
          </span>
        );
      case "pleno_komite":
        return (
          <span className="inline-flex rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-purple-600">
            Pleno Komite
          </span>
        );
      case "tindak_lanjut":
        return (
          <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-600">
            Tindak Lanjut
          </span>
        );
      case "diajukan":
      default:
        return (
          <span className="inline-flex rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#CC6B27]">
            Diajukan
          </span>
        );
    }
  };

  const getKeputusanBadge = (keputusan) => {
    if (keputusan === "diterima") {
      return (
        <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-green-600">
          Diterima
        </span>
      );
    }
    if (keputusan === "ditolak") {
      return (
        <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-red-600">
          Ditolak
        </span>
      );
    }
    return (
      <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        Belum Diputus
      </span>
    );
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const totalDiajukan = data.filter((item) => item.status_progress === "diajukan").length;
  const totalSelesai = data.filter((item) => item.status_progress === "selesai").length;
  const totalDiterima = data.filter((item) => item.keputusan === "diterima").length;

  const ak03Data = formDetailData?.fr_ak03 || null;
  const ak03Details = Array.isArray(ak03Data?.detailAk03)
    ? ak03Data.detailAk03
    : Array.isArray(ak03Data?.details)
    ? ak03Data.details
    : [];

  return (
    <div className="min-h-screen bg-[#FAFAFA] p-6 md:p-8">
      <div className="flex flex-col gap-6">
        {/* STAT CARDS */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
          <StatCard
            icon={<Inbox size={22} />}
            label="Total Pengajuan"
            value={`${data.length} Data`}
            tone="navy"
          />
          <StatCard
            icon={<Clock size={22} />}
            label="Baru Diajukan"
            value={`${totalDiajukan} Data`}
            tone="orange"
          />
          <StatCard
            icon={<CheckCircle size={22} />}
            label="Selesai Diproses"
            value={`${totalSelesai} Selesai`}
            tone="blue"
          />
          <StatCard
            icon={<BadgeCheck size={22} />}
            label="Banding Diterima"
            value={`${totalDiterima} Diterima`}
            tone="green"
          />
        </div>

        {/* CONTENT CARD */}
        <div className="rounded-xl border border-[#071E3D]/10 bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <h4 className="m-0 flex items-center gap-2 text-[16px] font-bold text-[#071E3D]">
              <ClipboardList size={18} className="text-[#CC6B27]" />
              Daftar Pengajuan Banding
            </h4>
            <div className="group relative w-full sm:w-72">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#182D4A]/50 transition-colors group-focus-within:text-[#CC6B27]"
              />
              <input
                type="text"
                placeholder="Cari nama, email, atau alasan banding..."
                className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] py-2.5 pl-10 pr-4 text-[13px] text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* TABEL SCROLL INTERNAL */}
          <div className="max-h-[480px] overflow-auto rounded-lg border border-[#071E3D]/10">
            <table className="w-full min-w-[1000px] border-collapse bg-white text-left">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="w-12 border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-center text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    No
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Tanggal
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Asesi
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Alasan Banding
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-center text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Status
                  </th>
                  <th className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-center text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Keputusan
                  </th>
                  <th className="w-24 border-b-4 border-[#CC6B27] bg-[#071E3D] px-4 py-3.5 text-center text-[12px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="py-16 text-center">
                      <Loader2
                        className="mx-auto mb-3 animate-spin text-[#CC6B27]"
                        size={36}
                      />
                      <p className="text-[14px] font-medium text-[#182D4A]">
                        Memuat data banding...
                      </p>
                    </td>
                  </tr>
                ) : currentData.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-16 text-center">
                      <Gavel size={48} className="mx-auto mb-3 text-[#071E3D]/20" />
                      <p className="text-[14px] font-medium text-[#182D4A]">
                        Data pengajuan tidak ditemukan.
                      </p>
                    </td>
                  </tr>
                ) : (
                  currentData.map((item, index) => (
                    <tr
                      key={item.id_banding}
                      className="border-b border-[#071E3D]/5 transition-colors hover:bg-[#CC6B27]/5"
                    >
                      <td className="px-4 py-3 text-center text-[13.5px] font-semibold text-[#071E3D]">
                        {(pagination.page - 1) * pagination.limit + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-[#182D4A]/80">
                        {formatDate(item.tanggal_ajukan)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[13.5px] font-bold text-[#071E3D]">
                          {item.user?.profileAsesi?.nama_lengkap ||
                            item.user?.username ||
                            "User"}
                        </div>
                        <div className="mt-0.5 text-[11px] font-bold text-[#182D4A]/50">
                          {item.user?.email || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div
                          className="max-w-[220px] truncate text-[13px] text-[#182D4A]/80"
                          title={item.isi_banding}
                        >
                          {item.isi_banding || "-"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        {getStatusBadge(item.status_progress)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        {getKeputusanBadge(item.keputusan)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDetailClick(item)}
                            className="rounded-lg bg-[#182D4A]/10 p-1.5 text-[#182D4A] transition-colors hover:bg-[#182D4A] hover:text-white"
                            title="Detail & Keputusan Pleno"
                          >
                            <Eye size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          {filteredData.length > 0 && (
            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] px-4 py-3 text-[13px] font-medium text-[#182D4A] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] font-semibold text-[#182D4A]/70">
                    Tampilkan
                  </span>
                  <div className="relative inline-flex items-center">
                    <select
                      value={pagination.limit}
                      onChange={(e) =>
                        setPagination({ page: 1, limit: Number(e.target.value) })
                      }
                      aria-label="Jumlah data per halaman"
                      className="cursor-pointer appearance-none rounded-lg border border-[#071E3D]/20 bg-white py-1.5 pl-3 pr-8 text-[13px] font-bold text-[#071E3D] shadow-2xs outline-none transition-all duration-200 hover:border-[#CC6B27] hover:bg-orange-50/40 focus:border-[#071E3D] focus:ring-2 focus:ring-[#071E3D]/10"
                    >
                      {PAGE_SIZE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={15}
                      className="pointer-events-none absolute right-2.5 text-[#071E3D]/70"
                    />
                  </div>
                </div>

                <span className="hidden h-4 w-[1px] bg-[#071E3D]/15 sm:inline-block" />

                <span className="text-[13px] text-[#182D4A]/80">
                  Menampilkan{" "}
                  <strong className="font-bold text-[#071E3D]">
                    {(pagination.page - 1) * pagination.limit + 1}
                  </strong>{" "}
                  -{" "}
                  <strong className="font-bold text-[#071E3D]">
                    {Math.min(pagination.page * pagination.limit, filteredData.length)}
                  </strong>{" "}
                  dari{" "}
                  <strong className="font-bold text-[#071E3D]">
                    {filteredData.length}
                  </strong>{" "}
                  data
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#071E3D]/20 bg-white text-[#071E3D] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CC6B27] hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:border-[#071E3D]/20 disabled:hover:bg-white disabled:hover:text-[#071E3D]"
                  disabled={pagination.page === 1}
                  onClick={() =>
                    setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
                  }
                  title="Halaman Sebelumnya"
                >
                  <ChevronLeft size={16} />
                </button>

                {paginationItems.map((item, idx) =>
                  item === "..." ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="flex h-8 min-w-[26px] select-none items-center justify-center px-1 text-[13px] font-bold tracking-widest text-[#182D4A]/50"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setPagination((prev) => ({ ...prev, page: item }))
                      }
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold transition-all duration-200 ${
                        pagination.page === item
                          ? "bg-[#071E3D] text-white shadow-sm hover:bg-[#102E59]"
                          : "border border-[#071E3D]/15 bg-white text-[#071E3D] hover:-translate-y-0.5 hover:border-[#CC6B27] hover:bg-[#CC6B27]/10 hover:text-[#CC6B27]"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#071E3D]/20 bg-white text-[#071E3D] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CC6B27] hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:border-[#071E3D]/20 disabled:hover:bg-white disabled:hover:text-[#071E3D]"
                  disabled={pagination.page >= totalPages}
                  onClick={() =>
                    setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                  }
                  title="Halaman Berikutnya"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL SPLIT-VIEW SEIMBANG KIRI & KANAN */}
      {showModal && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E3D]/40 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#071E3D]/10 bg-[#FAFAFA] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-[#CC6B27]/10 p-2 text-[#CC6B27]">
                  <Eye size={20} />
                </div>
                <div>
                  <h3 className="m-0 text-[16px] font-bold text-[#071E3D]">
                    Detail Pengajuan & Keputusan Banding
                  </h3>
                </div>
              </div>
              <button
                type="button"
                className="rounded-lg p-1.5 text-[#182D4A] transition-colors hover:bg-[#CC6B27]/10 hover:text-[#CC6B27]"
                onClick={() => setShowModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form
              id="formUpdateBanding"
              onSubmit={handleUpdate}
              className="custom-scrollbar flex-1 overflow-y-auto bg-white p-6"
            >
              <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-5 lg:col-span-7">
                  <DetailSection
                    icon={<User size={16} />}
                    title="Informasi Pengajuan (Read-Only)"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <DetailItem label="Asesi">
                        <div>
                          {selectedItem.user?.profileAsesi?.nama_lengkap ||
                            selectedItem.user?.username ||
                            "User"}
                        </div>
                        <div className="text-[11px] font-normal text-[#182D4A]/60">
                          {selectedItem.user?.email || "-"}
                        </div>
                      </DetailItem>
                      <DetailItem label="Tanggal Pengajuan">
                        {formatDate(selectedItem.tanggal_ajukan)}
                      </DetailItem>
                      <div className="sm:col-span-2">
                        <DetailItem label="Alasan Banding">
                          <div className="custom-scrollbar mt-1 max-h-44 overflow-y-auto rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] p-3 text-[13px] font-normal leading-relaxed text-[#182D4A]">
                            <span className="whitespace-pre-wrap">
                              {selectedItem.isi_banding || "-"}
                            </span>
                          </div>
                        </DetailItem>
                      </div>
                      {selectedItem.file_bukti && (
                        <div className="sm:col-span-2">
                          <p className="mb-2 text-[11px] font-bold text-[#182D4A]/60">
                            File Bukti Pendukung
                          </p>
                          <a
                            href={`${api.defaults.baseURL.replace("/api", "")}/uploads/${selectedItem.file_bukti}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-lg bg-[#CC6B27]/10 px-4 py-2 text-[12px] font-bold text-[#CC6B27] transition-all hover:bg-[#CC6B27] hover:text-white"
                          >
                            <Eye size={16} /> Buka Lampiran Bukti
                          </a>
                        </div>
                      )}
                    </div>
                  </DetailSection>

                  <DetailSection
                    icon={<FileText size={16} />}
                    title="Formulir FR.AK.03 & FR.AK.04 Asesmen"
                    className="flex-1"
                  >
                    <p className="text-[12px] font-medium text-[#182D4A]/70">
                      Dokumen pendukung proses asesmen & banding yang diisi asesi pada jadwal terkait:
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleViewFormDetail("ak04")}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#071E3D] px-3.5 py-2 text-[12px] font-bold text-white transition-all hover:bg-[#CC6B27]"
                      >
                        <Eye size={15} /> Lihat Detail FR.AK.04 & FR.AK.03
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadPdf("ak04")}
                        disabled={downloadingPdf.ak04}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#071E3D]/20 bg-white px-3.5 py-2 text-[12px] font-bold text-[#071E3D] transition-all hover:bg-slate-50 disabled:opacity-60"
                      >
                        {downloadingPdf.ak04 ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Download size={15} />
                        )}
                        {downloadingPdf.ak04 ? "Mengunduh..." : "Unduh PDF FR.AK.04"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadPdf("ak03")}
                        disabled={downloadingPdf.ak03}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#071E3D]/20 bg-white px-3.5 py-2 text-[12px] font-bold text-[#071E3D] transition-all hover:bg-slate-50 disabled:opacity-60"
                      >
                        {downloadingPdf.ak03 ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Download size={15} />
                        )}
                        {downloadingPdf.ak03 ? "Mengunduh..." : "Unduh PDF FR.AK.03"}
                      </button>
                    </div>
                  </DetailSection>
                </div>

                <div className="lg:col-span-5">
                  <div className="flex h-full flex-col rounded-xl border-2 border-[#CC6B27]/30 bg-orange-50/40 p-5">
                    <div className="mb-4 flex items-center justify-between border-b border-[#CC6B27]/20 pb-3">
                      <h4 className="m-0 flex items-center gap-2 text-[14px] font-bold text-[#071E3D]">
                        <Edit size={16} className="text-[#CC6B27]" />
                        Tindakan Admin
                      </h4>
                      <span className="rounded bg-[#CC6B27] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Dapat Diubah
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-4">
                      <div>
                        <label className="mb-1.5 block text-[11px] font-bold text-[#071E3D]">
                          1. Status Progress
                        </label>
                        <select
                          className="w-full rounded-lg border border-[#071E3D]/20 bg-white p-2.5 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:ring-2 focus:ring-[#CC6B27]/20"
                          value={formUpdate.status_progress}
                          onChange={(e) =>
                            setFormUpdate((p) => ({
                              ...p,
                              status_progress: e.target.value,
                            }))
                          }
                        >
                          <option value="diajukan">Diajukan</option>
                          <option value="tindak_lanjut">Tindak Lanjut</option>
                          <option value="pleno_komite">Pleno Komite</option>
                          <option value="selesai">Selesai</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-[11px] font-bold text-[#071E3D]">
                          2. Keputusan Akhir
                        </label>
                        <select
                          className="w-full rounded-lg border border-[#071E3D]/20 bg-white p-2.5 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:ring-2 focus:ring-[#CC6B27]/20"
                          value={formUpdate.keputusan}
                          onChange={(e) =>
                            setFormUpdate((p) => ({
                              ...p,
                              keputusan: e.target.value,
                            }))
                          }
                        >
                          <option value="belum_diputuskan">
                            -- Belum Diputuskan --
                          </option>
                          <option value="diterima">
                            Banding Diterima (Kompeten)
                          </option>
                          <option value="ditolak">Banding Ditolak (Tetap BK)</option>
                        </select>
                      </div>

                      <div className="flex flex-1 flex-col">
                        <label className="mb-1.5 block text-[11px] font-bold text-[#071E3D]">
                          3. Catatan Komite / Hasil Pleno
                        </label>
                        <textarea
                          rows="4"
                          className="min-h-[110px] w-full flex-1 resize-none rounded-lg border border-[#071E3D]/20 bg-white p-2.5 text-[13px] font-medium text-[#071E3D] outline-none transition-all placeholder:text-[#182D4A]/40 focus:border-[#CC6B27] focus:ring-2 focus:ring-[#CC6B27]/20"
                          placeholder="Masukkan catatan hasil rapat pleno komite di sini..."
                          value={formUpdate.catatan_komite}
                          onChange={(e) =>
                            setFormUpdate((p) => ({
                              ...p,
                              catatan_komite: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </form>

            <div className="flex justify-end gap-3 border-t border-[#071E3D]/10 bg-[#FAFAFA] px-6 py-4">
              <button
                type="button"
                className="rounded-lg border border-[#071E3D]/20 bg-white px-5 py-2.5 text-[13px] font-bold text-[#182D4A] transition-colors hover:bg-[#E2E8F0]"
                onClick={() => setShowModal(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                form="formUpdateBanding"
                className="flex items-center gap-2 rounded-lg bg-[#CC6B27] px-5 py-2.5 text-[13px] font-bold text-white shadow-sm transition-all hover:bg-[#a8561f]"
              >
                <Save size={16} />
                Simpan Keputusan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW DETAIL FORM FR.AK.04 & FR.AK.03 */}
      {showFormModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#071E3D]/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#071E3D]/10 bg-[#071E3D] px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <FileText size={18} className="text-[#CC6B27]" />
                <h3 className="m-0 text-[15px] font-bold">
                  Detail Formulir FR.AK.04 & FR.AK.03
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex gap-2 border-b border-[#071E3D]/10 bg-[#FAFAFA] px-6 pt-3">
              <button
                type="button"
                onClick={() => setActiveFormTab("ak04")}
                className={`rounded-t-lg border-x border-t px-4 py-2 text-[12px] font-bold transition-colors ${
                  activeFormTab === "ak04"
                    ? "border-[#071E3D]/15 bg-white text-[#CC6B27]"
                    : "border-transparent text-[#182D4A]/70 hover:text-[#071E3D]"
                }`}
              >
                FR.AK.04 (Banding Asesmen)
              </button>
              <button
                type="button"
                onClick={() => setActiveFormTab("ak03")}
                className={`flex items-center gap-2 rounded-t-lg border-x border-t px-4 py-2 text-[12px] font-bold transition-colors ${
                  activeFormTab === "ak03"
                    ? "border-[#071E3D]/15 bg-white text-[#CC6B27]"
                    : "border-transparent text-[#182D4A]/70 hover:text-[#071E3D]"
                }`}
              >
                <span>FR.AK.03 (Umpan Balik Asesi)</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    ak03Data
                      ? "bg-green-100 text-green-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {ak03Data ? "Terisi" : "Kosong"}
                </span>
              </button>
            </div>

            <div className="custom-scrollbar flex-1 overflow-y-auto p-6">
              {loadingForm ? (
                <div className="py-12 text-center">
                  <Loader2
                    className="mx-auto mb-3 animate-spin text-[#CC6B27]"
                    size={32}
                  />
                  <p className="text-[13px] font-medium text-[#182D4A]">
                    Memuat rincian formulir...
                  </p>
                </div>
              ) : !formDetailData ? (
                <div className="py-10 text-center text-[#182D4A]/70">
                  <AlertCircle size={36} className="mx-auto mb-2 text-[#CC6B27]" />
                  <p className="text-[13px] font-semibold">
                    Data formulir tidak ditemukan.
                  </p>
                </div>
              ) : activeFormTab === "ak04" ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-4 sm:grid-cols-2">
                    <DetailItem label="Nama Asesi">
                      {formDetailData.nama_asesi}
                    </DetailItem>
                    <DetailItem label="Nama Asesor">
                      {formDetailData.nama_asesor}
                    </DetailItem>
                    <DetailItem label="Skema Sertifikasi">
                      {formDetailData.nama_skema}{" "}
                      {formDetailData.kode_skema && formDetailData.kode_skema !== "-"
                        ? `(${formDetailData.kode_skema})`
                        : ""}
                    </DetailItem>
                    <DetailItem label="Tanggal Asesmen">
                      {formatDate(formDetailData.tanggal_asesmen)}
                    </DetailItem>
                  </div>

                  <div className="rounded-xl border border-[#071E3D]/10 p-4">
                    <h4 className="mb-3 text-[13px] font-bold uppercase tracking-wider text-[#071E3D]">
                      Pertanyaan Banding (FR.AK.04)
                    </h4>
                    <div className="space-y-2.5 text-[13px]">
                      <div className="flex items-center justify-between gap-4 border-b border-[#071E3D]/5 pb-2">
                        <span>
                          1. Apakah Proses Banding telah dijelaskan kepada Anda?
                        </span>
                        <span className="shrink-0 rounded bg-[#071E3D]/10 px-2.5 py-0.5 font-bold uppercase text-[#071E3D]">
                          {formDetailData.proses_banding_dijelaskan || "-"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4 border-b border-[#071E3D]/5 pb-2">
                        <span>
                          2. Apakah Anda telah mendiskusikan Banding dengan Asesor?
                        </span>
                        <span className="shrink-0 rounded bg-[#071E3D]/10 px-2.5 py-0.5 font-bold uppercase text-[#071E3D]">
                          {formDetailData.diskusi_dengan_asesor || "-"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span>
                          3. Apakah Anda mau melibatkan orang lain membantu Proses Banding?
                        </span>
                        <span className="shrink-0 rounded bg-[#071E3D]/10 px-2.5 py-0.5 font-bold uppercase text-[#071E3D]">
                          {formDetailData.melibatkan_orang_lain || "-"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#071E3D]/10 p-4">
                    <h4 className="mb-2 text-[13px] font-bold uppercase tracking-wider text-[#071E3D]">
                      Alasan Banding di FR.AK.04
                    </h4>
                    <p className="whitespace-pre-wrap text-[13px] text-[#182D4A]">
                      {formDetailData.alasan_banding || "-"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {!ak03Data ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-6 text-center text-[#182D4A]">
                      <AlertCircle
                        size={32}
                        className="mx-auto mb-2 text-[#CC6B27]"
                      />
                      <p className="text-[13px] font-bold">
                        Formulir FR.AK.03 belum diisi oleh Asesi
                      </p>
                      <p className="mt-1 text-[12px] text-[#182D4A]/70">
                        Asesi belum mengisi umpan balik dan catatan asesmen (FR.AK.03)
                        pada jadwal asesmen ini.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-4 sm:grid-cols-2">
                        <DetailItem label="Nama Asesi">
                          {formDetailData.nama_asesi}
                        </DetailItem>
                        <DetailItem label="Nama Asesor">
                          {formDetailData.nama_asesor}
                        </DetailItem>
                        <DetailItem label="Skema Sertifikasi">
                          {formDetailData.nama_skema}
                        </DetailItem>
                        <DetailItem label="TUK">
                          {formDetailData.nama_tuk || "-"}
                        </DetailItem>
                      </div>

                      {ak03Details.length > 0 && (
                        <div className="overflow-x-auto rounded-xl border border-[#071E3D]/10">
                          <table className="w-full border-collapse text-left text-[12.5px]">
                            <thead>
                              <tr className="bg-[#071E3D] text-white">
                                <th className="w-10 px-3 py-2.5 text-center">No</th>
                                <th className="px-3 py-2.5">Komponen Umpan Balik</th>
                                <th className="w-20 px-3 py-2.5 text-center">Hasil</th>
                                <th className="px-3 py-2.5">Catatan / Komentar</th>
                              </tr>
                            </thead>
                            <tbody>
                              {ak03Details.map((row, idx) => {
                                const jawabanRaw = String(
                                  row.jawaban ?? row.hasil ?? row.status ?? ""
                                ).toLowerCase();
                                const isYa =
                                  jawabanRaw === "ya" ||
                                  jawabanRaw === "true" ||
                                  jawabanRaw === "1";
                                const isTidak =
                                  jawabanRaw === "tidak" ||
                                  jawabanRaw === "false" ||
                                  jawabanRaw === "0";

                                return (
                                  <tr
                                    key={row.id_detail || row.id || idx}
                                    className="border-b border-[#071E3D]/10 last:border-b-0"
                                  >
                                    <td className="px-3 py-2.5 text-center font-semibold">
                                      {idx + 1}
                                    </td>
                                    <td className="px-3 py-2.5 text-[#182D4A]">
                                      {row.komponen ||
                                        row.pertanyaan ||
                                        row.uraian ||
                                        "-"}
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
                                      <span
                                        className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                                          isYa
                                            ? "bg-green-100 text-green-700"
                                            : isTidak
                                            ? "bg-red-100 text-red-700"
                                            : "bg-slate-100 text-slate-600"
                                        }`}
                                      >
                                        {isYa ? "Ya" : isTidak ? "Tidak" : jawabanRaw || "-"}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2.5 text-[#182D4A]/80">
                                      {row.catatan || row.komentar || "-"}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                        <h4 className="mb-2 text-[13px] font-bold uppercase tracking-wider text-[#071E3D]">
                          Catatan / Komentar Lainnya (FR.AK.03)
                        </h4>
                        <p className="whitespace-pre-wrap text-[13px] text-[#182D4A]">
                          {ak03Data.catatan_tambahan ||
                            ak03Data.catatan_lainnya ||
                            ak03Data.catatan ||
                            "Tidak ada catatan tambahan."}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-[#071E3D]/10 bg-[#FAFAFA] px-6 py-3.5">
              <button
                type="button"
                onClick={() => handleDownloadPdf("ak04")}
                disabled={downloadingPdf.ak04}
                className="inline-flex items-center gap-2 rounded-lg bg-[#CC6B27] px-4 py-2 text-[12px] font-bold text-white hover:bg-[#a8561f] disabled:opacity-60"
              >
                <Download size={15} /> Unduh PDF FR.AK.04
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf("ak03")}
                disabled={downloadingPdf.ak03}
                className="inline-flex items-center gap-2 rounded-lg bg-[#071E3D] px-4 py-2 text-[12px] font-bold text-white hover:bg-[#182D4A] disabled:opacity-60"
              >
                <Download size={15} /> Unduh PDF FR.AK.03
              </button>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-lg border border-[#071E3D]/20 bg-white px-4 py-2 text-[12px] font-bold text-[#182D4A]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      <style
        dangerouslySetInnerHTML={{
          __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #CC6B27; border-radius: 10px; }
      `,
        }}
      />
    </div>
  );
};

const StatCard = ({ icon, label, value, tone = "orange" }) => {
  const tones = {
    orange: "bg-[#CC6B27]/10 text-[#CC6B27]",
    green: "bg-green-50 text-green-600",
    blue: "bg-blue-50 text-blue-600",
    navy: "bg-[#071E3D]/10 text-[#071E3D]",
  };
  return (
    <div className="flex items-center gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}
      >
        {icon}
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-[#182D4A]/60">
          {label}
        </p>
        <p className="mt-1 text-[20px] font-black text-[#071E3D]">{value}</p>
      </div>
    </div>
  );
};

function DetailSection({ icon, title, children, className = "" }) {
  return (
    <div
      className={`rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm ${className}`}
    >
      <h4 className="mb-4 flex items-center gap-2 border-b border-[#071E3D]/10 pb-3 text-[14px] font-bold text-[#071E3D]">
        <span className="text-[#CC6B27]">{icon}</span> {title}
      </h4>
      {children}
    </div>
  );
}

function DetailItem({ label, children, icon }) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#182D4A]/60">
        {icon}
        {label}
      </p>
      <div className="text-[13px] font-semibold text-[#071E3D]">{children}</div>
    </div>
  );
}

export default Banding;