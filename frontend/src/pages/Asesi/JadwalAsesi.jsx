import React, { useEffect, useMemo, useState } from "react";
import SidebarAsesi from "../../components/sidebar/SidebarAsesi";
import AsesiNavbar from "../../components/navbar/AsesiNavbar";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BadgeCheck,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  CreditCard,
  Inbox,
  Loader2,
  MapPin,
  MonitorCheck,
  Search,
  ShieldCheck,
  Tag,
  Users,
  XCircle,
} from "lucide-react";
import { notifikasi } from "../../components/ui/notifikasi";

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50, 100];

export default function JadwalAsesi() {
  const [jadwal, setJadwal] = useState([]);
  const [myJadwal, setMyJadwal] = useState([]);
  const [pembayaranByPeserta, setPembayaranByPeserta] = useState({});
  const [loading, setLoading] = useState(true);
  const [choosingId, setChoosingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("semua");
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 5,
  });
  const [expandedScheduleId, setExpandedScheduleId] = useState(null);

  const navigate = useNavigate();

  const API =
    import.meta.env.VITE_API_BASE ||
    "http://localhost:3000/api";

  const getToken = () => localStorage.getItem("token");

  const getHeaders = () => ({
    Authorization: `Bearer ${getToken()}`,
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, [search, filter]);

  const normalizePesertaJadwal = (item) => {
    const jadwalItem =
      item.jadwal ||
      item.Jadwal ||
      {};

    return {
      id_peserta:
        item.id_peserta ||
        item.id_peserta_jadwal ||
        item.id ||
        item.id_pendaftaran,

      id_jadwal:
        item.id_jadwal ||
        jadwalItem.id_jadwal,

      id_skema:
        item.id_skema ||
        jadwalItem.id_skema ||
        jadwalItem.skema?.id_skema ||
        jadwalItem.Skema?.id_skema,

      status:
        item.status ||
        item.status_peserta ||
        item.status_pendaftaran ||
        "menunggu",

      raw: item,
    };
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const token = getToken();

      if (!token) {
        navigate("/login");
        return;
      }

      const [jadwalRes, sayaRes] =
        await Promise.all([
          axios.get(
            `${API}/asesi/jadwal/tersedia`,
            {
              headers: getHeaders(),
            }
          ),
          axios.get(
            `${API}/asesi/jadwal-saya`,
            {
              headers: getHeaders(),
            }
          ),
        ]);

      const jadwalData =
        Array.isArray(jadwalRes.data?.data)
          ? jadwalRes.data.data
          : [];

      const sayaData =
        Array.isArray(sayaRes.data?.data)
          ? sayaRes.data.data
          : [];

      const selected =
        sayaData
          .map(normalizePesertaJadwal)
          .filter(
            (item) => item.id_jadwal
          );

      const paymentEntries = await Promise.all(
        selected.map(async (registration) => {
          const idPeserta = registration.id_peserta;
          const idSkema = registration.id_skema;
          if (!idPeserta || !idSkema) return null;

          try {
            const paymentRes = await axios.get(
              `${API}/asesi/pembayaran/${idSkema}/status?id_peserta=${idPeserta}`,
              { headers: getHeaders() }
            );
            return [idPeserta, paymentRes.data?.data || {}];
          } catch (paymentError) {
            console.error("LOAD STATUS PEMBAYARAN JADWAL ERROR:", paymentError);
            return [idPeserta, { status: "belum bayar" }];
          }
        })
      );

      setPembayaranByPeserta(
        Object.fromEntries(paymentEntries.filter(Boolean))
      );
      setJadwal(jadwalData);
      setMyJadwal(selected);
      setPagination((prev) => ({ ...prev, page: 1 }));

    } catch (err) {
      console.error(
        "LOAD JADWAL ERROR:",
        err
      );

      const message =
        err.response?.data?.message ||
        "Gagal memuat jadwal sertifikasi.";

      setError(message);

      await notifikasi.peringatan("Data Tidak Tersedia", message);
    } finally {
      setLoading(false);
    }
  };

  const getIdSkema = (item) => {
    return (
      item.id_skema ||
      item.skema?.id_skema ||
      item.Skema?.id_skema ||
      item.jadwal?.id_skema ||
      item.Jadwal?.id_skema
    );
  };

  const getSelectedJadwal = (
    idJadwal
  ) => {
    return myJadwal.find(
      (item) =>
        Number(item.id_jadwal) ===
        Number(idJadwal)
    );
  };

  const getIdPesertaByJadwal = (
    idJadwal
  ) => {
    const selected =
      getSelectedJadwal(idJadwal);

    return (
      selected?.id_peserta ||
      selected?.raw?.id_peserta ||
      selected?.raw?.id_peserta_jadwal ||
      selected?.raw?.id ||
      selected?.raw?.id_pendaftaran
    );
  };

  const getPembayaranByJadwal = (idJadwal) => {
    const idPeserta = getIdPesertaByJadwal(idJadwal);
    return idPeserta ? pembayaranByPeserta[idPeserta] || null : null;
  };

  const normalizeStatusPembayaran = (status) =>
    String(status || "belum bayar")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "_");

  const isSudahDipilih = (
    idJadwal
  ) => {
    return myJadwal.some(
      (item) =>
        Number(item.id_jadwal) ===
        Number(idJadwal)
    );
  };

  const pilihJadwal = async (
    idJadwal
  ) => {
    setChoosingId(idJadwal);

    try {
      const res =
        await axios.post(
          `${API}/asesi/jadwal/pilih`,
          {
            id_jadwal: idJadwal,
          },
          {
            headers:
              getHeaders(),
          }
        );

      const data =
        res.data?.data || {};

      setMyJadwal((prev) =>
        prev.some(
          (item) =>
            Number(item.id_jadwal) ===
            Number(idJadwal)
        )
          ? prev
          : [
              ...prev,
              {
                id_peserta:
                  data.id_peserta ||
                  data.id_peserta_jadwal ||
                  data.id ||
                  data.id_pendaftaran,

                id_jadwal:
                  idJadwal,

                id_skema:
                  data.id_skema,

                status:
                  data.status ||
                  "menunggu",

                raw: data,
              },
            ]
      );

      await notifikasi.sukses(
        "Jadwal Berhasil Dipilih",
        "Silakan lanjutkan pembayaran melalui tombol Lakukan Pembayaran. Jadwal akan masuk ke menu Asesmen setelah pembayaran disetujui Admin."
      );

      await loadData();
    } catch (err) {
      const message =
        err.response?.data?.message ||
        "";

      if (
        message
          .toLowerCase()
          .includes(
            "sudah terdaftar"
          )
      ) {
        await notifikasi.peringatan(
          "Jadwal Sudah Dipilih",
          "Anda sudah terdaftar pada jadwal ini."
        );

        await loadData();
      } else if (
        err.response?.status ===
        429
      ) {
        await notifikasi.peringatan(
          "Terlalu Banyak Request",
          "Tunggu beberapa saat lalu coba kembali."
        );
      } else {
        await notifikasi.gagal(
          "Gagal Memilih Jadwal",
          message ||
            "Gagal memilih jadwal."
        );
      }
    } finally {
      setChoosingId(null);
    }
  };

  const formatTanggal = (
    date
  ) => {
    if (!date) {
      return "-";
    }

    const parsed =
      new Date(date);

    if (
      Number.isNaN(
        parsed.getTime()
      )
    ) {
      return "-";
    }

    return parsed.toLocaleDateString(
      "id-ID",
      {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }
    );
  };

  const filteredJadwal =
    useMemo(() => {
      const keyword =
        search
          .trim()
          .toLowerCase();

      return jadwal.filter(
        (item) => {
          const skema =
            item.skema ||
            item.Skema ||
            {};

          const tuk =
            item.tuk ||
            item.Tuk ||
            {};

          const sudahDipilih =
            isSudahDipilih(
              item.id_jadwal
            );

          const searchableText = [
            skema.judul_skema,
            skema.nama_skema,
            skema.kode_skema,
            tuk.nama_tuk,
            tuk.nama,
            item.nama_kegiatan,
            item.pelaksanaan_uji,
            item.tempat,
            item.lokasi,
            item.status,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          const matchSearch =
            !keyword ||
            searchableText.includes(
              keyword
            );

          const matchFilter =
            filter === "semua" ||
            (filter ===
              "dipilih" &&
              sudahDipilih) ||
            (filter ===
              "belum" &&
              !sudahDipilih);

          return (
            matchSearch &&
            matchFilter
          );
        }
      );
    }, [
      jadwal,
      myJadwal,
      search,
      filter,
    ]);

  const totalTersedia =
    jadwal.length;

  const totalDipilih =
    myJadwal.length;

  const totalBelumDipilih =
    jadwal.filter(
      (item) =>
        !isSudahDipilih(
          item.id_jadwal
        )
    ).length;

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredJadwal.length /
        pagination.limit
    )
  );

  const safeCurrentPage = Math.min(
    pagination.page,
    totalPages
  );

  const startIndex =
    (safeCurrentPage - 1) *
    pagination.limit;

  const currentJadwal =
    filteredJadwal.slice(
      startIndex,
      startIndex +
        pagination.limit
    );

  useEffect(() => {
    if (pagination.page > totalPages) {
      setPagination((prev) => ({
        ...prev,
        page: totalPages,
      }));
    }
  }, [pagination.page, totalPages]);

  const paginationItems = useMemo(() => {
    if (totalPages <= 1) {
      return [1];
    }

    if (safeCurrentPage === totalPages) {
      return totalPages === 2
        ? [1, 2]
        : [totalPages - 1, totalPages];
    }

    return [safeCurrentPage, "...", totalPages];
  }, [safeCurrentPage, totalPages]);

  if (loading) {
    return (
      <LoadingScreen />
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <SidebarAsesi isOpen={isOpen} setIsOpen={setIsOpen} />

      <div className="min-w-0 flex-1 overflow-x-hidden">
        <AsesiNavbar description="Pantau jadwal sertifikasi yang tersedia dan pilih jadwal uji kompetensi sesuai skema Anda." />

        <main className="flex-1 bg-[#FAFAFA]">
          <div className="mx-auto w-full max-w-[1500px] space-y-6 px-4 pb-8 pt-4 md:px-6 lg:px-8">
          

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <StatCard
                icon={<CalendarDays size={22} />}
                label="Total Jadwal"
                value={`${totalTersedia} Jadwal`}
                tone="orange"
              />
              <StatCard
                icon={<BadgeCheck size={22} />}
                label="Jadwal Dipilih"
                value={`${totalDipilih} Dipilih`}
                tone="green"
              />
              <StatCard
                icon={<Clock size={22} />}
                label="Belum Dipilih"
                value={`${totalBelumDipilih} Tersedia`}
                tone="orange"
              />
            </div>

          {error && (
            <ErrorAlert
              message={error}
            />
          )}

          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-3.5 md:px-6">
              <h2 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-white">
                <CalendarCheck
                  size={17}
                  className="text-[#CC6B27]"
                />
                Daftar Jadwal Sertifikasi
              </h2>
            </div>

            <div className="border-b border-[#071E3D]/10 bg-white px-5 py-4 md:px-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-[12px] font-medium text-[#182D4A]/60">
                    Cari berdasarkan skema,
                    kegiatan, TUK, atau
                    pelaksanaan uji.
                  </p>

                  <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[#182D4A]/40">
                    {filteredJadwal.length}{" "}
                    jadwal ditemukan
                  </p>
                </div>

                <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
                  <div className="group relative w-full sm:w-[310px]">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#182D4A]/50 transition-colors group-focus-within:text-[#CC6B27]"
                    />

                    <input
                      type="text"
                      value={
                        search
                      }
                      onChange={(e) =>
                        setSearch(
                          e.target
                            .value
                        )
                      }
                      placeholder="Cari Jadwal, Skema, TUK..."
                      className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] py-2.5 pl-10 pr-4 text-[13px] font-medium text-[#071E3D] outline-none transition-all placeholder:text-[#182D4A]/40 focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                    />
                  </div>

                  <select
                    value={
                      filter
                    }
                    onChange={(e) =>
                      setFilter(
                        e.target
                          .value
                      )
                    }
                    className="rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-4 py-2.5 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white"
                  >
                    <option value="semua">
                      Semua Jadwal
                    </option>
                    <option value="belum">
                      Belum Dipilih
                    </option>
                    <option value="dipilih">
                      Sudah Dipilih
                    </option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-5 md:p-6 pb-0">
              {currentJadwal.length ===
              0 ? (
                <EmptyState
                  search={
                    search
                  }
                />
              ) : (
                <div className={`space-y-3 ${pagination.limit > 5 ? "max-h-[620px] overflow-y-auto pr-1" : ""}`}>
                  {currentJadwal.map(
                    (
                      item,
                      index
                    ) => {
                      const skema =
                        item.skema ||
                        item.Skema ||
                        {};

                      const tuk =
                        item.tuk ||
                        item.Tuk ||
                        {};

                      const idSkema =
                        getIdSkema(
                          item
                        );

                      const idPeserta =
                        getIdPesertaByJadwal(
                          item.id_jadwal
                        );

                      const sudahDipilih =
                        isSudahDipilih(
                          item.id_jadwal
                        );
                      const pembayaranData =
                        getPembayaranByJadwal(item.id_jadwal);
                      const statusPembayaran =
                        normalizeStatusPembayaran(pembayaranData?.status);

                      const sedangMemilih =
                        choosingId ===
                        item.id_jadwal;

                      return (
                        <ScheduleCard
                          key={
                            item.id_jadwal ||
                            index
                          }
                          item={
                            item
                          }
                          skema={
                            skema
                          }
                          tuk={
                            tuk
                          }
                          idSkema={
                            idSkema
                          }
                          idPeserta={
                            idPeserta
                          }
                          sudahDipilih={
                            sudahDipilih
                          }
                          pembayaranData={pembayaranData}
                          statusPembayaran={statusPembayaran}
                          sedangMemilih={
                            sedangMemilih
                          }
                          formatTanggal={
                            formatTanggal
                          }
                          pilihJadwal={
                            pilihJadwal
                          }
                          navigate={
                            navigate
                          }
                          expanded={expandedScheduleId === item.id_jadwal}
                          onToggle={() =>
                            setExpandedScheduleId((previous) =>
                              previous === item.id_jadwal ? null : item.id_jadwal
                            )
                          }
                        />
                      );
                    }
                  )}
                </div>
              )}
            </div>

            {filteredJadwal.length > 0 && (
              <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] px-4 py-3 text-[13px] font-medium text-[#182D4A] sm:flex-row sm:items-center sm:justify-between">
                {/* Kiri: Dropdown Tampilkan Data + Info Jumlah */}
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

                {/* Kanan: Navigasi Halaman */}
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
                          setPagination((prev) => ({
                            ...prev,
                            page: item,
                          }))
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
    </div>
  );
}

function ScheduleCard({
  item,
  skema,
  tuk,
  idSkema,
  idPeserta,
  sudahDipilih,
  pembayaranData,
  statusPembayaran,
  sedangMemilih,
  formatTanggal,
  pilihJadwal,
  navigate,
  expanded,
  onToggle,
}) {
  const title =
    skema.judul_skema ||
    skema.nama_skema ||
    "Skema tidak tersedia";

  const kodeSkema = skema.kode_skema || "SKEMA";
  const kegiatan = item.nama_kegiatan || "Jadwal uji kompetensi";
  const idJadwal = item.id_jadwal;
  const tanggal = `${formatTanggal(item.tgl_awal)} - ${formatTanggal(item.tgl_akhir)}`;

  return (
    <article className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm transition-colors">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={`flex w-full items-center gap-4 px-5 py-5 text-left transition-colors md:px-6 ${
          expanded ? "bg-[#FAFAFA]" : "bg-white hover:bg-[#FAFAFA]"
        }`}
      >
        <div className="flex w-11 shrink-0 items-center justify-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#CC6B27]/10 text-[#CC6B27]">
            <BookOpen size={21} />
          </div>
        </div>

        <div className="w-px self-stretch shrink-0 bg-[#071E3D]/10" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#CC6B27]">
              {kodeSkema}
            </span>
            <span className="text-[#071E3D]/20">•</span>
            {sudahDipilih ? (
              <StatusBadge type="success" label="Dipilih" />
            ) : (
              <StatusBadge type="light" label="Tersedia" />
            )}
          </div>

          <h3 className="mt-1.5 break-words text-[16px] font-black leading-snug text-[#071E3D] md:text-[18px]">
            {title}
          </h3>
          <p className="mt-1 text-[12px] font-medium leading-relaxed text-[#182D4A]/70">
            {kegiatan}
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-3 sm:flex">
          <span className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-[10px] font-bold text-[#182D4A]/60">
            <Tag size={13} className="text-[#CC6B27]" />
            ID {idJadwal || "-"}
          </span>
        </div>

        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#071E3D]/10 text-[#071E3D] transition-all ${
          expanded ? "rotate-180 bg-[#071E3D] text-white" : "bg-white"
        }`}>
          <ChevronDown size={18} />
        </div>
      </button>

      {expanded && (
        <div className="border-t border-[#071E3D]/10">
          <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2 xl:grid-cols-4 md:p-6">
            <DetailItem
              icon={<CalendarCheck size={18} />}
              label="Tanggal"
              value={tanggal}
            />
            <DetailItem
              icon={<MapPin size={18} />}
              label="Tempat Uji Kompetensi"
              value={tuk.nama_tuk || tuk.nama || "-"}
            />
            <DetailItem
              icon={<MonitorCheck size={18} />}
              label="Pelaksanaan Uji"
              value={item.pelaksanaan_uji || "-"}
            />
            <DetailItem
              icon={<Users size={18} />}
              label="Kuota"
              value={`${item.kuota || 0} Peserta`}
            />
          </div>

          <div className="border-t border-[#071E3D]/10 bg-[#FAFAFA] px-5 py-4 md:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-[10px] font-bold text-[#182D4A]/60">
                <Tag size={13} className="text-[#CC6B27]" />
                ID Jadwal: {idJadwal || "-"}
              </span>

              {idSkema && (
                <span className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-[10px] font-bold text-[#182D4A]/60">
                  <Tag size={13} className="text-[#CC6B27]" />
                  ID Skema: {idSkema}
                </span>
              )}

              {sudahDipilih && (
                <span className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-[10px] font-bold text-[#182D4A]/60">
                  <Tag size={13} className="text-[#CC6B27]" />
                  ID Peserta: {idPeserta || "-"}
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-[#071E3D]/10 bg-white px-5 py-5 md:px-6">
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/60">
                Aksi Jadwal
              </p>
              <p className="mt-1 text-[13px] font-bold text-[#071E3D]">
                {sudahDipilih
                  ? statusPembayaran === "paid"
                    ? "Pembayaran telah disetujui Admin. Jadwal tersedia di menu Asesmen."
                    : statusPembayaran === "menunggu_validasi"
                      ? "Pembayaran sudah dikirim dan sedang menunggu persetujuan Admin."
                      : statusPembayaran === "pending"
                        ? "Jadwal sudah dipilih. Lanjutkan dengan mengunggah bukti pembayaran."
                        : "Jadwal sudah dipilih. Silakan lakukan pembayaran agar dapat masuk ke menu Asesmen."
                  : "Pilih jadwal untuk melanjutkan proses sertifikasi."}
              </p>
            </div>

            {!sudahDipilih ? (
              <button
                type="button"
                disabled={sedangMemilih}
                onClick={() => pilihJadwal(item.id_jadwal)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#CC6B27] px-5 py-3 text-[12px] font-bold text-white shadow-sm transition-all hover:bg-[#071E3D] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {sedangMemilih ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Memilih Jadwal
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    Pilih Jadwal
                  </>
                )}
              </button>
            ) : statusPembayaran === "paid" ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex items-center justify-center gap-2 rounded-lg border border-green-200 bg-green-50 px-5 py-3 text-[12px] font-bold text-green-600">
                  <CheckCircle size={16} />
                  Pembayaran Diterima
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/asesi/jadwal-saya")}
                  className="flex items-center justify-center gap-2 rounded-lg border border-[#071E3D]/20 bg-white px-5 py-3 text-[12px] font-bold text-[#071E3D] transition-all hover:border-[#071E3D] hover:bg-[#071E3D] hover:text-white"
                >
                  Lihat Asesmen
                  <ChevronRight size={16} />
                </button>
              </div>
            ) : statusPembayaran === "menunggu_validasi" ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-5 py-3 text-[12px] font-bold text-amber-700">
                  <Clock size={16} />
                  Menunggu Validasi Admin
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!idSkema || !idPeserta) {
                      alert("Data peserta atau skema tidak ditemukan. Silakan muat ulang halaman.");
                      return;
                    }
                    navigate(`/asesi/pembayaran/${idSkema}/${idPeserta}`);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#071E3D]/20 bg-white px-5 py-3 text-[12px] font-bold text-[#071E3D] transition-all hover:border-[#CC6B27] hover:bg-[#CC6B27]/5 hover:text-[#CC6B27]"
                >
                  <CreditCard size={16} />
                  Lihat Detail Pembayaran
                  <ChevronRight size={16} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!idSkema || !idPeserta) {
                    alert("Data peserta atau skema tidak ditemukan. Silakan muat ulang halaman.");
                    return;
                  }
                  navigate(`/asesi/pembayaran/${idSkema}/${idPeserta}`);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#CC6B27] px-5 py-3 text-[12px] font-bold text-white shadow-sm transition-all hover:bg-[#071E3D]"
              >
                <CreditCard size={16} />
                {statusPembayaran === "ditolak"
                  ? "Lakukan Pembayaran Ulang"
                  : statusPembayaran === "pending"
                    ? "Lanjutkan Pembayaran"
                    : "Lakukan Pembayaran"}
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

function DetailItem({
  icon,
  label,
  value,
}) {
  return (
    <div className="rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#CC6B27]">
        {icon}
      </div>

      <p className="text-[10px] font-bold uppercase tracking-widest text-[#182D4A]/60">
        {label}
      </p>

      <p className="mt-1 line-clamp-2 text-[13px] font-bold leading-5 text-[#071E3D]">
        {value || "-"}
      </p>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  tone = "orange",
}) {
  const tones = {
    orange:
      "bg-[#CC6B27]/10 text-[#CC6B27]",
    green:
      "bg-green-50 text-green-600",
    red:
      "bg-red-50 text-red-500",
  };

  return (
    <div className="flex items-center gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${
          tones[tone] ||
          tones.orange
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

function StatusBadge({
  type = "light",
  label,
}) {
  const styles = {
    success:
      "border-green-200 bg-green-50 text-green-600",
    warning:
      "border-amber-200 bg-amber-50 text-amber-600",
    danger:
      "border-red-200 bg-red-50 text-red-600",
    light:
      "border-slate-200 bg-slate-50 text-slate-500",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-wider ${
        styles[type] ||
        styles.light
      }`}
    >
      {label}
    </span>
  );
}

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] px-5">
      <div className="w-full max-w-sm rounded-xl border border-[#071E3D]/10 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-lg bg-[#071E3D]">
          <Loader2
            size={30}
            className="animate-spin text-white"
          />
        </div>

        <h2 className="text-[18px] font-black text-[#071E3D]">
          Memuat Jadwal
        </h2>

        <p className="mt-2 text-[12px] font-medium text-[#182D4A]/60">
          Sistem sedang mengambil data
          jadwal sertifikasi yang tersedia.
        </p>
      </div>
    </div>
  );
}

function ErrorAlert({
  message,
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-red-100 bg-red-50 px-5 py-4 text-[12px] font-semibold text-red-600">
      <AlertCircle
        size={18}
        className="shrink-0"
      />

      <span>{message}</span>
    </div>
  );
}

function EmptyState({
  search,
}) {
  return (
    <div className="rounded-lg border border-dashed border-[#071E3D]/15 bg-[#FAFAFA] px-6 py-14 text-center">
      {search ? (
        <XCircle
          size={42}
          className="mx-auto mb-4 text-[#CC6B27]/50"
        />
      ) : (
        <Inbox
          size={42}
          className="mx-auto mb-4 text-[#071E3D]/20"
        />
      )}

      <h3 className="text-[16px] font-bold text-[#071E3D]">
        {search
          ? "Jadwal Tidak Ditemukan"
          : "Belum Ada Jadwal"}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-[12px] font-medium leading-relaxed text-[#182D4A]/60">
        {search
          ? "Coba gunakan kata kunci lain untuk mencari jadwal sertifikasi."
          : "Saat ini belum ada jadwal sertifikasi yang tersedia."}
      </p>
    </div>
  );
}