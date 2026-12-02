import React, { useEffect, useState } from 'react';
import {
    BugIcon,
    LightbulbIcon,
    ChatDotsIcon,
    SendIcon,
    CheckIcon,
    ExclamationTriangleIcon,
    ShieldCheckIcon,
    BuildingIcon,
    GithubIcon,
    WhatsappIcon,
    EnvelopeIcon,
} from '../../components/Icons';
import { useToast } from '../../contexts/ToastContext';
import type { View } from '../../App';
import {
    FeedbackCategory,
    InstitutionMetadata,
    detectDeviceType,
    getAppVersionTag,
    getCurrentInstitutionMetadata,
    submitFeedback,
} from '../../lib/telemetryService';

interface FeedbackTabProps {
    onNavigate?: (view: View) => void;
}

const MAX_MESSAGE_CHARS = 1500;

const CATEGORY_OPTIONS: {
    id: FeedbackCategory;
    title: string;
    desc: string;
    icon: React.ElementType;
    accentClass: string;
    activeClass: string;
    placeholder: string;
}[] = [
    {
        id: 'Bugs',
        title: 'Laporan Bug',
        desc: 'Kendala error, cetak, atau tampilan',
        icon: BugIcon,
        accentClass: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-800',
        activeClass: 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 ring-2 ring-rose-500/20',
        placeholder: 'Jelaskan kendala yang dialami, langkah kejadiannya, dan bagian mana yang bermasalah...',
    },
    {
        id: 'Saran',
        title: 'Saran Fitur',
        desc: 'Usulan fitur baru atau penyempurnaan',
        icon: LightbulbIcon,
        accentClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800',
        activeClass: 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 ring-2 ring-amber-500/20',
        placeholder: 'Tuliskan ide fitur baru, format soal, atau peningkatan yang ingin Anda lihat di SoalGenius...',
    },
    {
        id: 'Pesan',
        title: 'Pesan Umum',
        desc: 'Pertanyaan, apresiasi, atau masukan lain',
        icon: ChatDotsIcon,
        accentClass: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800',
        activeClass: 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-blue-500/20',
        placeholder: 'Tulis pesan, pertanyaan seputar penggunaan, atau sapaan untuk tim pengembang SoalGenius...',
    },
];

const ERROR_EXPLANATIONS: Record<string, string> = {
    offline: 'Perangkat Anda sedang offline. Aktifkan koneksi internet untuk mengirim pesan.',
    telemetry_endpoint_not_configured: 'Endpoint server masukan belum dikonfigurasi pada build aplikasi ini.',
    telemetry_not_configured: 'Server penerima masukan belum mengaktifkan konfigurasi Cloudflare Worker / GAS.',
    empty_message: 'Isi pesan masih kosong.',
    invalid_non_json_response: 'Server belum merespons dalam format API JSON (periksa deployment /api/register).',
    origin_not_allowed: 'Origin domain belum diizinkan pada pengaturan CORS server.',
    timeout: 'Koneksi ke server melebihi batas waktu (timeout). Silakan coba lagi.',
    network_error: 'Tidak dapat terhubung ke server (jaringan atau pemblokir iklan).',
};

