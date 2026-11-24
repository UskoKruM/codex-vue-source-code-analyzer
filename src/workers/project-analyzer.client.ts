import type { AnalysisStatus, ProjectAnalysis } from "@/types/analysis";
import type { AnalyzeProjectRequest, ProjectAnalyzerWorkerResponse } from "@/workers/project-analyzer.protocol";

export const ANALYSIS_TIMEOUT_MS = 120_000;

export interface WorkerAnalysisTask {
    cancel(): void;
    promise: Promise<ProjectAnalysis>;
}

export function startProjectAnalysis(
    file: File,
    onProgress: (status: Extract<AnalysisStatus, "extracting" | "analyzing">, value: number) => void,
    timeoutMs = ANALYSIS_TIMEOUT_MS
): WorkerAnalysisTask {
    const worker = new Worker(new URL("./project-analyzer.worker.ts", import.meta.url), { type: "module" });
    let rejectTask: (reason: Error) => void = () => undefined;
    let settled = false;
    let timeoutId: number | undefined;

    function stop(): void {
        worker.terminate();
        window.clearTimeout(timeoutId);
    }

    const promise = new Promise<ProjectAnalysis>((resolve, reject) => {
        rejectTask = reject;
        timeoutId = window.setTimeout(() => {
            if (!settled) {
                settled = true;
                stop();
                reject(new Error("El análisis superó el tiempo máximo seguro de 2 minutos."));
            }
        }, timeoutMs);

        worker.onmessage = ({ data }: MessageEvent<ProjectAnalyzerWorkerResponse>) => {
            if (settled) {
                return;
            }
            if (data.type === "progress") {
                onProgress(data.status, data.value);
            } else if (data.type === "complete") {
                settled = true;
                stop();
                resolve(data.analysis);
            } else {
                settled = true;
                stop();
                reject(new Error(data.message));
            }
        };
        worker.onerror = () => {
            if (!settled) {
                settled = true;
                stop();
                reject(new Error("El proceso aislado de análisis se interrumpió inesperadamente."));
            }
        };

        const request: AnalyzeProjectRequest = { type: "analyze", file };
        worker.postMessage(request);
    });

    return {
        cancel() {
            if (!settled) {
                settled = true;
                stop();
                rejectTask(new Error("Análisis cancelado."));
            }
        },
        promise
    };
}
