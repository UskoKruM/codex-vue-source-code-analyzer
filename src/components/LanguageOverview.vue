<script setup lang="ts">
import { computed } from "vue";
import type { BreakdownItem } from "@/types/analysis";
import { groupBreakdownItems } from "@/utils/chart-data";
import { formatNumber, formatPercentage } from "@/utils/formatters";

defineOptions({ name: "LanguageOverview" });

const props = defineProps<{
    items: BreakdownItem[];
}>();

const displayedItems = computed<BreakdownItem[]>(() => groupBreakdownItems(props.items, 8, "Otros"));

const accessibleSummary = computed(() => displayedItems.value
    .map((item) => `${item.label}: ${formatPercentage(item.percentage)}`)
    .join(", "));
</script>

<template>
    <article class="panel github-languages-panel">
        <header class="github-languages-heading">
            <div>
                <span>Vista rápida</span>
                <h2>Lenguajes del proyecto</h2>
            </div>
            <UBadge color="neutral" variant="soft">{{ formatNumber(items.length) }} detectados</UBadge>
        </header>

        <div class="github-language-bar" role="img" :aria-label="accessibleSummary">
            <span
                v-for="item in displayedItems"
                :key="item.label"
                class="github-language-segment"
                :style="{ flexGrow: item.percentage, backgroundColor: item.color }"
                :title="`${item.label}: ${formatPercentage(item.percentage)}`"
            ></span>
        </div>

        <ul class="github-language-legend" aria-label="Distribución por lenguaje">
            <li v-for="item in displayedItems" :key="item.label">
                <span class="github-language-dot" :style="{ backgroundColor: item.color }" aria-hidden="true"></span>
                <strong>{{ item.label }}</strong>
                <span>{{ formatPercentage(item.percentage) }}</span>
            </li>
        </ul>
    </article>
</template>
