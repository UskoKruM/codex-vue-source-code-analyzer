<script setup lang="ts">
import { publicAssetUrl } from "@/utils/public-asset";

defineOptions({ name: "AppHeader" });

defineProps<{
    appName: string;
    isDark: boolean;
}>();

defineEmits<{
    toggleTheme: [];
}>();

const faviconUrl = publicAssetUrl("favicon.svg");
</script>

<template>
    <header class="app-header">
        <div class="page-shell header-content">
            <a class="brand" href="#top" :aria-label="`${appName}, inicio`">
                <span class="brand-mark">
                    <img :src="faviconUrl" alt="" />
                </span>
                <span>
                    <strong>{{ appName }}</strong>
                    <small>Source intelligence</small>
                </span>
            </a>

            <div class="header-actions">
                <span class="privacy-pill"><span class="status-dot"></span>100% local</span>
                <UButton
                    class="theme-button"
                    color="neutral"
                    variant="ghost"
                    :aria-label="isDark ? 'Activar modo claro' : 'Activar modo oscuro'"
                    @click="$emit('toggleTheme')"
                >
                    <svg v-if="isDark" aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42m0-12.72-1.42 1.42M7.06 16.94l-1.42 1.42M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
                    </svg>
                    <svg v-else aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
                    </svg>
                </UButton>
            </div>
        </div>
    </header>
</template>
