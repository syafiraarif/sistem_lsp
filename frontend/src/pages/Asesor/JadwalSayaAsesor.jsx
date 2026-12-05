import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import SidebarAsesor from "../../components/sidebar/SidebarAsesor";
import AsesorNavbar from "../../components/navbar/AsesorNavbar";
import {
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Info,
  Loader2,
  MapPin,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import { notifikasi } from "../../components/ui/notifikasi";
import api from "../../services/api";

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50, 100];

export default function JadwalSayaAsesor() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [jadwalSaya, setJadwalSaya] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("semua");
  const [pagination, setPagination] = useState({ page: 1, limit: 5 });
  const [expandedScheduleId, setExpandedScheduleId] = useState(null);

  const fetchJadwalSaya = async (showSuccess = false) => {
    try {
      setLoading(true);

      const res = await api.get("/asesor/jadwal-uji-kompetensi");
      const data = Array.isArray(res.data?.data) ? res.data.data : [];

      setJadwalSaya(data);
      setPagination((prev) => ({ ...prev, page: 1 }));
      setExpandedScheduleId(null);

      if (showSuccess) {
        await notifikasi.sukses(
          "Berhasil",
          "Data jadwal uji kompetensi berhasil diperbarui."
        );
      }
    } catch (err) {
      console.error(err);

      const message =
        err.response?.data?.message || "Gagal mengambil jadwal uji kompetensi.";

      if (showSuccess) {
        await notifikasi.gagal("Gagal", message);
      } else {
        await notifikasi.peringatan("Data Tidak Tersedia", message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJadwalSaya(false);
  }, []);

  const filteredJadwal = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return jadwalSaya.filter((item) => {
      const jadwal = item?.jadwal || {};

      const searchableText = [
        item?.status,
        item?.catatan,
        item?.keputusan,
        item?.nama_kegiatan,
        item?.skema,
        item?.tempat,
        item?.jam,
        jadwal?.kode_jadwal,
        jadwal?.nama_kegiatan,
        jadwal?.nama_skema,
        jadwal?.skema?.nama_skema,
        jadwal?.skema?.judul_skema,
        jadwal?.nama_tuk,
        jadwal?.tuk?.nama_tuk,
        jadwal?.tuk?.nama,
        jadwal?.tempat,
        jadwal?.lokasi,
        jadwal?.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchSearch = !keyword || searchableText.includes(keyword);
      const matchStatus =
        filterStatus === "semua" || item?.status === filterStatus;

      return matchSearch && matchStatus;
    });
  }, [jadwalSaya, search, filterStatus]);

  const totalJadwal = jadwalSaya.length;
  const totalAktif = jadwalSaya.filter(
    (item) => item?.status === "aktif"
  ).length;
  const totalNonaktif = jadwalSaya.filter(
    (item) => item?.status === "nonaktif"
  ).length;

  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }));
    setExpandedScheduleId(null);
  }, [search, filterStatus]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredJadwal.length / pagination.limit)
  );

  const safeCurrentPage = Math.min(pagination.page, totalPages);

  const paginationItems = useMemo(() => {
    if (totalPages <= 1) {
      return [1];
    }

    if (safeCurrentPage === totalPages) {
      return totalPages === 2 ? [1, 2] : [totalPages - 1, totalPages];
    }

    return [safeCurrentPage, "...", totalPages];
  }, [safeCurrentPage, totalPages]);

  const paginatedJadwal = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pagination.limit;
    return filteredJadwal.slice(startIndex, startIndex + pagination.limit);
  }, [filteredJadwal, safeCurrentPage, pagination.limit]);

  useEffect(() => {
    if (pagination.page > totalPages) {
      setPagination((prev) => ({ ...prev, page: totalPages }));
    }
  }, [pagination.page, totalPages]);

  useEffect(() => {
    setExpandedScheduleId(null);
  }, [pagination.page, pagination.limit]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      <SidebarAsesor isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <main className="min-w-0 flex-1 overflow-x-hidden">
        <AsesorNavbar description="Pantau jadwal uji kompetensi yang ditugaskan kepada Anda sebagai asesor penguji." />

        <div className="mx-auto w-full max-w-[1500px] space-y-5 px-4 pb-8 pt-4 md:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <StatCard
              icon={<CalendarDays size={22} />}
              label="Total Jadwal"
              value={totalJadwal}
              tone="orange"
            />

            <StatCard
              icon={<BadgeCheck size={22} />}
              label="Status Aktif"
              value={totalAktif}
              tone="green"
            />

            <StatCard
              icon={<Info size={22} />}
              label="Status Nonaktif"
              value={totalNonaktif}
              tone="red"
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-3.5 md:px-6">
              <h2 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-white">
                <CalendarCheck size={17} className="text-[#CC6B27]" />
                Daftar Jadwal Uji Kompetensi
              </h2>
            </div>

            <div className="border-b border-[#071E3D]/10 bg-white px-5 py-4 md:px-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <p className="text-[12px] font-medium text-[#182D4A]/60">
                  Cari berdasarkan skema, TUK, lokasi, kegiatan, atau status jadwal.
                </p>

                <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
                  <div className="group relative w-full sm:w-[310px]">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#182D4A]/50 transition-colors group-focus-within:text-[#CC6B27]"
                    />

                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari Jadwal, Skema, TUK..."
                      className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] py-2.5 pl-10 pr-4 text-[13px] font-medium text-[#071E3D] outline-none transition-all placeholder:text-[#182D4A]/40 focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                    />
                  </div>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-4 py-2.5 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white"
                  >
                    <option value="semua">Semua Status</option>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-5 md:p-6">
              {loading && jadwalSaya.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#071E3D]/15 bg-[#FAFAFA] p-12 text-center">
                  <Loader2
                    size={32}
                    className="mx-auto mb-3 animate-spin text-[#CC6B27]"
                  />

                  <h3 className="text-[16px] font-bold text-[#071E3D]">
                    Memuat Jadwal
                  </h3>

                  <p className="mt-1 text-[12px] font-medium text-[#182D4A]/60">
                    Sistem sedang mengambil data jadwal uji kompetensi.
                  </p>
                </div>
              ) : filteredJadwal.length === 0 ? (
                <EmptyState />
              ) : (
                <div
                  className={`space-y-3 ${
                    pagination.limit > 5
                      ? "max-h-[620px] overflow-y-auto overscroll-contain pr-1"
                      : ""
                  }`}
                >
                  {paginatedJadwal.map((item, index) => {
                    const idJadwal = getJadwalId(item);

                    return (
                      <JadwalCard
                        key={`${idJadwal || index}-${index}`}
                        item={item}
                        index={(safeCurrentPage - 1) * pagination.limit + index}
                        expanded={expandedScheduleId === idJadwal}
                        onToggle={() =>
                          setExpandedScheduleId((previous) =>
                            previous === idJadwal ? null : idJadwal
                          )
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {filteredJadwal.length > 0 && (
              <div className="mx-5 mb-5 flex flex-col gap-3 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] px-4 py-3 text-[13px] font-medium text-[#182D4A] md:mx-6 md:mb-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[12.5px] font-semibold text-[#182D4A]/70">
                      Tampilkan
                    </span>
                    <div className="relative inline-flex items-center">
                      <select
                        value={pagination.limit}
                        onChange={(e) =>
                          setPagination({
                            page: 1,
                            limit: Number(e.target.value),
                          })
                        }
                        aria-label="Jumlah jadwal per halaman"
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
                      {(safeCurrentPage - 1) * pagination.limit + 1}
                    </strong>{" "}
                    -{" "}
                    <strong className="font-bold text-[#071E3D]">
                      {Math.min(
                        safeCurrentPage * pagination.limit,
                        filteredJadwal.length
                      )}
                    </strong>{" "}
                    dari{" "}
                    <strong className="font-bold text-[#071E3D]">
                      {filteredJadwal.length}
                    </strong>{" "}
                    jadwal
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#071E3D]/20 bg-white text-[#071E3D] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CC6B27] hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:border-[#071E3D]/20 disabled:hover:bg-white disabled:hover:text-[#071E3D]"
                    disabled={safeCurrentPage === 1}
                    onClick={() =>
                      setPagination((prev) => ({
                        ...prev,
                        page: prev.page - 1,
                      }))
                    }
                    title="Halaman Sebelumnya"
                    aria-label="Halaman Sebelumnya"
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
                          safeCurrentPage === item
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
                    disabled={safeCurrentPage >= totalPages}
                    onClick={() =>
                      setPagination((prev) => ({
                        ...prev,
                        page: prev.page + 1,
                      }))
                    }
                    title="Halaman Berikutnya"
                    aria-label="Halaman Berikutnya"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function JadwalCard({ item, index, expanded, onToggle }) {
  const navigate = useNavigate();

  const jadwal = item?.jadwal || {};
  const idJadwal = getJadwalId(item);

  const namaKegiatan =
    item?.nama_kegiatan ||
    jadwal?.nama_kegiatan ||
    jadwal?.nama_skema ||
    jadwal?.skema?.nama_skema ||
    jadwal?.skema?.judul_skema ||
    "Jadwal Uji Kompetensi";

  const namaSkema =
    item?.skema ||
    jadwal?.nama_skema ||
    jadwal?.skema?.nama_skema ||
    jadwal?.skema?.judul_skema ||
    "-";

  const namaTuk =
    item?.tempat ||
    jadwal?.nama_tuk ||
    jadwal?.tuk?.nama_tuk ||
    jadwal?.tuk?.nama ||
    jadwal?.tempat ||
    jadwal?.lokasi ||
    "TUK belum tersedia";

  const tanggal =
    item?.tanggal ||
    jadwal?.tgl_awal ||
    jadwal?.tanggal ||
    jadwal?.tanggal_uji ||
    jadwal?.tgl_pelaksanaan ||
    jadwal?.tanggal_pelaksanaan ||
    jadwal?.created_at;

  const tanggalAkhir =
    item?.tanggal_akhir ||
    jadwal?.tgl_akhir ||
    jadwal?.tanggal_selesai ||
    jadwal?.tanggal_akhir ||
    null;

  const jam = item?.jam || jadwal?.jam || jadwal?.waktu || "-";

  const kodeJadwal =
    jadwal?.kode_jadwal ||
    jadwal?.kode ||
    (idJadwal ? `JDW-${idJadwal}` : `JDW-${index + 1}`);

  const status = String(item?.status || "aktif").toLowerCase();
  const catatan = item?.catatan || "Tidak ada catatan penugasan.";

  const handleLihatPeserta = () => {
    if (!idJadwal) {
      return;
    }

    navigate(`/asesor/jadwal-saya/${idJadwal}/peserta`);
  };

  const handlePresensi = () => {
    if (!idJadwal) {
      return;
    }

    navigate(`/asesor/presensi/${idJadwal}`);
  };

  const detailId = `jadwal-asesor-detail-${idJadwal || index}`;

  return (
    <article className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm transition-all">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={detailId}
        className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors md:px-5 ${
          expanded ? "bg-[#FAFAFA]" : "bg-white hover:bg-[#FAFAFA]"
        }`}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#CC6B27]/10 text-[#CC6B27]">
          <CalendarDays size={19} />
        </div>

        <div className="w-px shrink-0 self-stretch bg-[#071E3D]/10" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#CC6B27]">
              {kodeJadwal}
            </span>

            <span className="rounded-md bg-[#071E3D]/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/70">
              Asesor Penguji
            </span>

            <StatusBadge status={status} />
          </div>

          <h3 className="mt-1 truncate text-[15px] font-black text-[#071E3D] md:text-[16.5px]">
            {namaKegiatan}
          </h3>
          <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#182D4A]/65">
            {catatan}
          </p>
        </div>

        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#071E3D]/10 text-[#071E3D] transition-all ${
            expanded ? "rotate-180 bg-[#071E3D] text-white" : "bg-white"
          }`}
        >
          <ChevronDown size={16} />
        </div>
      </button>

      {expanded && (
        <div id={detailId} className="border-t border-[#071E3D]/10">
          <div className="grid grid-cols-1 gap-2.5 px-4 py-3.5 sm:grid-cols-2 xl:grid-cols-4 md:px-5">
            <CompactDetail
              icon={<CalendarCheck size={15} />}
              label="Tanggal"
              value={formatRentangTanggal(tanggal, tanggalAkhir)}
            />
            <CompactDetail
              icon={<MapPin size={15} />}
              label="Lokasi / TUK"
              value={namaTuk}
            />
            <CompactDetail
              icon={<UserCheck size={15} />}
              label="Skema"
              value={namaSkema}
            />
            <CompactDetail
              icon={<Clock3 size={15} />}
              label="Jam"
              value={jam}
            />
          </div>

          <div className="border-t border-[#071E3D]/10 bg-[#FAFAFA] px-4 py-3 md:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[12px] font-bold text-[#071E3D]">
                Kelola peserta dan presensi asesmen.
              </p>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <button
                  type="button"
                  onClick={handleLihatPeserta}
                  disabled={!idJadwal}
                  className="rounded-lg border border-[#CC6B27] bg-[#CC6B27] px-4 py-2 text-[12px] font-bold text-white shadow-sm transition-all hover:border-[#A8561F] hover:bg-[#A8561F] disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300"
                >
                  <span className="flex items-center justify-center gap-2">
                    <Users size={15} />
                    Lihat Peserta
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handlePresensi}
                  disabled={!idJadwal}
                  className="rounded-lg border border-[#071E3D]/20 bg-white px-4 py-2 text-[12px] font-bold text-[#071E3D] transition-all hover:border-[#071E3D] hover:bg-[#071E3D] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <span className="flex items-center justify-center gap-2">
                    <ClipboardCheck size={15} />
                    Presensi
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function CompactDetail({ icon, label, value }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] px-3 py-2">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-[#CC6B27]">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#182D4A]/55">
          {label}
        </p>

        <p className="mt-0.5 truncate text-[12px] font-bold text-[#071E3D]">
          {value || "-"}
        </p>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const isAktif = status === "aktif";

  return (
    <span
      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
        isAktif
          ? "border-green-200 bg-green-50 text-green-600"
          : "border-red-200 bg-red-50 text-red-600"
      }`}
    >
      {status || "aktif"}
    </span>
  );
}

function StatCard({ icon, label, value, tone = "orange" }) {
  const tones = {
    orange: "bg-[#CC6B27]/10 text-[#CC6B27]",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-500",
  };

  return (
    <div className="flex items-center gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${
          tones[tone] || tones.orange
        }`}
      >
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#182D4A]/60">
          {label}
        </p>

        <p className="mt-1 truncate text-[19px] font-black text-[#071E3D]">
          {value}
        </p>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-[#071E3D]/15 bg-[#FAFAFA] px-6 py-14 text-center">
      <CalendarDays size={42} className="mx-auto mb-4 text-[#071E3D]/20" />

      <h3 className="text-[16px] font-bold text-[#071E3D]">
        Belum Ada Jadwal
      </h3>

      <p className="mx-auto mt-2 max-w-md text-[12px] font-medium leading-relaxed text-[#182D4A]/60">
        Belum ada jadwal uji kompetensi yang ditugaskan kepada akun asesor ini atau data tidak sesuai dengan filter pencarian.
      </p>
    </div>
  );
}

function getJadwalId(item) {
  return item?.id_jadwal || item?.jadwal?.id_jadwal || item?.jadwal?.id;
}

function formatTanggal(value) {
  if (!value) {
    return "-";
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatRentangTanggal(start, end) {
  if (!start && !end) {
    return "-";
  }

  if (start && !end) {
    return formatTanggal(start);
  }

  if (!start && end) {
    return formatTanggal(end);
  }

  if (String(start).slice(0, 10) === String(end).slice(0, 10)) {
    return formatTanggal(start);
  }

  return `${formatTanggal(start)} - ${formatTanggal(end)}`;
}