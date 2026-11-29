
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  FaHome,
  FaBullhorn,
  FaGavel,
  FaChartBar,
  FaUniversity,
  FaBook,
  FaAward,
  FaCalendarAlt,
  FaBuilding,
  FaUserGraduate,
  FaUserTie,
  FaCommentDots,
  FaEye,
  FaSignOutAlt,
  FaChevronDown,
  FaChevronRight,
  FaThumbtack,
  FaMoneyBillWave,
  FaStar,
} from "react-icons/fa";
import { Menu, X, LogOut } from "lucide-react";
import api from "../../services/api";
import { motion, AnimatePresence } from "framer-motion";

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const sidebarContentRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const [notificationCounts, setNotificationCounts] = useState({
    pengaduan: 0,
    banding: 0,
    feedback: 0,
    pendaftaran: 0,
    pembayaran: 0,
  });

  const [isPinned, setIsPinned] = useState(() => {
    return localStorage.getItem("sidebarPinned") === "true";
  });

  const [openMenus, setOpenMenus] = useState({
    standar: false,
    asesi: false,
    asesor: false,
  });

  useEffect(() => {
    localStorage.setItem("sidebarPinned", isPinned);
  }, [isPinned]);

  // Mengambil jumlah data yang masih membutuhkan perhatian Admin.
  useEffect(() => {
    let isMounted = true;
    const feedbackSeenKey = "adminFeedbackLastSeenAt";
    const isFeedbackPage = location.pathname.startsWith("/admin/feedback");

    // Feedback dianggap sudah dilihat ketika Admin membuka halamannya.
    if (isFeedbackPage) {
      localStorage.setItem(feedbackSeenKey, String(Date.now()));
    }

    const getRows = (result) => {
      if (!result || result.status !== "fulfilled") return null;

      const body = result.value?.data;
      const data = body?.data ?? body;

      if (Array.isArray(data)) return data;
      if (Array.isArray(data?.rows)) return data.rows;
      if (Array.isArray(data?.items)) return data.items;

      return [];
    };

    const fetchNotificationCounts = async () => {
      if (!localStorage.getItem("token")) {
        if (isMounted) {
          setNotificationCounts({
            pengaduan: 0,
            banding: 0,
            feedback: 0,
            pendaftaran: 0,
            pembayaran: 0,
          });
        }
        return;
      }

      const results = await Promise.allSettled([
        api.get("/admin/pengaduan"),
        api.get("/admin/banding"),
        api.get("/admin/feedback"),
        api.get("/admin/pendaftaran"),
        api.get("/admin/pembayaran"),
      ]);

      const pengaduanRows = getRows(results[0]);
      const bandingRows = getRows(results[1]);
      const feedbackRows = getRows(results[2]);
      const pendaftaranRows = getRows(results[3]);
      const pembayaranRows = getRows(results[4]);

      const lastFeedbackSeen = Number(
        localStorage.getItem(feedbackSeenKey) || 0
      );

      const newFeedbackCount = isFeedbackPage
        ? 0
        : feedbackRows === null
          ? null
          : feedbackRows.filter((item) => {
              const createdAt = new Date(
                item.created_at || item.createdAt || 0
              ).getTime();

              return (
                Number.isFinite(createdAt) &&
                createdAt > lastFeedbackSeen
              );
            }).length;

      const nextCounts = {
        pengaduan:
          pengaduanRows === null
            ? null
            : pengaduanRows.filter(
                (item) =>
                  !item.status_pengaduan ||
                  item.status_pengaduan === "masuk"
              ).length,

        banding:
          bandingRows === null
            ? null
            : bandingRows.filter(
                (item) =>
                  (item.status_progress || "diajukan") === "diajukan" &&
                  (item.keputusan || "belum_diputuskan") === "belum_diputuskan"
              ).length,

        feedback: newFeedbackCount,

        pendaftaran:
          pendaftaranRows === null
            ? null
            : pendaftaranRows.filter(
                (item) =>
                  String(item.status || "").toLowerCase() === "pending"
              ).length,

        pembayaran:
          pembayaranRows === null
            ? null
            : pembayaranRows.filter((item) =>
                ["pending", "menunggu_validasi"].includes(
                  String(item.status || "").toLowerCase()
                )
              ).length,
      };

      if (isMounted) {
        setNotificationCounts((previous) => ({
          pengaduan: nextCounts.pengaduan ?? previous.pengaduan,
          banding: nextCounts.banding ?? previous.banding,
          feedback: nextCounts.feedback ?? previous.feedback,
          pendaftaran: nextCounts.pendaftaran ?? previous.pendaftaran,
          pembayaran: nextCounts.pembayaran ?? previous.pembayaran,
        }));
      }
    };

    fetchNotificationCounts();

    // Perbarui notifikasi secara berkala.
    const intervalId = window.setInterval(
      fetchNotificationCounts,
      15000
    );

    // Perbarui ketika Admin kembali membuka tab.
    const handleFocus = () => fetchNotificationCounts();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchNotificationCounts();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [location.pathname]);

  useEffect(() => {
    const path = location.pathname;

    setOpenMenus((prev) => {
      const newState = { ...prev };

      const isPathActive = (pathsArray) =>
        pathsArray.some((p) => path.startsWith(p));

      newState.standar = isPathActive([
        "/admin/unit-kompetensi",
        "/admin/skkni",
        "/admin/skema",
        "/admin/bank-soal",
        "/admin/bank-soal-pg",
      ]);

      newState.asesi = isPathActive([
        "/admin/asesi",
        "/admin/verifikasi-pendaftaran",
        "/admin/asesi/belum-kompeten",
      ]);

      newState.asesor = isPathActive(["/admin/asesor"]);

      return newState;
    });
  }, [location.pathname]);

  useEffect(() => {
    const savedScrollPos = sessionStorage.getItem(
      "sidebarScrollPosition"
    );

    if (sidebarContentRef.current && savedScrollPos) {
      sidebarContentRef.current.scrollTop = parseInt(
        savedScrollPos,
        10
      );
    }
  }, []);

  const isExpanded = isOpen || isHovered || isPinned;

  const handleScroll = (e) => {
    sessionStorage.setItem(
      "sidebarScrollPosition",
      e.target.scrollTop
    );
  };

  const toggleMenu = (key) => {
    setOpenMenus((prev) => {
      const newState = {
        standar: false,
        asesi: false,
        asesor: false,
      };

      newState[key] = !prev[key];

      return newState;
    });
  };

  const isActive = (path) =>
    location.pathname === path ||
    location.pathname.startsWith(`${path}/`);

  const handleNav = (path) => {
    navigate(path);

    if (window.innerWidth < 1024) {
      setIsOpen(false);
    }
  };

  const confirmLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("user");
    localStorage.removeItem("id_user");
    localStorage.removeItem("id_tuk");

    navigate("/login", { replace: true });
  };

  const togglePin = () => {
    setIsPinned((prev) => !prev);
  };

  return (
    <>
      {/* Mobile Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed top-5 left-5 z-[55] lg:hidden w-11 h-11 rounded-xl bg-white border border-[#071E3D]/10 shadow-sm text-[#071E3D] flex items-center justify-center transition-all hover:bg-slate-50"
      >
        <Menu size={22} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-[#071E3D]/50 backdrop-blur-sm z-[60] lg:hidden"
            />

            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.2 }}
              className="fixed inset-y-0 left-0 w-80 bg-white shadow-2xl z-[70] lg:hidden flex flex-col overflow-hidden"
            >
              <SidebarContent
                location={location}
                notificationCounts={notificationCounts}
                openMenus={openMenus}
                toggleMenu={toggleMenu}
                isActive={isActive}
                handleNav={handleNav}
                handleLogout={() => setShowLogoutModal(true)}
                sidebarContentRef={sidebarContentRef}
                handleScroll={handleScroll}
                isExpanded={true}
                isMobile
                onClose={() => setIsOpen(false)}
                isPinned={false}
                togglePin={() => {}}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`hidden lg:flex fixed left-0 top-0 h-screen bg-white text-[#071E3D] flex-col z-[70] border-r border-[#071E3D]/10 overflow-hidden transition-[width] duration-200 ease-linear ${
          isExpanded ? "w-80" : "w-24"
        }`}
      >
        <SidebarContent
          location={location}
          notificationCounts={notificationCounts}
          openMenus={openMenus}
          toggleMenu={toggleMenu}
          isActive={isActive}
          handleNav={handleNav}
          handleLogout={() => setShowLogoutModal(true)}
          sidebarContentRef={sidebarContentRef}
          handleScroll={handleScroll}
          isExpanded={isExpanded}
          isPinned={isPinned}
          togglePin={togglePin}
        />
      </aside>

      <div
        className={`hidden lg:block shrink-0 pointer-events-none transition-[width] duration-200 ease-linear ${
          isExpanded ? "w-80" : "w-24"
        }`}
      />

      {/* Logout Modal */}
      <AnimatePresence>
        {showLogoutModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-[#071E3D]/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-sm bg-white rounded-xl border border-[#071E3D]/10 shadow-xl p-8 text-center"
            >
              <div className="w-14 h-14 mx-auto mb-4 rounded-lg bg-red-50 text-red-500 flex items-center justify-center">
                <LogOut size={26} />
              </div>

              <h2 className="text-xl font-black text-[#071E3D] mb-2">
                Keluar dari Sistem?
              </h2>

              <p className="text-[#182D4A]/70 text-sm font-medium mb-7">
                Apakah Anda yakin ingin logout dari dashboard Admin?
              </p>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutModal(false)}
                  className="px-4 py-2.5 rounded-lg border border-[#071E3D]/10 bg-[#FAFAFA] text-[#071E3D] font-bold text-[12px] uppercase tracking-wider hover:bg-slate-100 transition-all"
                >
                  Batal
                </button>

                <button
                  type="button"
                  onClick={confirmLogout}
                  className="px-4 py-2.5 rounded-lg bg-red-600 text-white font-bold text-[12px] uppercase tracking-wider hover:bg-red-700 transition-all"
                >
                  Ya, Keluar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

const SidebarContent = ({
  location,
  notificationCounts,
  openMenus,
  toggleMenu,
  isActive,
  handleNav,
  handleLogout,
  sidebarContentRef,
  handleScroll,
  isExpanded,
  isMobile = false,
  onClose,
  isPinned,
  togglePin,
}) => {
  const parentActive = {
    standar:
      isActive("/admin/unit-kompetensi") ||
      isActive("/admin/skkni") ||
      isActive("/admin/skema") ||
      isActive("/admin/bank-soal") ||
      isActive("/admin/bank-soal-pg"),

    asesi:
      isActive("/admin/asesi") ||
      isActive("/admin/verifikasi-pendaftaran"),

    asesor: isActive("/admin/asesor"),
  };

  return (
    <>
      {/* HEADER LOGO */}
      <div className="h-[100px] border-b border-[#071E3D]/10 flex items-center shrink-0">
        <button
          type="button"
          onClick={togglePin}
          title={isPinned ? "Buka Kunci Sidebar" : "Kunci Sidebar"}
          className="w-24 h-full flex items-center justify-center shrink-0 cursor-pointer group"
        >
          <div
            className={`relative w-12 h-12 rounded-xl bg-[#071E3D] text-white flex items-center justify-center text-xl transition-all duration-300 ${
              isPinned
                ? "ring-2 ring-[#CC6B27]/40 scale-95"
                : "group-hover:scale-105"
            }`}
          >
            <FaUniversity />

            {isPinned && (
              <div className="absolute -top-1.5 -right-1.5 bg-[#CC6B27] rounded-full p-1 text-[8px]">
                <FaThumbtack />
              </div>
            )}
          </div>
        </button>

        <div
          className={`overflow-hidden whitespace-nowrap transition-opacity duration-150 ${
            isExpanded ? "opacity-100" : "opacity-0"
          }`}
        >
          <h1 className="text-xl font-black text-[#071E3D] uppercase truncate max-w-[190px] leading-tight">
            S.I.LSP
          </h1>

          <p className="text-[10px] font-black text-[#CC6B27] uppercase tracking-widest mt-0.5">
            Dashboard Admin
          </p>
        </div>

        {isMobile && (
          <button
            type="button"
            onClick={onClose}
            className="ml-auto mr-5 p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-400"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* NAVIGATION MENUS */}
      <nav
        ref={sidebarContentRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden py-4"
      >
        <div className="space-y-1">
          <NavItem
            icon={<FaHome />}
            label="Home / Dashboard"
            active={location.pathname === "/admin/dashboard"}
            onClick={() => handleNav("/admin/dashboard")}
            isExpanded={isExpanded}
          />

          <NavItem
            icon={<FaBullhorn />}
            label="Layanan Pengaduan"
            active={isActive("/admin/pengaduan")}
            onClick={() => handleNav("/admin/pengaduan")}
            isExpanded={isExpanded}
            badgeCount={notificationCounts.pengaduan}
          />

          <NavItem
            icon={<FaGavel />}
            label="Layanan Banding"
            active={isActive("/admin/banding")}
            onClick={() => handleNav("/admin/banding")}
            isExpanded={isExpanded}
            badgeCount={notificationCounts.banding}
          />

          <NavItem
            icon={<FaStar />}
            label="Layanan Feedback"
            active={isActive("/admin/feedback")}
            onClick={() => handleNav("/admin/feedback")}
            isExpanded={isExpanded}
            badgeCount={notificationCounts.feedback}
          />

          <NavItem
            icon={<FaChartBar />}
            label="Laporan Sertifikasi"
            active={isActive("/admin/laporan-sertifikasi")}
            onClick={() => handleNav("/admin/laporan-sertifikasi")}
            isExpanded={isExpanded}
          />

          <NavItem
            icon={<FaBook />}
            label="Dokumen Mutu"
            active={isActive("/admin/dokumen-mutu")}
            onClick={() => handleNav("/admin/dokumen-mutu")}
            isExpanded={isExpanded}
          />

          <DropdownItem
            icon={<FaAward />}
            label="Standar Kompetensi"
            active={parentActive.standar}
            open={openMenus.standar}
            onClick={() => toggleMenu("standar")}
            isExpanded={isExpanded}
          />

          {openMenus.standar && isExpanded && (
            <SubMenu>
              <SubItem
                label="Data SKKNI"
                active={isActive("/admin/skkni")}
                onClick={() => handleNav("/admin/skkni")}
              />

              <SubItem
                label="Skema Sertifikasi"
                active={isActive("/admin/skema")}
                onClick={() => handleNav("/admin/skema")}
              />

              <SubItem
                label="Unit Kompetensi"
                active={isActive("/admin/unit-kompetensi")}
                onClick={() => handleNav("/admin/unit-kompetensi")}
              />
            </SubMenu>
          )}

          <NavItem
            icon={<FaCalendarAlt />}
            label="Jadwal Uji Kompetensi"
            active={isActive("/admin/jadwal/uji-kompetensi")}
            onClick={() => handleNav("/admin/jadwal/uji-kompetensi")}
            isExpanded={isExpanded}
          />

          <NavItem
            icon={<FaBuilding />}
            label="Tempat Uji Kompetensi"
            active={isActive("/admin/tuk")}
            onClick={() => handleNav("/admin/tuk")}
            isExpanded={isExpanded}
          />

          <DropdownItem
            icon={<FaUserGraduate />}
            label="Data Asesi"
            active={parentActive.asesi}
            open={openMenus.asesi}
            onClick={() => toggleMenu("asesi")}
            isExpanded={isExpanded}
            badgeCount={notificationCounts.pendaftaran}
          />

          {openMenus.asesi && isExpanded && (
            <SubMenu>
              <SubItem
                label="Tambah Asesi"
                active={isActive("/admin/asesi/tambah")}
                onClick={() => handleNav("/admin/asesi/tambah")}
              />

              <SubItem
                label="Pendaftar Baru"
                active={isActive("/admin/verifikasi-pendaftaran")}
                onClick={() => handleNav("/admin/verifikasi-pendaftaran")}
                badgeCount={notificationCounts.pendaftaran}
              />

              <SubItem
                label="Terjadwal"
                active={isActive("/admin/asesi/terjadwal")}
                onClick={() => handleNav("/admin/asesi/terjadwal")}
              />

              <SubItem
                label="Kompeten"
                active={isActive("/admin/asesi/kompeten")}
                onClick={() => handleNav("/admin/asesi/kompeten")}
              />

              <SubItem
                label="Belum Kompeten"
                active={isActive("/admin/asesi/belum-kompeten")}
                onClick={() => handleNav("/admin/asesi/belum-kompeten")}
              />
            </SubMenu>
          )}

          <DropdownItem
            icon={<FaUserTie />}
            label="Data Asesor"
            active={parentActive.asesor}
            open={openMenus.asesor}
            onClick={() => toggleMenu("asesor")}
            isExpanded={isExpanded}
          />

          {openMenus.asesor && isExpanded && (
            <SubMenu>
              <SubItem
                label="Daftar Asesor"
                active={location.pathname === "/admin/asesor"}
                onClick={() => handleNav("/admin/asesor")}
              />

              <SubItem
                label="Statistik Wilayah"
                active={isActive("/admin/asesor/statistik")}
                onClick={() => handleNav("/admin/asesor/statistik")}
              />
            </SubMenu>
          )}

          <NavItem
            icon={<FaCommentDots />}
            label="Notifikasi"
            active={isActive("/admin/notifikasi")}
            onClick={() => handleNav("/admin/notifikasi")}
            isExpanded={isExpanded}
          />

          <NavItem
            icon={<FaMoneyBillWave />}
            label="Validasi Pembayaran"
            active={isActive("/admin/pembayaran")}
            onClick={() => handleNav("/admin/pembayaran")}
            isExpanded={isExpanded}
            badgeCount={notificationCounts.pembayaran}
          />

          <NavItem
            icon={<FaEye />}
            label="Surveillance"
            active={isActive("/admin/surveillance")}
            onClick={() => handleNav("/admin/surveillance")}
            isExpanded={isExpanded}
          />
        </div>
      </nav>

      {/* FOOTER LOGOUT */}
      <div className="h-24 border-t border-[#071E3D]/10 bg-[#FAFAFA] shrink-0 flex items-center">
        <div className="w-24 h-full flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            title={!isExpanded ? "Keluar" : ""}
            className="w-12 h-12 rounded-xl bg-white border border-red-100 text-red-500 hover:bg-red-500 hover:text-white hover:border-red-500 shadow-sm flex items-center justify-center transition-colors duration-150"
          >
            <FaSignOutAlt className="text-[18px]" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className={`h-12 flex-1 mr-5 rounded-lg flex items-center text-red-500 hover:text-red-600 transition-opacity duration-150 ${
            isExpanded ? "opacity-100" : "opacity-0"
          }`}
        >
          <span className="text-[13px] font-bold whitespace-nowrap">
            Keluar dari Sistem
          </span>
        </button>
      </div>
    </>
  );
};

/* --- SUB COMPONENTS --- */

function NavItem({
  icon,
  label,
  active,
  onClick,
  isExpanded,
  badgeCount = 0,
}) {
  const hasBadge = Number(badgeCount) > 0;
  const badgeLabel = Number(badgeCount) > 99 ? "99+" : badgeCount;

  return (
    <button
      type="button"
      onClick={onClick}
      title={
        !isExpanded
          ? `${label}${hasBadge ? ` (${badgeCount} perlu diperiksa)` : ""}`
          : ""
      }
      className="group w-full min-h-14 flex items-center"
    >
      <div className="w-24 h-14 flex items-center justify-center shrink-0">
        <div
          className={`relative w-12 h-12 rounded-xl flex items-center justify-center transition-colors duration-150 text-[18px] ${
            active
              ? "bg-[#CC6B27]/10 border border-[#CC6B27]/20 text-[#CC6B27]"
              : "text-[#182D4A]/60 group-hover:bg-[#CC6B27]/5 group-hover:text-[#CC6B27]"
          }`}
        >
          {icon}

          {hasBadge && !isExpanded && (
            <span className="absolute -right-2 -top-2 flex h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[9px] font-black leading-none text-white shadow-sm">
              {badgeLabel}
            </span>
          )}
        </div>
      </div>

      <div
        className={`min-h-14 flex-1 pr-5 flex items-center justify-between gap-3 overflow-hidden transition-opacity duration-150 ${
          isExpanded ? "opacity-100" : "opacity-0"
        }`}
      >
        <span
          className={`text-[13px] text-left leading-snug ${
            active ? "font-bold text-[#CC6B27]" : "font-semibold text-[#182D4A]"
          }`}
        >
          {label}
        </span>

        {hasBadge && isExpanded && (
          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-black leading-none text-white shadow-sm">
            {badgeLabel}
          </span>
        )}
      </div>
    </button>
  );
}

function DropdownItem({
  icon,
  label,
  active,
  open,
  onClick,
  isExpanded,
  badgeCount = 0,
}) {
  const hasBadge = Number(badgeCount) > 0;
  const badgeLabel = Number(badgeCount) > 99 ? "99+" : badgeCount;

  return (
    <button
      type="button"
      onClick={onClick}
      title={!isExpanded ? label : ""}
      className="group w-full min-h-14 flex items-center"
    >
      <div className="w-24 h-14 flex items-center justify-center shrink-0">
        <div
          className={`relative w-12 h-12 rounded-xl flex items-center justify-center transition-colors duration-150 text-[18px] ${
            active
              ? "bg-[#CC6B27]/10 border border-[#CC6B27]/20 text-[#CC6B27]"
              : "text-[#182D4A]/60 group-hover:bg-[#CC6B27]/5 group-hover:text-[#CC6B27]"
          }`}
        >
          {icon}

          {hasBadge && !isExpanded && (
            <span className="absolute -right-2 -top-2 flex h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[9px] font-black leading-none text-white shadow-sm">
              {badgeLabel}
            </span>
          )}
        </div>
      </div>

      <div
        className={`min-h-14 flex-1 pr-5 flex items-center justify-between gap-3 overflow-hidden transition-opacity duration-150 ${
          isExpanded ? "opacity-100" : "opacity-0"
        }`}
      >
        <span
          className={`text-[13px] text-left leading-snug ${
            active ? "font-bold text-[#CC6B27]" : "font-semibold text-[#182D4A]"
          }`}
        >
          {label}
        </span>

        {open ? (
          <FaChevronDown
            className={`text-[10px] shrink-0 ${
              active ? "text-[#CC6B27]" : "text-[#182D4A]/40"
            }`}
          />
        ) : (
          <FaChevronRight
            className={`text-[10px] shrink-0 ${
              active ? "text-[#CC6B27]" : "text-[#182D4A]/40 group-hover:text-[#CC6B27]"
            }`}
          />
        )}
      </div>
    </button>
  );
}

function SubMenu({ children }) {
  return <div className="ml-24 mr-5 mb-2 space-y-1">{children}</div>;
}

function SubItem({
  label,
  active,
  onClick,
  badgeCount = 0,
}) {
  const hasBadge = Number(badgeCount) > 0;
  const badgeLabel = Number(badgeCount) > 99 ? "99+" : badgeCount;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group w-full min-h-10 rounded-lg flex items-center gap-3 px-4 text-left transition-all duration-150 ${
        active
          ? "bg-[#CC6B27]/10 border border-[#CC6B27]/20 text-[#CC6B27]"
          : "bg-[#FAFAFA] border border-transparent text-[#182D4A]/70 hover:bg-white hover:border-[#CC6B27]/20 hover:text-[#CC6B27]"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          active ? "bg-[#CC6B27]" : "bg-[#182D4A]/30 group-hover:bg-[#CC6B27]"
        }`}
      />

      <span
        className={`text-[12px] leading-snug ${
          active ? "font-bold" : "font-semibold"
        }`}
      >
        {label}
      </span>

      {hasBadge && (
        <span className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-black leading-none text-white shadow-sm">
          {badgeLabel}
        </span>
      )}
    </button>
  );
}

export default Sidebar;
