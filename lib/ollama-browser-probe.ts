import { apiFetch } from "@/lib/api";
import { localOllamaChat } from "@/lib/ollama-local";

export async function probeBrowserBridge(model: string): Promise<void> {
    let finished = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 50000);
    const probe = apiFetch("aiprep/browser-ollama/probe", {
        method: "POST", body: { model }, signal: controller.signal,
    }).finally(() => { finished = true; });
    void probe.catch(() => {});
    try {
        while (!finished && !controller.signal.aborted) {
            const data = await apiFetch("aiprep/browser-ollama/claim", {method: "POST", signal: controller.signal});
            const job = data?.job;
            if (job) {
                let result = "Local inference failed";
                let error = true;
                try {
                    if (job.model !== model) throw new Error("Model mismatch");
                    result = await localOllamaChat(job, controller.signal);
                    error = false;
                } catch {}
                await apiFetch("aiprep/browser-ollama/result", {
                    method: "POST", signal: controller.signal,
                    body: {job_id: job.id, lease: job.lease, result, error},
                });
            } else {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
        const response = await probe;
        if (response?.status !== "valid" || response?.assessment_ready !== true)
            throw new Error("Browser inference validation failed.");
    } finally {
        clearTimeout(timer);
        controller.abort();
    }
}
