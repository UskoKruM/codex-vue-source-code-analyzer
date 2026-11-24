import type { BreakdownItem, ExtractedFile, FileAnalysis, ProjectAnalysis } from "@/types/analysis";
import { getExtension, getLanguageDefinition } from "@/utils/language-map";

export function countNonBlankLines(content: string): number {
    if (content.length === 0) {
        return 0;
    }

    return content.split(/\r?\n/u).reduce((total, line) => total + (line.trim().length > 0 ? 1 : 0), 0);
}

function percentageOf(value: number, total: number): number {
    return total === 0 ? 0 : (value / total) * 100;
}

function buildBreakdown(
    files: FileAnalysis[],
    totalLines: number,
    selector: (file: FileAnalysis) => { label: string; extension?: string; color: string }
): BreakdownItem[] {
    const groups = new Map<string, BreakdownItem>();

    for (const file of files) {
        const group = selector(file);
        const key = group.extension ?? group.label;
        const existing = groups.get(key);
        if (existing) {
            existing.lines += file.lines;
            existing.files += 1;
        } else {
            groups.set(key, { ...group, lines: file.lines, files: 1, percentage: 0 });
        }
    }

    return [...groups.values()]
        .map((group) => ({ ...group, percentage: percentageOf(group.lines, totalLines) }))
        .sort((first, second) => second.lines - first.lines || first.label.localeCompare(second.label));
}

export function analyzeProjectFiles(
    extractedFiles: ExtractedFile[],
    archive: File,
    ignoredFiles = 0,
    now = new Date()
): ProjectAnalysis {
    const baseFiles = extractedFiles.map((file, index): FileAnalysis => {
        const definition = getLanguageDefinition(file.path) ?? { language: "Texto", color: "#7A8B99" };
        const extension = getExtension(file.path) || "sin extensión";
        return {
            id: `${index}-${file.path}`,
            path: file.path,
            name: file.path.split("/").pop() ?? file.path,
            extension,
            language: definition.language,
            color: definition.color,
            lines: countNonBlankLines(file.content),
            size: file.size,
            percentage: 0
        };
    });
    const totalLines = baseFiles.reduce((total, file) => total + file.lines, 0);
    const files = baseFiles
        .map((file) => ({ ...file, percentage: percentageOf(file.lines, totalLines) }))
        .sort((first, second) => second.lines - first.lines || first.path.localeCompare(second.path));

    return {
        archiveName: archive.name,
        archiveSize: archive.size,
        analyzedAt: now.toISOString(),
        totalLines,
        totalFiles: files.length,
        ignoredFiles,
        languages: buildBreakdown(files, totalLines, (file) => ({ label: file.language, color: file.color })),
        extensions: buildBreakdown(files, totalLines, (file) => ({
            label: `.${file.extension}`,
            extension: file.extension,
            color: file.color
        })),
        files
    };
}
