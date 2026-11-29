import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import SidebarAsesi from "../../components/sidebar/SidebarAsesi";
import AsesiNavbar from "../../components/navbar/AsesiNavbar";
import api from "../../services/api";
import {
  CalendarDays,
  CalendarCheck,
  Layers,
  Clock3,
  CreditCard,
  ArrowRight,
  BarChart3,
} from "lucide-react";

const getRows = (response) => {
  const data = response?.data?.data ?? response?.data;
  return Array.isArray(data) ? data : Array.isArray(data?.rows) ? data.rows : [];
};

const getSkemaId = (item) =>
  item?.id_skema || item?.jadwal?.id_skema || item?.jadwal?.skema?.id_skema || null;

const getSkemaName = (item) =>
  item?.jadwal?.skema?.judul_skema ||
  item?.jadwal?.skema?.nama_skema ||
  item?.jadwal?.nama_skema ||
  "Skema belum tersedia";

const getStatusLabel = (status) => {
  const labels = {
    terdaftar: "Terdaftar",
    pra_asesmen: "Pra Asesmen",
    asesmen: "Dalam Asesmen",
    kompeten: "Kompeten",
    belum_kompeten: "Belum Kompeten",
  };

  return labels[String(status || "").toLowerCase()] || "Terdaftar";
};

const getPaymentLabel = (status) => {
  const normalized = String(status || "").trim().toLowerCase();
  if (normalized === "paid") return "Lunas";
  if (["pending", "menunggu_validasi"].includes(normalized)) return "Menunggu Validasi";
  if (["ditolak", "rejected"].includes(normalized)) return "Ditolak";
  if (normalized === "belum bayar") return "Belum Bayar";
  return "Belum Diketahui";
};

