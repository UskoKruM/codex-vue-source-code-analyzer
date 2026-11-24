import type { AnalysisStatus, ProjectAnalysis } from "@/types/analysis";

export interface AnalyzeProjectRequest {
    type: "analyze";
    file: File;
}

export type ProjectAnalyzerWorkerResponse =
    | { type: "progress"; status: Extract<AnalysisStatus, "extracting" | "analyzing">; value: number }
    | { type: "complete"; analysis: ProjectAnalysis }
    | { type: "error"; message: string };

export function workerErrorMessage(error: unknown): string {
    return error instanceof Error
        ? error.message
        : "Ocurrió un error inesperado al analizar el proyecto.";
}
