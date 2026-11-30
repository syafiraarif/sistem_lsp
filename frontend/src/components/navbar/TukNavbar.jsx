import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import api from "../../services/api";

const getStoredTukName = () => {
  try {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) return "TUK";

    const user = JSON.parse(storedUser);
    return (
      user.nama_tuk ||
      user.nama_lengkap ||
      user.nama ||
      user.name ||
      user.username ||
      "TUK"
    );
  } catch (error) {
    console.error("Gagal membaca data akun TUK:", error);
    return "TUK";
  }
};

const TukNavbar = ({
  description = "Kelola jadwal uji kompetensi dan aktivitas Tempat Uji Kompetensi Anda.",
  profile = null,
}) => {
  const navigate = useNavigate();
  const [userName, setUserName] = useState(getStoredTukName);

  useEffect(() => {
    if (profile) {
      const profileName =
        profile.nama_tuk ||
        profile.nama_lengkap ||
        profile.nama ||
        profile.name ||
        profile.username;
      if (profileName) {
        setUserName(profileName);
      }
      return;
    }

    let isMounted = true;

    const fetchProfile = async () => {
      try {
        const res = await api.get("/tuk/profile");
        const data = res?.data?.data || res?.data || null;
        const fetchedName =
          data?.nama_tuk ||
          data?.nama_lengkap ||
          data?.nama ||
          data?.name ||
          data?.username;

        if (isMounted && fetchedName) {
          setUserName(fetchedName);
        }
      } catch {
        // Fallback ke localStorage jika endpoint belum tersedia
      }
    };

    fetchProfile();

    return () => {
      isMounted = false;
    };
  }, [profile]);

  const initial = userName?.trim()?.charAt(0)?.toUpperCase() || "T";

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAFA] px-4 pb-2 pl-16 pt-4 md:px-6 md:pb-2 md:pl-16 md:pt-6 lg:px-8">
      <div className="flex w-full items-center justify-between gap-4 rounded-xl border border-[#071E3D]/10 bg-white p-4 shadow-sm md:p-5">
        <div className="flex min-w-0 flex-col justify-center">
          <h1 className="m-0 truncate text-[18px] font-black leading-tight text-[#071E3D] md:text-[24px]">
            Selamat datang, <span className="text-[#CC6B27]">{userName}</span>
          </h1>
          <p className="mt-1.5 hidden text-[12px] font-medium text-[#182D4A]/70 sm:block md:text-[13px]">
            {description}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/tuk/profile")}
          title="Ke Halaman Profil TUK"
          className="group flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[#071E3D]/10 bg-[#FAFAFA] p-2 transition-all hover:border-[#CC6B27]/30 hover:bg-[#CC6B27]/5 hover:shadow-sm sm:gap-3"
        >
          <div className="hidden min-w-0 flex-col items-end px-1 sm:flex">
            <span className="block max-w-[170px] truncate text-[12px] font-bold text-[#071E3D] md:text-[13px]">
              {userName}
            </span>
            <span className="mt-0.5 text-[9px] font-black uppercase tracking-widest text-[#182D4A]/50 md:text-[10px]">
              TEMPAT UJI KOMPETENSI
            </span>
          </div>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#071E3D] text-white shadow-sm md:h-11 md:w-11">
            <span className="text-[14px] font-black">{initial}</span>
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

export default TukNavbar;