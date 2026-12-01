import React, { useState, useEffect } from 'react';
import { QuestionType, Question } from '../types';
import { 
    generateQuestions, 
    getGeminiKey, 
    GeneratedQuestion, 
    AiProvider,
    getOpenRouterKey,
    getOpenRouterModel,
    getDefaultAiProvider,
    formatGeneratedQuestionToAppQuestion
} from '../lib/aiService';
import { StarsIcon, CloseIcon, RobotIcon, SettingsIcon } from './Icons';
import { useToast } from '../contexts/ToastContext';

interface AiGeneratorModalProps {
    isOpen: boolean;
    onClose: () => void;
    onQuestionsGenerated: (questions: Question[]) => void;
}

const AiGeneratorModal: React.FC<AiGeneratorModalProps> = ({ isOpen, onClose, onQuestionsGenerated }) => {
    const [provider, setProvider] = useState<AiProvider>('pollinations');
    const [topic, setTopic] = useState('');
    const [count, setCount] = useState(5);
    const [difficulty, setDifficulty] = useState('Sedang');
    const [grade, setGrade] = useState('SMP Kelas 9');
    const [qType, setQType] = useState<QuestionType>(QuestionType.MULTIPLE_CHOICE);
    const [isLoading, setIsLoading] = useState(false);
    const [status, setStatus] = useState('');
    const [hasGeminiKey, setHasGeminiKey] = useState(false);
    const [openRouterKey, setOpenRouterKey] = useState('');
    const [openRouterModel, setOpenRouterModel] = useState('google/gemini-2.0-flash-exp:free');

    const { addToast } = useToast();

    useEffect(() => {
        if (isOpen) {
            // Load default provider from settings
            const defaultProvider = getDefaultAiProvider();
            setProvider(defaultProvider);

            const savedKey = getGeminiKey();
            setHasGeminiKey(!!savedKey);

            const savedOrKey = getOpenRouterKey();
            setOpenRouterKey(savedOrKey);

            const savedOrModel = getOpenRouterModel();
            setOpenRouterModel(savedOrModel);
        }
    }, [isOpen]);

    const handleGenerate = async () => {
        const geminiKey = getGeminiKey();
        const currentOrKey = openRouterKey || getOpenRouterKey();

        if (provider === 'gemini' && !geminiKey) {
            addToast('API Key Google Gemini belum diatur. Silakan buka menu Pengaturan > Tab AI.', 'error');
            return;
        }
        if (provider === 'openrouter' && !currentOrKey) {
            addToast('API Key OpenRouter belum diatur. Silakan buka menu Pengaturan > Tab AI.', 'error');
            return;
        }
        if (!topic.trim()) {
            addToast('Topik soal harus diisi.', 'error');
            return;
        }
        
        setIsLoading(true);
        if (provider === 'pollinations') {
            setStatus('Menghubungi Pollinations AI...');
        } else if (provider === 'gemini') {
            setStatus('Menghubungi Gemini AI...');
        } else {
            const shortModel = openRouterModel.split('/').pop() || openRouterModel;
            setStatus(`Menghubungi OpenRouter (${shortModel})...`);
        }

        try {
            const result: GeneratedQuestion[] = await generateQuestions(
                provider === 'gemini' ? geminiKey : null,
                provider,
                {
                    topic,
                    questionCount: count,
                    gradeLevel: grade,
                    difficulty,
                    questionType: qType
                },
                provider === 'openrouter' ? {
                    apiKey: currentOrKey,
                    model: openRouterModel
                } : undefined
            );

            setStatus('Memproses hasil...');

            // Convert GeneratedQuestion to App Question with clean stems, parsed options & matched keys
            const newQuestions: Question[] = result.map((q) => {
                return formatGeneratedQuestionToAppQuestion(q, qType);
            });

            onQuestionsGenerated(newQuestions);
            addToast(`Berhasil membuat ${newQuestions.length} butir soal!`, 'success');
            onClose();

        } catch (error: any) {
            console.error(error);
            addToast('Gagal membuat soal: ' + (error.message || 'Error tidak diketahui'), 'error');
        } finally {
            setIsLoading(false);
            setStatus('');
        }
    };

    if (!isOpen) return null;

    const isGenerateDisabled = isLoading || 
        !topic.trim() ||
        (provider === 'gemini' && !hasGeminiKey) || 
        (provider === 'openrouter' && !openRouterKey);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs">
            <div className="app-modal-panel w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="app-modal-header flex justify-between items-center p-3.5 sm:p-4 border-b border-[var(--border-primary)]">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-[var(--radius-control)] bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                            <StarsIcon className="text-lg" />
                        </div>
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">AI Generator Soal</h2>
                            <p className="text-xs text-[var(--text-secondary)]">Pembuatan draf naskah soal otomatis berbasis kurikulum.</p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        disabled={isLoading} 
                        className="text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] p-1.5 rounded-full transition-colors"
                        aria-label="Tutup"
                    >
                        <CloseIcon />
                    </button>
                </div>
                
                {/* Body */}
                <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3.5">
                    {/* Provider Dropdown (Replaces old 3 tabs) */}
                    <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                            Penyedia AI
                        </label>
                        <select 
                            value={provider} 
                            onChange={(e) => setProvider(e.target.value as AiProvider)}
                            className="w-full px-3 py-2 text-xs sm:text-sm font-medium border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--border-focus)] outline-none cursor-pointer"
                        >
                            <option value="pollinations">Pollinations.ai (100% Gratis, Tanpa Kunci API)</option>
                            <option value="openrouter">OpenRouter AI (BYOK - Ratusan Model)</option>
                            <option value="gemini">Google Gemini (Gemini 2.5 Flash via AI Studio)</option>
                        </select>
                    </div>

                    {/* Provider Info / Status Notice */}
                    {provider === 'pollinations' && (
                        <div className="p-2.5 rounded-[var(--radius-control)] bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-xs">
                            <span className="text-emerald-800 dark:text-emerald-300">
                                Siap digunakan langsung tanpa konfigurasi API key.
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/50 px-2 py-0.5 rounded uppercase">
                                Bebas Kuota
                            </span>
                        </div>
                    )}

                    {provider === 'openrouter' && (
                        openRouterKey ? (
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/60 flex items-center justify-between text-xs gap-2">
                                <div className="flex items-center gap-1.5 text-indigo-900 dark:text-indigo-200 truncate">
                                    <RobotIcon className="text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                                    <span className="truncate">Model aktif: <code className="font-bold text-[11px]">{openRouterModel}</code></span>
                                </div>
                                <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0">
                                    Diatur di Pengaturan &gt; AI
                                </span>
                            </div>
                        ) : (
                            <div className="bg-amber-50 dark:bg-amber-950/20 p-2.5 rounded-[var(--radius-control)] border border-amber-200 dark:border-amber-800 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                                <SettingsIcon className="text-amber-600 mt-0.5 flex-shrink-0" />
                                <div className="space-y-0.5">
                                    <p className="font-bold">API Key OpenRouter Belum Diisi</p>
                                    <p className="text-[11px] text-[var(--text-secondary)]">
                                        Silakan atur API Key OpenRouter dan pilih model di menu <strong>Pengaturan &gt; Tab AI</strong> sebelum membuat soal.
                                    </p>
                                </div>
                            </div>
                        )
                    )}

                    {provider === 'gemini' && (
                        hasGeminiKey ? (
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/60 flex items-center justify-between text-xs">
                                <div className="flex items-center gap-1.5 text-purple-900 dark:text-purple-200">
                                    <StarsIcon className="text-purple-600 dark:text-purple-400" />
                                    <span>Google Gemini API Key Aktif</span>
                                </div>
                                <span className="text-[10px] text-[var(--text-muted)]">
                                    Diatur di Pengaturan &gt; AI
                                </span>
                            </div>
                        ) : (
                            <div className="bg-amber-50 dark:bg-amber-950/20 p-2.5 rounded-[var(--radius-control)] border border-amber-200 dark:border-amber-800 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                                <SettingsIcon className="text-amber-600 mt-0.5 flex-shrink-0" />
                                <div className="space-y-0.5">
                                    <p className="font-bold">API Key Gemini Belum Diisi</p>
                                    <p className="text-[11px] text-[var(--text-secondary)]">
                                        Silakan atur API Key Google AI Studio Anda di menu <strong>Pengaturan &gt; Tab AI</strong> sebelum membuat soal.
                                    </p>
                                </div>
                            </div>
                        )
                    )}

                    {/* Inputs */}
                    <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                            Topik / Materi Pembelajaran
                        </label>
                        <textarea 
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="Contoh: Hukum Gravitasi Newton, Perang Diponegoro, Fotosintesis pada Tumbuhan C3 dan C4..."
                            className="w-full p-2.5 border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] focus:ring-2 focus:ring-[var(--border-focus)] outline-none min-h-[80px] text-xs sm:text-sm text-[var(--text-primary)]"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Jenjang / Kelas</label>
                            <input 
                                type="text" 
                                value={grade}
                                onChange={(e) => setGrade(e.target.value)}
                                className="w-full p-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--border-focus)] outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Tingkat Kesulitan</label>
                            <select 
                                value={difficulty} 
                                onChange={(e) => setDifficulty(e.target.value)} 
                                className="w-full p-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--border-focus)] outline-none cursor-pointer"
                            >
                                <option value="Mudah">Mudah</option>
                                <option value="Sedang">Sedang</option>
                                <option value="Sukar">Sukar</option>
                                <option value="HOTS">HOTS (Berpikir Tingkat Tinggi)</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Jenis Soal</label>
                            <select 
                                value={qType} 
                                onChange={(e) => setQType(e.target.value as QuestionType)} 
                                className="w-full p-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--border-focus)] outline-none cursor-pointer"
                            >
                                <option value={QuestionType.MULTIPLE_CHOICE}>Pilihan Ganda</option>
                                <option value={QuestionType.ESSAY}>Esai / Uraian</option>
                                <option value={QuestionType.SHORT_ANSWER}>Isian Singkat</option>
                                <option value={QuestionType.TRUE_FALSE}>Benar / Salah</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Jumlah Soal</label>
                            <input 
                                type="number" 
                                min="1" 
                                max={provider === 'pollinations' ? 5 : 10} 
                                value={count}
                                onChange={(e) => setCount(Math.max(1, Number(e.target.value)))}
                                className="w-full p-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--border-focus)] outline-none"
                            />
                            {provider === 'pollinations' && count > 5 && (
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                                    Saran: Maksimal 5 butir soal untuk Pollinations agar proses responsif.
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="app-modal-footer p-3.5 sm:p-4 flex justify-end gap-2.5 border-t border-[var(--border-primary)]">
                    <button 
                        onClick={onClose} 
                        disabled={isLoading} 
                        className="px-4 py-2 rounded-[var(--radius-control)] text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                        Batal
                    </button>
                    <button 
                        onClick={handleGenerate} 
                        disabled={isGenerateDisabled}
                        className={`px-4 py-2 rounded-[var(--radius-control)] text-xs sm:text-sm font-semibold text-white flex items-center gap-2 transition-all ${
                            isGenerateDisabled 
                                ? 'bg-gray-400 dark:bg-gray-700 cursor-not-allowed text-gray-200' 
                                : provider === 'gemini' 
                                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 shadow-sm' 
                                    : provider === 'openrouter'
                                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 shadow-sm'
                                        : 'bg-emerald-600 hover:bg-emerald-700 shadow-sm'
                        }`}
                    >
                        {isLoading ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                <span>{status}</span>
                            </>
                        ) : (
                            <>
                                <StarsIcon />
                                <span>Buat Soal Sekarang</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AiGeneratorModal;
