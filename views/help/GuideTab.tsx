import React, { useState, useMemo } from 'react';
import {
    SearchIcon, PlusIcon, StackIcon, SettingsIcon, CloudDownloadIcon,
    DropboxIcon, StarsIcon, PrinterIcon, BookIcon, SparklesIcon,
    ShieldCheckIcon, LayoutSplitIcon, ServerIcon, PaletteIcon,
    MoonStarsIcon, MortarboardIcon, GlobeIcon, TreeIcon, BuildingIcon,
    CheckIcon, BookmarkPlusIcon, FolderIcon, TagIcon, CloseIcon,
    BankIcon, ArchiveIcon, ShuffleIcon, EyeIcon, EditIcon, RobotIcon,
    LightningIcon, CopyIcon, RedoIcon, FileCodeIcon, BoldIcon
} from '../../components/Icons';
import { CLOUDFLARE_D1_SCHEMA, CLOUDFLARE_WORKER_SCRIPT } from '../../lib/cloudflareSync';
import type { View } from '../../App';
import type { HelpTab } from '../HelpView';

interface GuideTabProps {
    searchQuery?: string;
    onClearSearch?: () => void;
    onNavigate?: (view: View) => void;
    onSwitchTab?: (tab: HelpTab, query?: string) => void;
}

type GuideCategory = 'ALL' | 'WORKFLOW' | 'PACKET' | 'PRESET' | 'LJK' | 'QUESTIONS' | 'BANK' | 'AI' | 'COMMUNITY' | 'CLOUD';

interface AccordionGuide {
    id: string;
    category: GuideCategory;
    title: string;
    icon: React.ElementType;
    badge: string;
    badgeColor: string;
    readTime: string;
    summary: string;
    keywords: string[];
    actionLabel?: string;
    actionView?: View;
    content: (onNavigate?: (view: View) => void) => React.ReactNode;
}

