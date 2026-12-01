import { Question, QuestionType, MultipleChoiceOption } from "../types";

export interface GeneratedQuestion {
    text: string;
    options?: string[]; // For Multiple Choice
    correctAnswer: string; // The text of the correct answer
    explanation?: string;
}

export type AiProvider = 'pollinations' | 'gemini' | 'openrouter';

export interface OpenRouterModelItem {
    id: string;
    name: string;
    description?: string;
    context_length?: number;
    isFree: boolean;
    promptPrice?: string;
    completionPrice?: string;
}

const GEMINI_API_KEY_STORAGE = 'soalgenius_gemini_key';
const OPENROUTER_API_KEY_STORAGE = 'soalgenius_openrouter_key';
const OPENROUTER_MODEL_STORAGE = 'soalgenius_openrouter_model';
const DEFAULT_AI_PROVIDER_STORAGE = 'soalgenius_default_ai_provider';

export const saveDefaultAiProvider = (provider: AiProvider) => {
    localStorage.setItem(DEFAULT_AI_PROVIDER_STORAGE, provider);
};

export const getDefaultAiProvider = (): AiProvider => {
    const saved = localStorage.getItem(DEFAULT_AI_PROVIDER_STORAGE);
    if (saved === 'pollinations' || saved === 'openrouter' || saved === 'gemini') {
        return saved;
    }
    return 'pollinations';
};

export const saveGeminiKey = (key: string) => {
    localStorage.setItem(GEMINI_API_KEY_STORAGE, key.trim());
    localStorage.setItem('soalgenius_gemini_api_key', key.trim());
};
export const getGeminiKey = () => localStorage.getItem(GEMINI_API_KEY_STORAGE) || localStorage.getItem('soalgenius_gemini_api_key') || '';

export const saveOpenRouterKey = (key: string) => localStorage.setItem(OPENROUTER_API_KEY_STORAGE, key.trim());
export const getOpenRouterKey = () => localStorage.getItem(OPENROUTER_API_KEY_STORAGE) || '';

export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.0-flash-exp:free';
export const saveOpenRouterModel = (model: string) => localStorage.setItem(OPENROUTER_MODEL_STORAGE, model.trim());
export const getOpenRouterModel = () => localStorage.getItem(OPENROUTER_MODEL_STORAGE) || DEFAULT_OPENROUTER_MODEL;

