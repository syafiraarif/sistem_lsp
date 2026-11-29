import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import api from "../../services/api";
import { getProvinsi, getKota, getKecamatan, getKelurahan } from "../../services/wilayah.service";
import { 
  Search, Plus, Eye, Edit2, Trash2, X, Save, Upload, FileSpreadsheet,
  MapPin, User, Building2, Loader2, FileText, Home, Mail, Key, CheckCircle,
  Filter, Download, FileSearch, ChevronLeft, ChevronRight
} from 'lucide-react';

const TempatUji = () => {
  const tableTopRef = useRef(null);

  // --- STATE UTAMA ---
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // STATE FILTER & SEARCH
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState(''); 
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedImportFile, setSelectedImportFile] = useState(null); 
  const [isDetailMode, setIsDetailMode] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  
  // State Input File & Preview (Surat Keputusan / Penugasan)
  const [selectedSurat, setSelectedSurat] = useState(null);
  const [previewSuratUrl, setPreviewSuratUrl] = useState(null);

  // Pagination
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });
  const [isServerPaginated, setIsServerPaginated] = useState(false);

  // --- STATE WILAYAH ---
  const [provinsiList, setProvinsiList] = useState([]);
  const [kotaList, setKotaList] = useState([]);
  const [kecamatanList, setKecamatanList] = useState([]);
  const [kelurahanList, setKelurahanList] = useState([]);

  // --- FORM DATA ---
  const initialFormState = {
    email: '',
    telepon: '',
    kode_tuk: '',
    nama_tuk: '',
    nama_penanggung_jawab: '',
    jenis_tuk: 'sewaktu',
    institusi_induk: '',
    alamat: '',
    provinsi: '',
    kota: '',
    kecamatan: '',
    kelurahan: '',
    kode_pos: '',
    no_lisensi: '',
    masa_berlaku_lisensi: '',
    surat_keputusan: '',
    status: 'aktif'
  };
  const [formData, setFormData] = useState(initialFormState);

  const scrollToTableTop = () => {
    tableTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // --- Helper File URL & Preview ---
  const buildFileUrl = (path) => {
    if (!path) return null;
    if (path.startsWith('blob:') || path.startsWith('http')) return path;
    const cleanPath = path.replace(/^(\/?uploads\/|\/)/, '');
    if (!cleanPath.includes('/')) {
       return `http://localhost:3000/uploads/tuk/dokumen/${cleanPath}`;
    }
    return `http://localhost:3000/uploads/${cleanPath}`;
  };

  const isPdfFile = (filename) => {
    const checkName = selectedSurat ? selectedSurat.name : filename;
    return checkName && /\.(pdf)$/i.test(checkName);
  };

  const isImageFile = (filename) => {
    const checkName = selectedSurat ? selectedSurat.name : filename;
    return checkName && /\.(jpg|jpeg|png|gif|webp)$/i.test(checkName);
  };

  const isPreviewable = (filename) => isPdfFile(filename) || isImageFile(filename);

  // --- LOAD DATA ---
  useEffect(() => {
    fetchData();
  }, [pagination.page, pagination.limit, searchTerm, filterStatus]);

  useEffect(() => {
    fetchProvinsiInit();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/tuk', {
        params: {
          page: pagination.page,
          limit: pagination.limit,
          search: searchTerm,
          status: filterStatus 
        }
      });
      const result = response.data.data || response.data;
      if (Array.isArray(result)) {
        setIsServerPaginated(false);
        setData(result);
        setPagination(prev => ({ ...prev, total: result.length }));
      } else if (result && Array.isArray(result.rows)) {
        setIsServerPaginated(true);
        setData(result.rows);
        setPagination(prev => ({ ...prev, total: Number(result.count ?? result.rows.length) }));
      }
    } catch (error) {
      console.error("Error fetching TUK:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProvinsiInit = async () => {
    try {
      const res = await getProvinsi();
      setProvinsiList(Array.isArray(res) ? res : (res?.data || []));
    } catch (err) { console.error("Gagal load provinsi", err); }
  };

  // --- PAGINATION & FILTER LOGIC ---
  const filteredClientData = isServerPaginated
    ? data
    : data.filter((item) => {
        const search = searchTerm.toLowerCase();
        const matchSearch =
          (item.nama_tuk && item.nama_tuk.toLowerCase().includes(search)) ||
          (item.kode_tuk && item.kode_tuk.toLowerCase().includes(search));
        const matchStatus = filterStatus ? item.status === filterStatus : true;
        return matchSearch && matchStatus;
      });

  const totalItems = isServerPaginated ? pagination.total : filteredClientData.length;
  const totalPages = Math.ceil(totalItems / pagination.limit) || 1;
  const paginatedData = isServerPaginated
    ? data
    : filteredClientData.slice(
        (pagination.page - 1) * pagination.limit,
        pagination.page * pagination.limit
      );

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPagination((prev) => ({ ...prev, page: newPage }));
    scrollToTableTop();
  };

  const handleLimitChange = (newLimit) => {
    setPagination((prev) => ({ ...prev, page: 1, limit: Number(newLimit) }));
    scrollToTableTop();
  };

  // --- HANDLER WILAYAH ---
  const handleProvinsiChange = async (e) => {
    const id = e.target.value;
    const name = id ? provinsiList.find(p => String(p.id) === String(id))?.name : '';
    setFormData(prev => ({ ...prev, provinsi: name || '', kota: '', kecamatan: '', kelurahan: '' }));
    setKotaList([]); setKecamatanList([]); setKelurahanList([]);
    if (id) {
      try {
        const res = await getKota(id);
        setKotaList(Array.isArray(res) ? res : (res?.data || []));
      } catch(err) { console.error(err) }
    }
  };

  const handleKotaChange = async (e) => {
    const id = e.target.value;
    const name = id ? kotaList.find(k => String(k.id) === String(id))?.name : '';
    setFormData(prev => ({ ...prev, kota: name || '', kecamatan: '', kelurahan: '' }));
    setKecamatanList([]); setKelurahanList([]);
    if (id) {
      try {
        const res = await getKecamatan(id);
        setKecamatanList(Array.isArray(res) ? res : (res?.data || []));
      } catch(err) { console.error(err) }
    }
  };

  const handleKecamatanChange = async (e) => {
    const id = e.target.value;
    const name = id ? kecamatanList.find(k => String(k.id) === String(id))?.name : '';
    setFormData(prev => ({ ...prev, kecamatan: name || '', kelurahan: '' }));
    setKelurahanList([]);
    if (id) {
      try {
        const res = await getKelurahan(id);
        setKelurahanList(Array.isArray(res) ? res : (res?.data || []));
      } catch(err) { console.error(err) }
    }
  };

  const handleKelurahanChange = (e) => {
    const id = e.target.value;
    const name = id ? kelurahanList.find(k => String(k.id) === String(id))?.name : '';
    setFormData(prev => ({ ...prev, kelurahan: name || '' }));
  };

  const selectedProvinsiId = provinsiList.find(p => p.name === formData.provinsi)?.id || "";
  const selectedKotaId = kotaList.find(k => k.name === formData.kota)?.id || "";
  const selectedKecamatanId = kecamatanList.find(k => k.name === formData.kecamatan)?.id || "";
  const selectedKelurahanId = kelurahanList.find(k => k.name === formData.kelurahan)?.id || "";

  // --- FORM HANDLERS ---
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSuratChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedSurat(file);
      setPreviewSuratUrl(URL.createObjectURL(file));
    } else {
      setSelectedSurat(null);
      setPreviewSuratUrl(null);
    }
  };

  const resetForm = () => {
    setFormData(initialFormState);
    setSelectedSurat(null);
    setPreviewSuratUrl(null);
    setKotaList([]); setKecamatanList([]); setKelurahanList([]);
    setIsEditMode(false); setIsDetailMode(false); setCurrentId(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const fetchDetail = async (id) => {
    try {
      const res = await api.get(`/admin/tuk/${id}`);
      const item = res.data.data || res.data;
      const toDateInput = (dateStr) => dateStr ? new Date(dateStr).toISOString().split('T')[0] : '';
      setFormData({
        email: item.email || '',
        telepon: item.telepon || '',
        kode_tuk: item.kode_tuk || '',
        nama_tuk: item.nama_tuk || '',
        nama_penanggung_jawab: item.nama_penanggung_jawab || '',
        jenis_tuk: item.jenis_tuk || 'sewaktu',
        institusi_induk: item.institusi_induk || '',
        alamat: item.alamat || '',
        provinsi: item.provinsi || '',
        kota: item.kota || '',
        kecamatan: item.kecamatan || '',
        kelurahan: item.kelurahan || '',
        kode_pos: item.kode_pos || '',
        no_lisensi: item.no_lisensi || '',
        masa_berlaku_lisensi: toDateInput(item.masa_berlaku_lisensi),
        surat_keputusan: item.surat_keputusan || '',
        status: item.status || 'aktif'
      });
      if (item.surat_keputusan) setPreviewSuratUrl(buildFileUrl(item.surat_keputusan));
      return item;
    } catch (error) {
      Swal.fire({title: 'Error', text: 'Gagal mengambil detail TUK', icon: 'error', confirmButtonColor: '#CC6B27'});
      return null;
    }
  };

  const fetchDependentRegions = async (item) => {
    if (!item.provinsi) return;
    const provMatch = provinsiList.find(p => p.name === item.provinsi);
    if (!provMatch) return;
    try {
        const kotaRes = await getKota(provMatch.id);
        const kList = Array.isArray(kotaRes) ? kotaRes : (kotaRes?.data || []);
        setKotaList(kList);
        if (item.kota) {
            const kotaMatch = kList.find(k => k.name === item.kota);
            if (kotaMatch) {
                const kecRes = await getKecamatan(kotaMatch.id);
                const kecList = Array.isArray(kecRes) ? kecRes : (kecRes?.data || []);
                setKecamatanList(kecList);
                if (item.kecamatan) {
                    const kecMatch = kecList.find(k => k.name === item.kecamatan);
                    if (kecMatch) {
                        const kelRes = await getKelurahan(kecMatch.id);
                        const kelList = Array.isArray(kelRes) ? kelRes : (kelRes?.data || []);
                        setKelurahanList(kelList);
                    }
                }
            }
        }
    } catch (e) {
        console.error("Gagal meload child wilayah", e);
    }
  };

  const openEditModal = async (id) => {
    resetForm();
    const item = await fetchDetail(id);
    if (item) {
      setCurrentId(id);
      setIsEditMode(true);
      setShowModal(true);
      await fetchDependentRegions(item);
    }
  };

  const openDetailModal = async (id) => {
    resetForm();
    const item = await fetchDetail(id);
    if (item) {
      setIsDetailMode(true);
      setShowModal(true);
    }
  };

  // --- ACTIONS ---
  const handleSendEmail = async (tukId, hasAccount) => {
    if (!tukId || hasAccount) return; 
    const confirm = await Swal.fire({
      title: 'Buat & Kirim Akun?',
      text: "Akun penanggung jawab untuk TUK ini belum ada. Sistem akan membuatkan akun dan mengirimkannya via email. Lanjutkan?",
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#CC6B27',
      cancelButtonColor: '#182D4A',
      confirmButtonText: 'Ya, Lanjutkan',
      cancelButtonText: 'Batal'
    });

    if (confirm.isConfirmed) {
      Swal.fire({
        title: 'Memproses...', text: 'Sedang membuat akun dan mengirim email...', allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });
      try {
        const resGenerate = await api.post(`/admin/tuk/${tukId}/generate-account`);
        const targetUserId = resGenerate.data.data.id_user; 
        await api.post(`/admin/send-email/${targetUserId}`);
        Swal.fire({title: 'Sukses', text: 'Akun berhasil dibuat & email informasi login telah dikirim.', icon: 'success', confirmButtonColor: '#CC6B27'});
        fetchData(); 
      } catch (error) {
        Swal.fire({title: 'Gagal', text: error.response?.data?.message || 'Gagal memproses akun/email', icon: 'error', confirmButtonColor: '#CC6B27'});
      }
    }
  };

  const handleResetPassword = async (id_user) => {
    if (!id_user) return Swal.fire({title: 'Peringatan', text: 'ID User (Penanggung Jawab) tidak ditemukan untuk TUK ini.', icon: 'warning', confirmButtonColor: '#CC6B27'});
    
    const confirm = await Swal.fire({
      title: 'Reset Password?', text: "Password akan direset dan dikirimkan ke email TUK. Lanjutkan?", icon: 'warning',
      showCancelButton: true, confirmButtonColor: '#EF4444', cancelButtonColor: '#182D4A',
      confirmButtonText: 'Ya, Reset', cancelButtonText: 'Batal'
    });

    if (confirm.isConfirmed) {
      try {
        await api.put(`/admin/tuk/${id_user}/reset-password`);
        Swal.fire({title: 'Sukses', text: 'Password berhasil direset dan dikirim ke email.', icon: 'success', confirmButtonColor: '#CC6B27'});
      } catch (error) {
        Swal.fire({title: 'Gagal', text: error.response?.data?.message || 'Gagal mereset password', icon: 'error', confirmButtonColor: '#CC6B27'});
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.kode_tuk || !formData.nama_tuk) return Swal.fire({title: 'Peringatan', text: 'Kode TUK dan Nama TUK wajib diisi!', icon: 'warning', confirmButtonColor: '#CC6B27'});

    const dataPayload = new FormData();
    Object.keys(formData).forEach((key) => {
      if (key !== 'surat_keputusan' && formData[key] !== null && formData[key] !== undefined && formData[key] !== "") {
        dataPayload.append(key, formData[key]);
      }
    });

    if (!formData.masa_berlaku_lisensi) dataPayload.delete("masa_berlaku_lisensi");
    if (selectedSurat) dataPayload.append("surat_keputusan", selectedSurat);

    try {
      if (isEditMode) {
        await api.put(`/admin/tuk/${currentId}`, dataPayload, { headers: { "Content-Type": "multipart/form-data" } });
        Swal.fire({title: 'Sukses', text: 'Data TUK berhasil diperbarui', icon: 'success', confirmButtonColor: '#CC6B27'});
      } else {
        await api.post('/admin/tuk', dataPayload, { headers: { "Content-Type": "multipart/form-data" } });
        Swal.fire({title: 'Sukses', text: 'TUK baru berhasil dibuat.', icon: 'success', confirmButtonColor: '#CC6B27'});
      }
      setShowModal(false);
      fetchData();
    } catch (error) {
      Swal.fire({title: 'Gagal', text: error.response?.data?.message || 'Gagal menyimpan data', icon: 'error', confirmButtonColor: '#CC6B27'});
    }
  };

  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      title: 'Hapus TUK?', text: "Data akan dihapus permanen!", icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#EF4444', cancelButtonColor: '#182D4A', confirmButtonText: 'Ya, Hapus', cancelButtonText: 'Batal'
    });

    if (confirm.isConfirmed) {
      try {
        await api.delete(`/admin/tuk/${id}`);
        Swal.fire({title: 'Terhapus', text: 'Data TUK telah dihapus', icon: 'success', confirmButtonColor: '#CC6B27'});
        fetchData();
      } catch (error) {
        Swal.fire({title: 'Gagal', text: 'Gagal menghapus data', icon: 'error', confirmButtonColor: '#CC6B27'});
      }
    }
  };

  // --- DOWNLOAD TEMPLATE EXCEL ---
  const handleDownloadTemplate = async () => {
    try {
      const response = await api.get('/admin/download-template-tuk', { responseType: 'blob' });
      const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Template_Import_TUK.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      Swal.fire({ title: 'Berhasil', text: 'Template Excel TUK berhasil diunduh', icon: 'success', confirmButtonColor: '#CC6B27' });
    } catch (error) {
      Swal.fire({ title: 'Error', text: 'Gagal mengunduh template dari server', icon: 'error', confirmButtonColor: '#CC6B27' });
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!selectedImportFile) return Swal.fire({title: 'Peringatan', text: 'Pilih file excel terlebih dahulu', icon: 'warning', confirmButtonColor: '#CC6B27'});

    const form = new FormData();
    form.append('file', selectedImportFile);

    Swal.fire({
      title: 'Memproses Import...', text: 'Sistem sedang membaca file, membuat akun, dan mengirimkan email. Harap jangan tutup halaman ini.',
      allowOutsideClick: false, didOpen: () => Swal.showLoading()
    });

    try {
      const response = await api.post('/admin/import-tuk', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      Swal.fire({title: 'Import Selesai', text: response.data.message || 'Data berhasil diimport dan email telah dikirim!', icon: 'success', confirmButtonColor: '#CC6B27'});
      setShowImportModal(false);
      setSelectedImportFile(null); 
      fetchData();
    } catch (err) {
      Swal.fire({title: 'Gagal Import', text: err.response?.data?.message || 'Gagal membaca atau memproses file Excel', icon: 'error', confirmButtonColor: '#CC6B27'});
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] p-6 md:p-8 flex flex-col gap-6">
      {/* CARD TABEL */}
      <div
        ref={tableTopRef}
        className="scroll-mt-24 bg-white border border-[#071E3D]/10 rounded-xl shadow-sm p-6 flex flex-col gap-4"
      >
        {/* Header Card & Tombol Aksi Berdampingan di Kanan */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-2">
          <h4 className="m-0 flex items-center gap-2 text-[16px] font-bold text-[#071E3D]">
            <Building2 size={18} className="text-[#CC6B27]" />
            Daftar Tempat Uji Kompetensi
          </h4>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg border border-[#CC6B27]/50 bg-white px-4 py-2.5 text-[13px] font-bold text-[#CC6B27] shadow-sm transition-all hover:border-[#CC6B27] hover:bg-[#CC6B27]/10"
            >
              <Download size={16} />
              Template Excel
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedImportFile(null);
                setShowImportModal(true);
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg border border-[#071E3D]/20 bg-white px-4 py-2.5 text-[13px] font-bold text-[#182D4A] shadow-sm transition-all hover:bg-[#E2E8F0]"
            >
              <FileSpreadsheet size={16} />
              Import Data TUK (Excel)
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg bg-[#CC6B27] px-4 py-2.5 text-[13px] font-bold text-white shadow-sm transition-all hover:bg-[#a8561f]"
            >
              <Plus size={16} />
              Tambah TUK
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px] mb-2">
          <div className="relative w-full group">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#182D4A]/50 transition-colors group-focus-within:text-[#CC6B27]" />
            <input
              type="text"
              placeholder="Cari Kode atau Nama TUK..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPagination(prev => ({ ...prev, page: 1 }));
                scrollToTableTop();
              }}
              className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] focus:bg-white py-2.5 pl-10 pr-4 text-[13px] text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:ring-2 focus:ring-[#CC6B27]/10"
            />
          </div>

          <div className="relative w-full group">
            <Filter size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#182D4A]/50 transition-colors group-focus-within:text-[#CC6B27]" />
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPagination(prev => ({ ...prev, page: 1 }));
                scrollToTableTop();
              }}
              className="w-full rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] focus:bg-white py-2.5 pl-10 pr-4 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:ring-2 focus:ring-[#CC6B27]/10 appearance-none cursor-pointer"
            >
              <option value="">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-[#071E3D]/10 custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-max bg-white">
            <thead className="bg-[#071E3D] text-[#FAFAFA] font-semibold text-[12px] uppercase tracking-wider border-b-4 border-[#CC6B27]">
              <tr>
                <th className="py-3.5 px-4 text-center w-12">No</th>
                <th className="py-3.5 px-4">Kode TUK</th>
                <th className="py-3.5 px-4">Nama TUK</th>
                <th className="py-3.5 px-4">Penanggung Jawab</th>
                <th className="py-3.5 px-4 text-center">Jenis</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center w-48">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#071E3D]/5">
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-16">
                    <Loader2 className="animate-spin text-[#CC6B27] mx-auto mb-3" size={36}/>
                    <p className="text-[#182D4A] font-medium text-[14px]">Memuat data TUK...</p>
                  </td>
                </tr>
              ) : paginatedData.length > 0 ? (
                paginatedData.map((item, idx) => (
                  <tr key={item.id_tuk || idx} className="hover:bg-[#CC6B27]/5 transition-colors">
                    <td className="py-4 px-4 text-center font-bold text-[#071E3D] text-[13.5px]">{(pagination.page - 1) * pagination.limit + idx + 1}</td>
                    <td className="py-4 px-4">
                        <span className="px-2.5 py-1 bg-[#FAFAFA] border border-[#071E3D]/10 rounded-md font-mono font-bold text-[13px] text-[#CC6B27]">{item.kode_tuk}</span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="font-bold text-[#071E3D] text-[13.5px] max-w-sm truncate">{item.nama_tuk}</div>
                      <div className="text-[12px] text-[#182D4A]/70 font-medium flex items-center gap-1 mt-0.5">
                        <MapPin size={12}/> {item.kota || '-'}, {item.provinsi || '-'}
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="font-medium text-[#182D4A] text-[13px]">{item.nama_penanggung_jawab || '-'}</div>
                    </td>
                    <td className="py-4 px-4 text-center">
                        <span className="text-[11px] font-bold text-[#182D4A] uppercase tracking-wider bg-slate-100 px-3 py-1 rounded-full border border-slate-200">{item.jenis_tuk?.replace('_', ' ')}</span>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border capitalize tracking-wider ${
                        item.status === 'aktif' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <div className="flex justify-center gap-2">
                        <button 
                          onClick={() => handleSendEmail(item.id_tuk, !!item.penanggungJawab)} 
                          disabled={!!item.penanggungJawab}
                          className={`rounded-lg p-1.5 transition-colors ${
                            item.penanggungJawab 
                              ? "bg-[#182D4A]/5 text-[#182D4A]/30 cursor-not-allowed" 
                              : "bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white border-blue-100"
                          }`} 
                          title={item.penanggungJawab ? "Akun sudah dibuat" : "Buat Akun & Kirim Email"}
                        >
                          <Mail size={16}/>
                        </button>
                        <button 
                          onClick={() => handleResetPassword(item.penanggungJawab?.id_user)} 
                          className="rounded-lg bg-teal-50 p-1.5 text-teal-600 transition-colors hover:bg-teal-600 hover:text-white" 
                          title="Reset Password"
                        >
                          <Key size={16}/>
                        </button>
                        <button
                          type="button"
                          className="rounded-lg bg-[#182D4A]/10 p-1.5 text-[#182D4A] transition-colors hover:bg-[#182D4A] hover:text-white"
                          title="Detail"
                          onClick={() => openDetailModal(item.id_tuk)}
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          className="rounded-lg bg-[#CC6B27]/10 p-1.5 text-[#CC6B27] transition-colors hover:bg-[#CC6B27] hover:text-white"
                          title="Edit"
                          onClick={() => openEditModal(item.id_tuk)}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          className="rounded-lg border border-red-100 bg-red-50 p-1.5 text-red-600 transition-colors hover:bg-red-600 hover:text-white"
                          title="Hapus"
                          onClick={() => handleDelete(item.id_tuk)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                    <td colSpan="7" className="text-center py-16">
                      <Building2 size={48} className="text-[#071E3D]/20 mx-auto mb-3" />
                      <p className="text-[#182D4A] font-medium text-[14px]">Data TUK tidak ditemukan.</p>
                    </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Feedback Style */}
        {totalItems > 0 && (
          <div className="flex flex-col items-center justify-between gap-4 mt-4 text-[13px] font-medium text-[#182D4A] sm:flex-row">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span>Tampilkan</span>
                <select
                  value={pagination.limit}
                  onChange={(e) => handleLimitChange(e.target.value)}
                  className="rounded-lg border border-[#071E3D]/20 bg-[#FAFAFA] px-2.5 py-1 text-[13px] font-bold text-[#071E3D] outline-none transition-all focus:border-[#CC6B27] focus:bg-white"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
              <span>
                Menampilkan {(pagination.page - 1) * pagination.limit + 1} -{" "}
                {Math.min(pagination.page * pagination.limit, totalItems)} dari {totalItems} data
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#071E3D]/15 bg-white text-[#182D4A] transition-all hover:border-[#CC6B27]/40 hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] disabled:opacity-40 disabled:pointer-events-none"
                disabled={pagination.page === 1}
                onClick={() => handlePageChange(pagination.page - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => handlePageChange(pageNum)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold transition-all ${
                    pagination.page === pageNum
                      ? "bg-[#071E3D] text-white shadow-sm"
                      : "border border-[#071E3D]/15 bg-white text-[#182D4A] hover:border-[#CC6B27]/40 hover:bg-[#CC6B27]/10 hover:text-[#CC6B27]"
                  }`}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#071E3D]/15 bg-white text-[#182D4A] transition-all hover:border-[#CC6B27]/40 hover:bg-[#CC6B27]/10 hover:text-[#CC6B27] disabled:opacity-40 disabled:pointer-events-none"
                disabled={pagination.page >= totalPages}
                onClick={() => handlePageChange(pagination.page + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* --- MODAL FORM UTAMA --- */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E3D]/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden zoom-in-95">
            
            <div className="px-6 py-4 border-b border-[#071E3D]/10 flex justify-between items-center bg-[#FAFAFA]">
              <div>
                <h3 className="text-[18px] font-bold text-[#071E3D] flex items-center gap-2 m-0">
                  {isDetailMode ? <><Eye size={20} className="text-[#CC6B27]"/> Detail TUK</> : isEditMode ? <><Edit2 size={20} className="text-[#CC6B27]"/> Edit Data TUK</> : <><Plus size={20} className="text-[#CC6B27]"/> Tambah TUK Baru</>}
                </h3>
                <p className="text-[12px] text-[#182D4A]/70 font-medium mt-1 ml-7">Lengkapi informasi akun, profil, alamat, dan legalitas TUK.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-[#182D4A] hover:text-[#CC6B27] hover:bg-[#CC6B27]/10 p-1.5 rounded-lg transition-colors"><X size={20}/></button>
            </div>
            
            <div className="overflow-y-auto px-6 py-5 custom-scrollbar">
                <form id="tukForm" onSubmit={handleSubmit} className="space-y-6">
                
                {/* AKUN */}
                <SectionTitle icon={<User size={16}/>} title="Informasi Akun & Kontak" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <FormGroup label={<>Nama Penanggung Jawab</>}>
                      <input type="text" name="nama_penanggung_jawab" value={formData.nama_penanggung_jawab} onChange={handleInputChange} disabled={isDetailMode} className={inputBase} placeholder="Nama penanggung jawab..."/>
                    </FormGroup>
                    <FormGroup label={<>Email</>}>
                      <input type="email" name="email" value={formData.email} onChange={handleInputChange} disabled={isDetailMode} required className={inputBase} placeholder="Email login TUK..."/>
                    </FormGroup>
                    <FormGroup label="No Handphone / Telp">
                      <div className="flex">
                        <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-[#071E3D]/20 bg-slate-100 text-[#071E3D] text-[13px] font-bold">
                          08
                        </span>
                        <input 
                          type="text" 
                          name="telepon" 
                          value={formData.telepon ? (formData.telepon.startsWith('08') ? formData.telepon.substring(2) : formData.telepon) : ''} 
                          onChange={(e) => {
                            const onlyNumbers = e.target.value.replace(/\D/g, '');
                            handleInputChange({ target: { name: 'telepon', value: '08' + onlyNumbers } });
                          }}
                          disabled={isDetailMode} 
                          required={!isEditMode} 
                          minLength={9}  
                          maxLength={11} 
                          className={inputBase.replace('rounded-lg', 'rounded-r-lg')} 
                          placeholder="123456789..."
                        />
                      </div>
                      <span className="text-[10px] font-medium text-slate-400 mt-0.5">
                        Total panjang nomor minimal 11 digit dan maksimal 13 digit.
                      </span>
                    </FormGroup>
                </div>

                {/* PROFIL TUK */}
                <SectionTitle icon={<Building2 size={16}/>} title="Profil TUK" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <FormGroup label={<span>Kode TUK <span className="text-red-500">*</span></span>}>
                      <input type="text" name="kode_tuk" value={formData.kode_tuk} onChange={handleInputChange} disabled={isDetailMode} required className={inputBase}/>
                    </FormGroup>
                    <FormGroup label={<span>Nama TUK <span className="text-red-500">*</span></span>}>
                      <input type="text" name="nama_tuk" value={formData.nama_tuk} onChange={handleInputChange} disabled={isDetailMode} required className={inputBase}/>
                    </FormGroup>
                    <div className="md:col-span-2">
                      <FormGroup label="Jenis TUK">
                        <select name="jenis_tuk" value={formData.jenis_tuk} onChange={handleInputChange} disabled={isDetailMode} className={`${inputBase} appearance-none`}>
                            <option value="sewaktu">Sewaktu</option>
                            <option value="tempat_kerja">Tempat Kerja</option>
                            <option value="mandiri">Mandiri</option>
                        </select>
                      </FormGroup>
                    </div>
                    <div className="md:col-span-2">
                      <FormGroup label="Institusi Induk">
                        <input type="text" name="institusi_induk" value={formData.institusi_induk} onChange={handleInputChange} disabled={isDetailMode} className={inputBase} placeholder="Nama instansi/perusahaan..."/>
                      </FormGroup>
                    </div>
                </div>

                {/* ALAMAT */}
                <SectionTitle icon={<Home size={16}/>} title="Alamat & Lokasi" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="md:col-span-2">
                      <FormGroup label="Alamat Lengkap">
                        <textarea name="alamat" rows="2" value={formData.alamat} onChange={handleInputChange} disabled={isDetailMode} className={`${inputBase} resize-none p-3`}></textarea>
                      </FormGroup>
                    </div>
                    
                    {!isDetailMode ? (
                    <>
                        <FormGroup label="Provinsi">
                          <select value={selectedProvinsiId} onChange={handleProvinsiChange} className={`${inputBase} appearance-none`}>
                              <option value="">Pilih Provinsi</option>
                              {provinsiList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                          </select>
                        </FormGroup>
                        <FormGroup label="Kota/Kab">
                          <select value={selectedKotaId} onChange={handleKotaChange} disabled={kotaList.length === 0} className={`${inputBase} appearance-none`}>
                              <option value="">Pilih Kota/Kab</option>
                              {kotaList.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
                          </select>
                        </FormGroup>
                        <FormGroup label="Kecamatan">
                          <select value={selectedKecamatanId} onChange={handleKecamatanChange} disabled={kecamatanList.length === 0} className={`${inputBase} appearance-none`}>
                              <option value="">Pilih Kecamatan</option>
                              {kecamatanList.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
                          </select>
                        </FormGroup>
                        <FormGroup label="Kelurahan">
                          <select value={selectedKelurahanId} onChange={handleKelurahanChange} disabled={kelurahanList.length === 0} className={`${inputBase} appearance-none`}>
                              <option value="">Pilih Kelurahan</option>
                              {kelurahanList.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
                          </select>
                        </FormGroup>
                    </>
                    ) : (
                    <div className="flex flex-col gap-1.5 md:col-span-2">
                        <FormGroup label="Wilayah">
                          <input value={`${formData.kelurahan || '-'}, ${formData.kecamatan || '-'}, ${formData.kota || '-'}, ${formData.provinsi || '-'}`} disabled className={inputBase} />
                        </FormGroup>
                    </div>
                    )}
                    
                    <div className="md:col-span-2">
                      <FormGroup label="Kode Pos">
                        <input type="text" name="kode_pos" value={formData.kode_pos} onChange={handleInputChange} disabled={isDetailMode} className={`${inputBase} w-full md:w-1/2`}/>
                      </FormGroup>
                    </div>
                </div>

                {/* LEGALITAS & DOKUMEN */}
                <SectionTitle icon={<FileText size={16}/>} title="Legalitas & Dokumen Penugasan" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
                    <FormGroup label="No. Lisensi / Penugasan">
                      <input type="text" name="no_lisensi" value={formData.no_lisensi} onChange={handleInputChange} disabled={isDetailMode} className={inputBase}/>
                    </FormGroup>
                    <FormGroup label="Masa Berlaku">
                      <input type="date" name="masa_berlaku_lisensi" value={formData.masa_berlaku_lisensi} onChange={handleInputChange} disabled={isDetailMode} className={inputBase}/>
                    </FormGroup>
                    <FormGroup label="Status TUK">
                      <select name="status" value={formData.status} onChange={handleInputChange} disabled={isDetailMode} className={`${inputBase} appearance-none`}>
                          <option value="aktif">Aktif</option>
                          <option value="nonaktif">Nonaktif</option>
                      </select>
                    </FormGroup>
                </div>
                
                {/* UPLOAD & PREVIEW SECTION */}
                <div className="mt-5 flex flex-col lg:flex-row gap-5 border border-slate-100 rounded-[20px] p-5 bg-slate-50/50">
                  <div className="w-full lg:w-1/3 flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                        <label className="text-[13px] font-bold text-[#071E3D]">File Surat Keputusan (Opsional)</label>
                        {!isDetailMode && (
                          <input 
                              type="file" 
                              accept=".pdf,.png,.jpg,.jpeg" 
                              onChange={handleSuratChange} 
                              className="w-full text-[12px] p-2 border border-[#071E3D]/20 rounded-lg text-[#071E3D] bg-[#FAFAFA] file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-[11px] file:font-black file:uppercase file:tracking-widest file:bg-[#CC6B27] file:text-white hover:file:bg-[#a8561f] cursor-pointer"
                          />
                        )}
                        {isDetailMode && !formData.surat_keputusan && (
                           <span className="text-[13px] font-medium text-slate-400 py-2.5 px-3 border border-slate-200 rounded-lg bg-slate-50 w-full block">Tidak ada dokumen</span>
                        )}
                        
                        {formData.surat_keputusan && !selectedSurat && (
                          <div className="mt-2 flex flex-col gap-2">
                            <span className="text-[12px] font-bold text-slate-500 truncate max-w-[200px]">Current: {formData.surat_keputusan}</span>
                            <a href={buildFileUrl(formData.surat_keputusan)} download target="_blank" rel="noreferrer" className="flex justify-center items-center gap-2 px-4 py-2.5 rounded-lg bg-[#CC6B27]/10 text-[#CC6B27] font-bold text-[12px] hover:bg-[#CC6B27] hover:text-white transition-all">
                                <Download size={14}/> Unduh Dokumen
                            </a>
                          </div>
                        )}
                    </div>
                  </div>
                  <div className="w-full lg:w-2/3">
                      {/* PREVIEW BOX */}
                      <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
                          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
                            <span className="text-[11px] font-black uppercase tracking-widest text-[#071E3D]">Pratinjau Dokumen</span>
                          </div>
                          
                          <div className="relative h-[250px] bg-slate-100 flex items-center justify-center">
                              {previewSuratUrl ? (
                                  isPreviewable(previewSuratUrl) ? (
                                      isImageFile(previewSuratUrl) ? (
                                          <div className="absolute inset-0 flex items-start justify-center overflow-auto p-3">
                                              <img src={previewSuratUrl.startsWith('http') || previewSuratUrl.startsWith('blob') ? previewSuratUrl : buildFileUrl(previewSuratUrl)} alt="Preview" className="max-w-full object-contain" />
                                          </div>
                                      ) : (
                                          <iframe src={`${previewSuratUrl.startsWith('http') || previewSuratUrl.startsWith('blob') ? previewSuratUrl : buildFileUrl(previewSuratUrl)}#toolbar=0&navpanes=0`} className="absolute inset-0 h-full w-full border-0" title="Preview PDF" />
                                      )
                                  ) : (
                                      <div className="flex flex-col items-center justify-center text-slate-400">
                                        <p className="text-[12px] font-bold">Format file ini tidak dapat dipratinjau langsung.</p>
                                      </div>
                                  )
                              ) : (
                                  <div className="flex flex-col items-center justify-center text-slate-400">
                                    <FileSearch size={36} className="mb-2 opacity-30" />
                                    <p className="text-[12px] font-bold">Pilih file untuk melihat pratinjau</p>
                                  </div>
                              )}
                          </div>
                      </div>
                  </div>
                </div>
                </form>
            </div>
            
            {/* FOOTER */}
            <div className="mt-auto pt-4 border-t border-[#071E3D]/10 bg-[#FAFAFA] flex justify-end gap-3 px-6 pb-4">
              <button type="button" className="px-5 py-2.5 rounded-lg font-bold border border-[#071E3D]/20 text-[#182D4A] bg-white hover:bg-[#E2E8F0] transition-colors text-[13px]" onClick={() => setShowModal(false)}>
                {isDetailMode ? 'Tutup' : 'Batal'}
              </button>
              {!isDetailMode && (
                <button type="submit" form="tukForm" className="px-5 py-2.5 rounded-lg font-bold bg-[#CC6B27] text-white hover:bg-[#a8561f] shadow-sm hover:shadow-md transition-all flex items-center gap-2 text-[13px]">
                  <Save size={16}/> Simpan
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL IMPORT DENGAN FEEDBACK VISUAL NAMA FILE --- */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E3D]/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden zoom-in-95">
            <div className="px-6 py-4 border-b border-[#071E3D]/10 flex justify-between items-center bg-[#FAFAFA]">
              <div>
                <h3 className="text-[18px] font-bold text-[#071E3D] m-0 flex items-center gap-2">
                  <Upload size={20} className="text-[#CC6B27]"/> Import Data TUK
                </h3>
                <p className="text-[12px] text-[#182D4A]/70 font-medium mt-1 ml-7">Unggah file Excel berisi data TUK.</p>
              </div>
              <button onClick={() => setShowImportModal(false)} className="text-[#182D4A] hover:text-[#CC6B27] hover:bg-[#CC6B27]/10 p-1.5 rounded-lg transition-colors"><X size={20}/></button>
            </div>
            
            <form onSubmit={handleImportSubmit} className="p-6">
              <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer relative ${
                selectedImportFile ? 'border-green-500/50 bg-green-50' : 'border-[#CC6B27]/30 bg-[#CC6B27]/5 hover:bg-white'
              }`}>
                
                {selectedImportFile ? (
                  <>
                    <CheckCircle className="mx-auto text-green-500 mb-3" size={40} />
                    <p className="text-[14px] font-bold text-green-700 mb-1 truncate px-4">{selectedImportFile.name}</p>
                    <p className="text-[12px] font-medium text-green-600/70">Klik untuk mengganti file</p>
                  </>
                ) : (
                  <>
                    <Upload className="mx-auto text-[#CC6B27] mb-3" size={40} />
                    <p className="text-[13px] font-bold text-[#071E3D] mb-1">Pilih atau letakkan file Excel di sini</p>
                    <p className="text-[12px] font-medium text-[#182D4A]/70">Format yang didukung: .xls, .xlsx</p>
                  </>
                )}
                <input 
                  type="file" 
                  accept=".xlsx, .xls" 
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                  required
                  onChange={(e) => setSelectedImportFile(e.target.files[0])} 
                />
              </div>
              
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" className="px-5 py-2.5 rounded-lg font-bold border border-[#071E3D]/20 text-[#182D4A] bg-white hover:bg-[#E2E8F0] transition-colors text-[13px]" onClick={() => setShowImportModal(false)}>Batal</button>
                <button type="submit" className="px-5 py-2.5 rounded-lg font-bold bg-[#CC6B27] text-white hover:bg-[#a8561f] shadow-sm hover:shadow-md transition-all text-[13px]">Upload File</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #CC6B27; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #a8561f; }
      `}} />
    </div>
  );
};

const inputBase = "w-full p-2.5 border border-[#071E3D]/20 rounded-lg text-[#071E3D] bg-[#FAFAFA] focus:bg-white focus:outline-none focus:border-[#CC6B27] focus:ring-2 focus:ring-[#CC6B27]/10 transition-all font-medium text-[13px] disabled:opacity-70 disabled:bg-gray-100";

const SectionTitle = ({ icon, title }) => (
  <h4 className="text-[14px] font-bold text-[#071E3D] border-b border-[#071E3D]/10 pb-2 flex items-center gap-2 m-0">
    <span className="text-[#CC6B27]">{icon}</span>
    {title}
  </h4>
);

const FormGroup = ({ label, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[13px] font-bold text-[#071E3D]">{label}</label>
    {children}
  </div>
);

export default TempatUji;