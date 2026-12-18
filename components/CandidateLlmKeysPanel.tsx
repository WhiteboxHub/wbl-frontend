"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertCircle,
    Check,
    CheckCircle,
    Copy,
    Eye,
    EyeOff,
    KeyRound,
    Loader2,
    Mic,
    Pencil,
    Plus,
    RefreshCw,
    Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin_ui/button";
import { Input } from "@/components/admin_ui/input";
import { Label } from "@/components/admin_ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/admin_ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/admin_ui/select";
import { apiFetch } from "@/lib/api";

type ValidationStatus = "active" | "inactive" | "invalid" | "checking";

type ProviderId = "OpenAI" | "Claude" | "Gemini" | "Mistral" | "Llama" | "Grok" | "DeepSeek" | "Cohere" | "Together" | "Perplexity" | "Groq" | "AzureOpenAI" | "AWSBedrock" | "VertexAI" | "OpenRouter" | "HuggingFace" | "NvidiaNIM" | "Fireworks" | "Cerebras" | "AI21" | "SambaNova" | "IBMWatsonx" | "Qwen" | "Moonshot" | "ZeroOneAI" | "Ollama" | "LMStudio" | "vLLM";

type LlmKeyModelTestResult = {
    model: string;
    success: boolean;
    latency_ms: number;
    json_verified: boolean;
    response_text?: string | null;
    tokens_used?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null;
    error?: string | null;
};

type LlmKeyTestResult = {
    id: number;
    provider_name: string;
    overall_success: boolean;
    message: string;
    account_credits?: Record<string, unknown> | null;
    tokens_remaining?: number | null;
    requests_remaining?: number | null;
    results: LlmKeyModelTestResult[];
};

type LlmKeyRow = {
    id: number;
    provider_name: string;
    masked_key: string;
    host_url?: string | null;
    model_name: string | null;
    mode?: "free" | "paid";
    cost?: "free" | "paid";
    entry_date: string | null;
    voice_enabled: boolean;
    is_default: boolean;
    validation_status: ValidationStatus;
    validation_message: string | null;
};

function formatFriendlyLlmError(raw?: string | null): string {
    const text = (raw || "").trim();
    if (!text) return "Request failed. Please try again.";
    const lower = text.toLowerCase();

    if (
        lower.includes("credit_balance_exhausted") ||
        lower.includes("insufficient_quota") ||
        lower.includes("no credits remaining") ||
        lower.includes("exceeded your current quota") ||
        lower.includes("402")
    ) {
        return "No credits remaining on this key. Please add credits or use another valid key.";
    }
    if (
        lower.includes("invalid_api_key") ||
        lower.includes("invalid api key") ||
        lower.includes("incorrect api key") ||
        lower.includes("unauthorized") ||
        lower.includes("(401)")
    ) {
        return "Invalid or expired API key. Please check your key and try again.";
    }
    if (lower.includes("rate limit") || lower.includes("(429)")) {
        return "Rate limit reached. Please wait a moment and try again.";
    }
    if (lower.includes("(404)") || lower.includes("model_not_found")) {
        return "Selected model is currently unavailable. Please try again later.";
    }

    const jsonMsgMatch = text.match(/"message"\s*:\s*"([^"]+)"/);
    if (jsonMsgMatch?.[1]) {
        return jsonMsgMatch[1];
    }
    return text.length > 140 ? `${text.slice(0, 140)}…` : text;
}

const PROVIDERS: { id: ProviderId; label: string }[] = [
    { id: "OpenAI", label: "OpenAI" },
    { id: "Claude", label: "Anthropic (Claude)" },
    { id: "Gemini", label: "Google Gemini" },
    { id: "Mistral", label: "Mistral AI" },
    { id: "Llama", label: "Meta Llama" },
    { id: "Grok", label: "xAI (Grok)" },
    { id: "DeepSeek", label: "DeepSeek" },
    { id: "Cohere", label: "Cohere" },
    { id: "Together", label: "Together AI" },
    { id: "Perplexity", label: "Perplexity AI" },
    { id: "Groq", label: "Groq" },
    { id: "AzureOpenAI", label: "Azure OpenAI" },
    { id: "AWSBedrock", label: "AWS Bedrock" },
    { id: "VertexAI", label: "Google Vertex AI" },
    { id: "OpenRouter", label: "OpenRouter" },
    { id: "HuggingFace", label: "Hugging Face" },
    { id: "NvidiaNIM", label: "NVIDIA NIM" },
    { id: "Fireworks", label: "Fireworks AI" },
    { id: "Cerebras", label: "Cerebras" },
    { id: "AI21", label: "AI21 Labs" },
    { id: "SambaNova", label: "SambaNova" },
    { id: "IBMWatsonx", label: "IBM Watsonx" },
    { id: "Qwen", label: "Alibaba Qwen" },
    { id: "Moonshot", label: "Moonshot AI (Kimi)" },
    { id: "ZeroOneAI", label: "01.AI (Yi)" },
    { id: "Ollama", label: "Ollama (Local)" },
    { id: "LMStudio", label: "LM Studio (Local)" },
    { id: "vLLM", label: "vLLM (Self Hosted)" },
];

const MODELS_BY_PROVIDER: Record<ProviderId, string[]> = {
    OpenAI: ["gpt-4.1", "gpt-4.1-mini", "gpt-4.1-nano", "gpt-4o", "gpt-4o-mini", "o1", "o1-mini", "o3", "o3-mini", "o4-mini"],
    Claude: ["Claude Opus 4", "Claude Sonnet 4", "Claude Haiku 3.5", "Claude Sonnet 3.7", "Claude Opus 3"],
    Gemini: ["Gemini 2.5 Pro", "Gemini 2.5 Flash", "Gemini 2.5 Flash Lite", "Gemini 2.0 Flash", "Gemini 1.5 Pro", "Gemini 1.5 Flash"],
    Mistral: ["Mistral Large", "Mistral Medium", "Mistral Small", "Codestral", "Pixtral", "Devstral", "Mixtral 8x7B", "Mixtral 8x22B"],
    Llama: ["Llama 3.3 70B", "Llama 3.2 90B Vision", "Llama 3.2 11B Vision", "Llama 3.2 3B", "Llama 3.2 1B", "Llama 3.1 405B", "Llama 3.1 70B", "Llama 3.1 8B"],
    Grok: ["Grok 4", "Grok 3", "Grok 3 Mini"],
    DeepSeek: ["DeepSeek R1", "DeepSeek V3", "DeepSeek Coder"],
    Cohere: ["Command R", "Command R+", "Command A", "Embed English", "Embed Multilingual"],
    Together: ["Llama Models", "Qwen Models", "DeepSeek Models", "Mistral Models", "Gemma Models", "Mixtral Models"],
    Perplexity: ["Sonar", "Sonar Pro", "Sonar Reasoning", "Sonar Deep Research"],
    Groq: ["Llama 3.3 70B", "Llama 3.1 8B", "Mixtral 8x7B", "Gemma 2", "DeepSeek R1"],
    AzureOpenAI: ["gpt-4o", "gpt-4o-mini", "gpt-35-turbo"],
    AWSBedrock: ["Claude", "Llama", "Nova", "Titan", "Mistral", "Cohere", "AI21"],
    VertexAI: ["Gemini", "Claude", "Llama", "Mistral", "Imagen"],
    OpenRouter: [
        "nvidia/nemotron-3.5-super-vl:free",
        "fish-audio/transcribe-2-pro:free",
    ],
    HuggingFace: ["Llama", "Qwen", "Mistral", "Gemma", "Falcon", "Phi", "DeepSeek", "FLAN-T5"],
    NvidiaNIM: ["Llama", "Nemotron", "Mistral", "DeepSeek"],
    Fireworks: ["Llama", "Mixtral", "DeepSeek", "Qwen", "Mistral"],
    Cerebras: ["llama3.1-8b", "llama3.1-70b"],
    AI21: ["Jamba", "Jurassic"],
    SambaNova: ["Meta-Llama-3.1-70B-Instruct", "Meta-Llama-3.1-8B-Instruct"],
    IBMWatsonx: ["Granite", "Llama", "Mixtral"],
    Qwen: ["Qwen 3", "Qwen 2.5", "Qwen Coder", "Qwen VL"],
    Moonshot: ["Kimi K2", "Kimi Chat"],
    ZeroOneAI: ["Yi Large", "Yi Vision", "Yi Coder"],
    Ollama: ["llama3", "llama3.1", "llama3.2", "mistral", "deepseek-r1", "phi4", "qwen3", "gemma3"],
    LMStudio: ["Any GGUF Model", "Llama", "Qwen", "Mistral", "Gemma", "Phi", "DeepSeek"],
    vLLM: ["Any HuggingFace compatible model"]
};

