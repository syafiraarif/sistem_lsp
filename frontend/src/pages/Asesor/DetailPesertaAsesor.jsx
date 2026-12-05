import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Swal from "sweetalert2";
import SidebarAsesor from "../../components/sidebar/SidebarAsesor";
import AsesorNavbar from "../../components/navbar/AsesorNavbar";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Mail,
  Map,
  ShieldCheck,
  User,
  UserCheck,
  XCircle,
} from "lucide-react";
import { notifikasi } from "../../components/ui/notifikasi";
import api from "../../services/api";

const PROGRESS_INTERVAL = 2000;

const ICON_TONES = {
  orange: "bg-[#CC6B27]/10 text-[#CC6B27]",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-500",
  blue: "bg-blue-50 text-blue-600",
  purple: "bg-purple-50 text-purple-600",
  indigo: "bg-indigo-50 text-indigo-600",
  teal: "bg-teal-50 text-teal-600",
  gray: "bg-slate-100 text-slate-500",
};

export default function DetailPesertaAsesor() {
  const navigate = useNavigate();
  const { id_jadwal, id_peserta } = useParams();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [peserta, setPeserta] = useState(null);
  const [hasilKeputusan, setHasilKeputusan] = useState("");
  const [nilaiAkhir, setNilaiAkhir] = useState("");
  const [catatanAsesor, setCatatanAsesor] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchPeserta = useCallback(
    async (showLoading = true, showSuccess = false) => {
      try {
        if (showLoading) {
          setLoading(true);
        }

        const res = await api.get(`/asesor/peserta/${id_peserta}`, {
          params: {
            _t: Date.now(),
          },
        });

        const data = res?.data?.data || res?.data || {};

        setPeserta(data);
        setHasilKeputusan(data?.status_asesmen || "");
        setNilaiAkhir(data?.nilai_akhir ?? "");
        setCatatanAsesor(data?.keterangan || "");

        if (showSuccess) {
          await notifikasi.sukses(
            "Berhasil",
            "Data peserta berhasil diperbarui."
          );
        }
      } catch (err) {
        console.error("Gagal mengambil detail peserta:", err);

        const message =
          err?.response?.data?.message ||
          "Data peserta tidak dapat dimuat.";

        if (showSuccess) {
          await notifikasi.gagal("Gagal", message);
        } else {
          await notifikasi.peringatan("Data Tidak Tersedia", message);
        }
      } finally {
        if (showLoading) {
          setLoading(false);
        }
      }
    },
    [id_peserta]
  );

  const refreshProgress = useCallback(async () => {
    try {
      const res = await api.get(`/asesor/peserta/${id_peserta}`, {
        params: {
          _t: Date.now(),
        },
      });

      const data = res?.data?.data || res?.data || {};

      setPeserta((current) => {
        if (!current) {
          return data;
        }

        return {
          ...current,
          ...data,
          kelengkapan:
            data?.kelengkapan || current?.kelengkapan || {},
        };
      });
    } catch (error) {
      console.error("Gagal memperbarui progress asesmen:", error);
    }
  }, [id_peserta]);

  useEffect(() => {
    if (id_peserta) {
      fetchPeserta(true, false);
    }
  }, [fetchPeserta, id_peserta]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshProgress();
    }, PROGRESS_INTERVAL);

    const handleFocus = () => {
      refreshProgress();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refreshProgress]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshProgress();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshProgress]);

  const handleSimpanHasil = async () => {
    if (!hasilKeputusan) {
      await notifikasi.peringatan(
        "Hasil Belum Dipilih",
        "Silakan pilih hasil keputusan terlebih dahulu."
      );
      return;
    }

    if (nilaiAkhir === "") {
      await notifikasi.peringatan(
        "Nilai Belum Diisi",
        "Silakan masukkan nilai akhir peserta."
      );
      return;
    }

    if (Number(nilaiAkhir) < 0 || Number(nilaiAkhir) > 100) {
      await notifikasi.peringatan(
        "Nilai Tidak Valid",
        "Nilai akhir harus berada di antara 0 sampai 100."
      );
      return;
    }

    try {
      setSaving(true);

      const res = await api.post("/asesor/hasil-keputusan", {
        id_peserta: Number(id_peserta),
        id_jadwal: Number(id_jadwal),
        hasil: hasilKeputusan,
        nilai_akhir: Number(nilaiAkhir),
        catatan_asesor: catatanAsesor,
      });

      setPeserta((prev) => ({
        ...prev,
        status_asesmen: hasilKeputusan,
        nilai_akhir: Number(nilaiAkhir),
        keterangan: catatanAsesor,
      }));

      await refreshProgress();

      await notifikasi.sukses(
        "Berhasil",
        res?.data?.message || "Hasil asesmen berhasil disimpan."
      );
    } catch (err) {
      console.error("Gagal menyimpan hasil asesmen:", err);

      await notifikasi.gagal(
        "Gagal",
        err?.response?.data?.message || "Hasil asesmen gagal disimpan."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleKelolaAsesmen = async () => {
    try {
      const response = await api.get(
        `/asesor/presensi/cek?id_jadwal=${id_jadwal}`
      );

      if (response.data?.hadir) {
        return true;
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
        navigate(`/asesor/presensi/${id_jadwal}`);
      }

      return false;
    } catch (err) {
      console.error("CHECK PRESENSI ERROR:", err);

      const status = err.response?.status;
      const message =
        err.response?.data?.message ||
        "Tidak dapat memeriksa status presensi.";

      if (status === 401) {
        await notifikasi.peringatan(
          "Sesi Berakhir",
          "Sesi login Anda sudah berakhir. Silakan login kembali."
        );

        navigate("/login");
        return false;
      }

      await notifikasi.gagal("Presensi Tidak Dapat Diperiksa", message);

      return false;
    }
  };

  const daftarForm = useMemo(
    () => [
      { key: "mapa01", label: "MAPA.01", group: "MAPA", Icon: Map },
      { key: "mapa02", label: "MAPA.02", group: "MAPA", Icon: Map },
      { key: "fria01", label: "FR.IA.01", group: "FR.IA", Icon: FileText },
      { key: "fria02", label: "FR.IA.02", group: "FR.IA", Icon: FileText },
      { key: "fria03", label: "FR.IA.03", group: "FR.IA", Icon: FileText },
      { key: "fria05", label: "FR.IA.05", group: "FR.IA", Icon: FileText },
      { key: "frak01", label: "FR.AK.01", group: "FR.AK", Icon: ClipboardCheck },
      { key: "frak02", label: "FR.AK.02", group: "FR.AK", Icon: ClipboardCheck },
      { key: "frak05", label: "FR.AK.05", group: "FR.AK", Icon: ClipboardCheck },
      { key: "frak06", label: "FR.AK.06", group: "FR.AK", Icon: ClipboardCheck },
      { key: "frak07", label: "FR.AK.07", group: "FR.AK", Icon: ClipboardCheck },
    ],
    []
  );

  const kelengkapan = peserta?.kelengkapan || {};
  const totalForm = daftarForm.length;

  const selesai = daftarForm.filter((form) =>
    isFormFilled(kelengkapan?.[form.key])
  ).length;

  const persen =
    totalForm > 0 ? Math.round((selesai / totalForm) * 100) : 0;

  const getFormAction = (formKey) => {
    switch (formKey) {
      case "mapa01":
        return () =>
          navigate(`/asesor/mapa01/${id_jadwal}/${id_peserta}`);

      case "mapa02":
        return () =>
          navigate(`/asesor/mapa02/${id_jadwal}/${id_peserta}`);

      case "fria01":
        return () =>
          navigate(`/asesor/fr-ia01/${id_jadwal}/${id_peserta}`);

      case "fria02":
        return () =>
          navigate(`/asesor/fr-ia02/${id_jadwal}/${id_peserta}`);

      case "fria03":
        return () =>
          navigate(
            `/asesor/fr-ia03/asesor/${id_jadwal}/${id_peserta}`
          );

      case "fria05":
        return () =>
          navigate(`/asesor/fr-ia05/${id_jadwal}/${id_peserta}`);

      case "frak01":
        return () =>
          navigate(`/asesor/fr-ak01/${id_jadwal}/${id_peserta}`);

      case "frak02":
        return () =>
          navigate(`/asesor/fr-ak02/${id_jadwal}/${id_peserta}`);

      case "frak05":
        return () =>
          navigate(`/asesor/fr-ak05/${id_jadwal}/${id_peserta}`);

      case "frak06":
        return () =>
          navigate(`/asesor/fr-ak06/${id_jadwal}/${id_peserta}`);

      case "frak07":
        return () =>
          navigate(`/asesor/fr-ak07/${id_jadwal}/${id_peserta}`);

      default:
        return undefined;
    }
  };

  const handleBack = () => {
    navigate(`/asesor/jadwal-saya/${id_jadwal}/peserta`);
  };

  const formGroups = [
    {
      key: "MAPA",
      label: "MAPA — Perencanaan Asesmen",
      items: daftarForm.filter((item) => item.group === "MAPA"),
    },
    {
      key: "FR.IA",
      label: "FR.IA — Instrumen Asesmen",
      items: daftarForm.filter((item) => item.group === "FR.IA"),
    },
    {
      key: "FR.AK",
      label: "FR.AK — Rekaman Asesmen Kompetensi",
      items: daftarForm.filter((item) => item.group === "FR.AK"),
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex">
        <SidebarAsesor isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

        <main className="min-w-0 flex-1 overflow-x-hidden">
          <AsesorNavbar description="Periksa kelengkapan dokumen dan tetapkan hasil akhir asesmen peserta." />

          <div className="flex min-h-[70vh] items-center justify-center p-6">
            <LoadingScreen />
          </div>
        </main>
      </div>
    );
  }

  if (!peserta) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex">
        <SidebarAsesor isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

        <main className="min-w-0 flex-1 overflow-x-hidden">
          <AsesorNavbar description="Periksa kelengkapan dokumen dan tetapkan hasil akhir asesmen peserta." />

          <div className="mx-auto flex min-h-[70vh] w-full max-w-[1500px] items-center justify-center p-4 md:p-6 lg:p-8">
            <div className="w-full max-w-md overflow-hidden rounded-xl border border-red-100 bg-white shadow-sm">
              <div className="border-b-4 border-red-400 bg-[#071E3D] px-6 py-4">
                <div className="flex items-center gap-3 text-white">
                  <XCircle size={19} className="text-red-400" />

                  <h2 className="text-[13px] font-bold uppercase tracking-wider">
                    Data Peserta Tidak Ditemukan
                  </h2>
                </div>
              </div>

              <div className="p-8 text-center">
                <p className="text-[13px] font-medium text-[#182D4A]/70">
                  Data peserta tidak dapat ditampilkan.
                </p>

                <button
                  type="button"
                  onClick={handleBack}
                  className="mt-6 inline-flex items-center gap-2 rounded-lg border border-[#CC6B27] bg-[#CC6B27] px-5 py-2.5 text-[12px] font-bold text-white transition-all hover:border-[#A8561F] hover:bg-[#A8561F]"
                >
                  <ArrowLeft size={16} />
                  Kembali
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const kontakPeserta =
    [peserta?.email, peserta?.no_hp].filter(Boolean).join(" • ") || "-";

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      <SidebarAsesor isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <main className="min-w-0 flex-1 overflow-x-hidden">
        <AsesorNavbar description="Periksa kelengkapan dokumen dan tetapkan hasil akhir asesmen peserta." />

        <div className="mx-auto w-full max-w-[1500px] space-y-5 px-4 pb-8 pt-4 md:px-6 lg:px-8">
          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <SectionHeader
              icon={<User size={17} />}
              title="Informasi Peserta"
              subtitle="Identitas dan ringkasan progres kelengkapan asesmen peserta."
              tone="blue"
            />

            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 xl:grid-cols-4 md:px-6 md:py-4">
              <CompactInfo
                icon={<UserCheck size={16} />}
                label="Nama Peserta"
                value={peserta?.nama_lengkap || "-"}
                tone="orange"
              />

              <CompactInfo
                icon={<BadgeCheck size={16} />}
                label="NIK"
                value={peserta?.nik || "-"}
                tone="indigo"
              />

              <CompactInfo
                icon={<Mail size={16} />}
                label="Kontak"
                value={kontakPeserta}
                tone="blue"
              />

              <CompactInfo
                icon={<ShieldCheck size={16} />}
                label="Status Asesmen"
                value={formatStatus(peserta?.status_asesmen)}
                tone={getStatusTone(peserta?.status_asesmen)}
              />
            </div>

            <div className="border-t border-[#071E3D]/10 bg-[#FAFAFA] px-4 py-3.5 md:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#182D4A]/65">
                    Progress Kelengkapan
                  </span>
                  <span className="text-[12px] font-bold text-[#071E3D]">
                    ({selesai} dari {totalForm} formulir selesai)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#CC6B27]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#CC6B27]">
                    {selesai} / {totalForm} Form
                  </span>

                  <span className="rounded-md bg-[#071E3D] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                    {persen}%
                  </span>
                </div>
              </div>

              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#071E3D]/10">
                <div
                  className="h-full rounded-full bg-[#CC6B27] transition-all duration-500"
                  style={{ width: `${persen}%` }}
                />
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <SectionHeader
              icon={<ClipboardCheck size={17} />}
              title="Formulir Asesmen Peserta"
              subtitle="Pilih formulir di bawah untuk memeriksa atau mengisi instrumen asesmen."
              tone="orange"
            />

            <div className="divide-y divide-[#071E3D]/10">
              {formGroups.map((group) => {
                const groupDone = group.items.filter((item) =>
                  isFormFilled(kelengkapan?.[item.key])
                ).length;

                return (
                  <div key={group.key} className="px-4 py-4 md:px-6">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#071E3D]">
                        {group.label}
                      </p>

                      <span className="rounded-md bg-[#071E3D]/5 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/70">
                        {groupDone} / {group.items.length} Selesai
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                      {group.items.map((form) => {
                        const status = isFormFilled(
                          kelengkapan?.[form.key]
                        );
                        const action = getFormAction(form.key);
                        const FormIcon = form.Icon;

                        return (
                          <button
                            key={form.key}
                            type="button"
                            onClick={action}
                            disabled={!action}
                            className={`group flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all ${
                              status
                                ? "border-green-200 bg-green-50/80 hover:border-green-300 hover:bg-green-100/80"
                                : "border-red-200 bg-red-50/70 hover:border-red-300 hover:bg-red-100/70"
                            } ${
                              !action
                                ? "cursor-not-allowed opacity-60"
                                : ""
                            }`}
                          >
                            <div
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                                status
                                  ? "bg-green-100 text-green-600"
                                  : "bg-red-100 text-red-500"
                              }`}
                            >
                              {status ? (
                                <CheckCircle2 size={15} />
                              ) : (
                                <FormIcon size={16} />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p
                                className={`truncate text-[12px] font-black ${
                                  status
                                    ? "text-green-700"
                                    : "text-red-700"
                                }`}
                              >
                                {form.label}
                              </p>

                              <p
                                className={`truncate text-[10px] font-semibold ${
                                  status
                                    ? "text-green-600"
                                    : "text-red-500"
                                }`}
                              >
                                {status ? "Sudah diisi" : "Belum diisi"}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
            <SectionHeader
              icon={<BadgeCheck size={17} />}
              title="Hasil Keputusan Asesmen"
              subtitle="Tetapkan keputusan akhir, nilai, dan catatan asesor untuk peserta."
              tone="teal"
            />

            <div className="space-y-4 p-4 md:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField label="Hasil Keputusan">
                  <select
                    value={hasilKeputusan}
                    onChange={(e) => setHasilKeputusan(e.target.value)}
                    className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                  >
                    <option value="">Pilih Hasil Keputusan</option>
                    <option value="kompeten">Kompeten</option>
                    <option value="belum_kompeten">Belum Kompeten</option>
                  </select>
                </FormField>

                <FormField label="Nilai Akhir">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={nilaiAkhir}
                    onChange={(e) => setNilaiAkhir(e.target.value)}
                    placeholder="Masukkan nilai 0 - 100"
                    className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] font-bold text-[#071E3D] outline-none transition-all placeholder:text-[#182D4A]/40 focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                  />
                </FormField>

                <div className="md:col-span-2">
                  <FormField label="Catatan Asesor">
                    <textarea
                      value={catatanAsesor}
                      onChange={(e) => setCatatanAsesor(e.target.value)}
                      rows={3}
                      placeholder="Masukkan catatan hasil asesmen peserta..."
                      className="w-full resize-none rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] font-medium text-[#071E3D] outline-none transition-all placeholder:text-[#182D4A]/40 focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10"
                    />
                  </FormField>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#071E3D]/10 bg-[#FAFAFA] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <p className="text-[12px] font-medium text-[#182D4A]/65">
                Pastikan hasil dan nilai sudah sesuai sebelum disimpan.
              </p>

              <button
                type="button"
                onClick={handleSimpanHasil}
                disabled={saving}
                className="rounded-lg border border-[#CC6B27] bg-[#CC6B27] px-5 py-2.5 text-[12px] font-bold text-white shadow-sm transition-all hover:border-[#A8561F] hover:bg-[#A8561F] disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300"
              >
                <span className="flex items-center justify-center gap-2">
                  {saving ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={15} />
                  )}

                  {saving ? "Menyimpan..." : "Simpan Hasil Asesmen"}
                </span>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function SectionHeader({ icon, title, subtitle, tone = "orange" }) {
  const headerIconColors = {
    orange: "text-[#CC6B27]",
    blue: "text-blue-400",
    teal: "text-teal-400",
    purple: "text-purple-400",
  };

  return (
    <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-3.5 md:px-6">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ${
            headerIconColors[tone] || headerIconColors.orange
          }`}
        >
          {icon}
        </div>

        <div>
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-white">
            {title}
          </h2>

          <p className="mt-0.5 text-[10px] font-medium text-white/55">
            {subtitle}
          </p>
        </div>
      </div>
    </div>
  );
}

function CompactInfo({ icon, label, value, tone = "orange" }) {
  const valueColors = {
    green: "text-green-600",
    red: "text-red-500",
  };

  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] px-3 py-2.5">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
          ICON_TONES[tone] || ICON_TONES.orange
        }`}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#182D4A]/55">
          {label}
        </p>

        <p
          className={`mt-0.5 truncate text-[12px] font-bold ${
            valueColors[tone] || "text-[#071E3D]"
          }`}
        >
          {value || "-"}
        </p>
      </div>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/60">
        {label}
      </label>

      {children}
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
      <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-6 py-4">
        <div className="flex items-center gap-3">
          <Loader2 size={18} className="animate-spin text-[#CC6B27]" />

          <h2 className="text-[13px] font-bold uppercase tracking-wider text-white">
            Memuat Detail Peserta
          </h2>
        </div>
      </div>

      <div className="p-8 text-center">
        <p className="text-[13px] font-medium text-[#182D4A]/70">
          Sedang mengambil data peserta dan kelengkapan asesmen.
        </p>
      </div>
    </div>
  );
}

function isFormFilled(value) {
  if (
    value === true ||
    value === 1 ||
    value === "1" ||
    value === "true" ||
    value === "aktif" ||
    value === "selesai" ||
    value === "sudah_diisi" ||
    value === "sudah"
  ) {
    return true;
  }

  if (
    value === false ||
    value === 0 ||
    value === "0" ||
    value === "false" ||
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return false;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  if (typeof value === "object") {
    return Object.keys(value).length > 0;
  }

  return Boolean(value);
}

function getStatusTone(status) {
  const normalized = String(status || "")
    .toLowerCase()
    .trim();

  if (normalized === "kompeten") {
    return "green";
  }

  if (
    normalized === "belum_kompeten" ||
    normalized === "belum kompeten"
  ) {
    return "red";
  }

  return "gray";
}

function formatStatus(status) {
  if (!status) {
    return "Belum Dinilai";
  }

  const value = String(status).toLowerCase().trim();

  if (value === "kompeten") {
    return "Kompeten";
  }

  if (
    value === "belum kompeten" ||
    value === "belum_kompeten"
  ) {
    return "Belum Kompeten";
  }

  if (
    value === "terdaftar" ||
    value === "pra_asesmen" ||
    value === "asesmen"
  ) {
    return "Belum Dinilai";
  }

  return status;
}