export const fetchOpenRouterModels = async (): Promise<OpenRouterModelItem[]> => {
    try {
        const response = await fetch('/api/openrouter/models');
        if (!response.ok) {
            throw new Error(`Gagal memuat model OpenRouter: ${response.statusText}`);
        }
        const data = await response.json();
        return data.models || [];
    } catch (err) {
        console.error("fetchOpenRouterModels error:", err);
        // Fallback curated list
        return [
            { id: "google/gemini-2.0-flash-exp:free", name: "Google: Gemini 2.0 Flash Experimental (free)", isFree: true, context_length: 1048576, description: "Model mutakhir Google dengan kecepatan tinggi dan penalaran akurat." },
            { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Meta: Llama 3.3 70B Instruct (free)", isFree: true, context_length: 131072, description: "Model open-source terpopuler dari Meta dengan kapabilitas komprehensif." },
            { id: "deepseek/deepseek-r1:free", name: "DeepSeek: R1 (free)", isFree: true, context_length: 65536, description: "Model reasoning mendalam untuk soal analitis dan HOTS." },
            { id: "qwen/qwen-2.5-72b-instruct:free", name: "Qwen: Qwen 2.5 72B Instruct (free)", isFree: true, context_length: 32768, description: "Model multilingual bertenaga tinggi dari Alibaba Cloud." },
            { id: "mistralai/mistral-7b-instruct:free", name: "Mistral: Mistral 7B Instruct (free)", isFree: true, context_length: 32768, description: "Model efisien dan cepat dari Mistral AI." },
            { id: "openai/gpt-4o-mini", name: "OpenAI: GPT-4o Mini", isFree: false, context_length: 128000, description: "Model cerdas dan hemat dari OpenAI.", promptPrice: "0.00000015", completionPrice: "0.0000006" },
            { id: "anthropic/claude-3.5-haiku", name: "Anthropic: Claude 3.5 Haiku", isFree: false, context_length: 200000, description: "Model cepat dari Anthropic dengan penalaran halus.", promptPrice: "0.0000008", completionPrice: "0.000004" }
        ];
    }
};

/**
 * Membersihkan awalan label opsi seperti "A. ", "A) ", "(A) ", "A - ", dll.
 */
export const stripOptionPrefix = (opt: string): string => {
    if (!opt) return '';
    return opt
        .replace(/^[\(\[\{]?\s*([a-eA-E]|[1-5]|[أ-هـ])\s*[\.\)\:\-–—\]\}]\s*/, '')
        .trim();
};

/**
 * Mendeteksi jika teks pertanyaan mengandung opsi ganda tersemat (A) ... B) ...)
 * dan memisahkan teks pokok (stem) dari opsi-opsinya secara otomatis.
 */
export const extractOptionsAndStem = (text: string): { cleanText: string; extractedOptions: string[] } => {
    if (!text) return { cleanText: '', extractedOptions: [] };

    // 1. Coba deteksi pola baris per baris
    const lines = text.split(/\r?\n/);
    const lineRegex = /^[\(\[\{]?\s*([a-eA-E]|[1-5]|[أ-هـ])\s*[\.\)\:\-–—\]\}]\s*(.+)$/;
    let firstLineIdx = -1;
    for (let i = 0; i < lines.length; i++) {
        if (lineRegex.test(lines[i].trim())) {
            firstLineIdx = i;
            break;
        }
    }

    if (firstLineIdx > 0) {
        const cleanText = lines.slice(0, firstLineIdx).join('\n').trim();
        const extractedOptions: string[] = [];
        for (let i = firstLineIdx; i < lines.length; i++) {
            const line = lines[i].trim();
            const m = line.match(lineRegex);
            if (m) {
                extractedOptions.push(m[2].trim());
            } else if (extractedOptions.length > 0) {
                extractedOptions[extractedOptions.length - 1] += ' ' + line;
            }
        }
        if (extractedOptions.length >= 2) {
            return { cleanText, extractedOptions };
        }
    }

    // 2. Deteksi pola inline (sebaris beruntun): "Soal... A) Opsi 1 B) Opsi 2 C) Opsi 3 D) Opsi 4"
    const markerRegex = /(?:^|[\s\:\.\,\;])(?:\(([a-eA-E]|[1-5]|[أ-هـ])\)|([a-eA-E]|[1-5]|[أ-هـ])[\.\)\:\-–—])\s+/g;
    const matches: { index: number; length: number; full: string; letter: string }[] = [];
    let m: RegExpExecArray | null;
    while ((m = markerRegex.exec(text)) !== null) {
        matches.push({
            index: m.index,
            length: m[0].length,
            full: m[0],
            letter: m[1] || m[2]
        });
    }

    if (matches.length >= 2) {
        const firstMatch = matches[0];
        const cleanText = text.substring(0, firstMatch.index).trim();
        const extractedOptions: string[] = [];
        for (let i = 0; i < matches.length; i++) {
            const start = matches[i].index + matches[i].length;
            const end = (i + 1 < matches.length) ? matches[i + 1].index : text.length;
            const optStr = text.substring(start, end).trim();
            if (optStr) {
                extractedOptions.push(stripOptionPrefix(optStr));
            }
        }
        if (extractedOptions.length >= 2) {
            return { cleanText: cleanText || text, extractedOptions };
        }
    }

    return { cleanText: text, extractedOptions: [] };
};

/**
 * Mencari ID pilihan yang cocok dengan correctAnswer yang diberikan AI
 */
export const findMatchingChoiceId = (choices: MultipleChoiceOption[], correctAnswer: string): string => {
    if (!correctAnswer || choices.length === 0) return choices[0]?.id || '';
    const rawKey = String(correctAnswer).trim();
    const cleanKey = stripOptionPrefix(rawKey);

    // 1. Direct text match with choice text
    const textMatch = choices.find(c => c.text.trim().toLowerCase() === cleanKey.toLowerCase())
                   || choices.find(c => c.text.trim().toLowerCase() === rawKey.toLowerCase());
    if (textMatch) return textMatch.id;

    // 2. Letter match: "A", "B", "C", "D", "E" or "1", "2", "3", "4" or "Opsi A"
    const letterMatch = rawKey.match(/^(?:opsi\s+)?[\(\[\{]?\s*([a-eA-E]|[1-5]|[أ-هـ])\s*[\.\)\:\-–—\]\}]?$/i);
    if (letterMatch) {
        const char = letterMatch[1].toUpperCase();
        let index = -1;
        if (char >= 'A' && char <= 'E') {
            index = char.charCodeAt(0) - 65;
        } else if (char >= '1' && char <= '5') {
            index = parseInt(char, 10) - 1;
        } else if (['أ', 'ب', 'ج', 'د', 'هـ'].includes(char)) {
            index = ['أ', 'ب', 'ج', 'د', 'هـ'].indexOf(char);
        }
        if (index >= 0 && index < choices.length) {
            return choices[index].id;
        }
    }

    // 3. Substring match
    if (cleanKey.length > 2) {
        const subMatch = choices.find(c => 
            c.text.toLowerCase().includes(cleanKey.toLowerCase()) || 
            cleanKey.toLowerCase().includes(c.text.toLowerCase())
        );
        if (subMatch) return subMatch.id;
    }

    return choices[0]?.id || '';
};

