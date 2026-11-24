import { analyzeProjectFiles } from "@/utils/code-analyzer";
import { readArchive } from "@/utils/archive-reader";
import type { AnalyzeProjectRequest, ProjectAnalyzerWorkerResponse } from "@/workers/project-analyzer.protocol";
import { workerErrorMessage } from "@/workers/project-analyzer.protocol";

interface WorkerScope {
    onmessage: ((event: MessageEvent<AnalyzeProjectRequest>) => void) | null;
    postMessage(message: ProjectAnalyzerWorkerResponse): void;
}

const workerScope = self as unknown as WorkerScope;

async function analyzeProject(data: AnalyzeProjectRequest): Promise<void> {
    if (data.type !== "analyze") {
        return;
    }

    try {
        const result = await readArchive(data.file, (value) => {
            workerScope.postMessage({
                type: "progress",
                status: "extracting",
                value: Math.max(8, Math.round(value * 0.86))
            });
        });
        if (result.files.length === 0) {
            throw new Error("No se encontraron archivos de código fuente compatibles en el proyecto.");
        }

        workerScope.postMessage({ type: "progress", status: "analyzing", value: 94 });
        const analysis = analyzeProjectFiles(result.files, data.file, result.ignoredFiles);
        workerScope.postMessage({ type: "complete", analysis });
    } catch (error) {
        workerScope.postMessage({ type: "error", message: workerErrorMessage(error) });
    }
}

workerScope.onmessage = ({ data }) => {
    void analyzeProject(data);
};
