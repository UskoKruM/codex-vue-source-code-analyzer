import { computed, ref } from "vue";
import { archiveFileSchema } from "@/schemas/archive.schema";
import type { AnalysisStatus, ProjectAnalysis } from "@/types/analysis";
import { analyzeProjectFiles } from "@/utils/code-analyzer";
import { readArchive } from "@/utils/archive-reader";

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

    async function analyze(file: File): Promise<void> {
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
            const result = await readArchive(validation.data, (value) => {
                progress.value = Math.max(8, Math.round(value * 0.86));
            });
            if (result.files.length === 0) {
                throw new Error("No se encontraron archivos de código fuente compatibles en el proyecto.");
            }

            status.value = "analyzing";
            progress.value = 94;
            analysis.value = analyzeProjectFiles(result.files, validation.data, result.ignoredFiles);
            progress.value = 100;
            status.value = "complete";
        } catch (error) {
            errorMessage.value = getErrorMessage(error);
            status.value = "error";
            progress.value = 0;
        }
    }

    function reset(): void {
        analysis.value = undefined;
        errorMessage.value = "";
        progress.value = 0;
        status.value = "idle";
    }

    return { analysis, analyze, errorMessage, isProcessing, progress, reset, status };
}
