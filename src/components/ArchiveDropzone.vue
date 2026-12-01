<script setup lang="ts">
import { computed, ref } from "vue";
import type { AnalysisStatus } from "@/types/analysis";
import { publicAssetUrl } from "@/utils/public-asset";

defineOptions({ name: "ArchiveDropzone" });

const props = defineProps<{
    status: AnalysisStatus;
    progress: number;
    errorMessage: string;
}>();

const emit = defineEmits<{
    cancel: [];
    select: [file: File];
}>();

const input = ref<HTMLInputElement>();
const faviconUrl = publicAssetUrl("favicon.svg");
const isDragging = ref(false);
const isProcessing = computed(() => ["validating", "extracting", "analyzing"].includes(props.status));
const statusText = computed(() => {
    if (props.status === "validating") {
        return "Validando archivo…";
    }
    if (props.status === "extracting") {
        return "Extrayendo y filtrando código…";
    }
    if (props.status === "analyzing") {
        return "Calculando métricas…";
    }
    return "";
});

function openFilePicker(): void {
    if (!isProcessing.value) {
        input.value?.click();
    }
}

function submitFile(file?: File): void {
    if (file && !isProcessing.value) {
        emit("select", file);
    }
}

function onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    submitFile(target.files?.[0]);
    target.value = "";
}

function onDrop(event: DragEvent): void {
    isDragging.value = false;
    submitFile(event.dataTransfer?.files[0]);
}
</script>

<template>
    <section class="upload-section" aria-labelledby="upload-title">
        <div class="upload-copy animate__animated animate__fadeInUp">
            <span class="eyebrow"><span>01</span> Audita tu proyecto</span>
            <h1 id="upload-title">Cada línea.<br /><em>Una lectura clara.</em></h1>
            <p>
                Sube tu proyecto comprimido y descubre, en segundos, qué tecnologías lo componen y dónde vive cada línea de código.
            </p>
            <div class="trust-list">
                <span><b>✓</b> Sin subir datos</span>
                <span><b>✓</b> ZIP y RAR</span>
                <span><b>✓</b> Hasta 100 MB</span>
            </div>
        </div>

        <div
            class="dropzone animate__animated animate__fadeInRight"
            :class="{ 'is-dragging': isDragging, 'is-processing': isProcessing, 'has-error': status === 'error' }"
            :role="isProcessing ? undefined : 'button'"
            :tabindex="isProcessing ? undefined : 0"
            aria-label="Seleccionar archivo ZIP o RAR"
            @click="openFilePicker"
            @keydown.enter="openFilePicker"
            @keydown.space.prevent="openFilePicker"
            @dragenter.prevent="isDragging = true"
            @dragover.prevent="isDragging = true"
            @dragleave.prevent="isDragging = false"
            @drop.prevent="onDrop"
        >
            <input ref="input" type="file" accept=".zip,.rar,application/zip,application/vnd.rar" hidden @change="onInput" />

            <template v-if="isProcessing">
                <div class="processing-orbit" aria-hidden="true">
                    <span></span>
                    <img :src="faviconUrl" alt="" />
                </div>
                <strong>{{ statusText }}</strong>
                <p>El análisis ocurre únicamente en este navegador.</p>
                <UProgress class="upload-progress" :model-value="progress" color="primary" />
                <span class="progress-value">{{ progress }}%</span>
                <UButton class="cancel-analysis" color="neutral" variant="ghost" @click.stop="emit('cancel')">
                    Cancelar análisis
                </UButton>
            </template>
            <template v-else>
                <div class="upload-icon" :class="{ 'upload-icon-success': status === 'complete' }" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <path v-if="status === 'complete'" d="m5 12 4 4L19 6" />
                        <path v-else d="M12 16V4m0 0L7 9m5-5 5 5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
                    </svg>
                </div>
                <strong>{{ status === "complete" ? "¡Análisis completado!" : isDragging ? "Suelta el archivo aquí" : "Arrastra tu proyecto aquí" }}</strong>
                <p>{{ status === "complete" ? "El informe está listo justo debajo." : "o selecciona un archivo desde tu equipo" }}</p>
                <UButton color="primary" size="lg" tabindex="-1">{{ status === "complete" ? "Analizar otro archivo" : "Explorar archivos" }}</UButton>
                <small>Formatos compatibles: .ZIP · .RAR</small>
            </template>
        </div>

        <div v-if="errorMessage" class="error-banner animate__animated animate__headShake" role="alert">
            <span>!</span>
            <div><strong>No pudimos analizar el archivo</strong><p>{{ errorMessage }}</p></div>
        </div>
    </section>
</template>
