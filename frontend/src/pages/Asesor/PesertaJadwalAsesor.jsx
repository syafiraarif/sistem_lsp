import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Swal from "sweetalert2";
import SidebarAsesor from "../../components/sidebar/SidebarAsesor";
import AsesorNavbar from "../../components/navbar/AsesorNavbar";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Info,
  Loader2,
  Search,
  ShieldCheck,
  Star,
  Users,
  XCircle,
} from "lucide-react";
import { notifikasi } from "../../components/ui/notifikasi";
import api from "../../services/api";

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50, 100];

export default function PesertaJadwalAsesor() {
  const { id_jadwal } = useParams();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pesertaList, setPesertaList] = useState([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("semua");
  const [loading, setLoading] = useState(false);
  const [checkingPesertaId, setCheckingPesertaId] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 5 });
  const [expandedPesertaId, setExpandedPesertaId] = useState(null);

  const fetchPeserta = async (showSuccess = false) => {
    try {
      setLoading(true);

      const res = await api.get(`/asesor/jadwal/${id_jadwal}/peserta`);
      const data = Array.isArray(res.data?.data) ? res.data.data : [];

      setPesertaList(data);
      setPagination((prev) => ({ ...prev, page: 1 }));
      setExpandedPesertaId(null);

      if (showSuccess) {
        await notifikasi.sukses(
          "Berhasil",
          "Data peserta berhasil diperbarui."
        );
      }
    } catch (err) {
      console.error(err);

      const message =
        err.response?.data?.message || "Gagal mengambil data peserta jadwal.";

      if (showSuccess) {
        await notifikasi.gagal("Gagal", message);
      } else {
        await notifikasi.peringatan("Data Tidak Tersedia", message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleKelolaAsesmen = async (peserta) => {
    const pesertaId = getPesertaJadwalId(peserta);

    try {
      setCheckingPesertaId(pesertaId);

      const response = await api.get(
        `/asesor/presensi/cek?id_jadwal=${peserta.id_jadwal}`
      );

      if (response.data?.hadir) {
        navigate(
          `/asesor/jadwal-saya/${peserta.id_jadwal}/peserta/${peserta.id_peserta}`
        );
        return;
      }

      const result = await Swal.fire({
        icon: "warning",
        title: "Presensi Diperlukan",
        text: "Anda belum melakukan presensi. Silakan lakukan presensi terlebih dahulu sebelum mengelola asesmen.",
        showCancelButton: true,
        confirmButtonText: "Presensi Sekarang",
        cancelButtonText: "Nanti",
        confirmButtonColor: "#CC6B27",
        cancelButtonColor: "#64748B",
        reverseButtons: true,
      });

      if (result.isConfirmed) {
        navigate(`/asesor/presensi/${peserta.id_jadwal}`);
      }
    } catch (err) {
      console.error("CHECK PRESENSI ERROR:", err);

      const status = err.response?.status;
      const message =
        err.response?.data?.message || "Tidak dapat memeriksa status presensi.";

      if (status === 401) {
        await Swal.fire({
          icon: "warning",
          title: "Sesi Berakhir",
          text: "Sesi login kamu sudah berakhir. Silakan login kembali.",
          confirmButtonColor: "#CC6B27",
        });

        navigate("/login");
        return;
      }

      await notifikasi.gagal("Presensi Tidak Dapat Diperiksa", message);
    } finally {
      setCheckingPesertaId(null);
    }
  };

  useEffect(() => {
    fetchPeserta(false);
  }, [id_jadwal]);

  const filteredPeserta = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return pesertaList.filter((item) => {
      const user = getUserObject(item);
      const kelengkapan = item?.kelengkapan || {};
      const status = normalizeStatusAsesmen(item?.status_asesmen);

      const text = [
        user?.nama,
        user?.nama_lengkap,
        user?.username,
        user?.email,
        item?.nama_lengkap,
        item?.nama,
        item?.email,
        item?.nik,
        status,
        item?.nilai_akhir,
        item?.keterangan,
        item?.status,
        kelengkapan?.fria05_data?.nilai,
        kelengkapan?.fria05_data?.hasil,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchSearch = !keyword || text.includes(keyword);
      const matchStatus = filterStatus === "semua" || status === filterStatus;

      return matchSearch && matchStatus;
    });
  }, [pesertaList, search, filterStatus]);

  const totalPeserta = pesertaList.length;

  const totalKompeten = pesertaList.filter(
    (item) => normalizeStatusAsesmen(item?.status_asesmen) === "kompeten"
  ).length;

  const totalBelumKompeten = pesertaList.filter(
    (item) => normalizeStatusAsesmen(item?.status_asesmen) === "belum_kompeten"
  ).length;

  const totalBelumDinilai = pesertaList.filter(
    (item) => normalizeStatusAsesmen(item?.status_asesmen) === "belum_dinilai"
  ).length;

  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }));
    setExpandedPesertaId(null);
  }, [search, filterStatus]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPeserta.length / pagination.limit)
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

  const paginatedPeserta = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pagination.limit;
    return filteredPeserta.slice(startIndex, startIndex + pagination.limit);
  }, [filteredPeserta, safeCurrentPage, pagination.limit]);

  useEffect(() => {
    if (pagination.page > totalPages) {
      setPagination((prev) => ({ ...prev, page: totalPages }));
    }
  }, [pagination.page, totalPages]);

  useEffect(() => {
    setExpandedPesertaId(null);
  }, [pagination.page, pagination.limit]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      <SidebarAsesor isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <main className="min-w-0 flex-1 overflow-x-hidden">
        <AsesorNavbar description="Kelola peserta, periksa kelengkapan asesmen, dan tetapkan hasil akhir peserta sebagai asesor penguji." />

        <div className="mx-auto w-full max-w-[1500px] space-y-5 px-4 pb-8 pt-4 md:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={<Users size={22} />}
              label="Total Peserta"
              value={`${totalPeserta} Peserta`}
              tone="orange"
            />

            <StatCard
              icon={<CheckCircle2 size={22} />}
              label="Kompeten"
              value={`${totalKompeten} Peserta`}
              tone="green"
            />

            <StatCard
              icon={<ShieldCheck size={22} />}
              label="Belum Kompeten"
              value={`${totalBelumKompeten} Peserta`}
              tone="red"
            />

            <StatCard
              icon={<Info size={22} />}
              label="Belum Dinilai"
              value={`${totalBelumDinilai} Peserta`}
              tone="gray"
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-3.5 md:px-6">
              <h2 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-white">
                <Users size={17} className="text-[#CC6B27]" />
                Daftar Peserta Uji Kompetensi
              </h2>
            </div>

            <div className="border-b border-[#071E3D]/10 bg-white px-5 py-4 md:px-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <p className="text-[12px] font-medium text-[#182D4A]/60">
                  Cari peserta berdasarkan nama, NIK, email, atau status asesmen.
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
                      placeholder="Cari Nama, NIK, Email..."
                      className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] py-2.5 pl-10 pr-4 text-[13px] font-medium text-[#071E3D] outline-none transition-all placeholder:text-[#182D4A]/40 focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                    />
                  </div>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-4 py-2.5 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white"
                  >
                    <option value="semua">Semua Status</option>
                    <option value="kompeten">Kompeten</option>
                    <option value="belum_kompeten">Belum Kompeten</option>
                    <option value="belum_dinilai">Belum Dinilai</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-5 md:p-6">
              {loading && pesertaList.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#071E3D]/15 bg-[#FAFAFA] p-12 text-center">
                  <Loader2
                    size={32}
                    className="mx-auto mb-3 animate-spin text-[#CC6B27]"
                  />

                  <h3 className="text-[16px] font-bold text-[#071E3D]">
                    Memuat Peserta
                  </h3>

                  <p className="mt-1 text-[12px] font-medium text-[#182D4A]/60">
                    Sistem sedang mengambil data peserta uji kompetensi.
                  </p>
                </div>
              ) : filteredPeserta.length === 0 ? (
                <EmptyState />
              ) : (
                <div
                  className={`space-y-3 ${
                    pagination.limit > 5
                      ? "max-h-[620px] overflow-y-auto overscroll-contain pr-1"
                      : ""
                  }`}
                >
                  {paginatedPeserta.map((peserta, index) => {
                    const idPeserta = getPesertaJadwalId(peserta);
                    const rowKey = `${idPeserta || index}-${index}`;

                    return (
                      <PesertaCard
                        key={rowKey}
                        peserta={peserta}
                        index={(safeCurrentPage - 1) * pagination.limit + index}
                        expanded={expandedPesertaId === rowKey}
                        onToggle={() =>
                          setExpandedPesertaId((prev) =>
                            prev === rowKey ? null : rowKey
                          )
                        }
                        onKelolaAsesmen={handleKelolaAsesmen}
                        checkingPesertaId={checkingPesertaId}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {filteredPeserta.length > 0 && (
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
                        aria-label="Jumlah peserta per halaman"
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
                        filteredPeserta.length
                      )}
                    </strong>{" "}
                    dari{" "}
                    <strong className="font-bold text-[#071E3D]">
                      {filteredPeserta.length}
                    </strong>{" "}
                    peserta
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

function PesertaCard({
  peserta,
  index,
  expanded,
  onToggle,
  onKelolaAsesmen,
  checkingPesertaId,
}) {
  const nama = getNamaPeserta(peserta);
  const user = getUserObject(peserta);
  const email = peserta?.email || user?.email || "-";
  const nik = peserta?.nik || peserta?.no_identitas || "-";
  const kelengkapan = peserta?.kelengkapan || {};
  const fria05 = peserta?.fria05_penilaian || kelengkapan?.fria05_data || null;
  const keputusan =
    peserta?.hasil_keputusan || kelengkapan?.keputusan_data || null;

  const daftarForm = [
    { key: "mapa01", label: "MAPA.01" },
    { key: "mapa02", label: "MAPA.02" },
    { key: "fria01", label: "FR.IA.01" },
    { key: "fria02", label: "FR.IA.02" },
    { key: "fria03", label: "FR.IA.03" },
    { key: "fria05", label: "FR.IA.05" },
    { key: "frak01", label: "FR.AK.01" },
    { key: "frak02", label: "FR.AK.02" },
    { key: "frak05", label: "FR.AK.05" },
    { key: "frak06", label: "FR.AK.06" },
    { key: "frak07", label: "FR.AK.07" },
  ];

  const totalForm = daftarForm.length;
  const totalSelesai = daftarForm.filter((f) =>
    Boolean(kelengkapan?.[f.key])
  ).length;

  const pesertaId = getPesertaJadwalId(peserta);
  const checking = Number(checkingPesertaId) === Number(pesertaId);

  const nilaiAkhir =
    keputusan?.nilai_akhir !== null &&
    keputusan?.nilai_akhir !== undefined &&
    keputusan?.nilai_akhir !== ""
      ? keputusan.nilai_akhir
      : peserta?.nilai_akhir || "-";

  const catatanAsesor =
    keputusan?.catatan_asesor || peserta?.keterangan || "-";

  const detailId = `peserta-asesor-detail-${pesertaId || index}`;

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
          <Users size={19} />
        </div>

        <div className="w-px shrink-0 self-stretch bg-[#071E3D]/10" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#CC6B27]">
              Peserta #{index + 1}
            </span>

            <span className="rounded-md bg-[#071E3D]/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/70">
              Dokumen {totalSelesai}/{totalForm}
            </span>

            <StatusAsesmenBadge
              status={keputusan?.hasil || peserta?.status_asesmen}
            />

            {keputusan && (
              <span className="rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-green-600">
                Keputusan Tersimpan
              </span>
            )}
          </div>

          <h3 className="mt-1 truncate text-[15px] font-black text-[#071E3D] md:text-[16.5px]">
            {nama}
          </h3>

          <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#182D4A]/65">
            NIK: {nik} • {email}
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
              icon={<Star size={15} />}
              label="Nilai FR.IA.05"
              value={
                fria05
                  ? `${fria05?.nilai || 0} (${formatStatus(fria05?.hasil)})`
                  : "Belum Ada"
              }
            />

            <CompactDetail
              icon={<BadgeCheck size={15} />}
              label="Keputusan & Nilai Akhir"
              value={`${formatStatus(
                keputusan?.hasil || peserta?.status_asesmen
              )} • ${nilaiAkhir}`}
            />

            <CompactDetail
              icon={<ClipboardCheck size={15} />}
              label="Kelengkapan Dokumen"
              value={`${totalSelesai} dari ${totalForm} Formulir`}
            />

            <CompactDetail
              icon={<FileText size={15} />}
              label="Catatan Asesor"
              value={catatanAsesor}
            />
          </div>

          <div className="border-t border-[#071E3D]/10 px-4 py-3 md:px-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/55">
                Dokumen:
              </span>

              {daftarForm.map((form) => (
                <KelengkapanChip
                  key={form.key}
                  label={form.label}
                  active={Boolean(kelengkapan?.[form.key])}
                />
              ))}
            </div>
          </div>

          <div className="border-t border-[#071E3D]/10 bg-[#FAFAFA] px-4 py-3 md:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[12px] font-bold text-[#071E3D]">
                Kelola asesmen peserta dan hasil keputusan.
              </p>

              <button
                type="button"
                onClick={() => onKelolaAsesmen(peserta)}
                disabled={checking}
                className="w-full rounded-lg border border-[#CC6B27] bg-[#CC6B27] px-4 py-2 text-[12px] font-bold text-white shadow-sm transition-all hover:border-[#A8561F] hover:bg-[#A8561F] disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300 sm:w-auto"
              >
                <span className="flex items-center justify-center gap-2">
                  {checking ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <FileText size={15} />
                  )}
                  {checking ? "Memeriksa..." : "Kelola Asesmen"}
                </span>
              </button>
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

function KelengkapanChip({ label, active }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
        active
          ? "border-green-200 bg-green-50 text-green-600"
          : "border-[#071E3D]/10 bg-white text-[#182D4A]/45"
      }`}
    >
      {active ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
      {label}
    </span>
  );
}

function StatusAsesmenBadge({ status }) {
  const normalized = normalizeStatusAsesmen(status);

  if (normalized === "kompeten") {
    return (
      <span className="shrink-0 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-green-600">
        Kompeten
      </span>
    );
  }

  if (normalized === "belum_kompeten") {
    return (
      <span className="shrink-0 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-red-500">
        Belum Kompeten
      </span>
    );
  }

  return (
    <span className="shrink-0 rounded-full border border-[#071E3D]/15 bg-[#071E3D]/5 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#182D4A]/65">
      Belum Dinilai
    </span>
  );
}

function StatCard({ icon, label, value, tone = "orange" }) {
  const tones = {
    orange: "bg-[#CC6B27]/10 text-[#CC6B27]",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-500",
    gray: "bg-slate-100 text-slate-500",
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
      <Users size={42} className="mx-auto mb-4 text-[#071E3D]/20" />

      <h3 className="text-[16px] font-bold text-[#071E3D]">
        Peserta Tidak Ditemukan
      </h3>

      <p className="mx-auto mt-2 max-w-md text-[12px] font-medium leading-relaxed text-[#182D4A]/60">
        Belum ada peserta pada jadwal ini atau data tidak sesuai dengan pencarian dan filter.
      </p>
    </div>
  );
}

function getUserObject(peserta) {
  return (
    peserta?.user ||
    peserta?.User ||
    peserta?.profileAsesi?.user ||
    {}
  );
}

function getPesertaJadwalId(peserta) {
  return (
    peserta?.id_peserta ||
    peserta?.id_peserta_jadwal ||
    peserta?.id ||
    peserta?.id_pendaftaran ||
    null
  );
}

function getNamaPeserta(peserta) {
  const user = getUserObject(peserta);

  const profile =
    peserta?.profileAsesi ||
    peserta?.asesi ||
    {};

  return (
    peserta?.nama_lengkap ||
    peserta?.nama ||
    profile?.nama_lengkap ||
    profile?.nama ||
    user?.nama_lengkap ||
    user?.nama ||
    user?.username ||
    "Nama peserta belum tersedia"
  );
}

function normalizeStatusAsesmen(status) {
  if (!status) {
    return "belum_dinilai";
  }

  const value = String(status).toLowerCase().trim();

  if (value === "kompeten") {
    return "kompeten";
  }

  if (value === "belum kompeten" || value === "belum_kompeten") {
    return "belum_kompeten";
  }

  if (
    value === "terdaftar" ||
    value === "pra_asesmen" ||
    value === "asesmen"
  ) {
    return "belum_dinilai";
  }

  return value;
}

function formatStatus(status) {
  if (!status) {
    return "-";
  }

  const normalized = normalizeStatusAsesmen(status);

  if (normalized === "kompeten") {
    return "Kompeten";
  }

  if (normalized === "belum_kompeten") {
    return "Belum Kompeten";
  }

  return "Belum Dinilai";
}