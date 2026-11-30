import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import api from "../../services/api";

const isValidDisplayName = (value) => {
  if (typeof value !== "string") return false;

  const name = value.trim();
  if (!name) return false;

  // Username Asesor bisa berupa NIK/NIP/angka, hindari angka murni sebagai nama tampilan.
  if (/^\d+$/.test(name)) return false;

  return true;
};

const getNameFromProfile = (data) => {
  if (!data || typeof data !== "object") return "";

  const candidates = [
    data.nama_lengkap,
    data.nama_asesor,
    data.nama,
    data.full_name,
    data.profile?.nama_lengkap,
    data.asesor?.nama_lengkap,
    data.user?.nama_lengkap,
  ];

  const found = candidates.find(isValidDisplayName)?.trim() || "";
  if (!found) return "";

  const gelarDepan = data.gelar_depan || data.profile?.gelar_depan || "";
  const gelarBelakang = data.gelar_belakang || data.profile?.gelar_belakang || "";

  return [gelarDepan, found, gelarBelakang].filter(Boolean).join(" ").trim();
};

const getStoredName = () => {
  try {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) return "";

    const parsedUser = JSON.parse(storedUser);
    return getNameFromProfile(parsedUser);
  } catch (error) {
    console.error("Gagal membaca data user Asesor:", error);
    return "";
  }
};

const AsesorNavbar = ({
  profile = null,
  description = "Kelola jadwal uji kompetensi, verifikasi berkas, dan penilaian asesmen Anda.",
}) => {
  const navigate = useNavigate();
  const [userName, setUserName] = useState(() => getStoredName() || "Asesor");

  useEffect(() => {
    let isMounted = true;
    const profileName = getNameFromProfile(profile);

    if (profileName) {
      setUserName(profileName);
      return () => {
        isMounted = false;
      };
    }

    const loadProfile = async () => {
      try {
        const response = await api.get("/asesor/profile");
        const responseData = response?.data?.data || response?.data || {};
        const name = getNameFromProfile(responseData);

        if (isMounted && name) {
          setUserName(name);
        }
      } catch (error) {
        console.error("Gagal mengambil nama Asesor:", error);

        if (isMounted) {
          setUserName(getStoredName() || "Asesor");
        }
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [profile]);

  const initial = userName?.trim()?.charAt(0)?.toUpperCase() || "A";

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAFA] px-4 pb-2 pt-4 md:px-6 md:pt-6 lg:px-8">
      <div className="flex w-full items-center justify-between gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-5 shadow-sm md:p-6">
        <div className="flex min-w-0 flex-col justify-center">
          <h1 className="m-0 truncate text-[20px] font-black leading-tight text-[#071E3D] md:text-[26px]">
            Selamat datang, <span className="text-[#CC6B27]">{userName}</span>
          </h1>
          <p className="mt-1.5 hidden text-[13.5px] font-medium text-[#182D4A]/70 sm:block">
            {description}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/asesor/profile")}
          title="Ke Halaman Profil"
          className="group flex shrink-0 items-center gap-3 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-2 transition-all hover:border-[#CC6B27]/30 hover:bg-[#CC6B27]/5 hover:shadow-sm"
        >
          <div className="hidden min-w-0 flex-col items-end px-2 sm:flex">
            <span className="block max-w-[150px] truncate text-[13px] font-bold text-[#071E3D]">
              {userName}
            </span>
            <span className="mt-0.5 text-[10px] font-black uppercase tracking-widest text-[#182D4A]/50">
              ASESOR
            </span>
          </div>

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#071E3D] text-[15px] font-bold text-white shadow-sm">
            {initial}
          </div>

          <ChevronRight
            size={16}
            className="mr-1 hidden text-[#182D4A]/30 transition-transform group-hover:translate-x-1 group-hover:text-[#CC6B27] md:block"
          />
        </button>
      </div>
    </header>
  );
};

export default AsesorNavbar;