"use client";
import {useEffect} from "react";
import {useAuth} from "@/utils/AuthContext";
import {apiFetch} from "@/lib/api";
import {discoverOllamaModels, localOllamaChat} from "@/lib/ollama-local";

export default function OllamaBrowserWorker() {
    const {isAuthenticated, authToken} = useAuth();
    useEffect(() => {
        if (!isAuthenticated || !authToken) return;
        let stopped = false;
        let model: string | null = null;
        let active: {id: string; lease: string} | null = null;
        let heartbeatTimer: ReturnType<typeof setTimeout>;
        let workerTimer: ReturnType<typeof setTimeout>;
        const controller = new AbortController();
        const heartbeat = async () => {
            try {
                const config = await apiFetch("aiprep/browser-ollama/configuration", {signal:controller.signal});
                model = config?.enabled ? config.model : null;
                if (model && (await discoverOllamaModels()).includes(model)) {
                    await apiFetch("aiprep/browser-ollama/heartbeat", {method:"POST", signal:controller.signal, body:active ? {job_id:active.id, lease:active.lease} : {}});
                }
            } catch (err) {
                if (!stopped) console.warn("[Ollama] Heartbeat failed");
            } finally {
                if (!stopped) heartbeatTimer = setTimeout(heartbeat, 10000);
            }
        };
        const tick = async () => {
            try {
                if (model && !stopped && (await discoverOllamaModels()).includes(model)) {
                    const data = await apiFetch("aiprep/browser-ollama/claim", {method:"POST", signal:controller.signal});
                    const job = data?.job;
                    if (job && !stopped) {
                        active = {id:job.id, lease:job.lease};
                        let result = "Local inference failed";
                        let error = true;
                        try {
                            if (job.model !== model) throw new Error("Model mismatch");
                            result = await localOllamaChat(job, controller.signal);
                            error = false;
                        } catch (err) {
                            result = err instanceof Error ? err.message.slice(0, 500) : "Unknown Ollama inference error";
                        }
                        for (let attempt = 0; attempt < 3 && !stopped; attempt++) {
                            try {
                                await apiFetch("aiprep/browser-ollama/result", {method:"POST", signal:controller.signal, body:{job_id:job.id, lease:job.lease, result, error}});
                                break;
                            } catch (err) {
                                if (attempt === 2) throw err;
                                await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
                            }
                        }
                    }
                }
            } catch (err) {
                if (!stopped) console.warn("[Ollama] Worker operation failed");
            } finally {
                active = null;
                if (!stopped) workerTimer = setTimeout(tick, model ? 1000 : 3000);
            }
        };
        void heartbeat();
        void tick();
        return () => { stopped = true; clearTimeout(heartbeatTimer); clearTimeout(workerTimer); controller.abort(); };
    }, [isAuthenticated, authToken]);
    return null;
}