const GuideTab: React.FC<GuideTabProps> = ({ searchQuery = '', onClearSearch, onNavigate, onSwitchTab }) => {
    const [selectedCategory, setSelectedCategory] = useState<GuideCategory>('ALL');
    const [openGuideId, setOpenGuideId] = useState<string | null>(null);
    const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

    const handleCopy = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedIndex(id);
        setTimeout(() => setCopiedIndex(null), 2000);
    };

    const categories: { id: GuideCategory; label: string; icon: string }[] = [
        { id: 'ALL', label: 'Semua Panduan', icon: 'bi-grid-fill' },
        { id: 'PACKET', label: 'Paket Soal (A/B/C/D)', icon: 'bi-collection-fill' },
        { id: 'QUESTIONS', label: '8 Ragam Jenis Soal', icon: 'bi-card-text' },
        { id: 'BANK', label: 'Bank Soal & Koleksi', icon: 'bi-journal-richtext' },
        { id: 'COMMUNITY', label: 'Pusat MGMP (.sgpkg)', icon: 'bi-globe-americas' },
        { id: 'PRESET', label: 'Preset, Font & Cetak', icon: 'bi-palette-fill' },
        { id: 'LJK', label: 'LJK & Koreksi Scan', icon: 'bi-qr-code' },
        { id: 'AI', label: 'AI & Smart Import', icon: 'bi-stars' },
        { id: 'CLOUD', label: 'Penyimpanan & Cloud', icon: 'bi-cloud-fill' },
    ];

    const guides: AccordionGuide[] = [
        {
            id: 'packet-generator-guide',
            category: 'PACKET',
            title: 'Panduan Generator Paket Soal (Paket A, B, C, D Paralel)',
            icon: StackIcon,
            badge: 'Anti Nyontek',
            badgeColor: 'bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-300 border border-violet-200 dark:border-violet-800',
            readTime: '3 mnt baca',
            summary: 'Langkah membuat varian naskah ujian paralel dengan pengacakan butir soal, opsi PG, serta pembuatan master kunci jawaban per paket.',
            keywords: ['paket', 'generator', 'acak', 'shuffle', 'paket a', 'paket b', 'paket c', 'anti nyontek', 'kunci paket', 'stimulus'],
            actionLabel: 'Buka Editor Naskah',
            actionView: 'editor',
            content: (navigate) => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>Generator Paket Soal</strong> membantu Anda membuat beberapa paket naskah ujian sekaligus (misalnya Paket A, Paket B, Paket C, dan Paket D) dari satu naskah master untuk meminimalkan potensi kecurangan saat ujian berlangsung.
                    </p>

                    <div className="space-y-3">
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">1</span>
                                <span>Langkah Membuat Paket Ujian Paralel:</span>
                            </div>
                            <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                                <li>Buka naskah ujian di menu <strong>Editor</strong> atau <strong>Pratinjau (Preview)</strong>.</li>
                                <li>Klik tombol <strong>Generator Paket Soal</strong> (ikon tumpukan bertingkat) pada toolbar.</li>
                                <li>Tentukan jumlah paket yang ingin dihasilkan (misalnya 2 paket untuk A & B, atau 4 paket untuk A, B, C, D).</li>
                                <li>
                                    Pilih opsi pengacakan:
                                    <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                                        <li><strong>Acak Urutan Butir Soal:</strong> Menukar susunan nomor soal antar paket.</li>
                                        <li><strong>Acak Opsi Pilihan Ganda:</strong> Mengacak posisi pilihan jawaban (A, B, C, D, E).</li>
                                        <li><strong>Pertahankan Kelompok Stimulus:</strong> Memastikan butir soal yang merujuk pada wacana/cerita yang sama tetap tersusun berdampingan.</li>
                                    </ul>
                                </li>
                                <li>Klik <strong>Hasilkan Paket Soal</strong>. Sistem akan menyusun naskah dan kunci jawaban masing-masing paket secara otomatis.</li>
                            </ol>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">2</span>
                                <span>Mencetak & Lembar Kunci Jawaban Terpisah:</span>
                            </div>
                            <p className="text-[var(--text-secondary)] leading-relaxed pl-7">
                                Setiap varian paket yang dihasilkan dilengkapi dengan tanda kode paket pada kop surat (misalnya <em>[PAKET A]</em>, <em>[PAKET B]</em>). Anda dapat mencetak naskah ujian per paket serta mengekspor <strong>Tabel Rekapitulasi Kunci Jawaban Master</strong> untuk memudahkan tim pengawas dan pemeriksa nilai.
                            </p>
                        </div>
                    </div>
                </div>
            )
        },
        {
            id: 'question-types-guide',
            category: 'QUESTIONS',
            title: 'Panduan 8 Ragam Jenis Soal & Penilaian Terpadu',
            icon: BookIcon,
            badge: 'Format Komprehensif',
            badgeColor: 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
            readTime: '3 mnt baca',
            summary: 'Ketahui cara membuat 8 format butir soal: Pilihan Ganda biasa, PG Kompleks, Esai/Uraian, Isian Singkat, Menjodohkan, Benar/Salah, Tabel, & Stimulus.',
            keywords: ['jenis soal', 'ragam soal', 'pg', 'pgk', 'esai', 'isian', 'menjodohkan', 'benar salah', 'stimulus', 'tabel'],
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        SoalGenius mendukung <strong>8 format butir soal standar kurikulum nasional dan internasional</strong>. Setiap jenis soal dirancang dengan tata letak otomatis dan kunci jawaban yang terstruktur rapi.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-ui-radios text-[var(--text-accent)]"></i> 1. Pilihan Ganda (PG Tunggal)
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Butir soal dengan opsi A, B, C, D, atau E dengan 1 jawaban benar. Tata letak opsi mendukung model 1 kolom menurun, 2 kolom sejajar (hemat kertas), maupun horizontal.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-ui-checks text-[var(--text-accent)]"></i> 2. Pilihan Ganda Kompleks (PGK)
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Format asesmen Kurikulum Merdeka (AKM) dengan instruksi <em>"Pilihlah lebih dari satu jawaban yang benar"</em> dengan kotak centang checkbox otomatis.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-arrow-left-right text-[var(--text-accent)]"></i> 3. Menjodohkan (Matching)
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Menghubungkan dua kolom premis dan respon. Saat dicetak, disajikan dalam format tabel dua kolom atau garis penghubung yang rapi.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-check-square-fill text-[var(--text-accent)]"></i> 4. Benar / Salah (B - S)
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Tabel evaluasi pernyataan apakah bernilai Benar atau Salah, atau format Sesuai / Tidak Sesuai berdasarkan teks stimulus.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-input-cursor-text text-[var(--text-accent)]"></i> 5. Isian Singkat
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Pertanyaan dengan titik-titik jawaban ringkas (angka, istilah ilmiah, atau satu kata kunci penting).
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-file-earmark-text-fill text-[var(--text-accent)]"></i> 6. Uraian / Esai Panjang
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Pertanyaan analisis mendalam dengan rubrik pedoman penskoran serta garis kosong bergaris untuk lembar jawaban siswa.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-quote text-[var(--text-accent)]"></i> 7. Wacana Stimulus (Induk Soal)
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Kotak stimulus literasi/numerasi berupa kutipan cerita, infografis, atau data percobaan yang menjadi acuan beberapa nomor soal berikutnya.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                <i className="bi bi-table text-[var(--text-accent)]"></i> 8. Tabel Data & Klasifikasi
                            </span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Format tabel kustom untuk soal klasifikasi sains, data numerik akuntansi, atau matriks perbandingan.
                            </p>
                        </div>
                    </div>
                </div>
            )
        },
        {
            id: 'bank-soal-guide',
            category: 'BANK',
            title: 'Panduan Bank Soal, Edit Massal & Generator Ujian Otomatis',
            icon: BankIcon,
            badge: 'Pustaka Guru & Otomasi',
            badgeColor: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800',
            readTime: '4 mnt baca',
            summary: 'Simpan butir soal berkualitas, edit massal mapel/kelas/tag materi, buat naskah ujian baru otomatis, dan kelola koleksi mandiri.',
            keywords: ['bank soal', 'koleksi', 'pustaka', 'arsip', 'reusable', 'import', 'bookmark', 'bulk edit', 'edit massal', 'buat ujian', 'tags', 'label'],
            actionLabel: 'Buka Bank Soal',
            actionView: 'bank',
            content: (navigate) => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        <strong>Bank Soal</strong> adalah brankas penyimpanan mandiri Anda untuk butir-butir soal berkualitas tinggi. Butir soal yang disimpan di Bank Soal bersifat permanen dan tidak akan terhapus meskipun naskah ujian terkait telah dihapus atau direset.
                    </p>

                    <div className="space-y-3">
                        {/* Step 1: Simpan & Buat Butir Soal */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">1</span>
                                <span>Menyimpan & Membuat Butir Soal ke Bank Soal:</span>
                            </div>
                            <ul className="list-disc list-inside space-y-2 text-[var(--text-secondary)] pl-7 leading-relaxed text-xs">
                                <li><strong>Dari Naskah Editor:</strong> Saat sedang menyunting naskah di Editor, klik ikon <strong>Bookmark (+ Bank Soal)</strong> di sudut kartu butir soal untuk menyimpannya ke database lokal browser (IndexedDB).</li>
                                <li><strong>Buat Manual di Bank Soal:</strong> Klik tab <strong>Buat Soal Baru</strong> di menu Bank Soal. Tulis stimulus dengan text editor kaya, rumus matematika KaTeX, gambar AI, dan tentukan kunci penskoran untuk 10 ragam bentuk soal.</li>
                                <li><strong>AI Generator Soal di Bank:</strong> Di tab <strong>Buat Soal Baru</strong>, klik kartu <strong>AI Generator Soal</strong> untuk membuat 1–10 butir soal baru secara otomatis menggunakan Pollinations.ai (gratis), OpenRouter, atau Gemini. Soal hasil generasi langsung tersimpan ke koleksi Bank Soal sesuai mata pelajaran dan jenjang kelas target. Anda juga dapat memilih tombol <em>Isi Draf via AI</em> untuk memuat butir soal ke formulir editor.</li>
                                <li><strong>Smart Import (Word / PDF) di Bank:</strong> Di tab <strong>Buat Soal Baru</strong>, klik kartu <strong>Smart Import</strong> lalu tempel naskah dokumen soal Anda. Sistem otomatis membedah teks stimulus, opsi pilihan, dan kunci jawaban, lalu menyimpannya sekaligus ke Bank Soal.</li>
                            </ul>
                        </div>

                        {/* Step 2: Edit Massal (Bulk Edit) */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-blue-200 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/20 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-blue-800 dark:text-blue-300">
                                <span className="w-5 h-5 rounded-full bg-blue-600 dark:bg-blue-500 text-white text-[11px] flex items-center justify-center font-extrabold">2</span>
                                <span>Edit Massal (Bulk Edit) Mapel, Kelas & Tag Materi:</span>
                            </div>
                            <p className="text-blue-900/80 dark:text-blue-200/80 leading-relaxed pl-7">
                                Anda dapat memperbarui metadata puluhan butir soal sekaligus dalam satu langkah efisien:
                            </p>
                            <ol className="list-decimal list-inside space-y-1.5 text-blue-950 dark:text-blue-100 pl-7 leading-relaxed">
                                <li>Buka menu <strong>Bank Soal</strong>, centang butir-butir soal yang ingin diperbarui (atau gunakan tombol <em>Pilih Semua</em>).</li>
                                <li>Klik tombol <strong>Edit Massal ({'{'}jumlah{'}'})</strong> pada bilah aksi seleksi.</li>
                                <li>
                                    Centang atribut yang ingin diubah (pola pembaruan selektif):
                                    <ul className="list-disc list-inside pl-4 mt-1 space-y-1 text-xs text-blue-900/90 dark:text-blue-200/90">
                                        <li><strong>Mata Pelajaran:</strong> Pilih dari daftar cepat atau ketik mapel kustom.</li>
                                        <li><strong>Jenjang / Kelas:</strong> Pilih dari kelas VII–XII, Fase A–F, atau ketik jenjang spesifik.</li>
                                        <li><strong>Label / Tag Materi:</strong> Tambahkan tag baru (misal: <code>#HOTS</code>, <code>#Sumatif</code>, <code>#Bab 1</code>) atau ganti seluruh tag lama.</li>
                                    </ul>
                                </li>
                                <li>Klik <strong>Simpan Perubahan Massal</strong>. Butir soal yang tidak dicentang atributnya akan tetap mempertahankan data aslinya.</li>
                            </ol>
                        </div>

                        {/* Step 3: Buat Naskah Ujian Baru Otomatis dari Bank */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-purple-200 dark:border-purple-800/60 bg-purple-50/50 dark:bg-purple-950/20 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-purple-800 dark:text-purple-300">
                                <span className="w-5 h-5 rounded-full bg-purple-600 dark:bg-purple-500 text-white text-[11px] flex items-center justify-center font-extrabold">3</span>
                                <span>Membuat Naskah Ujian Baru Otomatis dari Soal Terpilih:</span>
                            </div>
                            <p className="text-purple-900/80 dark:text-purple-200/80 leading-relaxed pl-7">
                                Menggabungkan bank butir soal menjadi naskah ujian semester baru tanpa perlu mengetik ulang dari awal:
                            </p>
                            <ol className="list-decimal list-inside space-y-1.5 text-purple-950 dark:text-purple-100 pl-7 leading-relaxed">
                                <li>Di Bank Soal, gunakan filter pencarian lalu tandai butir-butir soal yang akan diujikan.</li>
                                <li>Klik tombol <strong>Buat Ujian ({'{'}jumlah{'}'})</strong> di bilah aksi bawah.</li>
                                <li>
                                    Sistem membuka dialog konfigurasi ujian otomatis:
                                    <ul className="list-disc list-inside pl-4 mt-1 space-y-1 text-xs text-purple-900/90 dark:text-purple-200/90">
                                        <li><strong>Pengelompokan Otomatis:</strong> Soal otomatis dikelompokkan berdasarkan jenis (Pilihan Ganda, PG Kompleks, Menjodohkan, Esai, dll.) dengan nomor berurutan.</li>
                                        <li><strong>Distribusi Bobot:</strong> Sistem menghitung total skor estimasi (default 100) serta proporsi poin per butir.</li>
                                        <li><strong>Informasi Naskah:</strong> Tentukan Judul Ujian, Mata Pelajaran, Kelas, Alokasi Waktu, dan Petunjuk Ujian.</li>
                                    </ul>
                                </li>
                                <li>Pilih apakah ingin <em>Menimpa Editor Saat Ini</em> atau <em>Simpan Langsung ke Arsip Ujian</em>, lalu klik <strong>Buat Naskah Ujian Sekarang</strong>.</li>
                            </ol>
                        </div>

                        {/* Step 4: Mengambil Soal dari Editor */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">4</span>
                                <span>Menyisipkan Soal dari Bank ke Naskah Aktif:</span>
                            </div>
                            <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                                <li>Buka naskah ujian yang sedang disusun di menu <strong>Editor</strong>.</li>
                                <li>Klik tombol <strong>+ Ambil dari Bank Soal</strong> pada toolbar atas editor.</li>
                                <li>Gunakan filter mata pelajaran, kelas, tipe soal, atau kotak pencarian kata kunci.</li>
                                <li>Centang butir soal yang diinginkan lalu klik <strong>Sisipkan ke Naskah</strong>. Nomor soal dan kunci jawaban akan disesuaikan secara otomatis.</li>
                            </ol>
                        </div>

                        {/* Step 5: Ekspor & Impor Paket Komunitas */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">5</span>
                                <span>Berbagi & Impor Koleksi MGMP (.sgpkg):</span>
                            </div>
                            <p className="text-[var(--text-secondary)] leading-relaxed pl-7">
                                Bank soal Anda dapat diekspor menjadi berkas paket portabel <code>.sgpkg</code> melalui menu <strong>Pusat Berbagi MGMP</strong> untuk dibagikan ke rekan guru atau diimpor dari koleksi MGMP tanpa membutuhkan akun internet.
                            </p>
                        </div>
                    </div>

                    {navigate && (
                        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-primary)]">
                            <span className="text-xs text-[var(--text-muted)]">
                                Tersedia kontrol seleksi responsif di smartphone dan tampilan adaptif layar lebar.
                            </span>
                            <button
                                onClick={() => navigate('bank')}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] bg-[var(--bg-accent)] hover:bg-[var(--bg-accent-hover)] text-[var(--text-on-accent)] text-xs font-semibold shadow-xs transition-colors"
                            >
                                <BankIcon className="text-sm" />
                                <span>Buka Bank Soal Saya</span>
                            </button>
                        </div>
                    )}
                </div>
            )
        },
        {
            id: 'mgmp-package',
            category: 'COMMUNITY',
            title: 'Pusat Berbagi Soal Antar-Guru / MGMP & Berkas .sgpkg',
            icon: GlobeIcon,
            badge: 'Kolaborasi Portabel',
            badgeColor: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-300 border border-purple-200 dark:border-purple-800',
            readTime: '3 mnt baca',
            summary: 'Cara bertukar paket bank soal portabel (.sgpkg) antar-sekolah atau komunitas guru tanpa ketergantungan server.',
            keywords: ['mgmp', 'kkg', 'sgpkg', 'paket', 'komunitas', 'ekspor', 'impor', 'kurikulum', 'merdeka', 'madrasah'],
            actionLabel: 'Buka Pusat Berbagi MGMP',
            actionView: 'community',
            content: (navigate) => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>Pusat Berbagi Soal MGMP</strong> memungkinkan pertukaran dan distribusi paket butir soal berkualitas antar-guru, pengurus MGMP, KKG, maupun lintas sekolah secara mandiri tanpa bergantung pada server internet atau akun daring khusus.
                    </p>

                    {/* Step 1 */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">1</span>
                            <span>Mengenal Berkas Paket Soal (.sgpkg):</span>
                        </div>
                        <p className="text-[var(--text-secondary)] leading-relaxed pl-7">
                            <strong>.sgpkg (SoalGenius Package)</strong> adalah format file pertukaran bank soal terenkapsulasi ringan yang menyimpan teks soal lengkap, opsi pilihan ganda, kunci jawaban, wacana stimulus, pasangan menjodohkan, rumus KaTeX, serta metadata identitas MGMP penyusun.
                        </p>
                        <p className="text-[var(--text-secondary)] leading-relaxed pl-7">
                            Berkas <code>.sgpkg</code> dapat dibagikan dengan sangat mudah melalui <strong>WhatsApp, Flashdisk, Email, Telegram, Google Drive,</strong> atau <strong>Dropbox</strong>.
                        </p>
                    </div>

                    {/* Step 2 */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">2</span>
                            <span>Cara Mengekspor Paket Soal dari Bank Anda:</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                            <li>Buka menu <strong>Pusat Berbagi MGMP</strong> dari navigasi utama, lalu pilih tab <strong>Ekspor Paket Soal (.sgpkg)</strong>.</li>
                            <li>Lengkapi data paket: <em>Judul Paket, Mata Pelajaran, Jenjang/Kelas/Fase,</em> serta <em>Nama Penyusun / Asal MGMP</em>.</li>
                            <li>
                                <strong>Pilih Kurikulum:</strong> Pilih daftar standar (Kurikulum Merdeka, Kemenag/Madrasah, K13, Cambridge) atau pilih <strong>"Lainnya (Kustom / Tulis Sendiri...)"</strong> untuk mengetik nama kurikulum spesifik sekolah Anda.
                            </li>
                            <li>Gunakan <strong>Filter Pencarian Cepat</strong> (kata kunci, mapel, kelas, tipe soal) dan klik <em>"+ Pilih Semua Hasil Filter"</em> untuk mencentang butir soal secara efisien.</li>
                            <li>Klik tombol <strong>Unduh Berkas Paket (.sgpkg)</strong>. File siap dibagikan ke rekan guru!</li>
                        </ol>
                    </div>

                    {/* Step 3 */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">3</span>
                            <span>Cara Mengimpor Berkas .sgpkg:</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                            <li>Masuk ke menu <strong>Pusat Berbagi MGMP</strong>, pilih tab <strong>Impor Berkas Paket (.sgpkg / .json)</strong>.</li>
                            <li>Unggah berkas <code>.sgpkg</code> yang Anda terima dari WhatsApp atau flashdisk.</li>
                            <li>Tinjau butir soal menggunakan filter tipe soal dan bilah pencarian teks.</li>
                            <li>Klik <strong>Simpan Butir Terpilih ke Bank Soal</strong> untuk memasukkannya ke penyimpanan lokal Anda.</li>
                        </ol>
                    </div>

                    {navigate && (
                        <div className="pt-2 flex justify-end">
                            <button
                                onClick={() => navigate('community')}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] bg-[var(--bg-accent)] hover:bg-[var(--bg-accent-hover)] text-[var(--text-on-accent)] text-xs font-semibold shadow-xs transition-colors"
                            >
                                <GlobeIcon className="text-sm" />
                                <span>Buka Pusat Berbagi MGMP Sekarang</span>
                            </button>
                        </div>
                    )}
                </div>
            )
        },
        {
            id: 'visual-presets',
            category: 'PRESET',
            title: 'Preset Tata Letak & Gaya Visual Ujian (1-Klik)',
            icon: PaletteIcon,
            badge: 'Estetika & Standar',
            badgeColor: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800',
            readTime: '2 mnt baca',
            summary: 'Ganti seketika format visual naskah: Madrasah (Basmalah/Hijaiyah), Kurikulum Merdeka, Cambridge, dan Eco-Compact.',
            keywords: ['preset', 'gaya', 'visual', 'madrasah', 'kemenag', 'cambridge', 'kurikulum merdeka', 'basmalah', 'hijaiyah', 'kop', 'garis'],
            actionLabel: 'Atur Preset di Pengaturan',
            actionView: 'settings',
            content: (navigate) => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>Preset Tata Letak & Gaya Visual</strong> memungkinkan Anda mengubah keseluruhan estetika, tipografi, format kop, dan ornamen naskah ujian hanya dalam 1-klik tanpa perlu mengatur font, margin, spasi, dan batas kop secara manual.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                                <MoonStarsIcon className="text-base text-emerald-600" />
                                <span>Madrasah / Kemenag</span>
                            </div>
                            <p className="text-emerald-900/80 dark:text-emerald-200/80 text-xs leading-relaxed">
                                Font formal <strong>Amiri Serif</strong>, kaligrafi <strong>Basmalah & Hamdalah</strong>, opsi penomoran Hijaiyah (أ, ب, ج, د, هـ), dan garis pembatas kop ganda resmi.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-blue-200 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/20 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-blue-800 dark:text-blue-300">
                                <MortarboardIcon className="text-base text-blue-600" />
                                <span>Kurikulum Merdeka</span>
                            </div>
                            <p className="text-blue-900/80 dark:text-blue-200/80 text-xs leading-relaxed">
                                Tipografi bersih sans-serif (<strong>Liberation Sans</strong>), kotak stimulus literasi berformat <strong>Modern Callout Card</strong> dengan garis aksen elegan.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-purple-200 dark:border-purple-800/60 bg-purple-50/50 dark:bg-purple-950/20 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-purple-800 dark:text-purple-300">
                                <GlobeIcon className="text-base text-purple-600" />
                                <span>Cambridge Style (Internasional)</span>
                            </div>
                            <p className="text-purple-900/80 dark:text-purple-200/80 text-xs leading-relaxed">
                                Tipografi klasik <strong>Liberation Serif</strong>, kotak identitas kandidat resmi (Centre Number & Candidate Number), serta lencana bobot poin <code className="bg-purple-100 dark:bg-purple-900/40 px-1 py-0.5 rounded font-bold text-purple-700 dark:text-purple-300">[1 mark]</code>.
                            </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-card)] border border-slate-200 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/30 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                                <TreeIcon className="text-base text-slate-600" />
                                <span>Klasik Kedinasan & Eco-Compact</span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                                Garis pembatas tebal-tipis ganda khas dinas pendidikan, serta opsi hemat kertas (margin 10mm, font kompak) untuk menekan biaya fotokopi.
                            </p>
                        </div>
                    </div>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <span className="font-bold text-[var(--text-primary)]">Cara Menerapkan & Menyesuaikan Preset:</span>
                        <ul className="list-disc list-inside space-y-1 text-[var(--text-secondary)] leading-relaxed">
                            <li><strong>Dari Layar Pratinjau (Preview):</strong> Klik tombol <strong>Gaya Visual</strong> pada toolbar atas, pilih preset, dan klik <em>Terapkan</em>.</li>
                            <li><strong>Dari Menu Pengaturan:</strong> Buka <strong>Pengaturan → Preset Gaya</strong> untuk menerapkan gaya default serta mengatur toggle Basmalah/Hamdalah, gaya garis kop, dan opsi Hijaiyah.</li>
                            <li><strong>Kustomisasi Font Terpisah:</strong> Setelah memilih preset, Anda tetap bebas mengganti font Kop Surat, Soal, dan Arab secara independen melalui menu <strong>Pengaturan → Kertas &amp; Tipografi</strong>.</li>
                        </ul>
                    </div>
                </div>
            )
        },
        {
            id: 'advanced-typography-fonts',
            category: 'PRESET',
            title: 'Mengatur Font Kop Surat, Naskah Soal, & Teks Arab',
            icon: BoldIcon,
            badge: 'Tipografi Pro',
            badgeColor: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800',
            readTime: '3 mnt baca',
            summary: 'Atur font terpisah untuk Kop Surat, Naskah Soal (padanan Times New Roman, Calibri, Arial, Cambria), dan 12 pilihan font Arab Google Fonts.',
            keywords: ['font', 'tipografi', 'kop', 'kop surat', 'soal', 'arab', 'google font', 'microsoft', 'times new roman', 'calibri', 'arial', 'cambria', 'georgia', 'tinos', 'carlito', 'arimo', 'caladea', 'amiri', 'scheherazade', 'cairo', 'kufi', 'ruqaa', 'docx'],
            actionLabel: 'Atur Font di Pengaturan',
            actionView: 'settings',
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>Pengaturan Font Lanjutan</strong> memungkinkan Anda membedakan jenis huruf antara <strong>Kop Surat</strong>, <strong>Naskah &amp; Butir Soal</strong>, serta <strong>Teks Arab / Basmalah / Hijaiyah</strong> secara independen dengan pratinjau langsung di layar.
                    </p>

                    {/* 1. Tiga Lapisan Font Terpisah */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">1</span>
                            <span>Mengatur 3 Jenis Font Secara Terpisah:</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                            <li>Buka menu <strong>Pengaturan → Tab Kertas &amp; Tipografi</strong> (tersedia juga pintasan <em>Font Khusus Kop Surat</em> di tab <strong>Kop Surat</strong>).</li>
                            <li>
                                Sesuaikan tiga pemilih font berikut sesuai kebutuhan naskah:
                                <ul className="list-disc list-inside pl-4 mt-1 space-y-1 text-xs">
                                    <li><strong>1. Font Kop Surat:</strong> Pilih <em>Sama dengan Font Naskah Soal</em> atau pilih font berbeda (misal <em>Montserrat</em>, <em>Plus Jakarta Sans</em>, <em>Cinzel</em>, atau <em>Noto Kufi Arabic</em>) agar kop lembaga tampil menonjol.</li>
                                    <li><strong>2. Font Naskah &amp; Butir Soal:</strong> Mengatur seluruh teks soal, pilihan jawaban, instruksi, tabel, dan identitas siswa.</li>
                                    <li><strong>3. Font Teks Arab, Basmalah &amp; Hijaiyah:</strong> Otomatis digunakan pada kaligrafi Basmalah, Hamdalah, opsi huruf Hijaiyah (أ، ب، ج، د), maupun potongan ayat/kata Arab di tengah soal Bahasa Indonesia.</li>
                                </ul>
                            </li>
                            <li>Periksa hasilnya langsung pada kotak <strong>Pratinjau Langsung Tipografi Kertas Ujian</strong> di bagian bawah, lalu klik <strong>Simpan Pengaturan</strong>.</li>
                        </ol>
                    </div>

                    {/* 2. Padanan Google Fonts <-> Microsoft Office */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-blue-900 dark:text-blue-200">
                            <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] flex items-center justify-center font-extrabold">2</span>
                            <span>Daftar Google Fonts Padanan Microsoft Office (Ekspor Word Akurat):</span>
                        </div>
                        <p className="text-xs text-blue-950/80 dark:text-blue-200/80 leading-relaxed pl-7">
                            Seluruh font di bawah ini dimuat otomatis dari Google Fonts agar tampilan PDF/cetak presisi, dan saat Anda mengekspor ke <strong>Microsoft Word (.docx)</strong> sistem otomatis memetakannya ke font asli MS Office:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-0 sm:pl-7 text-xs">
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                                <span className="font-bold text-[var(--text-primary)] block">Tinos / Liberation Serif</span>
                                <span className="text-[11px] text-[var(--text-secondary)]">Padanan <strong>Times New Roman</strong> (Standar Ujian Nasional)</span>
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                                <span className="font-bold text-[var(--text-primary)] block">Arimo / Liberation Sans</span>
                                <span className="text-[11px] text-[var(--text-secondary)]">Padanan <strong>Arial</strong> (Sans-serif bersih &amp; tegas)</span>
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                                <span className="font-bold text-[var(--text-primary)] block">Carlito</span>
                                <span className="text-[11px] text-[var(--text-secondary)]">Padanan <strong>Calibri</strong> (Standar MS Word modern &amp; hemat baris)</span>
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                                <span className="font-bold text-[var(--text-primary)] block">Caladea</span>
                                <span className="text-[11px] text-[var(--text-secondary)]">Padanan <strong>Cambria</strong> (Serif akademik &amp; Matematika/IPA)</span>
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                                <span className="font-bold text-[var(--text-primary)] block">Gelasio &amp; EB Garamond</span>
                                <span className="text-[11px] text-[var(--text-secondary)]">Padanan <strong>Georgia</strong> &amp; <strong>Garamond</strong> (Editorial/Literasi)</span>
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                                <span className="font-bold text-[var(--text-primary)] block">Cousine</span>
                                <span className="text-[11px] text-[var(--text-secondary)]">Padanan <strong>Courier New</strong> (Monospace kode/Informatika)</span>
                            </div>
                        </div>
                        <p className="text-[11px] text-blue-900/80 dark:text-blue-200/80 pl-7">
                            Tersedia juga font modern &amp; display tambahan seperti <em>Plus Jakarta Sans, Inter, Open Sans, Roboto, Lato, Montserrat, Merriweather, PT Serif, Cinzel,</em> dan <em>Playfair Display</em>.
                        </p>
                    </div>

                    {/* 3. 12 Pilihan Font Arab */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2">
                        <div className="flex items-center gap-2 font-bold text-emerald-900 dark:text-emerald-200">
                            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] flex items-center justify-center font-extrabold">3</span>
                            <span>12 Pilihan Font Arab Madrasah &amp; Al-Qur&apos;an:</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 text-xs text-emerald-950/90 dark:text-emerald-100/90 pl-7 leading-relaxed">
                            <li><strong>Naskh Klasik &amp; Ayat:</strong> <em>Amiri</em> (standar kitab Kemenag), <em>Amiri Quran</em> (mushaf &amp; tajwid), <em>Scheherazade New</em> (harakat tinggi sangat jelas), <em>Noto Naskh Arabic</em>, <em>Lateef</em> (ramah siswa MI/SD), dan <em>Harmattan</em> (tebal ramah fotokopi).</li>
                            <li><strong>Kufi &amp; Modern (Kop/Bilingual):</strong> <em>Noto Kufi Arabic</em>, <em>Reem Kufi</em>, <em>Cairo</em>, <em>Tajawal</em>, dan <em>Readex Pro</em>.</li>
                            <li><strong>Kaligrafi Tulisan Tangan:</strong> <em>Aref Ruqaa</em> untuk judul khat Ruq&apos;ah, Basmalah, maupun naskah seni kaligrafi.</li>
                        </ul>
                    </div>
                </div>
            )
        },
        {
            id: 'smart-page-fit',
            category: 'PRESET',
            title: 'Pas Halaman (Smart Page Fit) & Penghemat Kertas',
            icon: SparklesIcon,
            badge: 'Hemat Kertas',
            badgeColor: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
            readTime: '2 mnt baca',
            summary: 'Hitung otomatis ukuran font, spasi baris, margin, dan 2 kolom agar naskah ujian pas tepat dengan target jumlah halaman.',
            keywords: ['smart fit', 'pas halaman', 'hemat kertas', 'fotokopi', 'margin', 'font size', '2 kolom', 'sejajar'],
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>Smart Page Fit (Pas Halaman)</strong> menyelesaikan masalah klasik guru: naskah soal yang "menggantung" ke halaman berikutnya (misalnya 2 halaman lewat sedikit sehingga menjadi 3 lembar). Anda dapat mengompres atau memperluas tata letak secara cerdas agar pas dengan target lembar fotokopi yang diinginkan.
                    </p>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <span className="font-bold text-[var(--text-primary)]">Langkah Menggunakan Smart Page Fit:</span>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] leading-relaxed">
                            <li>Buka naskah ujian dan masuk ke halaman <strong>Pratinjau (Preview)</strong>.</li>
                            <li>Pada toolbar atas, klik tombol <strong>Pas Halaman (Smart Fit)</strong> (ikon bintang berkilau).</li>
                            <li>Pilih salah satu metode:
                                <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                                    <li><strong>Pas Otomatis (Smart Fit):</strong> Sistem menganalisis volume naskah dan otomatis merekomendasikan parameter optimal sesuai target halaman.</li>
                                    <li><strong>Preset Cepat:</strong> Pilih <em>Hemat Kertas Ekstrem (10pt, 2 Kolom)</em>, <em>Rapat & Efisien (11pt)</em>, atau <em>Standar Ujian (12pt)</em>.</li>
                                    <li><strong>Kustom Manual:</strong> Atur slider font (9–16 pt), spasi baris (1.0–1.8), margin kertas (5–25 mm), dan 2 kolom secara interaktif.</li>
                                </ul>
                            </li>
                            <li>Klik tombol <strong>Terapkan Tata Letak</strong> untuk menyimpan perubahan.</li>
                        </ol>
                    </div>

                    <div className="p-3.5 rounded-[var(--radius-card)] bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 space-y-1">
                        <span className="font-bold flex items-center gap-1.5">
                            <i className="bi bi-lightbulb-fill text-amber-500"></i> Tips Efisiensi Kertas Fotokopi:
                        </span>
                        <p className="text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
                            Untuk soal pilihan ganda dengan 25–40 butir, aktifkan opsi <strong>2 Kolom Lembar</strong> dan centang <strong>Opsi Pilihan Ganda 2 Kolom (A & B sejajar)</strong>. Ini dapat memangkas kebutuhan kertas fotokopi hingga 40-50% tanpa mengorbankan keterbacaan siswa.
                        </p>
                    </div>
                </div>
            )
        },
        {
            id: 'ljk-correction',
            category: 'LJK',
            title: 'Cetak LJK Hemat Kertas & Koreksi Scan Kamera (Termasuk Multi-Paket)',
            icon: SparklesIcon,
            badge: 'Penilaian Cepat & Akurat',
            badgeColor: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
            readTime: '4 mnt baca',
            summary: 'Cetak template LJK hemat kertas (2-in-1 A4), panduan scan kamera/unggah foto, serta alur koreksi ujian multi-paket (Paket A & B).',
            keywords: ['ljk', 'koreksi', 'scan', 'kamera', 'webcam', 'rekap nilai', 'analisis butir', 'lembar jawab', 'multi paket', 'paket a', 'paket b'],
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>Lembar Jawab Komputer (LJK) & Pemeriksa Cerdas</strong> memungkinkan guru mencetak lembar jawaban standar dengan tata letak hemat kertas, lalu menilai hasil jawaban siswa secara instan menggunakan kamera HP, webcam laptop, atau unggahan berkas foto/scan.
                    </p>

                    <div className="space-y-3">
                        {/* Section 1: Cetak Template LJK */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">1</span>
                                <span>Mencetak Template Lembar Jawaban (LJK):</span>
                            </div>
                            <ul className="list-disc list-inside space-y-1 text-[var(--text-secondary)] pl-7 leading-relaxed">
                                <li>Buka naskah ujian di <strong>Editor</strong> atau <strong>Pratinjau Cetak</strong> → Klik tombol <strong>Lembar Jawab (LJK)</strong>.</li>
                                <li>Pilih model tata letak: <strong>2 Lembar / A4 Split</strong> (Rekomendasi hemat 50% kertas), <strong>1 Lembar Penuh</strong>, atau <strong>4 Lembar Mini</strong>.</li>
                                <li>Tentukan kapasitas soal (25, 30, 40, 50 butir) dan pilihan opsi jawaban (A–D atau A–E).</li>
                                <li>Klik <strong>Cetak LJK / Simpan PDF</strong> untuk menggandakan lembar bagi siswa.</li>
                            </ul>
                        </div>

                        {/* Section 2: Koreksi Scan Kamera */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">2</span>
                                <span>Alur Penilaian Otomatis (Scan Kamera / Foto):</span>
                            </div>
                            <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                                <li>Buka naskah ujian terkait, lalu klik menu <strong>Koreksi LJK (Scan Nilai)</strong>.</li>
                                <li>Pilih metode pemindaian: <strong>Kamera Langsung</strong> (arahkan 4 jangkar sudut LJK ke bingkai kamera) atau <strong>Unggah Foto Lembar Siswa</strong>.</li>
                                <li>Sistem mendeteksi bulatan jawaban siswa, membandingkannya dengan kunci jawaban master, dan menghitung jumlah Benar, Salah, serta Nilai Akhir (0–100).</li>
                                <li>Gunakan panel review untuk memeriksa jika ada bulatan siswa yang terlalu tipis atau salah hapus, lalu klik <strong>Simpan Nilai Siswa</strong>.</li>
                            </ol>
                        </div>

                        {/* Section 3: Prosedur Koreksi Multi-Paket (Paket A & Paket B) */}
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-300">
                                <span className="w-5 h-5 rounded-full bg-amber-600 dark:bg-amber-500 text-white text-[11px] flex items-center justify-center font-extrabold">3</span>
                                <span>Prosedur Koreksi Ujian Multi-Paket (Paket A, Paket B, dst.):</span>
                            </div>
                            <ol className="list-decimal list-inside space-y-2 text-amber-950 dark:text-amber-100 pl-7 leading-relaxed">
                                <li>
                                    <strong>Kelompokkan Berkas LJK Siswa:</strong> Pisahkan tumpukan lembar jawaban siswa berdasarkan paket soal yang mereka kerjakan (tumpukan Paket A dan tumpukan Paket B).
                                </li>
                                <li>
                                    <strong>Koreksi Naskah Paket A:</strong>
                                    <ul className="list-disc list-inside pl-4 mt-1 space-y-1 text-xs text-amber-900/90 dark:text-amber-200/90">
                                        <li>Buka naskah <em>Ujian Paket A</em> di aplikasi &rarr; Buka <strong>Koreksi LJK</strong>.</li>
                                        <li>Scan seluruh tumpukan lembar jawaban siswa Paket A. Nilai otomatis dicocokkan dengan kunci Paket A.</li>
                                        <li>Unduh rekapan nilai Excel/CSV untuk kelompok Paket A.</li>
                                    </ul>
                                </li>
                                <li>
                                    <strong>Koreksi Naskah Paket B:</strong>
                                    <ul className="list-disc list-inside pl-4 mt-1 space-y-1 text-xs text-amber-900/90 dark:text-amber-200/90">
                                        <li>Kembali ke <strong>Arsip Ujian</strong> &rarr; Buka naskah <em>Ujian Paket B</em> &rarr; Buka <strong>Koreksi LJK</strong>.</li>
                                        <li>Scan seluruh tumpukan lembar jawaban siswa Paket B. Nilai otomatis dicocokkan dengan kunci Paket B.</li>
                                        <li>Unduh rekapan nilai Excel/CSV untuk kelompok Paket B.</li>
                                    </ul>
                                </li>
                            </ol>
                        </div>
                    </div>
                </div>
            )
        },
        {
            id: 'katex-formula',
            category: 'QUESTIONS',
            title: 'Penulisan Rumus Matematika, Fisika, Kimia (KaTeX)',
            icon: BookIcon,
            badge: 'Rumus Presisi',
            badgeColor: 'bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-300 border border-sky-200 dark:border-sky-800',
            readTime: '2 mnt baca',
            summary: 'Gunakan sintaks KaTeX cepat untuk rumus pecahan, akar, eksponen, matriks, dan simbol sains.',
            keywords: ['katex', 'rumus', 'matematika', 'fisika', 'kimia', 'pecahan', 'akar', 'pangkat', 'simbol', 'latex'],
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        SoalGenius terintegrasi dengan <strong>KaTeX</strong> untuk merender rumus matematika secara instan, tajam, dan siap cetak resolusi tinggi. Anda bisa mengeklik ikon Kalkulator (Matematika) di toolbar editor atau mengetik sintaks langsung.
                    </p>

                    <div className="space-y-2">
                        <span className="font-bold text-[var(--text-primary)]">Contoh Sintaks Populer:</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
                                    <span>PECAHAN & AKAR</span>
                                    <button
                                        onClick={() => handleCopy('\\frac{a}{b} + \\sqrt{x^2 + y^2}', 'katex-1')}
                                        className="text-[var(--text-accent)] hover:underline flex items-center gap-1"
                                    >
                                        {copiedIndex === 'katex-1' ? <CheckIcon className="text-emerald-500" /> : <i className="bi bi-clipboard"></i>}
                                        <span>{copiedIndex === 'katex-1' ? 'Tersalin' : 'Salin'}</span>
                                    </button>
                                </div>
                                <code className="block p-2 rounded bg-[var(--bg-primary)] font-mono text-[11px] text-[var(--text-primary)] overflow-x-auto">
                                    {"\\frac{a}{b} + \\sqrt{x^2 + y^2}"}
                                </code>
                            </div>

                            <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
                                    <span>INTEGRAL & LIMIT</span>
                                    <button
                                        onClick={() => handleCopy('\\int_{0}^{\\infty} f(x)dx \\quad \\lim_{x \\to 0}', 'katex-2')}
                                        className="text-[var(--text-accent)] hover:underline flex items-center gap-1"
                                    >
                                        {copiedIndex === 'katex-2' ? <CheckIcon className="text-emerald-500" /> : <i className="bi bi-clipboard"></i>}
                                        <span>{copiedIndex === 'katex-2' ? 'Tersalin' : 'Salin'}</span>
                                    </button>
                                </div>
                                <code className="block p-2 rounded bg-[var(--bg-primary)] font-mono text-[11px] text-[var(--text-primary)] overflow-x-auto">
                                    {"\\int_{0}^{\\infty} f(x)dx \\quad \\lim_{x \\to 0}"}
                                </code>
                            </div>
                        </div>
                    </div>

                    <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-xs text-[var(--text-secondary)] space-y-1">
                        <span className="font-bold text-[var(--text-primary)]">Mode Inline vs Blok:</span>
                        <p>Ketik <code>$x^2$</code> untuk menyatukan rumus di dalam baris kalimat, atau <code>$$x^2$$</code> untuk menempatkan rumus besar di tengah baris baru.</p>
                    </div>
                </div>
            )
        },
        {
            id: 'ai-question-generator-guide',
            category: 'AI',
            title: 'Panduan AI Generator Soal (Pollinations, OpenRouter & Gemini)',
            icon: StarsIcon,
            badge: 'Kecerdasan Buatan',
            badgeColor: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-300 border border-purple-200 dark:border-purple-800',
            readTime: '3 mnt baca',
            summary: 'Pembuatan butir soal otomatis berbasis materi, jenjang kelas, dan tingkat kesulitan HOTS dengan 3 opsi penyedia model AI.',
            keywords: ['ai', 'generator', 'kecerdasan buatan', 'pollinations', 'openrouter', 'gemini', 'api key', 'hots', 'stimulus', 'pilihan ganda', 'esai', 'byok', 'buat soal', 'otomatis', 'kurikulum'],
            actionLabel: 'Buka Editor Naskah',
            actionView: 'editor',
            content: (navigate) => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>AI Generator Soal</strong> membantu Bapak/Ibu guru merancang draf naskah ujian berkualitas secara instan. Cukup masukkan topik atau materi pembelajaran, pilih jenjang kelas, tingkat kesulitan, serta format soal yang diinginkan—sistem AI akan menyusun butir soal lengkap dengan pilihan opsi dan kunci jawaban yang langsung disisipkan ke naskah editor.
                    </p>

                    {/* 3 Penyedia AI */}
                    <div className="space-y-2">
                        <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                            <StarsIcon className="text-purple-600 dark:text-purple-400" />
                            <span>Pilihan 3 Penyedia AI (Multi-Provider):</span>
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-emerald-500/30 space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-emerald-700 dark:text-emerald-400">1. Pollinations.ai</span>
                                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 uppercase">Gratis & Instan</span>
                                </div>
                                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                    Dapat langsung digunakan <strong>tanpa registrasi</strong> dan <strong>tanpa API Key</strong>. Sangat praktis untuk membuat 1–5 soal cepat kapan saja.
                                </p>
                            </div>

                            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-indigo-500/30 space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-indigo-700 dark:text-indigo-400">2. OpenRouter AI</span>
                                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-300 uppercase">BYOK / Fleksibel</span>
                                </div>
                                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                    Mendukung ratusan model AI mutakhir (<strong>Llama 3.3, DeepSeek R1/V3, Gemini 2.0 Flash Free, Qwen 2.5</strong>) menggunakan API Key OpenRouter pribadi.
                                </p>
                            </div>

                            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-purple-500/30 space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-purple-700 dark:text-purple-400">3. Google Gemini</span>
                                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-300 uppercase">AI Studio</span>
                                </div>
                                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                    Model resmi <strong>Gemini 2.5 Flash</strong> dengan kecepatan kilat dan penalaran mendalam menggunakan API Key gratis dari Google AI Studio.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Langkah Konfigurasi & Default Provider */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">1</span>
                            <span>Menentukan Penyedia AI Default & Mengatur Kunci API:</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                            <li>Buka menu <strong>Pengaturan</strong> lalu pilih tab <strong>AI</strong>.</li>
                            <li>
                                Pada bagian <strong>Penyedia AI Default (Otomatis Aktif)</strong>, klik salah satu kartu penyedia yang ingin Anda jadikan bawaan utama:
                                <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-[11px]">
                                    <li><strong>Pollinations.ai:</strong> Pilihan tercepat tanpa perlu kunci API.</li>
                                    <li><strong>OpenRouter:</strong> Masukkan API Key OpenRouter Anda (didukung pemilihan model cepat & uji koneksi).</li>
                                    <li><strong>Google Gemini:</strong> Masukkan API Key Gemini dari Google AI Studio.</li>
                                </ul>
                            </li>
                            <li>Klik tombol <strong>Uji Koneksi</strong> untuk memverifikasi API Key, lalu klik <strong>Simpan Pengaturan</strong>.</li>
                            <li>Penyedia AI default ini akan otomatis langsung terpilih ketika Anda membuka modal AI Generator di Editor.</li>
                        </ol>
                    </div>

                    {/* Langkah Pembuatan Soal di Editor */}
                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-[11px] flex items-center justify-center font-extrabold">2</span>
                            <span>Langkah Membuat Soal Otomatis di Editor:</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                            <li>Masuk ke lembar naskah ujian di menu <strong>Editor</strong>.</li>
                            <li>Pada bilah aksi bagian bawah, klik tombol <strong>AI Generator</strong> (ikon bintang) di samping tombol <em>Tambah Soal</em>.</li>
                            <li>
                                Periksa menu dropdown <strong>Penyedia AI</strong> (sudah otomatis terpilih penyedia default Anda, atau Anda dapat menggantinya sewaktu-waktu).
                            </li>
                            <li>
                                Tuliskan <strong>Topik / Materi Pembelajaran</strong> dengan jelas (contoh: <em>Hukum Kekekalan Massa Lavoisier, Perang Diponegoro dan Strategi Benteng Stelsel, Struktur Membran Sel</em>).
                            </li>
                            <li>Tentukan <strong>Jenjang / Kelas</strong> (contoh: <em>SMP Kelas 8</em>, <em>SMA Kelas 11</em>).</li>
                            <li>Pilih <strong>Tingkat Kesulitan</strong>: <em>Mudah</em>, <em>Sedang</em>, <em>Sukar</em>, atau <em>HOTS (Berpikir Tingkat Tinggi)</em>.</li>
                            <li>
                                Tentukan <strong>Jenis Soal</strong> (<em>Pilihan Ganda</em>, <em>Esai / Uraian</em>, <em>Isian Singkat</em>, atau <em>Benar / Salah</em>) dan <strong>Jumlah Soal</strong> yang diinginkan (1–10 butir).
                            </li>
                            <li>
                                Klik <strong>Buat Soal Sekarang</strong>. Sistem AI akan merumuskan butir soal, melengkapi opsi pilihan, dan menetapkan master kunci jawaban yang tepat langsung ke dalam naskah Anda.
                            </li>
                        </ol>
                    </div>

                    {/* Tips & Praktik Terbaik Soal HOTS */}
                    <div className="p-3.5 rounded-[var(--radius-card)] bg-gradient-to-br from-purple-500/5 via-indigo-500/5 to-transparent border border-purple-200 dark:border-purple-850 space-y-2">
                        <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                            <SparklesIcon className="text-purple-600 dark:text-purple-400 text-sm" />
                            <span>Tips Menghasilkan Soal HOTS & Stimulus Kontekstual:</span>
                        </span>
                        <ul className="list-disc list-inside space-y-1 text-[var(--text-secondary)] pl-2 text-xs leading-relaxed">
                            <li>
                                <strong>Sertakan konteks stimulus di kolom topik:</strong> Tuliskan misalnya: <em>"Fotosintesis dengan stimulus data tabel laju gelembung Hydrilla pada berbagai intensitas cahaya"</em> untuk merangsang penalaran berbasis data.
                            </li>
                            <li>
                                <strong>Format Rumus Matematika / KaTeX:</strong> AI otomatis menyusun rumus dalam format LaTeX seperti <code>$E = mc^2$</code> atau <code>$\frac&#123;a&#125;&#123;b&#125;$</code> yang langsung ter-render cantik di naskah dan cetakan.
                            </li>
                            <li>
                                <strong>Koreksi & Personalisasi:</strong> Butir soal hasil AI dapat langsung diedit di lembar kerja editor, ditambahkan gambar diagram atau tabel, maupun disimpan permanen ke Bank Soal.
                            </li>
                        </ul>
                    </div>

                    {/* Quick Action Navigation */}
                    {navigate && (
                        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--border-primary)]">
                            <span className="text-[11px] text-[var(--text-muted)]">
                                Siap merancang butir soal dengan bantuan AI?
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => navigate('settings')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] border border-[var(--border-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold transition-colors"
                                >
                                    <SettingsIcon className="text-xs" />
                                    <span>Atur AI di Pengaturan</span>
                                </button>
                                <button
                                    onClick={() => navigate('editor')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-control)] bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition-colors"
                                >
                                    <StarsIcon className="text-xs" />
                                    <span>Buka Editor Naskah</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )
        },
        {
            id: 'smart-import',
            category: 'AI',
            title: 'Smart Import (Salin-Tempel dari Word & PDF)',
            icon: BookIcon,
            badge: 'Parser Otomatis',
            badgeColor: 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
            readTime: '2 mnt baca',
            summary: 'Salin puluhan teks mentah dari file Word/PDF lama dan ubah menjadi butir soal terstruktur dalam hitungan detik.',
            keywords: ['import', 'word', 'pdf', 'copas', 'paste', 'parser', 'kunci', 'nomor', 'arab'],
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Fitur <strong>Smart Import</strong> memungkinkan Anda memindahkan puluhan soal sekaligus dari file Word (.docx), PDF, atau Notepad dengan cara menyalin (copy) teks mentahnya lalu menempelkannya (paste) ke kotak import.
                    </p>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <span className="font-bold text-[var(--text-primary)]">Format Penulisan yang Didukung Otomatis:</span>
                        <div className="p-3 rounded bg-[var(--bg-primary)] border border-[var(--border-primary)] font-mono text-[11px] text-[var(--text-primary)] space-y-2">
                            <div>
                                <span className="text-[var(--text-muted)]"># Soal Pilihan Ganda:</span><br />
                                1. Apa ibu kota negara Indonesia?<br />
                                A. Bandung<br />
                                B. Jakarta<br />
                                C. Surabaya<br />
                                D. Medan<br />
                                Kunci: B
                            </div>
                            <hr className="border-[var(--border-primary)]" />
                            <div>
                                <span className="text-[var(--text-muted)]"># Soal Uraian / Esai:</span><br />
                                2. Sebutkan 3 hukum Newton tentang gerak!<br />
                                Jawab: Hukum I Newton (Kelembaman), Hukum II (F=m.a), Hukum III (Aksi-Reaksi).
                            </div>
                        </div>
                    </div>

                    <div className="p-3 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] space-y-1">
                        <span className="font-bold text-[var(--text-primary)]">Fitur Deteksi Cerdas:</span>
                        <p>Sistem otomatis mengenali pilihan ABCD, mengonversi angka Arab (<code className="bg-[var(--bg-tertiary)] px-1 py-0.5 rounded">١, ٢</code>) menjadi angka standar, dan menormalkan opsi abjad Arab (<code className="bg-[var(--bg-tertiary)] px-1 py-0.5 rounded">أ, ب, ج, د</code>) secara otomatis.</p>
                    </div>
                </div>
            )
        },
        {
            id: 'cloudflare-r2-d1-realtime',
            category: 'CLOUD',
            title: 'Sinkronisasi Realtime Cloudflare R2 + D1 (Multi-Perangkat)',
            icon: LightningIcon,
            badge: 'Realtime Sync',
            badgeColor: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-300 border border-orange-200 dark:border-orange-800',
            readTime: '4 mnt baca',
            summary: 'Sinkronisasi data naskah & Bank Soal lintas laptop/HP secara realtime menggunakan Cloudflare Worker, D1 (revisi instan), dan R2 (snapshot).',
            keywords: ['cloudflare', 'r2', 'd1', 'realtime', 'worker', 'sync', 'sinkronisasi', 'multi perangkat', 'database', 'sql'],
            actionLabel: 'Atur Cloudflare R2 + D1',
            actionView: 'settings',
            content: (navigate) => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Integrasi <strong>Cloudflare R2 + D1</strong> memungkinkan sinkronisasi <strong>realtime</strong> antar-perangkat (misal laptop sekolah, PC rumah, dan HP/tablet) dengan biaya gratis dari paket Free Tier Cloudflare.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-orange-200 dark:border-orange-800/60 bg-orange-50/40 dark:bg-orange-950/20 space-y-1">
                            <span className="font-bold text-orange-800 dark:text-orange-300 block">Peran Cloudflare D1 (SQL Edge)</span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Menyimpan nomor revisi (<code>v1, v2, v3...</code>), checksum, jumlah soal, dan riwayat perubahan sehingga aplikasi bisa mengecek pembaruan dalam ~20ms secara ringan.
                            </p>
                        </div>
                        <div className="p-3.5 rounded-[var(--radius-card)] border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-1">
                            <span className="font-bold text-amber-800 dark:text-amber-300 block">Peran Cloudflare R2 (Object Storage)</span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Menyimpan snapshot lengkap naskah ujian, gambar ilustrasi, rumus, dan Bank Soal Anda secara aman tanpa biaya egress/unduh.
                            </p>
                        </div>
                    </div>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-orange-600 text-white text-[11px] flex items-center justify-center font-extrabold">1</span>
                            <span>Langkah Setup di Dashboard Cloudflare (Sekali Saja):</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                            <li>Login ke <strong>dash.cloudflare.com</strong>, buat <strong>R2 Bucket</strong> baru (contoh nama: <code>soalgenius-sync</code>).</li>
                            <li>Masuk ke menu <strong>Workers &amp; Pages → D1 SQL Database</strong>, buat database D1 baru (contoh: <code>soalgenius-db</code>), lalu jalankan skema SQL di bawah pada tab Console D1.</li>
                            <li>Buat <strong>Worker</strong> baru, salin kode Worker di bawah ke editor Worker, lalu klik <strong>Deploy</strong>.</li>
                            <li>Masuk ke <strong>Settings → Bindings</strong> pada Worker Anda dan tambahkan:
                                <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-xs">
                                    <li><strong>D1 Database Binding:</strong> Variable name = <code>DB</code> → pilih <code>soalgenius-db</code>.</li>
                                    <li><strong>R2 Bucket Binding:</strong> Variable name = <code>BUCKET</code> → pilih <code>soalgenius-sync</code>.</li>
                                    <li><strong>Variable / Secret:</strong> Name = <code>SYNC_SECRET</code> → isi dengan token/sandi rahasia pilihan Anda.</li>
                                </ul>
                            </li>
                        </ol>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                            <span>Skema SQL Cloudflare D1 (schema.sql):</span>
                            <button
                                onClick={() => handleCopy(CLOUDFLARE_D1_SCHEMA, 'cf-d1')}
                                className="text-[var(--text-accent)] hover:underline inline-flex items-center gap-1"
                            >
                                {copiedIndex === 'cf-d1' ? <CheckIcon className="text-emerald-500" /> : <CopyIcon />}
                                <span>{copiedIndex === 'cf-d1' ? 'Tersalin!' : 'Salin SQL D1'}</span>
                            </button>
                        </div>
                        <pre className="p-3 rounded-[var(--radius-control)] bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-40">
                            {CLOUDFLARE_D1_SCHEMA}
                        </pre>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                            <span>Kode Cloudflare Worker (worker.js):</span>
                            <button
                                onClick={() => handleCopy(CLOUDFLARE_WORKER_SCRIPT, 'cf-worker')}
                                className="text-[var(--text-accent)] hover:underline inline-flex items-center gap-1"
                            >
                                {copiedIndex === 'cf-worker' ? <CheckIcon className="text-emerald-500" /> : <CopyIcon />}
                                <span>{copiedIndex === 'cf-worker' ? 'Tersalin!' : 'Salin Worker'}</span>
                            </button>
                        </div>
                        <pre className="p-3 rounded-[var(--radius-control)] bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-48">
                            {CLOUDFLARE_WORKER_SCRIPT}
                        </pre>
                    </div>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="w-5 h-5 rounded-full bg-orange-600 text-white text-[11px] flex items-center justify-center font-extrabold">2</span>
                            <span>Menghubungkan di SoalGenius & Cara Kerja Realtime:</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] pl-7 leading-relaxed">
                            <li>Buka menu <strong>Pengaturan → Tab Cloud → Cloudflare R2 + D1</strong>.</li>
                            <li>Masukkan <strong>URL Worker</strong> (misal <code>https://soalgenius-sync.akun.workers.dev</code>), <strong>Token SYNC_SECRET</strong>, dan <strong>ID Workspace</strong> yang sama di setiap perangkat.</li>
                            <li>Klik <strong>Uji Koneksi Worker</strong> lalu <strong>Simpan &amp; Hubungkan Cloudflare</strong>.</li>
                            <li>Setiap kali Anda mengedit soal atau menambah Bank Soal, perubahan otomatis dikirim setelah 3 detik (Auto-Push) dan perangkat lain akan menerima pembaruan secara otomatis sesuai interval polling.</li>
                        </ol>
                    </div>
                </div>
            )
        },
        {
            id: 'webdav-sync-guide',
            category: 'CLOUD',
            title: 'Sinkronisasi WebDAV (Nextcloud, OwnCloud, Koofr & NAS)',
            icon: ServerIcon,
            badge: 'Server Pribadi / Sekolah',
            badgeColor: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800',
            readTime: '3 mnt baca',
            summary: 'Cadangkan dan sinkronkan seluruh naskah ke cloud sekolah atau NAS pribadi melalui protokol standar WebDAV dengan dukungan Proxy CORS.',
            keywords: ['webdav', 'nextcloud', 'owncloud', 'koofr', 'synology', 'nas', 'cloud', 'cors', 'proxy', 'backup'],
            actionLabel: 'Atur Koneksi WebDAV',
            actionView: 'settings',
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Jika sekolah atau pribadi Anda sudah memiliki layanan penyimpanan seperti <strong>Nextcloud, OwnCloud, Koofr, Box,</strong> atau <strong>Synology/QNAP NAS</strong>, Anda dapat langsung menyinkronkan arsip SoalGenius lewat protokol <strong>WebDAV</strong>.
                    </p>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <span className="font-bold text-[var(--text-primary)]">Langkah Menghubungkan WebDAV:</span>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] leading-relaxed">
                            <li>Buka menu <strong>Pengaturan → Tab Cloud → WebDAV</strong>.</li>
                            <li>Isi <strong>URL Folder Server WebDAV</strong>. Contoh format Nextcloud/OwnCloud:<br />
                                <code className="inline-block mt-1 px-2 py-1 rounded bg-[var(--bg-primary)] border border-[var(--border-primary)] font-mono text-[11px]">
                                    https://cloud.sekolah.id/remote.php/dav/files/username/SoalGenius
                                </code>
                            </li>
                            <li>Masukkan <strong>Username</strong> dan <strong>Password / App Password</strong> (sangat disarankan membuat App Password khusus di pengaturan keamanan Nextcloud).</li>
                            <li>Jika server WebDAV Anda tidak mengizinkan CORS browser, centang opsi <strong>Selalu gunakan Proxy Server SoalGenius</strong> (sistem juga otomatis mencoba proxy jika koneksi langsung terblokir CORS).</li>
                            <li>Klik <strong>Uji Koneksi WebDAV</strong> lalu <strong>Simpan &amp; Hubungkan WebDAV</strong>.</li>
                        </ol>
                    </div>

                    <div className="p-3 rounded-[var(--radius-control)] bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/60 text-xs text-[var(--text-secondary)] space-y-1">
                        <span className="font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                            <CheckIcon className="text-indigo-600" /> Sinkronisasi Otomatis & Deteksi Pembaruan
                        </span>
                        <p className="leading-relaxed">
                            Saat opsi sinkronisasi otomatis aktif, setiap perubahan lokal akan diunggah ke berkas JSON WebDAV Anda. Saat Anda membuka aplikasi di laptop lain, SoalGenius mengecek timestamp berkas WebDAV dan menawarkan pengunduhan jika versi server lebih baru.
                        </p>
                    </div>
                </div>
            )
        },
        {
            id: 'dropbox-cloud',
            category: 'CLOUD',
            title: 'Sinkronisasi Awan & Cadangan Dropbox (OAuth + QR Pairing)',
            icon: DropboxIcon,
            badge: 'Backup Nirkabel',
            badgeColor: 'bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-300 border border-sky-200 dark:border-sky-800',
            readTime: '2 mnt baca',
            summary: 'Hubungkan akun Dropbox pribadi untuk mencadangkan seluruh naskah ujian dan pairing cepat via QR Code antar laptop/HP.',
            keywords: ['dropbox', 'cloud', 'backup', 'cadangan', 'sinkron', 'sync', 'restore', 'tabrakan', 'conflict', 'qr'],
            actionLabel: 'Buka Pengaturan Dropbox',
            actionView: 'settings',
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        Data naskah Anda tersimpan 100% aman di komputer lokal. Untuk kenyamanan bekerja bergantian antara laptop rumah dan komputer sekolah, Anda dapat mengaktifkan <strong>Sinkronisasi Dropbox</strong>.
                    </p>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <span className="font-bold text-[var(--text-primary)]">Cara Menghubungkan:</span>
                        <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)] leading-relaxed">
                            <li>Buka menu <strong>Pengaturan → Tab Cloud → Dropbox</strong>.</li>
                            <li>Masukkan App Key dan App Secret Dropbox Anda lalu hubungkan akun menggunakan kode otorisasi.</li>
                            <li>Gunakan fitur <strong>Tampilkan Barcode QR Pairing</strong> untuk menghubungkan HP atau laptop kedua secara instan tanpa mengetik ulang kredensial.</li>
                        </ol>
                    </div>

                    <div className="p-3 rounded-[var(--radius-control)] bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 space-y-1 text-xs">
                        <span className="font-bold flex items-center gap-1.5">
                            <i className="bi bi-shield-exclamation text-amber-600"></i> Perlindungan Konflik Data (Conflict Resolution):
                        </span>
                        <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                            Jika terdeteksi ada naskah yang lebih baru di cloud (misalnya setelah mengedit di laptop sekolah), aplikasi akan menampilkan peringatan untuk mengunduh versi terbaru agar tidak ada data yang tertimpa secara tidak sengaja.
                        </p>
                    </div>
                </div>
            )
        },
        {
            id: 'pwa-auto-update-guide',
            category: 'CLOUD',
            title: 'Mode Offline (PWA) & Pembaruan Aplikasi Otomatis',
            icon: RedoIcon,
            badge: 'Auto-Update PWA',
            badgeColor: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
            readTime: '2 mnt baca',
            summary: 'Cara kerja pembaruan aplikasi otomatis bagi pengguna lama maupun PWA terinstal serta kesiapan mode tanpa internet.',
            keywords: ['pwa', 'update', 'otomatis', 'auto update', 'offline', 'cache', 'service worker', 'versi baru', 'instal'],
            actionLabel: 'Cek Pembaruan di Pengaturan',
            actionView: 'settings',
            content: () => (
                <div className="space-y-4 text-xs sm:text-sm">
                    <p className="leading-relaxed">
                        SoalGenius menggunakan sistem <strong>PWA Auto-Updater</strong> agar pengguna lama (termasuk aplikasi yang sudah terinstal di Desktop, Android, maupun iOS) langsung menerima versi terbaru tanpa harus menghapus cache secara manual.
                    </p>

                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                        <span className="font-bold text-[var(--text-primary)]">Cara Kerja Pembaruan Otomatis:</span>
                        <ul className="list-disc list-inside space-y-1.5 text-[var(--text-secondary)] leading-relaxed">
                            <li><strong>Pengecekan Tanpa Cache:</strong> Setiap rilis membawa kode versi unik pada Service Worker dan <code>version.json</code> dengan header <code>no-cache</code>.</li>
                            <li><strong>Deteksi Instan Saat Aplikasi Aktif:</strong> Saat online, aplikasi memeriksa pembaruan ketika pertama kali dibuka, saat tab/jendela PWA dibuka kembali, atau saat koneksi internet kembali pulih.</li>
                            <li><strong>Aman Saat Mengedit Soal:</strong> Jika Anda sedang berada di halaman Editor, aplikasi tidak akan me-reload mendadak melainkan menampilkan dialog konfirmasi agar pekerjaan Anda tetap aman.</li>
                            <li><strong>Cek Manual Kapan Saja:</strong> Anda dapat mengeklik tombol <strong>Periksa Pembaruan</strong> pada menu <strong>Pengaturan → Umum</strong> untuk memaksa pembaruan dan membersihkan cache lama.</li>
                        </ul>
                    </div>
                </div>
            )
        }
    ];

    // Filter guides based on selected category and search query
    const filteredGuides = useMemo(() => {
        return guides.filter(guide => {
            const matchesCategory = selectedCategory === 'ALL' || guide.category === selectedCategory;
            
            if (!searchQuery.trim()) return matchesCategory;

            const q = searchQuery.toLowerCase().trim();
            const matchesSearch = 
                guide.title.toLowerCase().includes(q) ||
                guide.summary.toLowerCase().includes(q) ||
                guide.badge.toLowerCase().includes(q) ||
                guide.keywords.some(k => k.toLowerCase().includes(q));

            return matchesCategory && matchesSearch;
        });
    }, [selectedCategory, searchQuery]);

    const toggleGuide = (id: string) => {
        setOpenGuideId(openGuideId === id ? null : id);
    };

    return (
        <div className="space-y-6">
            {/* Quick 3-Step Flow Banner */}
            {!searchQuery && (
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="font-extrabold text-sm sm:text-base text-[var(--text-primary)] flex items-center gap-2">
                            <i className="bi bi-signpost-split-fill text-[var(--text-accent)]"></i>
                            <span>Alur Cepat Menyusun Naskah Ujian</span>
                        </h3>
                        <span className="text-[11px] text-[var(--text-muted)]">3 Langkah Mudah</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="app-surface p-4 rounded-[var(--radius-card)] flex items-start gap-3 border border-[var(--border-primary)] hover:border-[var(--border-secondary)] transition-all">
                            <div className="w-8 h-8 rounded-[var(--radius-control)] bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 font-extrabold text-sm flex items-center justify-center flex-shrink-0 border border-blue-200 dark:border-blue-800">
                                1
                            </div>
                            <div className="min-w-0">
                                <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Buat Ujian & Atur Kop</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                                    Buka menu <strong>Arsip</strong>. Buat naskah baru, masukkan mata pelajaran, tanggal, dan sesuaikan teks kop surat instansi.
                                </p>
                            </div>
                        </div>

                        <div className="app-surface p-4 rounded-[var(--radius-card)] flex items-start gap-3 border border-[var(--border-primary)] hover:border-[var(--border-secondary)] transition-all">
                            <div className="w-8 h-8 rounded-[var(--radius-control)] bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-300 font-extrabold text-sm flex items-center justify-center flex-shrink-0 border border-purple-200 dark:border-purple-800">
                                2
                            </div>
                            <div className="min-w-0">
                                <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Tulis / Impor Soal</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                                    Ketik butir soal, gunakan <strong>Smart Import</strong> untuk salin-tempel dari Word/PDF, atau ambil dari <strong>Pusat Berbagi MGMP</strong>.
                                </p>
                            </div>
                        </div>

                        <div className="app-surface p-4 rounded-[var(--radius-card)] flex items-start gap-3 border border-[var(--border-primary)] hover:border-[var(--border-secondary)] transition-all">
                            <div className="w-8 h-8 rounded-[var(--radius-control)] bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 font-extrabold text-sm flex items-center justify-center flex-shrink-0 border border-emerald-200 dark:border-emerald-800">
                                3
                            </div>
                            <div className="min-w-0">
                                <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Preset Gaya & Cetak</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                                    Pilih <strong>Gaya Visual 1-Klik</strong> (Madrasah / Kurikulum Merdeka), sesuaikan <strong>Smart Fit</strong> agar pas halaman, lalu cetak/ekspor.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Category Filter Chips - Mobile Horizontally Scrollable */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1 flex-nowrap">
                {categories.map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                        <button
                            key={cat.id}
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] text-xs font-semibold whitespace-nowrap flex-shrink-0 transition-all border ${
                                isSelected
                                    ? 'bg-[var(--bg-accent)] text-[var(--text-on-accent)] border-[var(--bg-accent)] shadow-xs'
                                    : 'bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] border-[var(--border-primary)]'
                            }`}
                        >
                            <i className={`bi ${cat.icon} text-xs`}></i>
                            <span>{cat.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Guides List / Search Results */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-muted)] font-medium">
                        Menampilkan <strong>{filteredGuides.length}</strong> panduan interaktif
                        {searchQuery && <span> untuk kata kunci "<em>{searchQuery}</em>"</span>}
                    </span>
                    {searchQuery && onClearSearch && (
                        <button
                            onClick={onClearSearch}
                            className="text-xs text-[var(--text-accent)] font-semibold hover:underline"
                        >
                            Reset Pencarian
                        </button>
                    )}
                </div>

                {filteredGuides.length === 0 ? (
                    <div className="app-surface p-8 rounded-[var(--radius-card)] text-center space-y-3 border border-[var(--border-primary)]">
                        <div className="w-12 h-12 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-muted)] flex items-center justify-center mx-auto text-xl">
                            <SearchIcon />
                        </div>
                        <h4 className="font-bold text-sm text-[var(--text-primary)]">Tidak Ada Panduan yang Cocok</h4>
                        <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
                            Coba ubah kata kunci pencarian atau ganti kategori filter untuk menemukan petunjuk yang Anda butuhkan.
                        </p>
                        {onClearSearch && (
                            <button
                                onClick={onClearSearch}
                                className="px-4 py-2 rounded-[var(--radius-control)] bg-[var(--bg-accent)] text-[var(--text-on-accent)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs"
                            >
                                <span>Lihat Semua Panduan</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {filteredGuides.map((guide) => {
                            const isOpen = openGuideId === guide.id || (Boolean(searchQuery) && filteredGuides.length <= 3);
                            const Icon = guide.icon;

                            return (
                                <div
                                    key={guide.id}
                                    className="app-surface rounded-[var(--radius-card)] border border-[var(--border-primary)] hover:border-[var(--border-secondary)] overflow-hidden transition-all shadow-xs"
                                >
                                    <button
                                        onClick={() => toggleGuide(guide.id)}
                                        className="w-full flex items-start sm:items-center justify-between gap-3 p-4 text-left hover:bg-[var(--bg-hover)] transition-colors"
                                    >
                                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                                            <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--bg-tertiary)] text-[var(--text-accent)] border border-[var(--border-primary)] flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0">
                                                <Icon className="text-base" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[var(--radius-control)] ${guide.badgeColor}`}>
                                                        {guide.badge}
                                                    </span>
                                                    <span className="text-[10px] text-[var(--text-muted)]">
                                                        • {guide.readTime}
                                                    </span>
                                                </div>
                                                <h4 className="font-bold text-sm sm:text-base text-[var(--text-primary)] leading-tight">
                                                    {guide.title}
                                                </h4>
                                                <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                                                    {guide.summary}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--text-muted)] flex-shrink-0 mt-1 sm:mt-0">
                                            <i className={`bi bi-chevron-down text-xs transition-transform duration-200 ${isOpen ? 'rotate-180 text-[var(--text-primary)]' : ''}`}></i>
                                        </div>
                                    </button>

                                    {isOpen && (
                                        <div className="p-4 sm:p-5 border-t border-[var(--border-primary)] bg-[var(--bg-primary)]/40 space-y-4 animate-fade-in">
                                            {guide.content(onNavigate)}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default GuideTab;

