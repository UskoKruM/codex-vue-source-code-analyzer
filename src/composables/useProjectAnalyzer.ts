import { computed, getCurrentScope, onScopeDispose, ref } from "vue";
import { archiveFileSchema } from "@/schemas/archive.schema";
import type { AnalysisStatus, ProjectAnalysis } from "@/types/analysis";
import { startProjectAnalysis, type WorkerAnalysisTask } from "@/workers/project-analyzer.client";

function getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return "Ocurrió un error inesperado al analizar el proyecto.";
}

export function useProjectAnalyzer() {
    const status = ref<AnalysisStatus>("idle");
    const progress = ref(0);
    const errorMessage = ref("");
    const analysis = ref<ProjectAnalysis>();
    const isProcessing = computed(() => ["validating", "extracting", "analyzing"].includes(status.value));
    let activeTask: WorkerAnalysisTask | undefined;
    let runId = 0;

    async function analyze(file: File): Promise<void> {
        activeTask?.cancel();
        const currentRunId = ++runId;
        status.value = "validating";
        progress.value = 4;
        errorMessage.value = "";

        const validation = archiveFileSchema.safeParse(file);
        if (!validation.success) {
            errorMessage.value = validation.error.issues[0]?.message ?? "Archivo no válido.";
            status.value = "error";
            return;
        }

        try {
            status.value = "extracting";
            const task = startProjectAnalysis(validation.data, (nextStatus, value) => {
                if (currentRunId === runId) {
                    status.value = nextStatus;
                    progress.value = value;
                }
            });
            activeTask = task;
            const result = await task.promise;
            if (currentRunId !== runId) {
                return;
            }
            activeTask = undefined;
            analysis.value = result;
            progress.value = 100;
            status.value = "complete";
        } catch (error) {
            if (currentRunId !== runId) {
                return;
            }
            activeTask = undefined;
            errorMessage.value = getErrorMessage(error);
            status.value = "error";
            progress.value = 0;
        }
    }

    function cancel(): void {
        runId += 1;
        activeTask?.cancel();
        activeTask = undefined;
        errorMessage.value = "";
        progress.value = 0;
        status.value = "idle";
    }

    function reset(): void {
        cancel();
        analysis.value = undefined;
    }

    if (getCurrentScope()) {
        onScopeDispose(cancel);
    }

    return { analysis, analyze, cancel, errorMessage, isProcessing, progress, reset, status };
}
