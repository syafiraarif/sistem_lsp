import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import SidebarAsesor from "../../components/sidebar/SidebarAsesor";
import AsesorNavbar from "../../components/navbar/AsesorNavbar";
import {
  AlertCircle,
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileSearch,
  FileSignature,
  Layers3,
  Loader2,
  MapPin,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import api from "../../services/api";

const DashboardAsesor = () => {
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [jadwalUji, setJadwalUji] = useState([]);
  const [jadwalVerifikasi, setJadwalVerifikasi] = useState([]);
  const [jadwalKomite, setJadwalKomite] = useState([]);
  const [jadwalMkva, setJadwalMkva] = useState([]);
  const [skemaList, setSkemaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        profileRes,
        jadwalUjiRes,
        jadwalVerifikasiRes,
        jadwalKomiteRes,
        jadwalMkvaRes,
        skemaRes,
      ] = await Promise.allSettled([
        api.get("/asesor/profile"),
        api.get("/asesor/jadwal-uji-kompetensi"),
        api.get("/asesor/jadwal-verifikasi-tuk"),
        api.get("/asesor/jadwal-komite-teknis"),
        api.get("/asesor/mkva/jadwal"),
        api.get("/asesor/skema"),
      ]);

      // Cek jika semua gagal karena 401
      const results = [
        profileRes,
        jadwalUjiRes,
        jadwalVerifikasiRes,
        jadwalKomiteRes,
        jadwalMkvaRes,
      ];

      const unauthorized = results.some(
        (r) => r.status === "rejected" && r.reason?.response?.status === 401
      );

      if (unauthorized) {
        localStorage.removeItem("token");
        navigate("/login");
        return;
      }

      if (profileRes.status === "fulfilled") {
        setProfile(profileRes.value.data?.data || null);
      }

      if (jadwalUjiRes.status === "fulfilled") {
        const data = jadwalUjiRes.value.data?.data || [];
        setJadwalUji(Array.isArray(data) ? data : []);
      }

      if (jadwalVerifikasiRes.status === "fulfilled") {
        const data = jadwalVerifikasiRes.value.data?.data || [];
        setJadwalVerifikasi(Array.isArray(data) ? data : []);
      }

      if (jadwalKomiteRes.status === "fulfilled") {
        const data = jadwalKomiteRes.value.data?.data || [];
        setJadwalKomite(Array.isArray(data) ? data : []);
      }

      if (jadwalMkvaRes.status === "fulfilled") {
        const data = jadwalMkvaRes.value.data?.data || [];
        setJadwalMkva(Array.isArray(data) ? data : []);
      }

      if (skemaRes.status === "fulfilled") {
        const data = skemaRes.value.data?.data || [];
        setSkemaList(Array.isArray(data) ? data : []);
      }

      const failedCount = results.filter((r) => r.status === "rejected").length;
      if (failedCount === results.length) {
        setError("Gagal mengambil data dashboard asesor dari server.");
      }
    } catch (err) {
      console.error("Gagal mengambil data dashboard Asesor:", err);
      setError(
        err.response?.data?.message || "Gagal mengambil data dashboard Asesor."
      );
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login", { replace: true });
  };

  const formatDate = (date) => {
    if (!date) return "-";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return String(date);

    return parsed.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const stats = useMemo(() => {
    const totalUji = jadwalUji.length;
    const totalVerifikasi = jadwalVerifikasi.length;
    const totalKomite = jadwalKomite.length;
    const totalMkva = jadwalMkva.length;

    const totalSemuaTugas =
      totalUji + totalVerifikasi + totalKomite + totalMkva;

    const mkvaSelesai = jadwalMkva.filter((item) =>
      Boolean(
        item?.id_mkva ||
          item?.mkva?.id_mkva ||
          item?.status_mkva === "selesai" ||
          item?.status_mkva === "sudah"
      )
    ).length;

    return {
      totalUji,
      totalVerifikasi,
      totalKomite,
      totalMkva,
      totalSemuaTugas,
      mkvaSelesai,
    };
  }, [jadwalUji, jadwalVerifikasi, jadwalKomite, jadwalMkva]);

  const jadwalTerbaru = useMemo(() => {
    const normalizeItem = (item, tipe, badgeTone, path) => {
      const jadwalObj = item?.jadwal || item;
      const rawDate =
        item?.tanggal ||
        jadwalObj?.tgl_awal ||
        jadwalObj?.tanggal ||
        jadwalObj?.tanggal_uji ||
        jadwalObj?.created_at ||
        null;

      return {
        id:
          item?.id_jadwal ||
          jadwalObj?.id_jadwal ||
          jadwalObj?.id ||
          Math.random(),
        tipe,
        badgeTone,
        path,
        judul:
          jadwalObj?.skema?.judul_skema ||
          jadwalObj?.skema?.nama_skema ||
          item?.skema ||
          jadwalObj?.nama_skema ||
          item?.nama_kegiatan ||
          jadwalObj?.nama_kegiatan ||
          tipe,
        kegiatan:
          item?.nama_kegiatan ||
          jadwalObj?.nama_kegiatan ||
          `Penugasan ${tipe}`,
        tanggal: rawDate,
        timestamp: rawDate ? new Date(rawDate).getTime() || 0 : 0,
        lokasi:
          item?.tempat ||
          jadwalObj?.tuk?.nama_tuk ||
          jadwalObj?.tuk?.nama ||
          jadwalObj?.nama_tuk ||
          jadwalObj?.tempat ||
          jadwalObj?.lokasi ||
          "-",
      };
    };

    const merged = [
      ...jadwalUji.map((item) =>
        normalizeItem(item, "Asesor Penguji", "orange", "/asesor/jadwal-saya")
      ),
      ...jadwalVerifikasi.map((item) =>
        normalizeItem(
          item,
          "Verifikasi TUK",
          "navy",
          "/asesor/verifikasi-tuk"
        )
      ),
      ...jadwalKomite.map((item) =>
        normalizeItem(
          item,
          "Komite Teknis",
          "blue",
          "/asesor/komite-teknis"
        )
      ),
      ...jadwalMkva.map((item) =>
        normalizeItem(item, "MKVA", "green", "/asesor/mkva")
      ),
    ];

    return merged.sort((a, b) => b.timestamp - a.timestamp).slice(0, 6);
  }, [jadwalUji, jadwalVerifikasi, jadwalKomite, jadwalMkva]);

  const kelengkapanProfile = useMemo(() => {
    const hasTtd = Boolean(profile?.ttd_path);
    const hasMet = Boolean(profile?.no_reg_asesor);
    const hasFoto = Boolean(profile?.foto_profil);
    const isAktif =
      String(profile?.status_asesor || "").toLowerCase() === "aktif";

    return { hasTtd, hasMet, hasFoto, isAktif };
  }, [profile]);

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#FAFAFA]">
        <SidebarAsesor
          isOpen={sidebarOpen}
          setIsOpen={setSidebarOpen}
          onLogout={handleLogout}
        />

        <main className="min-w-0 flex-1 overflow-x-hidden">
          <AsesorNavbar
            profile={profile}
            description="Pantau jadwal uji kompetensi, verifikasi TUK, komite teknis, validasi MKVA, dan kelengkapan dokumen asesor Anda."
          />

          <div className="flex min-h-[70vh] items-center justify-center px-4">
            <div className="flex flex-col items-center">
              <Loader2 size={32} className="animate-spin text-[#CC6B27]" />

              <p className="mt-3 text-[13px] font-bold text-[#071E3D]">
                Memuat dashboard Asesor...
              </p>

              <p className="mt-1 text-[11px] font-medium text-[#182D4A]/50">
                Mengambil data penugasan dan jadwal asesmen.
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <SidebarAsesor
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
        onLogout={handleLogout}
      />

      <main className="min-w-0 flex-1 overflow-x-hidden">
        <AsesorNavbar
          profile={profile}
          description="Pantau jadwal uji kompetensi, verifikasi TUK, komite teknis, validasi MKVA, dan kelengkapan dokumen asesor Anda."
        />

        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-4 pb-8 pt-4 md:px-6 lg:px-8">
          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-600">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />

              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-bold">Gagal memuat data</p>
                <p className="mt-0.5 text-[11px] font-medium">{error}</p>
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

          {/* 4 KARTU STATISTIK PERAN ASESOR */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={<CalendarDays size={22} />}
              label="Asesor Penguji"
              value={stats.totalUji}
              tone="orange"
              onClick={() => navigate("/asesor/jadwal-saya")}
            />

            <StatCard
              icon={<ShieldCheck size={22} />}
              label="Verifikasi TUK"
              value={stats.totalVerifikasi}
              tone="navy"
              onClick={() => navigate("/asesor/verifikasi-tuk")}
            />

            <StatCard
              icon={<FileSearch size={22} />}
              label="Komite Teknis"
              value={stats.totalKomite}
              tone="blue"
              onClick={() => navigate("/asesor/komite-teknis")}
            />

            <StatCard
              icon={<ClipboardCheck size={22} />}
              label="Validasi MKVA"
              value={stats.totalMkva}
              tone="green"
              onClick={() => navigate("/asesor/mkva")}
            />
          </div>

          {/* KONTEN UTAMA: TABEL JADWAL PENUGASAN + RINGKASAN KELENGKAPAN & TUGAS */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* TABEL JADWAL PENUGASAN TERBARU */}
            <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between gap-3 border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 md:px-6">
                <div>
                  <h2 className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-white">
                    <ClipboardList size={18} className="text-[#CC6B27]" />
                    Jadwal Penugasan Terbaru
                  </h2>

                  <p className="mt-1 text-[11px] font-medium text-white/55">
                    Daftar jadwal uji kompetensi, verifikasi TUK, komite teknis, dan MKVA.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigate("/asesor/jadwal-saya")}
                  className="hidden items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/70 transition-colors hover:text-[#CC6B27] sm:flex"
                >
                  Jadwal Penguji
                  <ChevronRight size={14} />
                </button>
              </div>

              <div className="overflow-x-auto">
                {jadwalTerbaru.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<ClipboardList size={22} />}
                      title="Belum Ada Penugasan"
                      description="Belum ada jadwal penugasan asesor yang terdaftar saat ini."
                    />
                  </div>
                ) : (
                  <table className="w-full min-w-[650px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#071E3D]/10 bg-[#FAFAFA] text-[10px] font-bold uppercase tracking-wider text-[#071E3D]">
                        <th className="px-5 py-3.5">Skema / Kegiatan</th>
                        <th className="px-5 py-3.5">Tanggal</th>
                        <th className="px-5 py-3.5">Lokasi / TUK</th>
                        <th className="px-5 py-3.5 text-center">Peran Tugas</th>
                      </tr>
                    </thead>

                    <tbody>
                      {jadwalTerbaru.map((item, index) => {
                        const badgeStyles = {
                          orange:
                            "border-orange-200 bg-orange-50 text-[#CC6B27]",
                          navy: "border-[#071E3D]/20 bg-[#071E3D]/5 text-[#071E3D]",
                          blue: "border-blue-200 bg-blue-50 text-blue-700",
                          green:
                            "border-green-200 bg-green-50 text-green-700",
                        };

                        return (
                          <tr
                            key={`${item.tipe}-${item.id}-${index}`}
                            onClick={() => navigate(item.path)}
                            className="cursor-pointer border-b border-[#071E3D]/5 transition-colors last:border-0 hover:bg-[#CC6B27]/5"
                          >
                            <td className="px-5 py-4">
                              <p className="max-w-[260px] truncate text-[12px] font-bold text-[#071E3D]">
                                {item.judul}
                              </p>

                              <p className="mt-1 max-w-[260px] truncate text-[10px] font-medium text-[#182D4A]/50">
                                {item.kegiatan}
                              </p>
                            </td>

                            <td className="px-5 py-4 text-[11px] font-medium text-[#182D4A]/70">
                              {formatDate(item.tanggal)}
                            </td>

                            <td className="px-5 py-4">
                              <span className="inline-flex max-w-[180px] items-center gap-1.5 truncate text-[11px] font-medium text-[#182D4A]/75">
                                <MapPin
                                  size={12}
                                  className="shrink-0 text-[#CC6B27]"
                                />
                                <span className="truncate">{item.lokasi}</span>
                              </span>
                            </td>

                            <td className="px-5 py-4 text-center">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wider ${
                                  badgeStyles[item.badgeTone] ||
                                  badgeStyles.orange
                                }`}
                              >
                                {item.tipe}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </section>

            {/* KOLOM KANAN: KELENGKAPAN DOKUMEN & PROGRESS ASESOR */}
            <section className="flex flex-col overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
              <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4">
                <h2 className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-white">
                  <ActivityIcon />
                  Kesiapan & Tugas Asesor
                </h2>

                <p className="mt-1 text-[11px] font-medium text-white/55">
                  Status kelengkapan profil untuk penandatanganan dokumen.
                </p>
              </div>

              <div className="flex-1 space-y-3 p-5">
                <StatusSummary
                  icon={<FileSignature size={18} />}
                  label="Tanda Tangan Digital"
                  statusText={
                    kelengkapanProfile.hasTtd ? "Tersedia" : "Belum Diisi"
                  }
                  tone={kelengkapanProfile.hasTtd ? "green" : "orange"}
                />

                <StatusSummary
                  icon={<BadgeCheck size={18} />}
                  label="No. Registrasi (MET)"
                  statusText={
                    kelengkapanProfile.hasMet ? "Terdaftar" : "Belum Diisi"
                  }
                  tone={kelengkapanProfile.hasMet ? "blue" : "orange"}
                />

                <StatusSummary
                  icon={<UserCheck size={18} />}
                  label="Status Keaktifan"
                  statusText={
                    profile?.status_asesor
                      ? profile.status_asesor.toUpperCase()
                      : "BELUM DIATUR"
                  }
                  tone={kelengkapanProfile.isAktif ? "green" : "gray"}
                />

                <StatusSummary
                  icon={<CheckCircle2 size={18} />}
                  label="Validasi MKVA Selesai"
                  statusText={`${stats.mkvaSelesai} / ${stats.totalMkva}`}
                  tone="navy"
                />
              </div>

              <div className="border-t border-[#071E3D]/10 bg-[#FAFAFA] p-5">
                <button
                  type="button"
                  onClick={() => navigate("/asesor/profile")}
                  className="flex w-full items-center justify-between rounded-lg border border-[#071E3D]/10 bg-white px-4 py-3 text-left transition-all hover:border-[#CC6B27]/30 hover:bg-[#CC6B27]/5"
                >
                  <div>
                    <p className="text-[11px] font-bold text-[#071E3D]">
                      Lengkapi Profile & TTD Digital
                    </p>

                    <p className="mt-0.5 text-[10px] font-medium text-[#182D4A]/50">
                      Diperlukan untuk formulir FR.IA & FR.AK
                    </p>
                  </div>

                  <ChevronRight size={16} className="text-[#CC6B27]" />
                </button>
              </div>
            </section>
          </div>

          {/* BARIS BAWAH: INFORMASI OPERASIONAL ASESOR */}
          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 md:px-6">
              <h2 className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-white">
                <BadgeCheck size={18} className="text-[#CC6B27]" />
                Informasi Operasional Asesor
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-3 md:p-6">
              <InfoCard
                icon={<CalendarCheck size={19} />}
                label="Total Penugasan Aktif"
                value={`${stats.totalSemuaTugas} jadwal penugasan`}
              />

              <InfoCard
                icon={<Layers3 size={19} />}
                label="Skema Sertifikasi"
                value={`${skemaList.length} skema terdaftar`}
                onClick={() => navigate("/asesor/skema")}
              />

              <InfoCard
                icon={<BadgeCheck size={19} />}
                label="Masa Berlaku Lisensi"
                value={
                  profile?.masa_berlaku
                    ? formatDate(profile.masa_berlaku)
                    : "Belum diatur di profile"
                }
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

const StatCard = ({ icon, label, value, tone = "orange", onClick }) => {
  const tones = {
    orange: "bg-[#CC6B27]/10 text-[#CC6B27]",
    navy: "bg-[#071E3D]/10 text-[#071E3D]",
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
  };

  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm transition-all hover:border-[#CC6B27]/30 hover:shadow-md ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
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

const StatusSummary = ({ icon, label, statusText, tone }) => {
  const tones = {
    green: "bg-green-50 text-green-700 border-green-200",
    orange: "bg-orange-50 text-[#CC6B27] border-orange-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    navy: "bg-[#071E3D]/5 text-[#071E3D] border-[#071E3D]/15",
    gray: "bg-slate-50 text-slate-600 border-slate-200",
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

        <p className="truncate text-[11px] font-bold">{label}</p>
      </div>

      <span className="shrink-0 text-[11px] font-black uppercase tracking-wide">
        {statusText}
      </span>
    </div>
  );
};

const InfoCard = ({ icon, label, value, onClick }) => {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-4 ${
        onClick
          ? "cursor-pointer transition-all hover:border-[#CC6B27]/30 hover:bg-[#CC6B27]/5"
          : ""
      }`}
    >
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

const EmptyState = ({ icon, title, description, actionLabel, onAction }) => {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#CC6B27]/10 text-[#CC6B27]">
        {icon}
      </div>

      <h3 className="text-[14px] font-bold text-[#071E3D]">{title}</h3>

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

export default DashboardAsesor;