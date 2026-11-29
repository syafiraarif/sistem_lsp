import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Search,
  Loader2,
  AlertCircle,
  X,
} from "lucide-react";
import TukCard from "../../components/tuk/TukCard";

const API_URL = "http://localhost:3000/api/public";

export default function TukExplore() {
  const [tukList, setTukList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);

    let isMounted = true;

    const fetchAllTuk = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await axios.get(`${API_URL}/tuk`);

        const result = Array.isArray(response.data)
          ? response.data
          : response.data?.data || [];

        if (isMounted) {
          setTukList(result);
        }
      } catch (err) {
        console.error("Gagal mengambil direktori TUK:", err);

        if (isMounted) {
          setError("Koneksi ke server terputus. Silakan coba kembali.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAllTuk();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredTuk = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    if (!keyword) return tukList;

    return tukList.filter((item) => {
      const searchable = [
        item.nama_tuk,
        item.kode_tuk,
        item.jenis_tuk,
        item.institusi_induk,
        item.nama_penanggung_jawab,
        item.alamat,
        item.kelurahan,
        item.kecamatan,
        item.kota,
        item.provinsi,
        item.kode_pos,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(keyword);
    });
  }, [tukList, searchTerm]);

  return (
    <main className="min-h-screen bg-slate-50/70 pb-24 pt-10">
      <div className="pointer-events-none absolute left-0 top-0 -z-10 h-[380px] w-full bg-gradient-to-b from-white to-transparent" />

      <div className="mx-auto max-w-7xl px-6">
        {/* Header Editorial Langsung di Paling Atas (Sama seperti AssessorExplore) */}
        <div className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="flex-1">
            <h1 className="mt-1.5 text-3xl font-black tracking-tight text-[#071E3D] md:text-4xl">
              Tempat Uji Kompetensi
            </h1>
            <p className="mt-2 text-sm font-medium leading-relaxed text-slate-500">
              Kenali lokasi Tempat Uji Kompetensi yang terdaftar untuk mendukung
              pelaksanaan sertifikasi kompetensi.
            </p>
          </div>

          <div className="w-full shrink-0 lg:w-[340px]">
            <label
              htmlFor="search-tuk"
              className="mb-2 block text-[10px] font-bold uppercase tracking-widest text-[#182D4A]/55"
            >
              Cari TUK
            </label>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />

              <input
                id="search-tuk"
                type="text"
                placeholder="Nama, jenis, atau lokasi TUK..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-10 text-sm font-semibold text-[#071E3D] shadow-2xs outline-none transition-colors placeholder:font-medium placeholder:text-slate-400 focus:border-[#CC6B27]"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />

              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#CC6B27]"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Counter Ringkas */}
        {!loading && !error && (
          <div className="mb-6">
            <p className="text-sm font-medium text-slate-600">
              <span className="font-black text-[#071E3D]">
                {filteredTuk.length}
              </span>{" "}
              tempat uji kompetensi terdaftar
            </p>
          </div>
        )}

        {/* Konten Utama */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <Loader2
              className="mb-4 animate-spin text-[#CC6B27]"
              size={38}
            />

            <p className="text-[11px] font-bold uppercase tracking-[0.17em] text-slate-400">
              Memuat Direktori TUK
            </p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-100 bg-white px-6 py-16 text-center shadow-sm">
            <AlertCircle
              className="mx-auto mb-4 text-red-400"
              size={42}
            />

            <p className="text-sm font-bold text-[#071E3D]">{error}</p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-[#071E3D] px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#CC6B27]"
            >
              Muat Ulang
            </button>
          </div>
        ) : filteredTuk.length > 0 ? (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.06 },
              },
            }}
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            <AnimatePresence mode="popLayout">
              {filteredTuk.map((tuk) => (
                <motion.div
                  key={tuk.id_tuk}
                  layout
                  variants={{
                    hidden: { opacity: 0, y: 14 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="h-full"
                >
                  <TukCard tuk={tuk} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-20 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#CC6B27]/10 text-[#CC6B27]">
              <Search size={23} />
            </div>

            <h2 className="text-base font-bold text-[#071E3D]">
              TUK tidak ditemukan
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Tidak ada TUK yang sesuai dengan kata kunci pencarian.
            </p>

            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="mt-5 rounded-xl bg-[#071E3D] px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#CC6B27]"
              >
                Hapus Pencarian
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}