const DEFAULT_OLLAMA_HOST_URL = "http://localhost:11434";

const OPENROUTER_AGENT_GUIDE_URL =
    process.env.NEXT_PUBLIC_OPENROUTER_AGENT_GUIDE_URL ||
    "https://docs.google.com/document/d/1UNF6dNdKvv08JTizwores_nQqnuEaiZGWoOVosw1pTA/edit?usp=sharing";
const fieldSelectClassName =
    "mt-1 w-full rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm h-9";

function parseBoolFlag(value: unknown): boolean {
    return value === true || value === 1 || value === "1" || value === "true";
}

function normalizeProvider(name: string): ProviderId {
    const k = (name || "").trim().toLowerCase();
    if (k.includes("azure")) return "AzureOpenAI";
    if (k.includes("openai") || k.includes("gpt")) return "OpenAI";
    if (k.includes("claude") || k.includes("anthropic")) return "Claude";
    if (k.includes("vertex")) return "VertexAI";
    if (k.includes("gemini") || k.includes("google")) return "Gemini";
    if (k.includes("ollama")) return "Ollama";
    if (k.includes("mistral")) return "Mistral";
    if (k.includes("llama") || k.includes("meta")) return "Llama";
    if (k.includes("grok") || k.includes("xai")) return "Grok";
    if (k.includes("deepseek")) return "DeepSeek";
    if (k.includes("groq")) return "Groq";
    if (k.includes("cohere")) return "Cohere";
    if (k.includes("together")) return "Together";
    if (k.includes("perplexity")) return "Perplexity";
    if (k.includes("openrouter")) return "OpenRouter";
    if (k.includes("hugging")) return "HuggingFace";
    if (k.includes("nvidia") || k.includes("nim")) return "NvidiaNIM";
    if (k.includes("fireworks")) return "Fireworks";
    if (k.includes("cerebras")) return "Cerebras";
    if (k.includes("ai21")) return "AI21";
    if (k.includes("samba")) return "SambaNova";
    if (k.includes("watson") || k.includes("ibm")) return "IBMWatsonx";
    if (k.includes("bedrock") || k.includes("aws")) return "AWSBedrock";
    if (k.includes("qwen") || k.includes("alibaba")) return "Qwen";
    if (k.includes("moonshot") || k.includes("kimi")) return "Moonshot";
    if (k.includes("yi") || k.includes("01.ai")) return "ZeroOneAI";
    if (k.includes("lm studio") || k.includes("lmstudio")) return "LMStudio";
    if (k.includes("vllm")) return "vLLM";
    return "OpenAI";
}

function isOllamaProviderName(name?: string | null): boolean {
    return normalizeProvider(name || "") === "Ollama";
}

function isRowUsable(row: LlmKeyRow): boolean {
    if (isOllamaProviderName(row.provider_name)) {
        return Boolean((row.host_url || "").trim());
    }
    return row.validation_status === "active";
}

