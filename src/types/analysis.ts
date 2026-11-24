export type AnalysisStatus = "idle" | "validating" | "extracting" | "analyzing" | "complete" | "error";

export interface ExtractedFile {
    path: string;
    content: string;
    size: number;
}

export interface FileAnalysis {
    id: string;
    path: string;
    name: string;
    extension: string;
    language: string;
    color: string;
    lines: number;
    size: number;
    percentage: number;
}

export interface BreakdownItem {
    label: string;
    extension?: string;
    color: string;
    lines: number;
    files: number;
    percentage: number;
}

export interface ProjectAnalysis {
    archiveName: string;
    archiveSize: number;
    analyzedAt: string;
    totalLines: number;
    totalFiles: number;
    ignoredFiles: number;
    languages: BreakdownItem[];
    extensions: BreakdownItem[];
    files: FileAnalysis[];
}

export type SortDirection = "asc" | "desc";
export type FileSortKey = "path" | "language" | "extension" | "lines" | "percentage";