const formatDate = (value) => {
  if (!value) return "Tanggal belum tersedia";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Tanggal belum tersedia";
  return parsed.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const getDateValue = (value) => {
  if (!value) return Number.MAX_SAFE_INTEGER;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? Number.MAX_SAFE_INTEGER : parsed.getTime();
};

const HomeAsesi = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [jadwalList, setJadwalList] = useState([]);
  const [availableSchedules, setAvailableSchedules] = useState([]);
  const [paymentStatuses, setPaymentStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [summaryCardHeight, setSummaryCardHeight] = useState(0);
  const summaryCardRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      setLoading(true);
      try {
        const [profileResult, scheduleResult, availableScheduleResult] = await Promise.allSettled([
          api.get("/asesi/profile"),
          api.get("/asesi/jadwal-saya"),
          api.get("/asesi/jadwal/tersedia"),
        ]);

        if (profileResult.status === "fulfilled") {
          const profileData = profileResult.value?.data?.data || null;
          if (isMounted) setProfile(profileData);
        } else {
          console.error("Gagal mengambil profil asesi:", profileResult.reason);
        }

        let schedules = [];
        if (scheduleResult.status === "fulfilled") {
          schedules = getRows(scheduleResult.value);
          if (isMounted) setJadwalList(schedules);
        } else {
          console.error("Gagal mengambil jadwal asesi:", scheduleResult.reason);
        }

        if (availableScheduleResult.status === "fulfilled") {
          const available = getRows(availableScheduleResult.value);
          if (isMounted) setAvailableSchedules(available);
        } else {
          console.error("Gagal mengambil jadwal yang tersedia:", availableScheduleResult.reason);
          if (isMounted) setAvailableSchedules([]);
        }

        const paymentRegistrations = schedules.filter(
          (item) => item?.id_peserta && getSkemaId(item)
        );

        if (paymentRegistrations.length > 0) {
          const paymentResults = await Promise.allSettled(
            paymentRegistrations.map((item) =>
              api.get(
                `/asesi/pembayaran/${getSkemaId(item)}/status?id_peserta=${encodeURIComponent(item.id_peserta)}`
              )
            )
          );

          const nextPayments = {};
          paymentResults.forEach((result, index) => {
            const idPeserta = String(paymentRegistrations[index].id_peserta);
            if (result.status === "fulfilled") {
              const payload = result.value?.data?.data || {};
              nextPayments[idPeserta] = payload.status || "belum bayar";
            } else {
              console.error("Gagal mengambil status pembayaran jadwal:", result.reason);
              nextPayments[idPeserta] = "belum bayar";
            }
          });

          if (isMounted) setPaymentStatuses(nextPayments);
        } else if (isMounted) {
          setPaymentStatuses({});
        }
      } catch (error) {
        console.error("Gagal memuat dashboard asesi:", error);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem("token");
          localStorage.removeItem("role");
          localStorage.removeItem("user");
          navigate("/login", { replace: true });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadDashboard();
    return () => {
      isMounted = false;
    };
  }, [navigate]);

  useLayoutEffect(() => {
    const summaryCard = summaryCardRef.current;
    if (!summaryCard || loading) return undefined;

    const updateSummaryHeight = () => {
      const nextHeight = Math.ceil(summaryCard.getBoundingClientRect().height);
      setSummaryCardHeight((currentHeight) =>
        currentHeight === nextHeight ? currentHeight : nextHeight
      );
    };

    updateSummaryHeight();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateSummaryHeight)
        : null;

    resizeObserver?.observe(summaryCard);
    window.addEventListener("resize", updateSummaryHeight);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updateSummaryHeight);
    };
  }, [loading]);

  const skemaCount = useMemo(
    () => new Set(jadwalList.map(getSkemaId).filter(Boolean).map(String)).size,
    [jadwalList]
  );

  const counts = useMemo(() => {
    const statusCounts = {
      terdaftar: 0,
      pra_asesmen: 0,
      asesmen: 0,
      kompeten: 0,
      belum_kompeten: 0,
    };

    jadwalList.forEach((item) => {
      const status = String(item.status_asesmen || "terdaftar").toLowerCase();
      if (Object.prototype.hasOwnProperty.call(statusCounts, status)) {
        statusCounts[status] += 1;
      } else {
        statusCounts.terdaftar += 1;
      }
    });

    return statusCounts;
  }, [jadwalList]);

  const paymentSummary = useMemo(() => {
    const values = Object.values(paymentStatuses).map((status) => String(status).toLowerCase());
    return {
      paid: values.filter((status) => status === "paid").length,
      waiting: values.filter((status) => ["pending", "menunggu_validasi"].includes(status)).length,
      rejected: values.filter((status) => ["ditolak", "rejected"].includes(status)).length,
      unpaid: values.filter((status) => status === "belum bayar").length,
    };
  }, [paymentStatuses]);

  const sortedSchedules = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayValue = today.getTime();

    return [...jadwalList].sort((a, b) => {
      const dateA = getDateValue(a.jadwal?.tgl_awal);
      const dateB = getDateValue(b.jadwal?.tgl_awal);
      const aHasDate = dateA !== Number.MAX_SAFE_INTEGER;
      const bHasDate = dateB !== Number.MAX_SAFE_INTEGER;

      if (aHasDate && !bHasDate) return -1;
      if (!aHasDate && bHasDate) return 1;

      const aUpcoming = dateA >= todayValue;
      const bUpcoming = dateB >= todayValue;

      if (aUpcoming && !bUpcoming) return -1;
      if (!aUpcoming && bUpcoming) return 1;
      if (aUpcoming && bUpcoming) return dateA - dateB;
      return dateB - dateA;
    });
  }, [jadwalList]);

  const statCards = [
    {
      icon: <Layers size={22} />,
      label: "Skema Diikuti",
      value: `${skemaCount} Skema`,
      tone: "orange",
    },
    {
      icon: <CalendarDays size={22} />,
      label: "Jadwal Terdaftar",
      value: `${jadwalList.length} Jadwal`,
      tone: "navy",
    },
    {
      icon: <Clock3 size={22} />,
      label: "Asesmen Berjalan",
      value: `${counts.terdaftar + counts.pra_asesmen + counts.asesmen} Proses`,
      tone: "blue",
    },
    {
      icon: <CalendarCheck size={22} />,
      label: "Jadwal Tersedia",
      value: `${availableSchedules.length} Jadwal`,
      tone: "green",
    },
  ];

  const assessmentStatus = [
    { key: "terdaftar", label: "Terdaftar", value: counts.terdaftar, color: "bg-[#071E3D]" },
    { key: "pra_asesmen", label: "Pra Asesmen", value: counts.pra_asesmen, color: "bg-blue-500" },
    { key: "asesmen", label: "Dalam Asesmen", value: counts.asesmen, color: "bg-[#CC6B27]" },
    { key: "kompeten", label: "Kompeten", value: counts.kompeten, color: "bg-green-500" },
    { key: "belum_kompeten", label: "Belum Kompeten", value: counts.belum_kompeten, color: "bg-red-500" },
  ];

  const maxStatusCount = Math.max(1, ...assessmentStatus.map((item) => item.value));

  const handleScheduleNavigation = (item) => {
    const paymentStatus = String(
      paymentStatuses[String(item?.id_peserta)] || ""
    ).trim().toLowerCase();

    if (paymentStatus === "paid") {
      navigate("/asesi/jadwal-saya");
      return;
    }

    navigate("/asesi/jadwal");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#FAFAFA]">
        <SidebarAsesi isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
        <main className="flex min-h-screen flex-1 items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3">
            <div className="h-11 w-11 animate-spin rounded-full border-4 border-[#071E3D]/10 border-t-[#CC6B27]" />
            <p className="text-[13px] font-bold text-[#071E3D]">Memuat Dashboard Asesi...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <SidebarAsesi isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <main className="min-w-0 flex-1 overflow-x-hidden">
        <AsesiNavbar profile={profile} fetchProfile={false} />
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-4 pb-8 pt-4 md:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card) => (
              <StatCard key={card.label} {...card} />
            ))}
          </div>

          <div className="grid min-w-0 grid-cols-1 items-stretch gap-6 xl:grid-cols-2">
            <section
              className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm"
              style={summaryCardHeight ? { height: `${summaryCardHeight}px` } : undefined}
            >
              <PanelHeader icon={<CalendarCheck size={18} />} title="Jadwal Sertifikasi Saya" />
              <div className="flex min-h-0 flex-1 flex-col p-5 md:p-6">
                {sortedSchedules.length === 0 ? (
                  <div className="flex min-h-0 flex-1 items-center justify-center">
                    <EmptyState
                      icon={<CalendarDays size={28} />}
                      title="Belum Ada Jadwal Sertifikasi"
                      description="Pilih skema dan jadwal sertifikasi terlebih dahulu untuk melihat informasi pelaksanaan di sini."
                      actionLabel="Cari Skema Sertifikasi"
                      onAction={() => navigate("/asesi/jadwal")}
                    />
                  </div>
                ) : (
                  <>
                    <div
                      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pr-2"
                      style={{ scrollbarWidth: "thin", scrollbarColor: "#CBD5E1 transparent" }}
                      aria-label="Daftar seluruh jadwal sertifikasi"
                    >
                      {sortedSchedules.map((item) => {
                        const jadwal = item.jadwal || {};
                        const skemaId = getSkemaId(item);
                        const paymentStatus = paymentStatuses[String(item.id_peserta)] || "belum diketahui";
                        const assessmentStatusLabel = getStatusLabel(item.status_asesmen);

                        return (
                          <button
                            key={item.id_peserta || `${jadwal.id_jadwal}-${skemaId}`}
                            type="button"
                            onClick={() => handleScheduleNavigation(item)}
                            className="group w-full shrink-0 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-4 text-left transition-colors hover:border-[#CC6B27]/30 hover:bg-[#CC6B27]/5"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] font-black text-[#071E3D]">
                                  {jadwal.nama_kegiatan || "Uji Kompetensi"}
                                </p>
                                <p className="mt-1 truncate text-[11px] font-semibold text-[#182D4A]/65">
                                  {getSkemaName(item)}
                                </p>
                                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#182D4A]/70">
                                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#071E3D]/10 bg-white px-2.5 py-1.5">
                                    <CalendarDays size={13} className="text-[#CC6B27]" />
                                    {formatDate(jadwal.tgl_awal)}
                                    {jadwal.tgl_akhir && ` - ${formatDate(jadwal.tgl_akhir)}`}
                                  </span>
                                  {jadwal.tuk?.nama_tuk && (
                                    <span className="inline-flex items-center rounded-md border border-[#071E3D]/10 bg-white px-2.5 py-1.5">
                                      {jadwal.tuk.nama_tuk}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <ArrowRight size={17} className="mt-1 shrink-0 text-[#071E3D]/30 transition-transform group-hover:translate-x-1 group-hover:text-[#CC6B27]" />
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2 border-t border-[#071E3D]/5 pt-3">
                              <StatusBadge status={item.status_asesmen || "terdaftar"} label={assessmentStatusLabel} />
                              <PaymentBadge status={paymentStatus} />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 shrink-0 border-t border-[#071E3D]/10 pt-3">
                      <button
                        type="button"
                        onClick={() => navigate("/asesi/jadwal-saya")}
                        className="inline-flex items-center gap-2 text-[12px] font-bold text-[#CC6B27] transition-colors hover:text-[#a8561f]"
                      >
                        Lihat Semua Jadwal <ArrowRight size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>

            <section
              ref={summaryCardRef}
              className="flex min-w-0 flex-col self-start overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm"
            >
              <PanelHeader icon={<BarChart3 size={18} />} title="Ringkasan Perkembangan Asesmen" />
              <div className="flex flex-col gap-5 p-5 md:p-6">
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-[12px] font-black uppercase tracking-wider text-[#071E3D]">Status Proses</h3>
                    <span className="text-[11px] font-semibold text-[#182D4A]/55">{jadwalList.length} jadwal</span>
                  </div>
                  <div className="space-y-4">
                    {assessmentStatus.map((item) => (
                      <div key={item.key}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-[12px]">
                          <span className="font-semibold text-[#182D4A]">{item.label}</span>
                          <span className="font-black text-[#071E3D]">{item.value}</span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-[#E9EEF5]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ease-out ${item.color}`}
                            style={{ width: `${(item.value / maxStatusCount) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#071E3D]/10 pt-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-[12px] font-black uppercase tracking-wider text-[#071E3D]">Ringkasan Pembayaran</h3>
                    <CreditCard size={17} className="text-[#CC6B27]" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <PaymentSummary label="Lunas" value={paymentSummary.paid} tone="green" />
                    <PaymentSummary label="Menunggu" value={paymentSummary.waiting} tone="orange" />
                    <PaymentSummary label="Belum Bayar" value={paymentSummary.unpaid} tone="navy" />
                    <PaymentSummary label="Ditolak" value={paymentSummary.rejected} tone="red" />
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};

const StatCard = ({ icon, label, value, tone = "orange" }) => {
  const tones = {
    navy: "bg-[#071E3D]/10 text-[#071E3D]",
    orange: "bg-[#CC6B27]/10 text-[#CC6B27]",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-500",
    blue: "bg-blue-50 text-blue-600",
  };

  return (
    <div className="flex min-w-0 items-center gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm">
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${tones[tone] || tones.orange}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-bold uppercase tracking-widest text-[#182D4A]/60">{label}</p>
        <p className="mt-1 break-words text-[19px] font-black leading-tight text-[#071E3D]">{value}</p>
      </div>
    </div>
  );
};

const PanelHeader = ({ icon, title }) => (
  <div className="flex items-center gap-2 border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 md:px-6">
    <span className="text-[#CC6B27]">{icon}</span>
    <h2 className="text-[13px] font-bold uppercase tracking-wider text-[#FAFAFA]">{title}</h2>
  </div>
);

const StatusBadge = ({ status, label }) => {
  const styles = {
    terdaftar: "border-slate-200 bg-slate-50 text-slate-600",
    pra_asesmen: "border-blue-200 bg-blue-50 text-blue-700",
    asesmen: "border-orange-200 bg-orange-50 text-[#CC6B27]",
    kompeten: "border-green-200 bg-green-50 text-green-700",
    belum_kompeten: "border-red-200 bg-red-50 text-red-600",
  };
  const key = String(status || "terdaftar").toLowerCase();

  return (
    <span className={`inline-flex rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${styles[key] || styles.terdaftar}`}>
      {label || getStatusLabel(key)}
    </span>
  );
};

const PaymentBadge = ({ status }) => {
  const normalized = String(status || "").toLowerCase();
  const styles = {
    paid: "border-green-200 bg-green-50 text-green-700",
    pending: "border-orange-200 bg-orange-50 text-[#CC6B27]",
    menunggu_validasi: "border-orange-200 bg-orange-50 text-[#CC6B27]",
    "belum bayar": "border-slate-200 bg-white text-slate-600",
    ditolak: "border-red-200 bg-red-50 text-red-600",
    rejected: "border-red-200 bg-red-50 text-red-600",
  };
  const label = getPaymentLabel(status);

  return (
    <span className={`inline-flex rounded-md border px-2.5 py-1 text-[10px] font-bold ${styles[normalized] || "border-slate-200 bg-white text-slate-500"}`}>
      Pembayaran: {label}
    </span>
  );
};

const PaymentSummary = ({ label, value, tone }) => {
  const tones = {
    green: "border-green-200 bg-green-50/70 text-green-700",
    orange: "border-orange-200 bg-orange-50/70 text-[#CC6B27]",
    navy: "border-[#071E3D]/10 bg-[#FAFAFA] text-[#071E3D]",
    red: "border-red-200 bg-red-50/70 text-red-600",
  };

  return (
    <div className={`rounded-lg border px-3 py-2.5 ${tones[tone]}`}>
      <p className="text-[10px] font-bold uppercase tracking-wide opacity-75">{label}</p>
      <p className="mt-1 text-xl font-black">{value}</p>
    </div>
  );
};

const EmptyState = ({ icon, title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#071E3D]/15 bg-[#FAFAFA] px-5 py-10 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#CC6B27]/10 text-[#CC6B27]">
      {icon}
    </div>
    <h3 className="text-[14px] font-bold text-[#071E3D]">{title}</h3>
    <p className="mt-1 max-w-sm text-[12px] font-medium leading-relaxed text-[#182D4A]/60">{description}</p>
    <button
      type="button"
      onClick={onAction}
      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#CC6B27] px-4 py-2.5 text-[11px] font-bold text-white transition-colors hover:bg-[#a8561f]"
    >
      {actionLabel} <ArrowRight size={14} />
    </button>
  </div>
);

export default HomeAsesi;