function formatEntryDate(value: string | null | undefined): string {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

// Validation state is now persisted in the DB (V124 migration: status, failure_reason,
// failure_code, last_validated_at columns on candidate_llm_api_keys).
// The localStorage cache (wbl_llm_key_validation_v1) has been removed; status is
// returned directly from GET /coderpad/me/llm-keys and written by validate-batch.

/** Keys from ``candidate_llm_api_keys`` for the logged-in candidate (via ``candidate.id``). */
export function CandidateLlmKeysPanel({
    onValidationChange,
    children
}: {
    onValidationChange?: (isValid: boolean) => void;
    children?: React.ReactNode;
}) {
    const [rows, setRows] = useState<LlmKeyRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [revealed, setRevealed] = useState<Record<number, string>>({});
    const loadCountRef = useRef(0);
    const isMounted = useRef(true);
    const [revealingId, setRevealingId] = useState<number | null>(null);
    const [validatingId, setValidatingId] = useState<number | null>(null);
    const [testingId, setTestingId] = useState<number | null>(null);
    const [testResult, setTestResult] = useState<LlmKeyTestResult | null>(null);
    const [voiceUpdatingId, setVoiceUpdatingId] = useState<number | null>(null);
    const [defaultUpdatingId, setDefaultUpdatingId] = useState<number | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editRow, setEditRow] = useState<LlmKeyRow | null>(null);
    const [formProvider, setFormProvider] = useState<ProviderId>("OpenAI");
    const [formKey, setFormKey] = useState("");
    const [formHostUrl, setFormHostUrl] = useState(DEFAULT_OLLAMA_HOST_URL);
    const [formModel, setFormModel] = useState(MODELS_BY_PROVIDER.OpenAI[0]);
    const [formVoice, setFormVoice] = useState<"yes" | "no">("no");
    const [formSaving, setFormSaving] = useState(false);
    const [autoDetecting, setAutoDetecting] = useState(false);
    const [detectionResult, setDetectionResult] = useState<{
        provider?: string;
        status?: string;
        message?: string;
        models?: string[];
        defaultModel?: string;
    } | null>(null);
    const [dynamicModels, setDynamicModels] = useState<string[]>([]);
    const [allExhaustedModalOpen, setAllExhaustedModalOpen] = useState(false);

    const recomputeDefaultKey = useCallback((currentRows: LlmKeyRow[]): LlmKeyRow[] => {
        if (currentRows.length === 0) return currentRows;

        // Find current default key
        const currentDefault = currentRows.find((r) => r.is_default);

        // 1. If current default key is usable (active API key or configured Ollama Host URL), keep it as default!
        if (currentDefault && isRowUsable(currentDefault)) {
            return currentRows.map((r) => ({
                ...r,
                is_default: r.id === currentDefault.id,
            }));
        }

        // 2. Current default is missing or NOT usable -> find first usable row
        const firstUsable = currentRows.find(isRowUsable);

        if (firstUsable) {
            void apiFetch(`coderpad/me/llm-keys/${firstUsable.id}/is-default`, {
                method: "PATCH",
                body: { is_default: true },
            }).catch(() => { });
            return currentRows.map((r) => ({
                ...r,
                is_default: r.id === firstUsable.id,
            }));
        }

        // 3. No usable key exists (all API keys invalid or credits exhausted)
        const apiKeyRows = currentRows.filter((r) => !isOllamaProviderName(r.provider_name));
        const allEvaluated = apiKeyRows.every((r) => r.validation_status !== "checking");
        if (allEvaluated && apiKeyRows.length > 0) {
            setAllExhaustedModalOpen(true);
        }

        return currentRows.map((r) => ({
            ...r,
            is_default: false,
        }));
    }, []);

    const applyValidationResults = useCallback(
        (results: Array<{ id: number; status: string; message?: string | null }>) => {
            const byId = new Map(results.map((r) => [r.id, r]));
            setRows((prev) => {
                const next = prev.map((row) => {
                    const hit = byId.get(row.id);
                    if (!hit) return row;
                    const st =
                        hit.status === "active" ||
                            hit.status === "inactive" ||
                            hit.status === "invalid"
                            ? (hit.status as ValidationStatus)
                            : "inactive";
                    return {
                        ...row,
                        validation_status: st,
                        validation_message: hit.message ?? null,
                    };
                });
                return recomputeDefaultKey(next);
            });
        },
        [recomputeDefaultKey]
    );

    const validateAllKeys = useCallback(async (keysToValidate: LlmKeyRow[]) => {
        const validatable = keysToValidate.filter((k) => !isOllamaProviderName(k.provider_name));
        if (validatable.length === 0) return;
        const validatableIds = new Set(validatable.map((k) => k.id));
        setRows((prev) =>
            prev.map((r) =>
                validatableIds.has(r.id)
                    ? {
                        ...r,
                        validation_status: "checking",
                        validation_message: "Auto-validating…",
                    }
                    : r
            )
        );
        try {
            const batch = await apiFetch("coderpad/me/llm-keys/validate-batch", {
                method: "POST",
                body: {
                    keys: validatable.map((k) => ({
                        id: k.id,
                        provider_name: k.provider_name,
                        source: "wbl",
                    })),
                },
            });
            const results = batch?.results;
            if (results && Array.isArray(results)) {
                applyValidationResults(results);
            } else {
                setRows((prev) =>
                    prev.map((r) =>
                        r.validation_status === "checking"
                            ? { ...r, validation_status: "inactive", validation_message: null }
                            : r
                    )
                );
            }
        } catch (err: unknown) {
            console.error("Auto validation failed:", err);
            setRows((prev) =>
                prev.map((r) =>
                    r.validation_status === "checking"
                        ? { ...r, validation_status: "inactive", validation_message: null }
                        : r
                )
            );
        }
    }, [applyValidationResults]);

    const loadKeys = useCallback(async () => {
        loadCountRef.current += 1;
        const currentLoadCount = loadCountRef.current;
        setLoading(true);
        setRevealed({});
        // One-time cleanup: remove old localStorage cache from existing users' browsers
        if (typeof window !== "undefined") {
            localStorage.removeItem("wbl_llm_key_validation_v1");
        }
        try {
            const data = await apiFetch("coderpad/me/llm-keys");
            const list: LlmKeyRow[] = (Array.isArray(data) ? data : []).map(
                (k: {
                    id: number;
                    provider_name: string;
                    masked_key: string;
                    api_key?: string | null;
                    host_url?: string | null;
                    model_name?: string | null;
                    mode?: "free" | "paid";
                    cost?: "free" | "paid";
                    entry_date?: string | null;
                    voice_enabled?: boolean;
                    is_default?: boolean;
                    validation_status?: string | null;
                    validation_message?: string | null;
                }) => {
                    const rawStatus = k.validation_status ?? "inactive";
                    const st: ValidationStatus =
                        rawStatus === "active" || rawStatus === "inactive" || rawStatus === "invalid" || rawStatus === "checking"
                            ? (rawStatus as ValidationStatus)
                            : "inactive";
                    return {
                        id: k.id,
                        provider_name: k.provider_name,
                        masked_key: k.masked_key,
                        host_url: k.host_url ?? null,
                        model_name: k.model_name ?? null,
                        mode: k.mode,
                        cost: k.cost,
                        entry_date: k.entry_date ?? null,
                        voice_enabled: parseBoolFlag(k.voice_enabled),
                        is_default: parseBoolFlag(k.is_default),
                        // Status comes from DB now — no localStorage cache needed
                        validation_status: st,
                        validation_message: k.validation_message ?? null,
                    };
                }
            );
            if (currentLoadCount !== loadCountRef.current || !isMounted.current) return [];
            setRows(list);
            if (list.length > 0) {
                void validateAllKeys(list);
                try {
                    const revealedKeys: Record<number, string> = {};
                    const apiKeyRows = list.filter((row) => !isOllamaProviderName(row.provider_name));
                    await Promise.all(
                        apiKeyRows.map(async (row) => {
                            try {
                                const rev = await apiFetch(`coderpad/me/llm-keys/${row.id}/reveal`);
                                const k = typeof rev?.api_key === "string" ? rev.api_key.trim() : "";
                                if (k && currentLoadCount === loadCountRef.current && isMounted.current) {
                                    revealedKeys[row.id] = k;
                                }
                            } catch (e) {
                                console.error(`Failed to reveal key ${row.id}:`, e);
                            }
                        })
                    );
                    if (currentLoadCount === loadCountRef.current && isMounted.current) {
                        setRevealed(revealedKeys);
                    }
                } catch (e) {
                    console.error("Failed to automatically reveal keys:", e);
                }
            } else {
                setRevealed({});
            }
            return list;
        } catch (err: unknown) {
            const e = err as { body?: { detail?: string }; status?: number };
            const detail =
                typeof e?.body?.detail === "string" ? e.body.detail : null;
            if (currentLoadCount !== loadCountRef.current || !isMounted.current) return [];
            if (e?.status === 404) {
                toast.error(detail ?? "Candidate profile not found.");
            } else {
                toast.error(detail ?? "Could not load your LLM keys.");
            }
            setRows([]);
            return [];
        } finally {
            if (currentLoadCount === loadCountRef.current && isMounted.current) {
                setLoading(false);
            }
        }
    }, [validateAllKeys]);

    useEffect(() => {
        isMounted.current = true;
        void loadKeys();
        return () => {
            isMounted.current = false;
        };
    }, [loadKeys]);

    useEffect(() => {
        const hasUsableLlm = rows.some(isRowUsable);
        onValidationChange?.(hasUsableLlm);
    }, [rows, onValidationChange]);

    const closeModal = () => {
        setModalOpen(false);
        setEditRow(null);
        setFormKey("");
        setFormHostUrl(DEFAULT_OLLAMA_HOST_URL);
        setDetectionResult(null);
        setDynamicModels([]);
    };

    const openAddModal = () => {
        setEditRow(null);
        setFormProvider("OpenAI");
        setFormModel(MODELS_BY_PROVIDER.OpenAI[0]);
        setFormKey("");
        setFormHostUrl(DEFAULT_OLLAMA_HOST_URL);
        setFormVoice("no");
        setDetectionResult(null);
        setDynamicModels([]);
        setModalOpen(true);
    };

    const openEditModal = (row: LlmKeyRow) => {
        const provider = normalizeProvider(row.provider_name);
        setEditRow(row);
        setFormProvider(provider);
        setFormModel(
            row.model_name && MODELS_BY_PROVIDER[provider].includes(row.model_name)
                ? row.model_name
                : MODELS_BY_PROVIDER[provider][0]
        );
        setFormKey("");
        setFormHostUrl(provider === "Ollama" ? (row.host_url || DEFAULT_OLLAMA_HOST_URL) : DEFAULT_OLLAMA_HOST_URL);
        setFormVoice(row.voice_enabled ? "yes" : "no");
        setDetectionResult(null);
        setDynamicModels([]);
        setModalOpen(true);
    };

    const onProviderChange = useCallback((provider: ProviderId) => {
        setFormProvider(provider);
        setDynamicModels([]);
        const models = MODELS_BY_PROVIDER[provider] || ["default"];
        setFormModel(models[0]);
        if (provider === "Ollama") {
            setDetectionResult(null);
            setAutoDetecting(false);
            setFormHostUrl((prev) => prev || DEFAULT_OLLAMA_HOST_URL);
        }
    }, []);

    const runKeyDetection = useCallback(async (keyVal: string, preserveModel?: string) => {
        const trimmed = keyVal.trim();
        if (!trimmed || trimmed.length < 8) {
            setDetectionResult(null);
            setDynamicModels([]);
            return;
        }
        setAutoDetecting(true);
        try {
            const res = await apiFetch("coderpad/me/llm-keys/detect-and-validate", {
                method: "POST",
                body: { api_key: trimmed },
            });
            if (res && res.detected_provider) {
                const provName = normalizeProvider(res.detected_provider);
                setFormProvider(provName);
                const fallback = MODELS_BY_PROVIDER[provName] || ["default"];
                const available = Array.isArray(res.available_models) && res.available_models.length > 0
                    ? res.available_models
                    : fallback;
                setDynamicModels(available);
                if (preserveModel && available.includes(preserveModel)) {
                    setFormModel(preserveModel);
                } else if (!preserveModel) {
                    setFormModel(res.default_model || available[0] || fallback[0]);
                }
                setDetectionResult({
                    provider: res.display_name || res.detected_provider,
                    status: res.status,
                    message: res.message,
                    models: available,
                    defaultModel: res.default_model || available[0],
                });
            }
        } catch {
            /* ignore detection error */
        } finally {
            setAutoDetecting(false);
        }
    }, []);

    const toggleReveal = async (row: LlmKeyRow) => {
        if (revealed[row.id]) {
            setRevealed((prev) => {
                const next = { ...prev };
                delete next[row.id];
                return next;
            });
            return;
        }
        setRevealingId(row.id);
        try {
            const rev = await apiFetch(`coderpad/me/llm-keys/${row.id}/reveal`);
            const k = typeof rev?.api_key === "string" ? rev.api_key.trim() : "";
            if (!k) throw new Error("empty");
            setRevealed((prev) => ({ ...prev, [row.id]: k }));
        } catch {
            toast.error("Could not reveal API key.");
        } finally {
            setRevealingId(null);
        }
    };

    const [copiedId, setCopiedId] = useState<number | null>(null);

    const copyKey = async (row: LlmKeyRow) => {
        let textToCopy = revealed[row.id];
        if (!textToCopy) {
            setRevealingId(row.id);
            try {
                const rev = await apiFetch(`coderpad/me/llm-keys/${row.id}/reveal`);
                textToCopy = typeof rev?.api_key === "string" ? rev.api_key.trim() : "";
                if (textToCopy) {
                    setRevealed((prev) => ({ ...prev, [row.id]: textToCopy }));
                }
            } catch {
                toast.error("Could not fetch API key for copy.");
                setRevealingId(null);
                return;
            } finally {
                setRevealingId(null);
            }
        }
        if (textToCopy) {
            try {
                await navigator.clipboard.writeText(textToCopy);
                setCopiedId(row.id);
                toast.success(`${row.provider_name} API Key copied to clipboard!`);
                setTimeout(() => setCopiedId(null), 2000);
            } catch {
                toast.error("Failed to copy API key to clipboard.");
            }
        }
    };

    const validateRow = async (row: LlmKeyRow) => {
        const previousStatus =
            row.validation_status === "checking" ? "inactive" : row.validation_status;
        const previousMessage = row.validation_message;

        setValidatingId(row.id);
        setRows((prev) =>
            prev.map((r) =>
                r.id === row.id
                    ? {
                        ...r,
                        validation_status: "checking",
                        validation_message: "Validating…",
                    }
                    : r
            )
        );
        try {
            const batch = await apiFetch("coderpad/me/llm-keys/validate-batch", {
                method: "POST",
                body: {
                    keys: [{ id: row.id, provider_name: row.provider_name, source: "wbl" }],
                },
            });
            const hit = batch?.results?.[0];
            if (!hit) throw new Error("No validation result");
            applyValidationResults([hit]);
            if (hit.status === "active") {
                toast.success(`${row.provider_name} API Key is valid & active!`);
            } else if (hit.status === "invalid") {
                toast.error(hit.message || `${row.provider_name} API Key is invalid.`);
            } else {
                toast.error(hit.message || `${row.provider_name} API Key is inactive.`);
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Validation failed";
            setRows((prev) =>
                prev.map((r) =>
                    r.id === row.id
                        ? {
                            ...r,
                            validation_status: previousStatus,
                            validation_message: previousMessage,
                        }
                        : r
                )
            );
            toast.error(msg);
        } finally {
            setValidatingId(null);
        }
    };

    const testRow = async (row: LlmKeyRow) => {
        setTestingId(row.id);
        try {
            const res = (await apiFetch(`coderpad/me/llm-keys/${row.id}/test`, {
                method: "POST",
            })) as LlmKeyTestResult;
            setTestResult(res);
            applyValidationResults([
                {
                    id: row.id,
                    status: res.overall_success ? "active" : "inactive",
                    message: res.message,
                },
            ]);
            if (res.overall_success) {
                toast.success(`${row.provider_name}: ${res.message}`);
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Live key test failed";
            toast.error(msg);
        } finally {
            setTestingId(null);
        }
    };

    const updateIsDefault = async (row: LlmKeyRow, isDefault: boolean) => {
        if (row.is_default === isDefault) return;
        setDefaultUpdatingId(row.id);
        setRows((prev) =>
            prev.map((r) => {
                if (isDefault) {
                    return { ...r, is_default: r.id === row.id };
                } else {
                    return r.id === row.id ? { ...r, is_default: false } : r;
                }
            })
        );
        try {
            await apiFetch(`coderpad/me/llm-keys/${row.id}/is-default`, {
                method: "PATCH",
                body: { is_default: isDefault },
            });
            toast.success("Default status updated.");
        } catch {
            await loadKeys();
            toast.error("Could not update default key.");
        } finally {
            setDefaultUpdatingId(null);
        }
    };

    const updateVoiceEnabled = async (row: LlmKeyRow, enabled: boolean) => {
        if (row.voice_enabled === enabled) return;
        setVoiceUpdatingId(row.id);
        setRows((prev) =>
            prev.map((r) => (r.id === row.id ? { ...r, voice_enabled: enabled } : r))
        );
        try {
            await apiFetch(`coderpad/me/llm-keys/${row.id}/voice-enabled`, {
                method: "PATCH",
                body: { voice_enabled: enabled },
            });
            toast.success(`Speech enabled set to ${enabled ? "Yes" : "No"}.`);
        } catch {
            setRows((prev) =>
                prev.map((r) =>
                    r.id === row.id ? { ...r, voice_enabled: row.voice_enabled } : r
                )
            );
            toast.error("Could not update speech enabled.");
        } finally {
            setVoiceUpdatingId(null);
        }
    };

    const deleteRow = async (row: LlmKeyRow) => {
        const itemLabel = isOllamaProviderName(row.provider_name)
            ? `${row.provider_name} configuration`
            : `${row.provider_name} key`;
        if (!confirm(`Delete ${itemLabel}?`)) return;
        try {
            await apiFetch(`coderpad/me/llm-keys/${row.id}`, { method: "DELETE" });
            toast.success(isOllamaProviderName(row.provider_name) ? "Ollama configuration deleted." : "Key deleted.");
            await loadKeys();
        } catch (err: unknown) {
            let msg = "Could not delete key.";
            try {
                const e = err as { body?: { detail?: string } };
                if (typeof e?.body?.detail === "string") msg = e.body.detail;
            } catch {
                /* default */
            }
            toast.error(msg);
        }
    };

    const saveKey = async (shouldClose = true) => {
        const voiceEnabled = formVoice === "yes";

        if (formProvider === "Ollama") {
            const hostUrl = formHostUrl.trim();
            if (!hostUrl) {
                toast.error("Enter your Ollama Host URL.");
                return;
            }
            if (!(hostUrl.startsWith("http://") || hostUrl.startsWith("https://"))) {
                toast.error("Host URL must start with http:// or https://");
                return;
            }

            setFormSaving(true);
            try {
                let savedId = editRow?.id;
                if (editRow && editRow.id != null) {
                    await apiFetch(`coderpad/me/llm-keys/${editRow.id}`, {
                        method: "PUT",
                        body: {
                            provider_name: "Ollama",
                            host_url: hostUrl,
                            model_name: formModel,
                            voice_enabled: voiceEnabled,
                        },
                    });
                    toast.success("Ollama configuration updated.");
                } else {
                    const res = await apiFetch("coderpad/me/llm-keys", {
                        method: "POST",
                        body: {
                            provider_name: "Ollama",
                            host_url: hostUrl,
                            model_name: formModel,
                            voice_enabled: voiceEnabled,
                        },
                    });
                    savedId = typeof res?.id === "number" ? res.id : undefined;
                    toast.success("Ollama configuration saved.");
                }
                if (shouldClose) {
                    closeModal();
                }
                await loadKeys();
                return savedId;
            } catch (err: unknown) {
                let msg = "Could not save Ollama configuration.";
                try {
                    const e = err as { body?: { detail?: string } };
                    if (typeof e?.body?.detail === "string") msg = e.body.detail;
                } catch {
                    /* default */
                }
                toast.error(msg);
                return;
            } finally {
                setFormSaving(false);
            }
        }

        const k = formKey.trim();

        if (!editRow && !k) {
            toast.error("Enter your API key.");
            return;
        }

        setFormSaving(true);
        try {
            let detectRes: {
                detected_provider?: string;
                display_name?: string;
                status?: ValidationStatus;
                message?: string;
                available_models?: string[];
                default_model?: string;
            } | null = null;

            if (!editRow || k) {
                detectRes = await apiFetch("coderpad/me/llm-keys/detect-and-validate", {
                    method: "POST",
                    body: { api_key: k },
                });
                const status = detectRes?.status || "invalid";
                const msg = detectRes?.message || "Invalid or inactive API key. Please check your key and try again.";
                setDetectionResult({
                    provider: detectRes?.display_name || detectRes?.detected_provider || formProvider,
                    status,
                    message: msg,
                    models: detectRes?.available_models,
                    defaultModel: detectRes?.default_model,
                });
                if (status !== "active") {
                    toast.error(msg);
                    return;
                }
            }

            let savedId = editRow?.id;
            if (editRow && editRow.id != null) {
                const body: {
                    provider_name: string;
                    model_name: string;
                    voice_enabled: boolean;
                    api_key?: string;
                } = {
                    provider_name: formProvider,
                    model_name: formModel,
                    voice_enabled: voiceEnabled,
                };
                if (k) body.api_key = k;
                await apiFetch(`coderpad/me/llm-keys/${editRow.id}`, {
                    method: "PUT",
                    body,
                });
                toast.success("LLM key updated.");
            } else {
                let targetProvider: ProviderId = formProvider;
                let targetModel = formModel;

                // Use validated provider/model when auto-detected
                if (detectRes && detectRes.detected_provider && detectRes.detected_provider !== "Unknown") {
                    targetProvider = normalizeProvider(detectRes.detected_provider);
                    targetModel = detectRes.default_model || detectRes.available_models?.[0] || MODELS_BY_PROVIDER[targetProvider]?.[0] || targetModel;
                }

                const res = await apiFetch("coderpad/me/llm-keys", {
                    method: "POST",
                    body: {
                        provider_name: targetProvider,
                        api_key: k,
                        model_name: targetModel,
                        voice_enabled: voiceEnabled,
                    },
                });
                savedId = typeof res?.id === "number" ? res.id : undefined;
                toast.success("LLM key saved.");
                setFormKey("");
                if (shouldClose) {
                    closeModal();
                    await loadKeys();
                } else {
                    const updatedRows = await loadKeys();
                    const matched =
                        (savedId != null ? updatedRows.find((r) => r.id === savedId) : undefined) ||
                        updatedRows.find(
                            (r) =>
                                normalizeProvider(r.provider_name) === targetProvider &&
                                (r.model_name || "") === targetModel
                        ) ||
                        updatedRows[0];
                    if (matched) {
                        savedId = matched.id;
                        setEditRow(matched);
                    }
                }
                return savedId;
            }
            if (shouldClose) {
                closeModal();
            }
            await loadKeys();
            return savedId;
        } catch (err: unknown) {
            let msg = "Could not save API key.";
            try {
                const e = err as { body?: { detail?: string } };
                if (typeof e?.body?.detail === "string") msg = e.body.detail;
            } catch {
                /* default */
            }
            toast.error(msg);
        } finally {
            setFormSaving(false);
        }
    };

    const validateFormKey = async () => {
        if (formProvider === "Ollama") {
            return;
        }

        const k = formKey.trim();
        if (!editRow && !k) {
            toast.error("Enter your API key to validate.");
            return;
        }

        if (!editRow || k) {
            toast.loading("Validating...", { id: "validate-toast" });
            setAutoDetecting(true);
            try {
                const res = await apiFetch("coderpad/me/llm-keys/detect-and-validate", {
                    method: "POST",
                    body: { api_key: k },
                });
                const status: ValidationStatus = res?.status || "invalid";
                const provName = res?.detected_provider ? normalizeProvider(res.detected_provider) : formProvider;
                const available = Array.isArray(res?.available_models) && res.available_models.length > 0
                    ? res.available_models
                    : (MODELS_BY_PROVIDER[provName] || ["default"]);
                if (res?.detected_provider && res.detected_provider !== "Unknown") {
                    setFormProvider(provName);
                    setDynamicModels(available);
                    setFormModel(res.default_model || available[0]);
                }
                setDetectionResult({
                    provider: res?.display_name || res?.detected_provider || formProvider,
                    status,
                    message: res?.message || "Validation completed.",
                    models: available,
                    defaultModel: res?.default_model || available[0],
                });
                if (status === "active") {
                    toast.success(`${provName} key is active.`, { id: "validate-toast" });
                } else {
                    toast.error(res?.message || "Invalid or inactive API key.", { id: "validate-toast" });
                }
            } catch {
                toast.error("Validation failed.", { id: "validate-toast" });
            } finally {
                setAutoDetecting(false);
            }
            return;
        }

        toast.loading("Validating...", { id: "validate-toast" });
        try {
            const batch = await apiFetch("coderpad/me/llm-keys/validate-batch", {
                method: "POST",
                body: {
                    keys: [{ id: editRow.id, provider_name: formProvider, source: "wbl" }],
                },
            });
            const hit = batch?.results?.[0];
            if (!hit) throw new Error("No validation result");

            applyValidationResults([hit]);

            if (hit.status === "active") {
                toast.success(`${formProvider} key is active.`, { id: "validate-toast" });
            } else if (hit.status === "invalid") {
                toast.error(hit.message || "Invalid API key", { id: "validate-toast" });
            } else {
                toast.error(hit.message || "Key inactive", { id: "validate-toast" });
            }
        } catch (err) {
            toast.error("Validation failed.", { id: "validate-toast" });
        }
    };

    const renderStatus = (row: LlmKeyRow) => {
        if (isOllamaProviderName(row.provider_name)) {
            return (
                <span
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    title={row.validation_message || "Ollama (Local) — live validation skipped"}
                >
                    Local
                </span>
            );
        }
        const status = validatingId === row.id ? "checking" : row.validation_status;
        if (status === "checking") {
            return (
                <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Validating…
                </span>
            );
        }
        if (status === "active") {
            return (
                <span
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                    title={row.validation_message || "Key is active"}
                >
                    <CheckCircle className="h-3.5 w-3.5" />
                    Active
                </span>
            );
        }
        if (status === "invalid") {
            return (
                <span
                    className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-900/40 dark:text-red-300"
                    title={row.validation_message || "Invalid API key"}
                >
                    <AlertCircle className="h-3.5 w-3.5" />
                    Invalid API key
                </span>
            );
        }
        return (
            <span
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
                title={row.validation_message || "Not verified or unreachable"}
            >
                <AlertCircle className="h-3.5 w-3.5" />
                Inactive
            </span>
        );
    };

    const isOllamaProvider = formProvider === "Ollama";

    return (
        <div className="flex-1 overflow-y-auto p-4 lg:p-6">
            <div className="max-w-7xl mx-auto">
                <div className="p-6 md:p-8 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-gray-50 dark:border-gray-800/80 pb-5">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                <KeyRound className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-hidden />
                                My LLM Setup
                            </h2>
                            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                                Configure and verify your environment before starting an AI interview.
                            </p>
                            {rows.length > 0 && (
                                <p className="text-xs font-medium text-gray-400 mt-2">
                                    Found <span className="font-bold text-blue-600">{rows.length}</span> {rows.length === 1 ? "key" : "keys"}
                                </p>
                            )}
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="shrink-0 font-semibold"
                            onClick={openAddModal}
                        >
                            <Plus className="h-4 w-4 mr-1" />
                            Add key
                        </Button>
                    </div>

                    <Dialog open={modalOpen} onOpenChange={(open) => !open && closeModal()}>
                        <DialogContent className="max-w-[min(42rem,95vw)] sm:max-w-3xl gap-0 p-0 overflow-hidden flex flex-col justify-between">
                            <div className="px-6 pt-5 pb-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
                                <DialogHeader className="space-y-1 text-left">
                                    <DialogTitle className="text-base">
                                        {editRow ? "Edit LLM key" : "Add LLM key"}
                                    </DialogTitle>
                                    <DialogDescription className="text-xs leading-relaxed">
                                        {editRow
                                            ? "Update this key’s provider, model, or speech settings. Leave the API key blank to keep the current value."
                                            : "Add another API key. Existing keys are kept."}
                                    </DialogDescription>
                                </DialogHeader>
                            </div>

                            <div className="px-6 py-4 space-y-4 flex-1 flex flex-col justify-start">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                                    <div className="min-w-0">
                                        <Label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">
                                            Provider
                                        </Label>
                                        <Select
                                            value={formProvider}
                                            onValueChange={(val) => onProviderChange(val as ProviderId)}
                                        >
                                            <SelectTrigger className="mt-1 h-9 w-full bg-white dark:bg-gray-800">
                                                <SelectValue placeholder="Select provider" />
                                            </SelectTrigger>
                                            <SelectContent nativeScroll>
                                                {PROVIDERS.map((p) => (
                                                    <SelectItem key={p.id} value={p.id}>
                                                        {p.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="min-w-0 sm:col-span-1">
                                        <Label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">
                                            Model
                                        </Label>
                                        <Select
                                            value={formModel}
                                            onValueChange={setFormModel}
                                        >
                                            <SelectTrigger className="mt-1 h-9 w-full bg-white dark:bg-gray-800">
                                                <SelectValue placeholder="Select model" />
                                            </SelectTrigger>
                                            <SelectContent nativeScroll>
                                                {(dynamicModels.length > 0
                                                    ? dynamicModels
                                                    : (MODELS_BY_PROVIDER[formProvider] || ["default"])
                                                ).map((m) => (
                                                    <SelectItem key={m} value={m}>
                                                        {m}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="min-w-0">
                                        <Label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
                                            Speech enabled
                                            <Mic
                                                className={`h-3.5 w-3.5 ${formVoice === "yes"
                                                    ? "text-emerald-600"
                                                    : "text-gray-400"
                                                    }`}
                                            />
                                        </Label>
                                        <Select
                                            value={formVoice}
                                            onValueChange={(val) => setFormVoice(val as "yes" | "no")}
                                        >
                                            <SelectTrigger className="mt-1 h-9 w-full bg-white dark:bg-gray-800">
                                                <SelectValue placeholder="Speech enabled" />
                                            </SelectTrigger>
                                            <SelectContent className="max-h-44">
                                                <SelectItem value="no">No</SelectItem>
                                                <SelectItem value="yes">Yes</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {isOllamaProvider ? (
                                    <div className="min-w-0">
                                        <Label
                                            htmlFor="ollama-host-url"
                                            className="text-[11px] font-bold text-gray-500 uppercase tracking-wide"
                                        >
                                            Host URL
                                        </Label>
                                        <Input
                                            id="ollama-host-url"
                                            type="url"
                                            value={formHostUrl}
                                            onChange={(e) => setFormHostUrl(e.target.value)}
                                            placeholder={`Enter Host URL (e.g. ${DEFAULT_OLLAMA_HOST_URL})`}
                                            className="mt-1 h-9 font-mono text-sm"
                                            autoComplete="off"
                                        />
                                        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                                            Suggested value: <span className="font-mono">{DEFAULT_OLLAMA_HOST_URL}</span>
                                        </p>
                                    </div>
                                ) : (
                                    <div className="min-w-0">
                                        <Label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">
                                            {editRow ? "API key (optional)" : "API key"}
                                        </Label>
                                        <Input
                                            type="password"
                                            value={formKey}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setFormKey(val);

                                                const trimmed = val.trim();
                                                if (trimmed.startsWith("sk-ant-")) {
                                                    onProviderChange("Claude");
                                                } else if (trimmed.startsWith("AIza") || trimmed.startsWith("AQ.") || trimmed.startsWith("AQ")) {
                                                    onProviderChange("Gemini");
                                                } else if (trimmed.startsWith("gsk_")) {
                                                    onProviderChange("Groq");
                                                } else if (trimmed.startsWith("xai-")) {
                                                    onProviderChange("Grok");
                                                } else if (trimmed.startsWith("sk-or-")) {
                                                    onProviderChange("OpenRouter");
                                                } else if (trimmed.startsWith("pplx-")) {
                                                    onProviderChange("Perplexity");
                                                } else if (trimmed.startsWith("sk-proj-") || trimmed.startsWith("sk-admin-")) {
                                                    onProviderChange("OpenAI");
                                                } else if (trimmed.startsWith("deepseek-") || trimmed.startsWith("ds-")) {
                                                    onProviderChange("DeepSeek");
                                                }
                                                void runKeyDetection(val);
                                            }}
                                            placeholder={
                                                editRow
                                                    ? "Leave blank to keep current key"
                                                    : "Paste API key (Provider & Models auto-detected)"
                                            }
                                            className="mt-1 h-9 font-mono text-sm"
                                            autoComplete="new-password"
                                        />
                                        {formProvider === "OpenRouter" && !editRow && (
                                            <>
                                                <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                                                    No key yet? Create one at{" "}
                                                    <a
                                                        href="https://openrouter.ai"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-blue-600 dark:text-blue-400 underline hover:opacity-80"
                                                    >
                                                        openrouter.ai
                                                    </a>
                                                    , then paste it here.
                                                </p>
                                                <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-3">
                                                    <div className="space-y-0.5">
                                                        <p className="text-sm font-bold text-gray-900 dark:text-white">
                                                            Need help creating an OpenRouter key?
                                                        </p>
                                                        <p className="text-xs text-gray-600 dark:text-gray-300">
                                                            Open the step-by-step guide, create your key, and paste it above.
                                                        </p>
                                                    </div>
                                                    <Button
                                                        asChild
                                                        size="sm"
                                                        className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                                                    >
                                                        <a
                                                            href={OPENROUTER_AGENT_GUIDE_URL}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                        >
                                                            Get guide
                                                        </a>
                                                    </Button>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}

                                {!isOllamaProvider && autoDetecting && (
                                    <div className="p-2.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300">
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                                        <span>Auto-detecting provider and fetching supported models…</span>
                                    </div>
                                )}

                                {!isOllamaProvider && detectionResult && !autoDetecting && (
                                    <div
                                        className={`p-2.5 border rounded-lg text-xs space-y-0.5 ${detectionResult.status === "active"
                                            ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                                            : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                                            }`}
                                    >
                                        <div className="flex items-center gap-2 font-semibold">
                                            {detectionResult.status === "active" ? (
                                                <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            ) : (
                                                <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                            )}
                                            <span>
                                                {detectionResult.status === "active"
                                                    ? `Provider Detected: ${detectionResult.provider}`
                                                    : `Provider Detection / Validation Error`}
                                            </span>
                                        </div>
                                        <p className="text-[11px] opacity-90">
                                            {detectionResult.message}
                                        </p>
                                        {detectionResult.status === "active" && (
                                            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                                Found {detectionResult.models?.length || 0} supported models. Default selected: <strong>{detectionResult.defaultModel}</strong>
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <DialogFooter className="px-6 py-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/50 flex-row justify-end gap-2 sm:space-x-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={closeModal}
                                    disabled={formSaving}
                                >
                                    Cancel
                                </Button>
                                {!isOllamaProvider && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="min-w-[7rem]"
                                        disabled={formSaving || (!editRow && !formKey.trim())}
                                        onClick={() => void validateFormKey()}
                                    >
                                        Validate
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={
                                        formSaving ||
                                        (isOllamaProvider ? !formHostUrl.trim() : (!editRow && !formKey.trim()))
                                    }
                                    onClick={() => void saveKey()}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold min-w-[7rem]"
                                >
                                    {formSaving
                                        ? "Saving…"
                                        : editRow
                                            ? "Update key"
                                            : "Save key"}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    <div className="overflow-x-auto border border-gray-100 dark:border-gray-800 rounded-xl bg-gray-50/50 dark:bg-gray-950/20">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-[11px] font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                                    <th className="px-2.5 py-2.5">Provider</th>
                                    <th className="px-2.5 py-2.5">Key / Host URL</th>
                                    <th className="px-2.5 py-2.5">Status</th>
                                    <th className="px-2.5 py-2.5">Entry Date</th>
                                    <th className="px-2.5 py-2.5">Speech</th>
                                    <th className="px-2.5 py-2.5">Default</th>
                                    <th className="px-2.5 py-2.5">Validate</th>
                                    <th className="px-2 py-2.5 w-14" />
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-gray-500">
                                            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                                            Loading…
                                        </td>
                                    </tr>
                                ) : rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-gray-500">
                                            No LLM keys yet. Click Add key to save your first API key.
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map((row) => {
                                        const isOllamaRow = isOllamaProviderName(row.provider_name);
                                        const plain = revealed[row.id];
                                        const showPlain = Boolean(plain);
                                        const displayKey = plain || row.masked_key;
                                        return (
                                            <tr
                                                key={row.id}
                                                className="border-b border-gray-50 dark:border-gray-800/80 hover:bg-gray-50/50 dark:hover:bg-gray-800/30"
                                            >
                                                <td className="px-2.5 py-2 font-semibold text-xs text-gray-900 dark:text-white whitespace-nowrap">
                                                    {row.provider_name}
                                                </td>
                                                <td className="px-2.5 py-2 min-w-[160px] max-w-[220px]">
                                                    {isOllamaRow ? (
                                                        <div
                                                            onClick={() => openEditModal(row)}
                                                            className="w-full rounded-md border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 px-2 py-1 cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                                                            title="Click to edit Host URL"
                                                        >
                                                            <span
                                                                className="block text-[11px] font-mono text-gray-800 dark:text-gray-200 truncate"
                                                                aria-label={`${row.provider_name} Host URL`}
                                                            >
                                                                {row.host_url || "—"}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 w-full">
                                                            <div
                                                                onClick={() => openEditModal(row)}
                                                                className="flex-1 min-w-0 rounded-md border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 px-2 py-1 cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                                                                title="Click to edit key"
                                                            >
                                                                {showPlain ? (
                                                                    <span
                                                                        className="block text-[11px] font-mono text-gray-800 dark:text-gray-200 truncate select-all"
                                                                        aria-label={`${row.provider_name} API key`}
                                                                    >
                                                                        {displayKey}
                                                                    </span>
                                                                ) : (
                                                                    <input
                                                                        type="text"
                                                                        readOnly
                                                                        value="••••••••••••"
                                                                        className="block w-full border-0 bg-transparent p-0 text-[11px] font-mono text-gray-700 dark:text-gray-300 outline-none focus:ring-0 cursor-pointer"
                                                                        autoComplete="off"
                                                                        spellCheck={false}
                                                                        aria-label={`${row.provider_name} API key`}
                                                                    />
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                className="shrink-0 p-1 rounded-md border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                                                                title="Copy API key"
                                                                disabled={revealingId === row.id}
                                                                onClick={() => void copyKey(row)}
                                                            >
                                                                {copiedId === row.id ? (
                                                                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                                                ) : (
                                                                    <Copy className="h-3.5 w-3.5" />
                                                                )}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="shrink-0 p-1 rounded-md border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800"
                                                                title={showPlain ? "Hide key" : "Show key"}
                                                                disabled={revealingId === row.id}
                                                                onClick={() => void toggleReveal(row)}
                                                            >
                                                                {revealingId === row.id ? (
                                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                ) : showPlain ? (
                                                                    <EyeOff className="h-3.5 w-3.5" />
                                                                ) : (
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                )}
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-2.5 py-2 whitespace-nowrap">{renderStatus(row)}</td>
                                                <td className="px-2.5 py-2 text-gray-500 dark:text-gray-400 text-[11px] whitespace-nowrap">
                                                    {formatEntryDate(row.entry_date)}
                                                </td>
                                                <td className="px-2.5 py-2 whitespace-nowrap">
                                                    <div className="flex items-center gap-1">
                                                        <select
                                                            className={`rounded-md border px-1.5 py-0.5 text-[11px] font-semibold min-w-[3.75rem] disabled:opacity-60 ${row.voice_enabled
                                                                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                                                                : "border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
                                                                }`}
                                                            value={row.voice_enabled ? "yes" : "no"}
                                                            disabled={voiceUpdatingId === row.id}
                                                            onChange={(e) =>
                                                                void updateVoiceEnabled(
                                                                    row,
                                                                    e.target.value === "yes"
                                                                )
                                                            }
                                                            aria-label={`Speech enabled for ${row.provider_name}`}
                                                        >
                                                            <option value="no">No</option>
                                                            <option value="yes">Yes</option>
                                                        </select>
                                                        {voiceUpdatingId === row.id ? (
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-400" />
                                                        ) : (
                                                            <Mic
                                                                className={`h-3.5 w-3.5 shrink-0 ${row.voice_enabled
                                                                    ? "text-emerald-600 dark:text-emerald-400"
                                                                    : "text-gray-300 dark:text-gray-600"
                                                                    }`}
                                                                aria-hidden
                                                            />
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-2.5 py-2 whitespace-nowrap">
                                                    {row.is_default ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                                            Yes
                                                        </span>
                                                    ) : (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-6 px-2 text-[11px] font-semibold text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                                                            disabled={defaultUpdatingId === row.id}
                                                            onClick={() => void updateIsDefault(row, true)}
                                                        >
                                                            {defaultUpdatingId === row.id ? (
                                                                <Loader2 className="h-3 w-3 animate-spin" />
                                                            ) : (
                                                                "Set default"
                                                            )}
                                                        </Button>
                                                    )}
                                                </td>
                                                <td className="px-2.5 py-2 whitespace-nowrap">
                                                    {isOllamaRow ? (
                                                        <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                                            Skipped (Local)
                                                        </span>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5">
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-6 px-2 text-[11px] font-semibold text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                                                                disabled={validatingId === row.id || testingId === row.id}
                                                                onClick={() => void validateRow(row)}
                                                            >
                                                                {validatingId === row.id ? (
                                                                    <span className="inline-flex items-center gap-1">
                                                                        <Loader2 className="h-3 w-3 animate-spin" />
                                                                        Validating…
                                                                    </span>
                                                                ) : (
                                                                    "Validate"
                                                                )}
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-6 px-2 text-[11px] font-semibold text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                                                                disabled={testingId === row.id || validatingId === row.id}
                                                                title="Run a live prompt test against enabled model(s)"
                                                                onClick={() => void testRow(row)}
                                                            >
                                                                {testingId === row.id ? (
                                                                    <span className="inline-flex items-center gap-1">
                                                                        <Loader2 className="h-3 w-3 animate-spin" />
                                                                        Testing…
                                                                    </span>
                                                                ) : (
                                                                    "Test"
                                                                )}
                                                            </Button>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-2 py-2 whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-0.5">
                                                        <button
                                                            type="button"
                                                            className="p-1 rounded-md text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                                                            title="Edit key"
                                                            onClick={() => openEditModal(row)}
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="p-1 rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                            title="Delete key"
                                                            onClick={() => void deleteRow(row)}
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    {rows.length > 0 && (
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            The default key decides which models AI PrepTool uses for question generation and evaluation.
                        </p>
                    )}
                    {children}
                </div>
            </div>

            {/* All Keys Invalid / Credits Completed Popup Modal */}
            <Dialog open={allExhaustedModalOpen} onOpenChange={setAllExhaustedModalOpen}>
                <DialogContent className="max-w-md p-6 rounded-2xl space-y-4">
                    <DialogHeader className="text-left space-y-1">
                        <DialogTitle className="text-base font-bold flex items-center gap-2 text-rose-600 dark:text-rose-400">
                            <AlertCircle className="w-5 h-5 shrink-0" />
                            All LLM Keys Invalid / Credits Completed
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed pt-1">
                            All of your configured LLM API keys are invalid or have exhausted their available credits.
                            Please add a new API key or add credits to continue using AI features.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-800 dark:text-rose-200 font-medium">
                        No active LLM key is currently available for AI features.
                    </div>

                    <DialogFooter className="flex items-center justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setAllExhaustedModalOpen(false)}
                        >
                            Dismiss
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            onClick={() => {
                                setAllExhaustedModalOpen(false);
                                openAddModal();
                            }}
                        >
                            <Plus className="w-4 h-4 mr-1" />
                            Add Key
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Live Prompt Test Results Modal */}
            <Dialog open={testResult !== null} onOpenChange={(open) => { if (!open) setTestResult(null); }}>
                <DialogContent className="max-w-lg p-6 rounded-2xl space-y-4">
                    <DialogHeader className="text-left space-y-1">
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            {testResult?.overall_success ? (
                                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                            ) : (
                                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                            )}
                            {testResult?.provider_name} Live Prompt Test
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
                            {testResult?.overall_success
                                ? testResult.message
                                : "Live prompt test failed. See details below."}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                        {testResult?.results.map((item) => (
                            <div
                                key={item.model}
                                className={`p-3 rounded-xl border text-xs space-y-1.5 ${item.success
                                    ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                                    : "border-rose-200 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30"
                                    }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono font-semibold text-gray-900 dark:text-gray-100 break-all">
                                        {item.model}
                                    </span>
                                    <span
                                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${item.success
                                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300"
                                            : "bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300"
                                            }`}
                                    >
                                        {item.success ? "PASSED" : "FAILED"}
                                    </span>
                                </div>
                                {!item.success && (
                                    <p className="text-[11px] text-rose-700 dark:text-rose-300 break-words">
                                        {formatFriendlyLlmError(item.error)}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>

                    {(() => {
                        const credits =
                            testResult?.account_credits && typeof testResult.account_credits === "object"
                                ? (testResult.account_credits as Record<string, unknown>)
                                : null;
                        const limitRemaining = credits?.limit_remaining ?? null;
                        const isFreeTier = credits?.is_free_tier === true;
                        const hasQuotaBox =
                            testResult?.requests_remaining != null ||
                            limitRemaining != null ||
                            isFreeTier;
                        if (!hasQuotaBox) return null;
                        return (
                            <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-800 text-[11px] text-gray-600 dark:text-gray-300 flex flex-wrap gap-3">
                                {testResult?.requests_remaining != null && (
                                    <span>Requests remaining: {testResult.requests_remaining}</span>
                                )}
                                {limitRemaining != null && (
                                    <span>Credits remaining: ${String(limitRemaining)}</span>
                                )}
                                {isFreeTier && (
                                    <span>Plan: OpenRouter Free Tier</span>
                                )}
                            </div>
                        );
                    })()}

                    <DialogFooter className="flex items-center justify-end pt-1">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setTestResult(null)}
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
