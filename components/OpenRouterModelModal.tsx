import React, { useState, useEffect, useMemo } from 'react';
import { 
    OpenRouterModelItem, 
    fetchOpenRouterModels, 
    getOpenRouterModel, 
    saveOpenRouterModel 
} from '../lib/aiService';
import { 
    CloseIcon, 
    SearchIcon, 
    CheckIcon, 
    CopyIcon, 
    RobotIcon, 
    StarsIcon 
} from './Icons';
import { useToast } from '../contexts/ToastContext';

interface OpenRouterModelModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentModel?: string;
    onSelectModel: (modelId: string) => void;
}

export const OpenRouterModelModal: React.FC<OpenRouterModelModalProps> = ({
    isOpen,
    onClose,
    currentModel,
    onSelectModel,
}) => {
    const [models, setModels] = useState<OpenRouterModelItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<'all' | 'free' | 'paid'>('free'); // Default to free models
    const [customModelInput, setCustomModelInput] = useState('');
    const [showCustomInput, setShowCustomInput] = useState(false);
    const [displayLimit, setDisplayLimit] = useState(25);
    const { addToast } = useToast();

    const activeModelId = currentModel || getOpenRouterModel();

    const loadModels = async (forceRefresh = false) => {
        setIsLoading(true);
        try {
            const list = await fetchOpenRouterModels();
            setModels(list);
            if (forceRefresh) {
                addToast('Daftar model OpenRouter berhasil diperbarui.', 'success');
            }
        } catch (err: any) {
            addToast('Gagal memuat model OpenRouter: ' + (err.message || 'Error jaringan'), 'error');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen && models.length === 0) {
            loadModels();
        }
    }, [isOpen]);

    // Filter models based on search term & filter tab
    const filteredModels = useMemo(() => {
        let result = models;

        if (filterType === 'free') {
            result = result.filter(m => m.isFree);
        } else if (filterType === 'paid') {
            result = result.filter(m => !m.isFree);
        }

        if (searchTerm.trim()) {
            const term = searchTerm.toLowerCase();
            result = result.filter(m => 
                m.id.toLowerCase().includes(term) ||
                m.name.toLowerCase().includes(term) ||
                (m.description && m.description.toLowerCase().includes(term))
            );
        }

        // Sort: Free models first, then alphabetical
        return [...result].sort((a, b) => {
            if (a.isFree && !b.isFree) return -1;
            if (!a.isFree && b.isFree) return 1;
            return a.name.localeCompare(b.name);
        });
    }, [models, filterType, searchTerm]);

    const freeCount = useMemo(() => models.filter(m => m.isFree).length, [models]);
    const paidCount = useMemo(() => models.filter(m => !m.isFree).length, [models]);

    const handleSelect = (modelId: string) => {
        saveOpenRouterModel(modelId);
        onSelectModel(modelId);
        addToast(`Model aktif diubah ke: ${modelId}`, 'success');
        onClose();
    };

    const handleApplyCustomModel = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = customModelInput.trim();
        if (!trimmed) {
            addToast('Nama model kustom tidak boleh kosong.', 'error');
            return;
        }
        handleSelect(trimmed);
    };

    const copyToClipboard = (text: string, e: React.MouseEvent) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        addToast(`Disalin: ${text}`, 'info');
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
            <div className="app-modal-panel w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh] shadow-2xl rounded-[var(--radius-card)]">
                {/* Header */}
                <div className="app-modal-header flex justify-between items-center p-4 sm:p-5 border-b border-[var(--border-primary)]">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-[var(--radius-control)] bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-xs">
                            <RobotIcon className="text-xl" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                                    Daftar Model OpenRouter
                                </h2>
                                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                                    BYOK API
                                </span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)]">
                                Pilih model AI gratis maupun berbayar untuk pembuatan soal naskah ujian Anda.
                            </p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] p-2 rounded-full transition-colors"
                        title="Tutup"
                    >
                        <CloseIcon />
                    </button>
                </div>

                {/* Active Model Indicator */}
                <div className="bg-[var(--bg-muted)] px-4 sm:px-5 py-2.5 border-b border-[var(--border-primary)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--text-secondary)]">Model Terpilih:</span>
                        <code className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-secondary)] font-mono font-bold text-purple-600 dark:text-purple-400">
                            {activeModelId}
                        </code>
                        {activeModelId.includes(':free') && (
                            <span className="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.2 rounded text-[10px] font-bold">
                                FREE
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowCustomInput(!showCustomInput)}
                        className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                    >
                        {showCustomInput ? 'Tutup Input Manual' : '+ Masukkan Model ID Kustom'}
                    </button>
                </div>

                {/* Custom Model Input (Collapsible) */}
                {showCustomInput && (
                    <form onSubmit={handleApplyCustomModel} className="p-4 bg-purple-50/50 dark:bg-purple-950/20 border-b border-purple-200 dark:border-purple-800 flex gap-2">
                        <input
                            type="text"
                            value={customModelInput}
                            onChange={(e) => setCustomModelInput(e.target.value)}
                            placeholder="Contoh: deepseek/deepseek-chat atau google/gemini-2.5-flash..."
                            className="flex-grow px-3 py-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--bg-accent)]"
                        />
                        <button
                            type="submit"
                            className="px-4 py-2 text-xs font-bold rounded-[var(--radius-control)] bg-[var(--bg-accent)] text-white hover:bg-[var(--bg-accent-hover)] transition-all flex-shrink-0"
                        >
                            Terapkan
                        </button>
                    </form>
                )}

                {/* Filter & Search Bar */}
                <div className="p-4 sm:px-5 sm:py-3 border-b border-[var(--border-primary)] space-y-3 bg-[var(--bg-primary)]">
                    <div className="flex flex-col sm:flex-row gap-2.5 justify-between sm:items-center">
                        {/* Search Input */}
                        <div className="relative flex-grow">
                            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-sm" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setDisplayLimit(25);
                                }}
                                placeholder="Cari nama atau ID model (misal: llama, deepseek, qwen, free)..."
                                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                    <CloseIcon className="text-xs" />
                                </button>
                            )}
                        </div>

                        {/* Refresh Button */}
                        <button
                            type="button"
                            onClick={() => loadModels(true)}
                            disabled={isLoading}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60 transition-all flex-shrink-0"
                            title="Segarkan daftar model dari server OpenRouter"
                        >
                            {isLoading ? (
                                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                <i className="bi bi-arrow-clockwise text-sm"></i>
                            )}
                            <span>Segarkan Data</span>
                        </button>
                    </div>

                    {/* Filter Tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                        <button
                            type="button"
                            onClick={() => { setFilterType('free'); setDisplayLimit(25); }}
                            className={`px-3 py-1.5 text-xs font-bold rounded-full transition-all flex items-center gap-1.5 ${
                                filterType === 'free'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <span className="w-2 h-2 rounded-full bg-emerald-300"></span>
                            <span>Hanya Gratis (Free)</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${filterType === 'free' ? 'bg-emerald-700 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>
                                {freeCount}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => { setFilterType('all'); setDisplayLimit(25); }}
                            className={`px-3 py-1.5 text-xs font-bold rounded-full transition-all flex items-center gap-1.5 ${
                                filterType === 'all'
                                    ? 'bg-[var(--bg-accent)] text-white shadow-xs'
                                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <span>Semua Model</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${filterType === 'all' ? 'bg-blue-800 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>
                                {models.length}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => { setFilterType('paid'); setDisplayLimit(25); }}
                            className={`px-3 py-1.5 text-xs font-bold rounded-full transition-all flex items-center gap-1.5 ${
                                filterType === 'paid'
                                    ? 'bg-purple-600 text-white shadow-xs'
                                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <span>Berbayar (Premium)</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${filterType === 'paid' ? 'bg-purple-800 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>
                                {paidCount}
                            </span>
                        </button>
                    </div>
                </div>

                {/* Model List Content */}
                <div className="p-4 sm:p-5 overflow-y-auto flex-grow space-y-3 min-h-[260px]">
                    {isLoading && models.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-[var(--text-secondary)] gap-3">
                            <div className="w-7 h-7 border-3 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-xs sm:text-sm font-medium">Memuat katalog model OpenRouter...</span>
                        </div>
                    ) : filteredModels.length === 0 ? (
                        <div className="text-center py-12 space-y-2">
                            <p className="text-sm font-semibold text-[var(--text-secondary)]">
                                Tidak ada model yang cocok dengan pencarian "{searchTerm}"
                            </p>
                            <button
                                type="button"
                                onClick={() => { setSearchTerm(''); setFilterType('all'); }}
                                className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                            >
                                Reset Filter Pencarian
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {filteredModels.slice(0, displayLimit).map((model) => {
                                const isCurrent = model.id === activeModelId;
                                return (
                                    <div
                                        key={model.id}
                                        onClick={() => handleSelect(model.id)}
                                        className={`p-3.5 rounded-[var(--radius-card)] border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                            isCurrent
                                                ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-400 dark:border-purple-700 ring-1 ring-purple-400'
                                                : 'bg-[var(--bg-surface)] border-[var(--border-primary)] hover:border-purple-300 dark:hover:border-purple-800 hover:shadow-xs'
                                        }`}
                                    >
                                        <div className="space-y-1.5 flex-grow pr-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                                                    {model.name}
                                                </h4>
                                                {model.isFree ? (
                                                    <span className="text-[10px] font-extrabold uppercase tracking-wide bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-700">
                                                        GRATIS (FREE)
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-semibold bg-gray-100 dark:bg-gray-800 text-[var(--text-secondary)] px-2 py-0.5 rounded-full border border-[var(--border-secondary)]">
                                                        Berbayar
                                                    </span>
                                                )}
                                                {model.context_length > 0 && (
                                                    <span className="text-[10px] text-[var(--text-muted)] bg-[var(--bg-muted)] px-1.5 py-0.5 rounded font-mono">
                                                        {Math.round(model.context_length / 1000)}k ctx
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] font-mono">
                                                <span>{model.id}</span>
                                                <button
                                                    type="button"
                                                    onClick={(e) => copyToClipboard(model.id, e)}
                                                    className="hover:text-[var(--text-primary)] p-0.5 rounded"
                                                    title="Salin ID Model"
                                                >
                                                    <CopyIcon className="text-[11px]" />
                                                </button>
                                            </div>

                                            {model.description && (
                                                <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                                                    {model.description}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                                            {isCurrent ? (
                                                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] bg-purple-600 text-white text-xs font-bold">
                                                    <CheckIcon className="text-sm" />
                                                    <span>Sedang Aktif</span>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelect(model.id)}
                                                    className="px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--bg-secondary)] hover:bg-purple-600 hover:text-white border border-[var(--border-secondary)] transition-all"
                                                >
                                                    Pilih Model
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {filteredModels.length > displayLimit && (
                                <div className="pt-2 text-center">
                                    <button
                                        type="button"
                                        onClick={() => setDisplayLimit(prev => prev + 25)}
                                        className="px-4 py-2 text-xs font-bold rounded-[var(--radius-control)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-secondary)] transition-all"
                                    >
                                        Tampilkan Lebih Banyak ({filteredModels.length - displayLimit} model lagi)
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="app-modal-footer p-3.5 sm:p-4 flex items-center justify-between gap-3 border-t border-[var(--border-primary)] bg-[var(--bg-primary)]">
                    <div className="text-[11px] text-[var(--text-muted)]">
                        Menampilkan <strong className="text-[var(--text-primary)]">{Math.min(filteredModels.length, displayLimit)}</strong> dari <strong className="text-[var(--text-primary)]">{filteredModels.length}</strong> model yang sesuai.
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-secondary)]"
                    >
                        Tutup
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OpenRouterModelModal;