const FeedbackTab: React.FC<FeedbackTabProps> = ({ onNavigate }) => {
    const { addToast } = useToast();

    const [category, setCategory] = useState<FeedbackCategory>('Bugs');
    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [contact, setContact] = useState('');

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitSuccess, setSubmitSuccess] = useState(false);
    const [errorDetail, setErrorDetail] = useState<{ code: string; message: string } | null>(null);

    const [institution, setInstitution] = useState<InstitutionMetadata>({
        institution_name: '',
        institution_address: '',
        institution_contact: '',
    });

    const deviceLabel = detectDeviceType();
    const versionTag = getAppVersionTag();
    const selectedCategoryMeta = CATEGORY_OPTIONS.find((c) => c.id === category) || CATEGORY_OPTIONS[0];

    useEffect(() => {
        getCurrentInstitutionMetadata()
            .then(setInstitution)
            .catch(() => {});
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedMessage = message.trim();
        if (!trimmedMessage) {
            setErrorDetail({
                code: 'empty_message',
                message: 'Silakan tulis isi pesan, laporan bug, atau saran terlebih dahulu.',
            });
            return;
        }

        setIsSubmitting(true);
        setErrorDetail(null);
        setSubmitSuccess(false);

        const result = await submitFeedback({
            category,
            subject: subject.trim(),
            message: trimmedMessage,
            contact: contact.trim(),
        });

        setIsSubmitting(false);

        if (result.ok) {
            setSubmitSuccess(true);
            setSubject('');
            setMessage('');
            setContact('');
            addToast('Terima kasih! Pesan Anda berhasil dikirim ke pengembang.', 'success');
        } else {
            const code = result.errorCode || 'unknown_error';
            const friendly = ERROR_EXPLANATIONS[code] || result.message || 'Gagal mengirim pesan ke server.';
            setErrorDetail({ code, message: friendly });
            addToast('Pesan belum terkirim. Periksa detail di bawah formulir.', 'error');
        }
    };

    const buildFallbackMailto = (): string => {
        const subjectLine = encodeURIComponent(
            `[SoalGenius ${category}] ${subject.trim() || 'Masukan Pengguna'}`
        );
        const bodyLines = [
            `Kategori: ${category}`,
            subject.trim() ? `Subjek: ${subject.trim()}` : '',
            '',
            message.trim() || '(Tulis pesan Anda di sini)',
            '',
            '---',
            `Kontak Balik: ${contact.trim() || '-'}`,
            `Instansi (Kop): ${institution.institution_name || '-'}`,
            `Alamat Kop: ${institution.institution_address || '-'}`,
            `Kontak Kop: ${institution.institution_contact || '-'}`,
            `Versi App: ${versionTag}`,
            `Perangkat: ${deviceLabel}`,
        ]
            .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
            .join('\n');

        return `mailto:?subject=${subjectLine}&body=${encodeURIComponent(bodyLines)}`;
    };

    const buildWhatsappFallback = (): string => {
        const text = [
            `*SoalGenius Feedback (${category})*`,
            subject.trim() ? `Subjek: ${subject.trim()}` : '',
            '',
            message.trim() || '(Tulis masukan Anda)',
            '',
            contact.trim() ? `Kontak Balik: ${contact.trim()}` : '',
            institution.institution_name ? `Lembaga: ${institution.institution_name}` : '',
            `Versi: ${versionTag} | ${deviceLabel}`,
        ]
            .filter(Boolean)
            .join('\n');

        return `https://wa.me/6281225879494?text=${encodeURIComponent(text)}`;
    };

    return (
        <div className="space-y-5 animate-fade-in">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                {/* Main Feedback Form */}
                <form
                    onSubmit={handleSubmit}
                    className="lg:col-span-2 app-surface p-5 sm:p-6 rounded-[var(--radius-card)] border border-[var(--border-primary)] space-y-5 shadow-xs"
                >
                    <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                            <ChatDotsIcon className="text-[var(--text-accent)]" />
                            <span>Kirim Laporan Bug, Saran, atau Pesan</span>
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            Sampaikan kendala teknis, ide pengembangan fitur, atau masukan langsung dari aplikasi tanpa perlu login.
                        </p>
                    </div>

                    {/* 3 Category Options */}
                    <div className="space-y-2">
                        <label className="block text-xs font-bold text-[var(--text-primary)]">
                            Pilih Jenis Pesan <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {CATEGORY_OPTIONS.map((opt) => {
                                const Icon = opt.icon;
                                const isSelected = category === opt.id;
                                return (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => {
                                            setCategory(opt.id);
                                            setSubmitSuccess(false);
                                        }}
                                        className={`p-3 rounded-[var(--radius-control)] border text-left transition-all flex items-start gap-2.5 ${
                                            isSelected
                                                ? opt.activeClass
                                                : 'bg-[var(--bg-secondary)] border-[var(--border-primary)] hover:border-[var(--border-secondary)]'
                                        }`}
                                    >
                                        <span
                                            className={`w-8 h-8 rounded-[var(--radius-control)] border flex items-center justify-center flex-shrink-0 ${opt.accentClass}`}
                                        >
                                            <Icon className="text-sm" />
                                        </span>
                                        <span className="min-w-0">
                                            <span className="block text-xs font-bold text-[var(--text-primary)] leading-tight">
                                                {opt.title}
                                            </span>
                                            <span className="block text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                                                {opt.desc}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Subject (Optional) */}
                    <div className="space-y-1.5">
                        <label htmlFor="feedback-subject" className="block text-xs font-bold text-[var(--text-primary)]">
                            Subjek Singkat <span className="font-normal text-[var(--text-muted)]">(Opsional)</span>
                        </label>
                        <input
                            id="feedback-subject"
                            type="text"
                            maxLength={120}
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder={
                                category === 'Bugs'
                                    ? 'Misal: Rumus KaTeX terpotong saat ekspor DOCX'
                                    : category === 'Saran'
                                      ? 'Misal: Tambah template kartu peserta ujian'
                                      : 'Misal: Terima kasih atas fitur font Arab terpisah'
                            }
                            className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--bg-accent)] transition-all"
                        />
                    </div>

                    {/* Message Body (Required) */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="feedback-message" className="block text-xs font-bold text-[var(--text-primary)]">
                                Isi Pesan <span className="text-rose-500">*</span>
                            </label>
                            <span
                                className={`text-[11px] font-mono ${
                                    message.length > MAX_MESSAGE_CHARS - 100
                                        ? 'text-amber-600 dark:text-amber-400 font-bold'
                                        : 'text-[var(--text-muted)]'
                                }`}
                            >
                                {message.length}/{MAX_MESSAGE_CHARS}
                            </span>
                        </div>
                        <textarea
                            id="feedback-message"
                            rows={5}
                            maxLength={MAX_MESSAGE_CHARS}
                            required
                            value={message}
                            onChange={(e) => {
                                setMessage(e.target.value);
                                if (errorDetail) setErrorDetail(null);
                            }}
                            placeholder={selectedCategoryMeta.placeholder}
                            className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--bg-accent)] transition-all resize-y min-h-[120px]"
                        />
                    </div>

                    {/* Optional Contact */}
                    <div className="space-y-1.5">
                        <label htmlFor="feedback-contact" className="block text-xs font-bold text-[var(--text-primary)]">
                            Kontak Balik <span className="font-normal text-[var(--text-muted)]">(Opsional — Email / WhatsApp / Telegram)</span>
                        </label>
                        <input
                            id="feedback-contact"
                            type="text"
                            maxLength={180}
                            value={contact}
                            onChange={(e) => setContact(e.target.value)}
                            placeholder="Contoh: guru@sekolah.sch.id atau 0812xxxxxxxx (jika bersedia dihubungi kembali)"
                            className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--bg-accent)] transition-all"
                        />
                    </div>

                    {/* Success Banner */}
                    {submitSuccess && (
                        <div className="p-3.5 rounded-[var(--radius-control)] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200 animate-fade-in">
                            <CheckIcon className="text-emerald-600 dark:text-emerald-400 text-base flex-shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                                <div className="font-bold">Pesan Terkirim!</div>
                                <p className="leading-relaxed">
                                    Laporan Anda telah dicatat dengan aman ke daftar masukan pengembang SoalGenius. Terima kasih atas kontribusinya!
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Error Box + Optional Fallback Actions */}
                    {errorDetail && (
                        <div className="p-4 rounded-[var(--radius-control)] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-3 text-xs text-rose-800 dark:text-rose-200 animate-fade-in">
                            <div className="flex items-start gap-2.5">
                                <ExclamationTriangleIcon className="text-rose-600 dark:text-rose-400 text-base flex-shrink-0 mt-0.5" />
                                <div className="space-y-1 min-w-0">
                                    <div className="font-bold flex flex-wrap items-center gap-2">
                                        <span>Pengiriman Gagal</span>
                                        <code className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 text-[10px] font-mono">
                                            {errorDetail.code}
                                        </code>
                                    </div>
                                    <p className="leading-relaxed">{errorDetail.message}</p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-rose-200/70 dark:border-rose-800/70">
                                <span className="text-[11px] font-semibold mr-1">Jalur Alternatif:</span>
                                <a
                                    href={buildFallbackMailto()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-100/60 transition-colors"
                                >
                                    <EnvelopeIcon className="text-xs" />
                                    <span>Buka Aplikasi Email</span>
                                </a>
                                <a
                                    href={buildWhatsappFallback()}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-semibold hover:bg-emerald-50 transition-colors"
                                >
                                    <WhatsappIcon className="text-xs" />
                                    <span>Kirim via WhatsApp</span>
                                </a>
                                <a
                                    href="https://github.com/aiprojek/soalgeniusv2/issues"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] bg-white dark:bg-slate-900 border border-[var(--border-primary)] text-[var(--text-primary)] font-semibold hover:bg-[var(--bg-hover)] transition-colors"
                                >
                                    <GithubIcon className="text-xs" />
                                    <span>GitHub Issues</span>
                                </a>
                            </div>
                        </div>
                    )}

                    {/* Submit Action */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                        <p className="text-[11px] text-[var(--text-muted)]">
                            Isi bank soal, dokumen ujian, maupun kunci jawaban tidak pernah ikut terkirim.
                        </p>
                        <button
                            type="submit"
                            disabled={isSubmitting || !message.trim()}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[var(--radius-control)] bg-[var(--bg-accent)] hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed text-[var(--text-on-accent)] text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
                        >
                            <SendIcon className="text-xs" />
                            <span>{isSubmitting ? 'Mengirim Pesan...' : 'Kirim Masukan & Pesan'}</span>
                        </button>
                    </div>
                </form>

                {/* Metadata & Privacy Transparency Sidebar */}
                <div className="space-y-4">
                    <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] border border-[var(--border-primary)] space-y-3 shadow-xs">
                        <div className="flex items-center gap-2 font-extrabold text-xs sm:text-sm text-[var(--text-primary)]">
                            <BuildingIcon className="text-[var(--text-accent)]" />
                            <span>Identitas Lembaga & Info Teknis</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                            Data berikut disertakan otomatis untuk membantu diagnosa teknis serta pemetaan pemanfaatan aplikasi di sekolah/madrasah:
                        </p>

                        <div className="space-y-2 text-xs">
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
                                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">
                                    Instansi / Sekolah (dari Kop)
                                </span>
                                <span className="font-semibold text-[var(--text-primary)] block mt-0.5 break-words">
                                    {institution.institution_name || 'Belum diatur (masih kop bawaan)'}
                                </span>
                            </div>

                            {institution.institution_address && (
                                <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
                                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">
                                        Alamat Kop Surat
                                    </span>
                                    <span className="font-medium text-[var(--text-secondary)] block mt-0.5 break-words">
                                        {institution.institution_address}
                                    </span>
                                </div>
                            )}

                            {institution.institution_contact && (
                                <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
                                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">
                                        Kontak Kop Surat
                                    </span>
                                    <span className="font-medium text-[var(--text-secondary)] block mt-0.5 break-words">
                                        {institution.institution_contact}
                                    </span>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                                <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
                                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">
                                        Perangkat & Platform
                                    </span>
                                    <span className="font-medium text-[var(--text-primary)] block mt-0.5 break-words">
                                        {deviceLabel}
                                    </span>
                                </div>
                                <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
                                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">
                                        Versi Build
                                    </span>
                                    <span className="font-mono font-semibold text-[var(--text-primary)] block mt-0.5">
                                        {versionTag}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {!institution.institution_name && onNavigate && (
                            <button
                                type="button"
                                onClick={() => onNavigate('settings')}
                                className="w-full py-2 px-3 rounded-[var(--radius-control)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-accent)] transition-colors text-center"
                            >
                                Atur Nama Sekolah & Kop di Pengaturan
                            </button>
                        )}
                    </div>

                    <div className="app-surface p-4 rounded-[var(--radius-card)] border border-emerald-200/80 dark:border-emerald-800/60 space-y-3 shadow-xs">
                        <div className="flex items-center gap-2 font-extrabold text-xs text-emerald-700 dark:text-emerald-300">
                            <ShieldCheckIcon className="text-sm" />
                            <span>Prinsip Privasi & Transparansi Kode</span>
                        </div>
                        <ul className="space-y-2 text-[11px] text-[var(--text-secondary)] leading-relaxed list-disc pl-4">
                            <li>
                                <strong className="text-[var(--text-primary)]">Terbuka untuk Diaudit (Open Source):</strong> SoalGenius dirilis di bawah lisensi GNU GPL v3. Jika Anda ragu, Anda dapat membedah langsung kode sumber atau memantau tab <em>Network</em> browser untuk membuktikan sendiri payload apa saja yang dikirim.
                            </li>
                            <li>
                                <strong className="text-[var(--text-primary)]">Naskah & Bank Soal 100% Aman di Perangkat:</strong> Butir soal, kunci jawaban, nilai siswa, gambar, dan lokasi GPS tidak pernah dikumpulkan maupun dikirim ke server pengembang.
                            </li>
                            <li>
                                <strong className="text-[var(--text-primary)]">Identitas Acak & Prioritas Sekolah:</strong> Perangkat hanya menggunakan UUID acak lokal (tanpa IMEI atau akun login). Jika Kop Surat memuat Dinas/Yayasan dan Nama Sekolah, sistem hanya mengambil nama lembaga pendidikannya saja.
                            </li>
                        </ul>
                        <a
                            href="https://github.com/aiprojek/soalgeniusv2"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-2 px-3 rounded-[var(--radius-control)] border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 transition-colors flex items-center justify-center gap-1.5"
                        >
                            <GithubIcon className="text-xs" />
                            <span>Bedah Kode Sumber di GitHub</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FeedbackTab;
