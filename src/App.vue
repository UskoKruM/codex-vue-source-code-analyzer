<script setup lang="ts">
import { defineAsyncComponent, nextTick, ref } from "vue";
import AppHeader from "@/components/AppHeader.vue";
import ArchiveDropzone from "@/components/ArchiveDropzone.vue";
import AnalysisSummary from "@/components/AnalysisSummary.vue";
import BreakdownPanel from "@/components/BreakdownPanel.vue";
import FileReportTable from "@/components/FileReportTable.vue";
import LanguageOverview from "@/components/LanguageOverview.vue";
import { useProjectAnalyzer } from "@/composables/useProjectAnalyzer";
import { useTheme } from "@/composables/useTheme";
import { env } from "@/config/env";
import { publicAssetUrl } from "@/utils/public-asset";

const appName = env.VITE_APP_NAME;
const faviconUrl = publicAssetUrl("favicon.svg");
const ProjectCharts = defineAsyncComponent(() => import("@/components/ProjectCharts.vue"));
const { isDark, toggleTheme } = useTheme();
const { analysis, analyze, cancel, errorMessage, progress, reset, status } = useProjectAnalyzer();
const resultsSection = ref<HTMLElement>();
const uploadSection = ref<HTMLElement>();

async function analyzeAndReveal(file: File): Promise<void> {
    await analyze(file);
    await nextTick();

    if (analysis.value) {
        resultsSection.value?.scrollIntoView({ behavior: "smooth", block: "start" });
        resultsSection.value?.focus({ preventScroll: true });
    }
}

async function resetAndReturn(): Promise<void> {
    reset();
    await nextTick();
    uploadSection.value?.scrollIntoView({ behavior: "smooth", block: "start" });
}
</script>

<template>
    <UApp>
        <div id="top" class="app-page">
            <AppHeader :app-name="appName" :is-dark="isDark" @toggle-theme="toggleTheme" />

            <main>
                <div class="page-shell">
                    <div ref="uploadSection">
                        <ArchiveDropzone
                            :status="status"
                            :progress="progress"
                            :error-message="errorMessage"
                            @cancel="cancel"
                            @select="analyzeAndReveal"
                        />
                    </div>

                    <section
                        v-if="analysis"
                        ref="resultsSection"
                        class="results-section animate__animated animate__fadeIn"
                        aria-live="polite"
                        tabindex="-1"
                    >
                        <div class="results-intro">
                            <div>
                                <span class="eyebrow"><span>02</span> Informe listo</span>
                                <h2>Radiografía del proyecto</h2>
                                <p><strong>{{ analysis.archiveName }}</strong> · Analizado en tu navegador</p>
                            </div>
                            <UButton color="neutral" variant="outline" @click="resetAndReturn">Analizar otro proyecto</UButton>
                        </div>

                        <AnalysisSummary :analysis="analysis" />

                        <LanguageOverview :items="analysis.languages" />

                        <ProjectCharts
                            :languages="analysis.languages"
                            :extensions="analysis.extensions"
                            :is-dark="isDark"
                        />

                        <div class="breakdown-grid">
                            <BreakdownPanel eyebrow="Composición" title="Por lenguaje" :items="analysis.languages" />
                            <BreakdownPanel eyebrow="Distribución" title="Por extensión" :items="analysis.extensions" />
                        </div>

                        <FileReportTable :files="analysis.files" :archive-name="analysis.archiveName" />
                    </section>
                </div>
            </main>

            <footer>
                <div class="page-shell footer-content">
                    <span>
                        <span class="footer-logo"><img :src="faviconUrl" alt="" /></span>
                        {{ appName }}
                    </span>
                    <p>Tus archivos nunca salen de tu navegador.</p>
                    <small>Vue + TypeScript · {{ new Date().getFullYear() }}</small>
                </div>
            </footer>
        </div>
    </UApp>
</template>