/**
 * Mengubah GeneratedQuestion mentah dari AI menjadi Question aplikasi yang bersih dan sesuai format.
 */
export const formatGeneratedQuestionToAppQuestion = (
    q: GeneratedQuestion, 
    targetType: QuestionType
): Question => {
    const questionId = crypto.randomUUID();

    // 1. Bersihkan teks soal dari opsi tersemat
    const { cleanText, extractedOptions } = extractOptionsAndStem(q.text || '');
    
    // Tentukan opsi final
    let rawOptionsList: string[] = [];
    if (Array.isArray(q.options) && q.options.length >= 2) {
        rawOptionsList = q.options;
    } else if (extractedOptions.length >= 2) {
        rawOptionsList = extractedOptions;
    }

    // Bersihkan setiap opsi dari prefix label seperti "A. ", "A) ", dll
    let finalOptionTexts = rawOptionsList.map(opt => stripOptionPrefix(opt)).filter(Boolean);

    // Gunakan cleanText jika terdapat opsi yang terekstrak dari stem, agar stem tidak menduplikasi opsi
    const finalText = (extractedOptions.length >= 2 && cleanText) ? cleanText : (q.text || '');

    const appQuestion: Question = {
        id: questionId,
        number: '',
        text: finalText,
        type: targetType,
    };

    if (targetType === QuestionType.MULTIPLE_CHOICE || 
        targetType === QuestionType.COMPLEX_MULTIPLE_CHOICE ||
        targetType === QuestionType.TABLE_MULTIPLE_CHOICE ||
        targetType === QuestionType.TABLE_COMPLEX_MULTIPLE_CHOICE) {
        
        // Fallback jika opsi masih kosong untuk tipe pilihan ganda
        if (finalOptionTexts.length === 0) {
            finalOptionTexts = ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D'];
        }

        const choices: MultipleChoiceOption[] = finalOptionTexts.map(text => ({
            id: crypto.randomUUID(),
            text
        }));

        appQuestion.choices = choices;

        if (targetType === QuestionType.COMPLEX_MULTIPLE_CHOICE || targetType === QuestionType.TABLE_COMPLEX_MULTIPLE_CHOICE) {
            // Untuk kompleks: bisa multiple keys
            const rawAns = String(q.correctAnswer || '');
            const parts = rawAns.split(/[,;&]|\s+dan\s+/i).map(s => s.trim()).filter(Boolean);
            const keyIds: string[] = [];
            for (const part of parts) {
                const matchedId = findMatchingChoiceId(choices, part);
                if (matchedId && !keyIds.includes(matchedId)) {
                    keyIds.push(matchedId);
                }
            }
            appQuestion.answerKey = keyIds.length > 0 ? (keyIds as any) : [choices[0]?.id || ''];
        } else {
            appQuestion.answerKey = findMatchingChoiceId(choices, q.correctAnswer);
        }
    } else if (targetType === QuestionType.ESSAY || targetType === QuestionType.SHORT_ANSWER) {
        appQuestion.answerKey = q.correctAnswer || '';
        if (targetType === QuestionType.ESSAY) {
            appQuestion.hasAnswerSpace = true;
        }
    } else if (targetType === QuestionType.TRUE_FALSE) {
        const lowerAns = String(q.correctAnswer || '').toLowerCase();
        appQuestion.answerKey = lowerAns.includes('benar') || lowerAns.includes('true') ? 'true' : 'false';
    } else {
        appQuestion.answerKey = q.correctAnswer || '';
    }

    return appQuestion;
};

export const generateQuestions = async (
    apiKey: string | null,
    provider: AiProvider,
    params: {
        topic: string;
        questionCount: number;
        questionType: QuestionType;
        gradeLevel: string;
        difficulty: string;
    },
    openRouterConfig?: {
        apiKey?: string;
        model?: string;
    }
): Promise<GeneratedQuestion[]> => {
    try {
        const response = await fetch('/api/generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                provider,
                params,
                apiKey: provider === 'openrouter' ? (openRouterConfig?.apiKey || getOpenRouterKey()) : apiKey,
                model: provider === 'openrouter' ? (openRouterConfig?.model || getOpenRouterModel()) : undefined,
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Gagal menghasilkan soal (${response.status})`);
        }

        return await response.json();
    } catch (error) {
        console.error("AI Generation Error:", error);
        throw error;
    }
};

export default {
    saveGeminiKey,
    getGeminiKey,
    saveOpenRouterKey,
    getOpenRouterKey,
    DEFAULT_OPENROUTER_MODEL,
    saveOpenRouterModel,
    getOpenRouterModel,
    fetchOpenRouterModels,
    generateQuestions,
    stripOptionPrefix,
    extractOptionsAndStem,
    findMatchingChoiceId,
    formatGeneratedQuestionToAppQuestion,
};

