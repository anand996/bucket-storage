"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type StoredFile = {
  id: string;
  bucketId: string;
  folder: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
  blob: Blob;
};

type Bucket = { id: string; name: string; description: string; folders: string[] };

const INITIAL_BUCKETS: Bucket[] = [
  { id: "bucket-akademik", name: "bucket-akademik", description: "Penyimpanan data mahasiswa", folders: ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"] },
  { id: "bucket-dosen", name: "bucket-dosen", description: "Penyimpanan data dosen", folders: ["Data_Dosen", "RPS", "Materi_Pengajaran"] },
  { id: "bucket-materi", name: "bucket-materi", description: "Penyimpanan materi perkuliahan", folders: ["Materi_Kuliah", "Modul", "Presentasi"] },
  { id: "bucket-administrasi", name: "bucket-administrasi", description: "Dokumen administrasi", folders: ["Surat_Menyurat", "Formulir", "Dokumen_Keuangan"] },
  { id: "bucket-arsip", name: "bucket-arsip", description: "Penyimpanan arsip akademik", folders: ["Arsip_Akademik", "Dokumen_Kelulusan", "Dokumen_Lama"] },
];

const DB_NAME = "bucket-storage-db";
const STORE_NAME = "files";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("bucketId", "bucketId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "PDF";
  if (ext === "docx") return "DOC";
  if (ext === "xlsx") return "XLS";
  if (["jpg", "jpeg"].includes(ext || "")) return "IMG";
  return "FILE";
}

export default function Home() {
  const [buckets, setBuckets] = useState<Bucket[]>(INITIAL_BUCKETS);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [activeBucket, setActiveBucket] = useState(INITIAL_BUCKETS[0].id);
  const [activeFolder, setActiveFolder] = useState("Semua folder");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [newFolder, setNewFolder] = useState("");
  const [showFolderInput, setShowFolderInput] = useState(false);
  const [showBucketInput, setShowBucketInput] = useState(false);
  const [newBucket, setNewBucket] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    openDatabase().then(db => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => setFiles(request.result as StoredFile[]);
    }).catch(() => setNotice("Browser tidak mendukung penyimpanan lokal IndexedDB."));
  }, []);

  const currentBucket = buckets.find(b => b.id === activeBucket) || buckets[0];
  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter(f =>
      f.bucketId === activeBucket &&
      (activeFolder === "Semua folder" || f.folder === activeFolder) &&
      (!q || f.name.toLowerCase().includes(q) || f.folder.toLowerCase().includes(q))
    ).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }, [files, activeBucket, activeFolder, search]);

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const activeCount = files.filter(f => f.bucketId === activeBucket).length;

  async function uploadFiles(fileList: FileList | File[]) {
    if (!currentBucket) return;
    const allowed = [".pdf", ".docx", ".xlsx", ".jpg", ".jpeg"];
    const selected = Array.from(fileList);
    const valid = selected.filter(file => allowed.some(ext => file.name.toLowerCase().endsWith(ext)));
    if (!valid.length) {
      setNotice("Format tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG.");
      return;
    }
    try {
      const db = await openDatabase();
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const additions: StoredFile[] = valid.map(file => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        bucketId: currentBucket.id,
        folder: activeFolder === "Semua folder" ? (currentBucket.folders[0] || "Umum") : activeFolder,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        uploadedAt: new Date().toISOString(),
        blob: file,
      }));
      additions.forEach(item => store.put(item));
      tx.oncomplete = () => {
        setFiles(prev => [...prev, ...additions]);
        setNotice(`${additions.length} file berhasil ditambahkan ke ${currentBucket.name}.`);
      };
      tx.onerror = () => setNotice("Gagal menyimpan file. Periksa kapasitas penyimpanan browser.");
    } catch {
      setNotice("Penyimpanan browser gagal dibuka.");
    }
  }

  async function deleteFile(fileId: string) {
    const db = await openDatabase();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(fileId);
    tx.oncomplete = () => {
      setFiles(prev => prev.filter(file => file.id !== fileId));
      setNotice("File berhasil dihapus.");
    };
  }

  async function downloadFile(file: StoredFile) {
    const url = URL.createObjectURL(file.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
  }

  function addFolder() {
    const name = newFolder.trim().replace(/\s+/g, "_");
    if (!name || !currentBucket) return;
    if (currentBucket.folders.some(folder => folder.toLowerCase() === name.toLowerCase())) {
      setNotice("Nama folder sudah ada.");
      return;
    }
    setBuckets(prev => prev.map(bucket => bucket.id === activeBucket ? { ...bucket, folders: [...bucket.folders, name] } : bucket));
    setNewFolder("");
    setShowFolderInput(false);
    setActiveFolder(name);
    setNotice(`Folder ${name} berhasil dibuat.`);
  }

  function addBucket() {
    const raw = newBucket.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-");
    if (!raw) return;
    const id = raw.startsWith("bucket-") ? raw : `bucket-${raw}`;
    if (buckets.some(bucket => bucket.id === id)) {
      setNotice("Bucket sudah tersedia.");
      return;
    }
    const item = { id, name: id, description: "Bucket tambahan", folders: ["Dokumen_Umum"] };
    setBuckets(prev => [...prev, item]);
    setActiveBucket(id);
    setActiveFolder("Semua folder");
    setNewBucket("");
    setShowBucketInput(false);
    setNotice("Bucket berhasil dibuat.");
  }

  async function removeBucket(bucket: Bucket) {
    if (!confirm(`Yakin ingin menghapus ${bucket.name} beserta seluruh file di dalamnya?`)) return;
    const db = await openDatabase();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    files.filter(file => file.bucketId === bucket.id).forEach(file => store.delete(file.id));
    tx.oncomplete = () => {
      setFiles(prev => prev.filter(file => file.bucketId !== bucket.id));
      setBuckets(prev => prev.filter(item => item.id !== bucket.id));
      const next = buckets.find(item => item.id !== bucket.id);
      if (next) setActiveBucket(next.id);
      setActiveFolder("Semua folder");
      setNotice("Bucket dan file di dalamnya berhasil dihapus.");
    };
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">B</div><div><strong>Bucket<span>Space</span></strong><small>Cloud Storage Manager</small></div></div>
        <div className="side-label">WORKSPACE</div>
        <button className="nav-item selected"><span className="nav-icon">▦</span> Overview</button>
        <div className="side-heading"><span>BUCKETS</span><button className="plus-btn" onClick={() => setShowBucketInput(v => !v)} title="Tambah bucket">＋</button></div>
        {showBucketInput && <div className="inline-create"><input value={newBucket} onChange={e => setNewBucket(e.target.value)} placeholder="Nama bucket" onKeyDown={e => e.key === "Enter" && addBucket()} /><button onClick={addBucket}>Tambah</button></div>}
        <div className="bucket-nav">
          {buckets.map(bucket => <button key={bucket.id} className={`bucket-link ${activeBucket === bucket.id ? "active" : ""}`} onClick={() => { setActiveBucket(bucket.id); setActiveFolder("Semua folder"); setSearch(""); }}><span className="bucket-symbol">▰</span><span className="bucket-name">{bucket.name}</span><span className="bucket-count">{files.filter(f => f.bucketId === bucket.id).length}</span></button>)}
        </div>
        <div className="sidebar-bottom"><div className="storage-mini"><div className="storage-title"><span>Browser storage</span><span>{formatBytes(totalSize)}</span></div><div className="progress"><i style={{ width: `${Math.min(100, totalSize / (100 * 1024 * 1024) * 100)}%` }} /></div><small>Data tersimpan di browser ini</small></div><div className="profile"><div className="avatar">AD</div><div><strong>Administrator</strong><small>Workspace lokal</small></div><span className="dots">•••</span></div></div>
      </aside>

      <section className="main-area">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{currentBucket?.name || "Overview"}</b></div><div className="top-actions"><span className="status-dot" /> Local storage active <div className="top-avatar">AD</div></div></header>
        <div className="content">
          <div className="welcome-row"><div><div className="eyebrow">STORAGE WORKSPACE</div><h1>Bucket Storage</h1><p>Kelola dokumen akademik dalam satu ruang penyimpanan.</p></div><button className="primary-btn" onClick={() => inputRef.current?.click()}><span>＋</span> Unggah file</button><input ref={inputRef} type="file" multiple accept=".pdf,.docx,.xlsx,.jpg,.jpeg" hidden onChange={e => e.target.files && uploadFiles(e.target.files)} /></div>
          <div className="stats-grid">
            <div className="stat-card"><div className="stat-icon purple">▰</div><div><span>Total bucket</span><strong>{buckets.length.toString().padStart(2, "0")}</strong><small>Ruang penyimpanan</small></div></div>
            <div className="stat-card"><div className="stat-icon blue">▤</div><div><span>Total file</span><strong>{files.length.toString().padStart(2, "0")}</strong><small>Dokumen tersimpan</small></div></div>
            <div className="stat-card"><div className="stat-icon green">▧</div><div><span>Total folder</span><strong>{buckets.reduce((sum, b) => sum + b.folders.length, 0).toString().padStart(2, "0")}</strong><small>Folder terorganisasi</small></div></div>
            <div className="stat-card"><div className="stat-icon orange">◷</div><div><span>Ukuran file</span><strong>{formatBytes(totalSize)}</strong><small>Di browser ini</small></div></div>
          </div>

          <div className="section-heading"><div><h2>Daftar penyimpanan</h2><p>Pilih bucket untuk melihat folder dan dokumen.</p></div><span className="bucket-total">{buckets.length} BUCKET</span></div>
          <div className="bucket-grid">
            {buckets.map((bucket, index) => <button key={bucket.id} className={`bucket-card ${activeBucket === bucket.id ? "chosen" : ""}`} onClick={() => { setActiveBucket(bucket.id); setActiveFolder("Semua folder"); setSearch(""); }}>
              <div className={`bucket-card-icon tone-${index % 5}`}>▰</div><div className="bucket-card-menu" onClick={e => e.stopPropagation()}><button title="Hapus bucket" onClick={() => removeBucket(bucket)}>•••</button></div>
              <strong>{bucket.name}</strong><p>{bucket.description}</p><div className="bucket-card-foot"><span>{bucket.folders.length} folder</span><span>{files.filter(f => f.bucketId === bucket.id).length} file <b>↗</b></span></div>
            </button>)}
          </div>

          <div className="files-section">
            <div className="section-heading file-heading"><div><h2>File &amp; folder</h2><p>Isi penyimpanan pada <b>{currentBucket?.name}</b>.</p></div><button className="outline-btn" onClick={() => setShowFolderInput(v => !v)}>＋ Buat folder</button></div>
            {showFolderInput && <div className="folder-create"><input value={newFolder} onChange={e => setNewFolder(e.target.value)} placeholder="Contoh: Data_Mahasiswa" onKeyDown={e => e.key === "Enter" && addFolder()} /><button onClick={addFolder}>Simpan folder</button><button className="cancel-btn" onClick={() => setShowFolderInput(false)}>Batal</button></div>}
            <div className="folder-row">
              <button className={`folder-chip ${activeFolder === "Semua folder" ? "active" : ""}`} onClick={() => setActiveFolder("Semua folder")}>▦ Semua folder</button>
              {currentBucket?.folders.map(folder => <button key={folder} className={`folder-chip ${activeFolder === folder ? "active" : ""}`} onClick={() => setActiveFolder(folder)}>▱ {folder}</button>)}
            </div>
            <div className="file-toolbar"><div className="search-box"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari file berdasarkan nama..." /></div><span className="result-count">{visibleFiles.length} file ditemukan</span></div>
            <div className={`drop-zone ${dragging ? "dragging" : ""}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); uploadFiles(e.dataTransfer.files); }}>
              <div className="upload-cloud">↑</div><div><strong>Tarik dan letakkan file di sini</strong><p>atau <button onClick={() => inputRef.current?.click()}>pilih file dari perangkat</button></p></div><small>PDF, DOCX, XLSX, JPG</small>
            </div>
            <div className="file-table-wrap"><table className="file-table"><thead><tr><th>NAMA FILE</th><th>FOLDER</th><th>UKURAN</th><th>TANGGAL UPLOAD</th><th></th></tr></thead><tbody>
              {visibleFiles.map(file => <tr key={file.id}><td><div className="file-name"><span className={`file-type ${fileIcon(file.name).toLowerCase()}`}>{fileIcon(file.name)}</span><div><strong>{file.name}</strong><small>{file.type || "Dokumen"}</small></div></div></td><td><span className="folder-tag">{file.folder}</span></td><td>{formatBytes(file.size)}</td><td>{new Date(file.uploadedAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</td><td><div className="file-actions"><button title="Unduh file" onClick={() => downloadFile(file)}>↓</button><button title="Hapus file" onClick={() => deleteFile(file.id)}>×</button></div></td></tr>)}
              {visibleFiles.length === 0 && <tr><td colSpan={5}><div className="empty-state"><div>▤</div><strong>{search ? "File tidak ditemukan" : "Belum ada file di folder ini"}</strong><p>{search ? "Coba gunakan kata kunci lain." : "Unggah dokumen pertama kamu menggunakan tombol di atas."}</p></div></td></tr>}
            </tbody></table></div>
          </div>
          {notice && <div className="notice"><span>✓</span>{notice}<button onClick={() => setNotice("")}>×</button></div>}
          <footer className="footer">BucketSpace <span>•</span> Simulasi Bucket Storage untuk kebutuhan akademik</footer>
        </div>
      </section>
    </main>
  );
}
