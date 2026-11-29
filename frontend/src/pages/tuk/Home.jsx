import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import SidebarTUK from "../../components/sidebar/SidebarTuk";
import TukNavbar from "../../components/navbar/TukNavbar";
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Loader2,
  MapPin,
  Users,
  Wifi,
  Building2,
  ClipboardList,
  AlertCircle,
} from "lucide-react";

const API_BASE =
  import.meta.env.VITE_API_BASE ||
  "http://localhost:3000/api";

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

const HomeTUK = () => {
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [jadwal, setJadwal] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(
    async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/tuk/jadwal");

        const data = Array.isArray(response.data?.data)
          ? response.data.data
          : [];

        setJadwal(data);
      } catch (err) {
        console.error("Gagal mengambil data dashboard TUK:", err);

        if (err.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login");
          return;
        }

        setError(
          err.response?.data?.message ||
            "Gagal mengambil data dashboard TUK."
        );
      } finally {
        setLoading(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatDate = (date) => {
    if (!date) {
      return "-";
    }

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return "-";
    }

    return parsed.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };



  const stats = useMemo(() => {
    const totalJadwal = jadwal.length;

    const jadwalAktif = jadwal.filter(
      (item) =>
        item?.status === "open" ||
        item?.status === "ongoing" ||
        item?.status === "disetujui"
    ).length;

    const jadwalSelesai = jadwal.filter(
      (item) => item?.status === "selesai"
    ).length;

    const totalAsesi = jadwal.reduce(
      (total, item) =>
        total + (Number(item?.kuota) || 0),
      0
    );

    return {
      totalJadwal,
      jadwalAktif,
      jadwalSelesai,
      totalAsesi,
    };
  }, [jadwal]);

  const statusSummary = useMemo(() => {
    return {
      open: jadwal.filter(
        (item) => item?.status === "open"
      ).length,
      ongoing: jadwal.filter(
        (item) => item?.status === "ongoing"
      ).length,
      selesai: jadwal.filter(
        (item) => item?.status === "selesai"
      ).length,
      draft: jadwal.filter(
        (item) => item?.status === "draft"
      ).length,
    };
  }, [jadwal]);

  const jadwalTerbaru = useMemo(() => {
    return [...jadwal]
      .sort((a, b) => {
        const dateA = a?.created_at
          ? new Date(a.created_at).getTime()
          : 0;

        const dateB = b?.created_at
          ? new Date(b.created_at).getTime()
          : 0;

        return dateB - dateA;
      })
      .slice(0, 5);
  }, [jadwal]);

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#FAFAFA]">
        <SidebarTUK
          isOpen={sidebarOpen}
          setIsOpen={setSidebarOpen}
        />

        <main className="min-w-0 flex-1 overflow-x-hidden">
          <TukNavbar />

          <div className="flex min-h-[70vh] items-center justify-center px-4">
            <div className="flex flex-col items-center">
              <Loader2
                size={32}
                className="animate-spin text-[#CC6B27]"
              />

              <p className="mt-3 text-[13px] font-bold text-[#071E3D]">
                Memuat dashboard TUK...
              </p>

              <p className="mt-1 text-[11px] font-medium text-[#182D4A]/50">
                Mengambil data jadwal dan peserta.
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <SidebarTUK
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
      />

      <main className="min-w-0 flex-1 overflow-x-hidden">
        <TukNavbar description="Pantau jadwal uji kompetensi, jumlah asesi, status pelaksanaan, dan aktivitas Tempat Uji Kompetensi Anda." />

        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-4 pb-8 pt-4 md:px-6 lg:px-8">
          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-600">
              <AlertCircle
                size={18}
                className="mt-0.5 shrink-0"
              />

              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-bold">
                  Gagal memuat data
                </p>

                <p className="mt-0.5 text-[11px] font-medium">
                  {error}
                </p>
              </div>

              <button
                type="button"
                onClick={() => loadData()}
                className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[10px] font-bold text-red-600 transition-colors hover:bg-red-50"
              >
                Coba Lagi
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={<CalendarDays size={22} />}
              label="Total Jadwal"
              value={stats.totalJadwal}
              tone="orange"
            />

            <StatCard
              icon={<Clock3 size={22} />}
              label="Jadwal Aktif"
              value={stats.jadwalAktif}
              tone="navy"
            />

            <StatCard
              icon={<CheckCircle2 size={22} />}
              label="Jadwal Selesai"
              value={stats.jadwalSelesai}
              tone="green"
            />

            <StatCard
              icon={<Users size={22} />}
              label="Total Asesi"
              value={stats.totalAsesi}
              tone="blue"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between gap-3 border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 md:px-6">
                <div>
                  <h2 className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-white">
                    <ClipboardList
                      size={18}
                      className="text-[#CC6B27]"
                    />
                    Jadwal Terbaru
                  </h2>

                  <p className="mt-1 text-[11px] font-medium text-white/55">
                    Aktivitas jadwal yang terakhir dibuat.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate("/tuk/jadwal")
                  }
                  className="hidden items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/70 transition-colors hover:text-[#CC6B27] sm:flex"
                >
                  Semua Jadwal
                  <ChevronRight size={14} />
                </button>
              </div>

              <div className="overflow-x-auto">
                {jadwalTerbaru.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={
                        <ClipboardList size={22} />
                      }
                      title="Belum Ada Aktivitas"
                      description="Belum ada jadwal yang dibuat oleh TUK."
                    />
                  </div>
                ) : (
                  <table className="w-full min-w-[650px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#071E3D]/10 bg-[#FAFAFA] text-[10px] font-bold uppercase tracking-wider text-[#071E3D]">
                        <th className="px-5 py-3.5">
                          Skema
                        </th>

                        <th className="px-5 py-3.5">
                          Tanggal
                        </th>

                        <th className="px-5 py-3.5 text-center">
                          Asesi
                        </th>

                        <th className="px-5 py-3.5 text-center">
                          Pelaksanaan
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {jadwalTerbaru.map(
                        (item, index) => {
                          const skema = item?.skema || {};
                          const metode = String(item?.pelaksanaan_uji || "").toLowerCase();
                          const metodeLabel =
                            metode === "online"
                              ? "Online"
                              : metode === "offline"
                                ? "Offline"
                                : "Belum Ditentukan";
                          const metodeClass =
                            metode === "online"
                              ? "border-blue-200 bg-blue-50 text-blue-700"
                              : metode === "offline"
                                ? "border-orange-200 bg-orange-50 text-[#CC6B27]"
                                : "border-slate-200 bg-slate-50 text-slate-500";

                          return (
                            <tr
                              key={
                                item.id_jadwal ||
                                index
                              }
                              onClick={() => navigate("/tuk/jadwal")}
                              className="cursor-pointer border-b border-[#071E3D]/5 transition-colors last:border-0 hover:bg-[#CC6B27]/5"
                            >
                              <td className="px-5 py-4">
                                <p className="max-w-[260px] truncate text-[12px] font-bold text-[#071E3D]">
                                  {skema.judul_skema ||
                                    item.nama_kegiatan ||
                                    "Jadwal Uji Kompetensi"}
                                </p>

                                <p className="mt-1 text-[10px] font-medium text-[#182D4A]/50">
                                  {item.nama_kegiatan ||
                                    "-"}
                                </p>
                              </td>

                              <td className="px-5 py-4 text-[11px] font-medium text-[#182D4A]/70">
                                {formatDate(
                                  item.tgl_awal
                                )}
                              </td>

                              <td className="px-5 py-4 text-center">
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#071E3D]/5 px-2.5 py-1.5 text-[10px] font-bold text-[#071E3D]">
                                  <Users size={12} />
                                  {Number(
                                    item.kuota
                                  ) || 0}
                                </span>
                              </td>

                              <td className="px-5 py-4 text-center">
                                <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wider ${metodeClass}`}>
                                  {metode === "online" ? (
                                    <Wifi size={12} />
                                  ) : metode === "offline" ? (
                                    <Building2 size={12} />
                                  ) : null}
                                  {metodeLabel}
                                </span>
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
              <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4">
                <h2 className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-white">
                  <ActivityIcon />
                  Status Jadwal
                </h2>

                <p className="mt-1 text-[11px] font-medium text-white/55">
                  Distribusi status seluruh jadwal TUK.
                </p>
              </div>

              <div className="space-y-3 p-5">
                <StatusSummary
                  icon={
                    <CalendarCheck
                      size={18}
                    />
                  }
                  label="Jadwal Terbuka"
                  value={statusSummary.open}
                  tone="green"
                />

                <StatusSummary
                  icon={
                    <Clock3 size={18} />
                  }
                  label="Sedang Berlangsung"
                  value={statusSummary.ongoing}
                  tone="orange"
                />

                <StatusSummary
                  icon={
                    <CheckCircle2
                      size={18}
                    />
                  }
                  label="Selesai"
                  value={statusSummary.selesai}
                  tone="blue"
                />

                <StatusSummary
                  icon={
                    <ClipboardList
                      size={18}
                    />
                  }
                  label="Draft"
                  value={statusSummary.draft}
                  tone="gray"
                />
              </div>

              <div className="border-t border-[#071E3D]/10 bg-[#FAFAFA] p-5">
                <button
                  type="button"
                  onClick={() =>
                    navigate("/tuk/jadwal")
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-[#071E3D]/10 bg-white px-4 py-3 text-left transition-all hover:border-[#CC6B27]/30 hover:bg-[#CC6B27]/5"
                >
                  <div>
                    <p className="text-[11px] font-bold text-[#071E3D]">
                      Kelola seluruh jadwal
                    </p>

                    <p className="mt-0.5 text-[10px] font-medium text-[#182D4A]/50">
                      Buka halaman daftar jadwal TUK
                    </p>
                  </div>

                  <ChevronRight
                    size={16}
                    className="text-[#CC6B27]"
                  />
                </button>
              </div>
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 md:px-6">
              <h2 className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-white">
                <Building2
                  size={18}
                  className="text-[#CC6B27]"
                />
                Informasi Operasional TUK
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-3 md:p-6">
              <InfoCard
                icon={<Users size={19} />}
                label="Total Asesi"
                value={`${stats.totalAsesi} peserta`}
              />

              <InfoCard
                icon={<Wifi size={19} />}
                label="Jadwal Online"
                value={`${jadwal.filter(
                  (item) =>
                    item?.pelaksanaan_uji ===
                    "online"
                ).length} jadwal`}
              />

              <InfoCard
                icon={<MapPin size={19} />}
                label="Jadwal Offline"
                value={`${jadwal.filter(
                  (item) =>
                    item?.pelaksanaan_uji ===
                    "offline"
                ).length} jadwal`}
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

const StatCard = ({
  icon,
  label,
  value,
  tone = "orange",
}) => {
  const tones = {
    orange:
      "bg-[#CC6B27]/10 text-[#CC6B27]",
    navy:
      "bg-[#071E3D]/10 text-[#071E3D]",
    blue:
      "bg-blue-50 text-blue-600",
    green:
      "bg-green-50 text-green-600",
  };

  return (
    <div className="flex items-center gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm transition-all hover:border-[#CC6B27]/30 hover:shadow-md">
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

        <p className="mt-1 text-[21px] font-black leading-none text-[#071E3D]">
          {value}
        </p>
      </div>
    </div>
  );
};

const StatusSummary = ({
  icon,
  label,
  value,
  tone,
}) => {
  const tones = {
    green:
      "bg-green-50 text-green-600 border-green-200",
    orange:
      "bg-orange-50 text-[#CC6B27] border-orange-200",
    blue:
      "bg-blue-50 text-blue-600 border-blue-200",
    gray:
      "bg-slate-50 text-slate-500 border-slate-200",
  };

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
        tones[tone] || tones.gray
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/80">
          {icon}
        </div>

        <p className="truncate text-[11px] font-bold">
          {label}
        </p>
      </div>

      <span className="text-[18px] font-black">
        {value}
      </span>
    </div>
  );
};

const InfoCard = ({
  icon,
  label,
  value,
}) => {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#CC6B27]/10 text-[#CC6B27]">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/50">
          {label}
        </p>

        <p className="mt-1 truncate text-[13px] font-black text-[#071E3D]">
          {value}
        </p>
      </div>
    </div>
  );
};

const EmptyState = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#CC6B27]/10 text-[#CC6B27]">
        {icon}
      </div>

      <h3 className="text-[14px] font-bold text-[#071E3D]">
        {title}
      </h3>

      <p className="mt-1 max-w-sm text-[11px] font-medium leading-relaxed text-[#182D4A]/55">
        {description}
      </p>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#CC6B27] px-4 py-2.5 text-[10px] font-bold text-white transition-colors hover:bg-[#A8561F]"
        >
          {actionLabel}
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  );
};

const ActivityIcon = () => {
  return (
    <span className="relative flex h-[18px] w-[18px] items-center justify-center">
      <span className="absolute h-2 w-2 rounded-full bg-[#CC6B27]" />
      <span className="absolute h-4 w-4 rounded-full border border-[#CC6B27]/50" />
    </span>
  );
};

export default HomeTUK;