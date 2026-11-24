import JSZip from "jszip";
import unrarWasmUrl from "node-unrar-js/esm/js/unrar.wasm?url";
import type { ExtractedFile } from "@/types/analysis";
import { shouldIgnorePath } from "@/utils/language-map";

const MAX_SOURCE_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TOTAL_SOURCE_SIZE = 50 * 1024 * 1024;
const textDecoder = new TextDecoder("utf-8", { fatal: false });

export interface ArchiveReadResult {
    files: ExtractedFile[];
    ignoredFiles: number;
}

function normalizePath(path: string): string {
    return path.replaceAll("\\", "/").replace(/^\.\//u, "");
}

function looksBinary(data: Uint8Array): boolean {
    const sampleLength = Math.min(data.length, 8_000);
    for (let index = 0; index < sampleLength; index += 1) {
        if (data[index] === 0) {
            return true;
        }
    }
    return false;
}

function decodeSource(path: string, data: Uint8Array): ExtractedFile | undefined {
    if (data.length > MAX_SOURCE_FILE_SIZE || looksBinary(data)) {
        return undefined;
    }

    return { path: normalizePath(path), content: textDecoder.decode(data), size: data.byteLength };
}

function enforceTotalSize(totalSize: number): void {
    if (totalSize > MAX_TOTAL_SOURCE_SIZE) {
        throw new Error("El código extraído supera el límite seguro de 50 MB.");
    }
}

async function readZip(file: File, onProgress: (value: number) => void): Promise<ArchiveReadResult> {
    const archive = await JSZip.loadAsync(file);
    const entries = Object.values(archive.files).filter((entry) => !entry.dir);
    const files: ExtractedFile[] = [];
    let ignoredFiles = 0;
    let totalSize = 0;

    for (const [index, entry] of entries.entries()) {
        const path = normalizePath(entry.name);
        if (shouldIgnorePath(path)) {
            ignoredFiles += 1;
        } else {
            // ZIP extraction is intentionally sequential to cap expanded memory before reading the next entry.
            // eslint-disable-next-line no-await-in-loop
            const data = await entry.async("uint8array");
            const decoded = decodeSource(path, data);
            if (decoded) {
                totalSize += decoded.size;
                enforceTotalSize(totalSize);
                files.push(decoded);
            } else {
                ignoredFiles += 1;
            }
        }
        onProgress(Math.round(((index + 1) / Math.max(entries.length, 1)) * 100));
    }

    return { files, ignoredFiles };
}

async function readRar(file: File, onProgress: (value: number) => void): Promise<ArchiveReadResult> {
    const { createExtractorFromData } = await import("node-unrar-js");
    const [archiveData, wasmResponse] = await Promise.all([file.arrayBuffer(), fetch(unrarWasmUrl)]);
    if (!wasmResponse.ok) {
        throw new Error("No se pudo cargar el lector RAR.");
    }
    const extractor = await createExtractorFromData({ data: archiveData, wasmBinary: await wasmResponse.arrayBuffer() });
    const extracted = [...extractor.extract().files];
    const files: ExtractedFile[] = [];
    let ignoredFiles = 0;
    let totalSize = 0;

    for (const [index, entry] of extracted.entries()) {
        const path = normalizePath(entry.fileHeader.name);
        if (entry.fileHeader.flags.directory || !entry.extraction || shouldIgnorePath(path)) {
            if (!entry.fileHeader.flags.directory) {
                ignoredFiles += 1;
            }
        } else {
            const decoded = decodeSource(path, entry.extraction);
            if (decoded) {
                totalSize += decoded.size;
                enforceTotalSize(totalSize);
                files.push(decoded);
            } else {
                ignoredFiles += 1;
            }
        }
        onProgress(Math.round(((index + 1) / Math.max(extracted.length, 1)) * 100));
    }

    return { files, ignoredFiles };
}

export async function readArchive(file: File, onProgress: (value: number) => void): Promise<ArchiveReadResult> {
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension === "zip") {
        return readZip(file, onProgress);
    }
    if (extension === "rar") {
        return readRar(file, onProgress);
    }
    throw new Error("Formato de archivo no compatible.");
}
