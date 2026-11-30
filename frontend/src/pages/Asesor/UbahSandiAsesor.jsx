import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import SidebarAsesor from "../../components/sidebar/SidebarAsesor";
import AsesorNavbar from "../../components/navbar/AsesorNavbar";
import {
  BadgeCheck,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  RefreshCcw,
  Save,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { notifikasi } from "../../components/ui/notifikasi";
import api from "../../services/api";

const initialForm = {
  old_password: "",
  new_password: "",
  confirm_password: "",
};

const initialVisibility = {
  old_password: false,
  new_password: false,
  confirm_password: false,
};

export default function UbahSandiAsesor() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [showPassword, setShowPassword] = useState(initialVisibility);
  const [loading, setLoading] = useState(false);

  const displayName = getDisplayName();

  const passwordStrength = useMemo(
    () => getPasswordStrength(form.new_password),
    [form.new_password]
  );

  const passwordMatch = Boolean(
    form.confirm_password && form.new_password === form.confirm_password
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleShowPassword = (field) => {
    setShowPassword((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  const resetForm = () => {
    setForm(initialForm);
    setShowPassword(initialVisibility);
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login", { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.old_password) {
      await notifikasi.peringatan("Peringatan", "Password lama wajib diisi.");
      return;
    }

    if (!form.new_password) {
      await notifikasi.peringatan("Peringatan", "Password baru wajib diisi.");
      return;
    }

    if (form.new_password.length < 6) {
      await notifikasi.peringatan(
        "Peringatan",
        "Password baru minimal 6 karakter."
      );
      return;
    }

    if (!form.confirm_password) {
      await notifikasi.peringatan(
        "Peringatan",
        "Konfirmasi password wajib diisi."
      );
      return;
    }

    if (form.new_password !== form.confirm_password) {
      await notifikasi.peringatan(
        "Peringatan",
        "Konfirmasi password tidak sama dengan password baru."
      );
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      await notifikasi.gagal(
        "Sesi Berakhir",
        "Token tidak ditemukan. Silakan login kembali."
      );
      navigate("/login", { replace: true });
      return;
    }

    try {
      setLoading(true);

      await api.put("/asesor/change-password", {
        password_lama: form.old_password,
        password_baru: form.new_password,
        konfirmasi_password: form.confirm_password,
        old_password: form.old_password,
        new_password: form.new_password,
        confirm_password: form.confirm_password,
        passwordBaru: form.new_password,
        passwordLama: form.old_password,
      });

      resetForm();
      await notifikasi.sukses(
        "Berhasil",
        "Password Asesor berhasil diperbarui. Gunakan password baru saat login berikutnya."
      );
    } catch (err) {
      console.error("Gagal mengubah password Asesor:", err);

      if (err.response?.status === 401) {
        await notifikasi.gagal(
          "Sesi Berakhir",
          "Sesi login Anda telah berakhir. Silakan login kembali."
        );
        localStorage.clear();
        navigate("/login", { replace: true });
        return;
      }

      await notifikasi.gagal(
        "Gagal Mengubah Password",
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Gagal mengubah password. Pastikan password lama yang Anda masukkan benar."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <SidebarAsesor
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
        onLogout={handleLogout}
        handleLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AsesorNavbar description="Perbarui sandi akun Asesor Anda untuk menjaga keamanan akses." />

        <main className="flex-1 overflow-x-hidden px-4 pb-8 pt-4 md:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1500px]">
            <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)]">
              <form
                id="form-ubah-password-asesor"
                onSubmit={handleSubmit}
                className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm"
              >
                <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-4 md:px-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="flex items-center gap-2 text-[16px] font-bold text-white">
                        <LockKeyhole size={18} className="text-[#CC6B27]" />
                        Form Ubah Password
                      </h2>
                      <p className="mt-1 text-[12px] font-medium text-white/70">
                        Masukkan password lama dan password baru untuk memperbarui keamanan akun Asesor.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={resetForm}
                      disabled={loading}
                      className="shrink-0 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-[12px] font-bold text-white transition-all hover:border-white hover:bg-white hover:text-[#071E3D] disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/5 disabled:text-white/40"
                    >
                      <span className="flex items-center justify-center gap-2">
                        <RefreshCcw size={15} />
                        Reset
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 md:p-6">
                  <PasswordInput
                    label="Password Lama"
                    name="old_password"
                    value={form.old_password}
                    show={showPassword.old_password}
                    onChange={handleChange}
                    onToggle={() => toggleShowPassword("old_password")}
                    placeholder="Masukkan password lama"
                    disabled={loading}
                  />

                  <PasswordInput
                    label="Password Baru"
                    name="new_password"
                    value={form.new_password}
                    show={showPassword.new_password}
                    onChange={handleChange}
                    onToggle={() => toggleShowPassword("new_password")}
                    placeholder="Masukkan password baru"
                    disabled={loading}
                  />

                  <PasswordStrength strength={passwordStrength} />

                  <PasswordInput
                    label="Konfirmasi Password Baru"
                    name="confirm_password"
                    value={form.confirm_password}
                    show={showPassword.confirm_password}
                    onChange={handleChange}
                    onToggle={() => toggleShowPassword("confirm_password")}
                    placeholder="Ulangi password baru"
                    disabled={loading}
                  />

                  {form.confirm_password && (
                    <div
                      className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-[12px] font-semibold sm:col-span-2 ${
                        passwordMatch
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-red-200 bg-red-50 text-red-600"
                      }`}
                    >
                      {passwordMatch ? (
                        <BadgeCheck size={17} className="shrink-0" />
                      ) : (
                        <ShieldCheck size={17} className="shrink-0" />
                      )}
                      <span>
                        {passwordMatch
                          ? "Konfirmasi password sudah sesuai"
                          : "Konfirmasi password belum sama"}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-3 border-t border-[#071E3D]/10 bg-[#FAFAFA] p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/50">
                      Keamanan Akun
                    </p>
                    <p className="mt-1 text-[12px] font-medium leading-relaxed text-[#182D4A]/60">
                      Pastikan password baru sudah benar sebelum menyimpan perubahan.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="shrink-0 rounded-lg bg-[#CC6B27] px-5 py-2.5 text-[12px] font-bold text-white shadow-sm transition-all hover:bg-[#A8561F] disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <span className="flex items-center justify-center gap-2">
                      {loading ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Save size={15} />
                      )}
                      {loading ? "Menyimpan..." : "Simpan Password"}
                    </span>
                  </button>
                </div>
              </form>

              <aside className="flex flex-col gap-5">
                <section className="overflow-hidden rounded-xl border border-[#071E3D]/10 bg-white shadow-sm">
                  <div className="border-b-4 border-[#CC6B27] bg-[#071E3D] px-5 py-3.5">
                    <h2 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-white">
                      <ShieldCheck size={17} className="text-[#CC6B27]" />
                      Tips Keamanan
                    </h2>
                  </div>

                  <div className="space-y-4 p-5">
                    <SecurityTip text="Gunakan minimal 6 karakter." />
                    <SecurityTip text="Gunakan kombinasi huruf besar, huruf kecil, angka, dan simbol." />
                    <SecurityTip text="Hindari menggunakan nama atau informasi pribadi sebagai password." />
                    <SecurityTip text="Jangan membagikan password kepada pihak lain." />
                  </div>
                </section>

                <section className="rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#CC6B27]/10 text-[#CC6B27]">
                      <UserCheck size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/50">
                        Akun Asesor
                      </p>
                      <p className="mt-1 truncate text-[13px] font-bold text-[#071E3D]">
                        {displayName}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] font-medium leading-relaxed text-[#182D4A]/60">
                    Setelah perubahan berhasil, gunakan password baru saat login berikutnya.
                  </p>
                </section>
              </aside>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

function PasswordInput({
  label,
  name,
  value,
  show,
  onChange,
  onToggle,
  placeholder,
  disabled = false,
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/60"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={name}
          type={show ? "text" : "password"}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={name === "old_password" ? "current-password" : "new-password"}
          disabled={disabled}
          className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-3.5 py-3 pr-12 text-[13px] font-medium text-[#071E3D] outline-none transition-all placeholder:text-[#182D4A]/40 focus:border-[#CC6B27] focus:bg-white focus:ring-2 focus:ring-[#CC6B27]/10 disabled:cursor-not-allowed disabled:opacity-60"
        />

        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          aria-label={show ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#182D4A]/50 transition-all hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] disabled:cursor-not-allowed"
        >
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  );
}

function PasswordStrength({ strength }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#182D4A]/60">
        Kekuatan Password
      </p>

      <div className="flex h-[46px] items-center rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-3.5 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-bold text-[#071E3D]">
              {strength.label}
            </span>
            <span className="shrink-0 text-[10px] font-bold text-[#182D4A]/60">
              {strength.score}/4
            </span>
          </div>

          <div className="h-1.5 overflow-hidden rounded-full bg-white">
            <div
              className={`h-full rounded-full transition-all ${strength.colorClass}`}
              style={{ width: `${strength.percent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function SecurityTip({ text }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#CC6B27]/10 text-[#CC6B27]">
        <BadgeCheck size={15} />
      </div>
      <p className="text-[12px] font-medium leading-relaxed text-[#182D4A]/70">
        {text}
      </p>
    </div>
  );
}

function getPasswordStrength(password) {
  let score = 0;

  if (password.length >= 6) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (!password) {
    return {
      score: 0,
      label: "Belum Diisi",
      percent: 0,
      colorClass: "bg-slate-300",
    };
  }

  if (score <= 1) {
    return {
      score,
      label: "Lemah",
      percent: 25,
      colorClass: "bg-red-500",
    };
  }

  if (score === 2) {
    return {
      score,
      label: "Cukup",
      percent: 50,
      colorClass: "bg-yellow-500",
    };
  }

  if (score === 3) {
    return {
      score,
      label: "Baik",
      percent: 75,
      colorClass: "bg-blue-500",
    };
  }

  return {
    score,
    label: "Kuat",
    percent: 100,
    colorClass: "bg-green-500",
  };
}

function getDisplayName() {
  try {
    const storedUser = localStorage.getItem("user");
    const user = storedUser ? JSON.parse(storedUser) : null;

    return (
      user?.nama_lengkap ||
      user?.nama_asesor ||
      user?.nama ||
      user?.name ||
      user?.username ||
      "Asesor"
    );
  } catch {
    return "Asesor";
  }
}