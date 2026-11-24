<script setup lang="ts">
import { computed, ref } from "vue";
import TruncatedText from "@/components/TruncatedText.vue";
import type { FileAnalysis, FileSortKey, SortDirection } from "@/types/analysis";
import { formatBytes, formatNumber, formatPercentage, formatUtcFilenameTimestamp } from "@/utils/formatters";

defineOptions({ name: "FileReportTable" });

const props = defineProps<{
    files: FileAnalysis[];
    archiveName: string;
}>();

const search = ref("");
const language = ref("all");
const sortKey = ref<FileSortKey>("lines");
const sortDirection = ref<SortDirection>("desc");
const visibleCount = ref(15);

const languages = computed(() => [...new Set(props.files.map((file) => file.language))].sort());
const filteredFiles = computed(() => {
    const query = search.value.trim().toLowerCase();
    return props.files
        .filter((file) => (language.value === "all" || file.language === language.value))
        .filter((file) => !query || file.path.toLowerCase().includes(query) || file.language.toLowerCase().includes(query))
        .sort((first, second) => {
            const firstValue = first[sortKey.value];
            const secondValue = second[sortKey.value];
            const comparison = typeof firstValue === "number"
                ? firstValue - (secondValue as number)
                : firstValue.localeCompare(secondValue as string);
            return sortDirection.value === "asc" ? comparison : -comparison;
        });
});
const visibleFiles = computed(() => filteredFiles.value.slice(0, visibleCount.value));

function sortBy(key: FileSortKey): void {
    if (sortKey.value === key) {
        sortDirection.value = sortDirection.value === "asc" ? "desc" : "asc";
    } else {
        sortKey.value = key;
        sortDirection.value = key === "path" || key === "language" || key === "extension" ? "asc" : "desc";
    }
}

function sortMarker(key: FileSortKey): string {
    if (sortKey.value !== key) {
        return "↕";
    }
    return sortDirection.value === "asc" ? "↑" : "↓";
}

function escapeCsv(value: string | number): string {
    return `"${String(value).replaceAll('"', '""')}"`;
}

const reportHeader = ["Archivo", "Lenguaje", "Extensión", "Líneas", "Porcentaje", "Bytes"];

function reportRows(): Array<Array<string | number>> {
    return props.files.map((file) => [
        file.path,
        file.language,
        file.extension,
        file.lines,
        file.percentage.toFixed(2),
        file.size
    ]);
}

function downloadReport(content: string, extension: "csv" | "txt", type: string): void {
    const url = URL.createObjectURL(new Blob([`\uFEFF${content}`], { type }));
    const anchor = document.createElement("a");
    const timestamp = formatUtcFilenameTimestamp(new Date());
    anchor.href = url;
    anchor.download = `${props.archiveName.replace(/\.(?:zip|rar)$/iu, "")}-reporte_${timestamp}.${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
}

function exportCsv(): void {
    const csv = [reportHeader, ...reportRows()].map((row) => row.map(escapeCsv).join(",")).join("\n");
    downloadReport(csv, "csv", "text/csv;charset=utf-8");
}

function exportTxt(): void {
    const sanitize = (value: string | number): string => String(value).replace(/[\t\r\n]+/gu, " ");
    const text = [reportHeader, ...reportRows()].map((row) => row.map(sanitize).join("\t")).join("\n");
    downloadReport(text, "txt", "text/plain;charset=utf-8");
}
</script>

<template>
    <section class="panel files-panel" aria-labelledby="files-title">
        <header class="panel-heading files-heading">
            <div><span>Detalle</span><h2 id="files-title">Archivos del proyecto</h2></div>
            <div class="export-actions">
                <UButton color="neutral" variant="outline" @click="exportCsv">
                    <svg class="button-icon" aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M7 3h7l4 4v14H7zM14 3v5h4M9 12h7M9 16h7M12 11v7" />
                    </svg>
                    Exportar CSV
                </UButton>
                <UButton color="neutral" variant="outline" @click="exportTxt">
                    <svg class="button-icon" aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M7 3h7l4 4v14H7zM14 3v5h4M9 12h6M9 16h6" />
                    </svg>
                    Exportar TXT
                </UButton>
            </div>
        </header>

        <div class="table-toolbar">
            <label class="search-field">
                <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
                <input v-model="search" type="search" placeholder="Buscar archivo o lenguaje…" aria-label="Buscar archivos" />
            </label>
            <label class="filter-field">
                <span class="sr-only">Filtrar por lenguaje</span>
                <select v-model="language">
                    <option value="all">Todos los lenguajes</option>
                    <option v-for="item in languages" :key="item" :value="item">{{ item }}</option>
                </select>
            </label>
            <span class="results-count">{{ formatNumber(filteredFiles.length) }} resultados</span>
        </div>

        <div class="table-scroll">
            <table>
                <thead>
                    <tr>
                        <th><button @click="sortBy('path')">Archivo <span>{{ sortMarker("path") }}</span></button></th>
                        <th><button @click="sortBy('language')">Lenguaje <span>{{ sortMarker("language") }}</span></button></th>
                        <th><button @click="sortBy('extension')">Extensión <span>{{ sortMarker("extension") }}</span></button></th>
                        <th class="numeric"><button @click="sortBy('lines')">Líneas <span>{{ sortMarker("lines") }}</span></button></th>
                        <th class="numeric"><button @click="sortBy('percentage')">Porcentaje <span>{{ sortMarker("percentage") }}</span></button></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="file in visibleFiles" :key="file.id">
                        <td>
                            <div class="file-cell">
                                <span class="file-icon" :style="{ '--file-color': file.color }">{{ file.extension.slice(0, 3) }}</span>
                                <div>
                                    <TruncatedText :text="file.name" as="strong" />
                                    <TruncatedText :text="file.path" as="small" />
                                </div>
                            </div>
                        </td>
                        <td><span class="language-label"><i :style="{ backgroundColor: file.color }"></i>{{ file.language }}</span></td>
                        <td><code>.{{ file.extension }}</code></td>
                        <td class="numeric"><strong>{{ formatNumber(file.lines) }}</strong><small>{{ formatBytes(file.size) }}</small></td>
                        <td class="numeric"><span class="file-percentage">{{ formatPercentage(file.percentage) }}</span></td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div v-if="filteredFiles.length === 0" class="no-results">
            <strong>Sin coincidencias</strong><p>Prueba con otro nombre o lenguaje.</p>
        </div>
        <div v-else-if="visibleCount < filteredFiles.length" class="load-more">
            <UButton color="neutral" variant="ghost" @click="visibleCount += 15">Mostrar más archivos</UButton>
        </div>
    </section>
</template>
