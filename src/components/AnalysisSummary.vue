<script setup lang="ts">
import type { ProjectAnalysis } from "@/types/analysis";
import { formatBytes, formatNumber } from "@/utils/formatters";

defineOptions({ name: "AnalysisSummary" });

defineProps<{
    analysis: ProjectAnalysis;
}>();
</script>

<template>
    <section class="summary-grid" aria-label="Resumen del análisis">
        <article class="metric-card metric-primary">
            <span class="metric-index">01</span>
            <div class="metric-icon metric-icon-lines" aria-hidden="true">≡</div>
            <div><span>Líneas de código</span><strong>{{ formatNumber(analysis.totalLines) }}</strong></div>
            <small>Sin líneas en blanco</small>
        </article>
        <article class="metric-card">
            <span class="metric-index">02</span>
            <div class="metric-icon" aria-hidden="true">⌑</div>
            <div><span>Archivos analizados</span><strong>{{ formatNumber(analysis.totalFiles) }}</strong></div>
            <small>{{ formatNumber(analysis.ignoredFiles) }} archivos omitidos</small>
        </article>
        <article class="metric-card">
            <span class="metric-index">03</span>
            <div class="metric-icon" aria-hidden="true">{ }</div>
            <div><span>Lenguajes</span><strong>{{ formatNumber(analysis.languages.length) }}</strong></div>
            <small>{{ formatNumber(analysis.extensions.length) }} extensiones únicas</small>
        </article>
        <article class="metric-card">
            <span class="metric-index">04</span>
            <div class="metric-icon" aria-hidden="true">↗</div>
            <div><span>Tamaño del archivo comprimido</span><strong>{{ formatBytes(analysis.archiveSize) }}</strong></div>
            <small>Procesado localmente</small>
        </article>
    </section>
</template>
