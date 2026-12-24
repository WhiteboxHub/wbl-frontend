// Only loopback is permitted. Never forward WBL credentials to Ollama.
export const OLLAMA_URL = "http://127.0.0.1:11434";

export async function discoverOllamaModels(): Promise<string[]> {
    const response = await fetch(OLLAMA_URL + "/api/tags", {
        credentials: "omit", redirect: "error", cache: "no-store",
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Local Ollama returned " + response.status);
    const data = await response.json();
    if (!Array.isArray(data.models)) throw new Error("Invalid Ollama model response.");
    return data.models.map((m: { name?: string }) => m.name)
        .filter((name: unknown): name is string => typeof name === "string" && name.length > 0);
}

export async function localOllamaChat(job: {
    model: string; system_prompt: string; user_prompt: string; max_tokens: number;
    json_schema?: Record<string, unknown>;
}, signal?: AbortSignal): Promise<string> {
    const timeout = AbortSignal.timeout(job.max_tokens <= 128 ? 40000 : 690000);
    const response = await fetch(OLLAMA_URL + "/api/chat", {
        method: "POST", credentials: "omit", redirect: "error",
        headers: {"Content-Type": "application/json"},
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        body: JSON.stringify({
            model: job.model, stream: true, format: job.json_schema || "json",
            messages: [{role: "system", content: job.system_prompt}, {role: "user", content: job.user_prompt}],
            options: {temperature: 0, num_predict: job.max_tokens, num_ctx: job.max_tokens <= 128 ? 4096 : 32768},
        }),
    });
    if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error("Ollama HTTP " + response.status + ": " + (typeof body?.error === "string" ? body.error : "Inference failed"));
    }
    if (!response.body) throw new Error("Ollama response stream unavailable.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "", content = "", done = false;
    const consume = (line: string) => {
        if (!line.trim()) return;
        const data = JSON.parse(line);
        if (typeof data.error === "string") throw new Error(data.error);
        if (typeof data.message?.content === "string") content += data.message.content;
        if (content.length > 2000000) throw new Error("Ollama response too large.");
        if (data.done) {
            if (data.done_reason === "length") throw new Error("Ollama output reached its token limit.");
            done = true;
            console.info("[Ollama] generation complete", {model: job.model, promptTokens: data.prompt_eval_count, outputTokens: data.eval_count, durationMs: data.total_duration / 1000000});
        }
    };
    try {
        while (true) {
            const chunk = await reader.read();
            pending += decoder.decode(chunk.value, {stream: !chunk.done});
            const lines = pending.split("\n");
            pending = lines.pop() || "";
            for (const line of lines) consume(line);
            if (chunk.done) { consume(pending); break; }
        }
    } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
    }
    if (!done || !content.trim()) throw new Error("Incomplete Ollama response stream.");
    return content;
}
