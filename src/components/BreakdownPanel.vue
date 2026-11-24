<script setup lang="ts">
import type { BreakdownItem } from "@/types/analysis";
import { formatNumber, formatPercentage } from "@/utils/formatters";

defineOptions({ name: "BreakdownPanel" });

defineProps<{
    eyebrow: string;
    title: string;
    items: BreakdownItem[];
}>();
</script>

<template>
    <article class="panel breakdown-panel">
        <header class="panel-heading">
            <div><span>{{ eyebrow }}</span><h2>{{ title }}</h2></div>
            <UBadge color="neutral" variant="soft">{{ formatNumber(items.length) }} en total</UBadge>
        </header>

        <div class="breakdown-list">
            <div v-for="item in items" :key="item.extension ?? item.label" class="breakdown-row">
                <span class="language-dot" :style="{ backgroundColor: item.color }"></span>
                <div class="breakdown-name">
                    <strong>{{ item.label }}</strong>
                    <small>{{ formatNumber(item.files) }} {{ item.files === 1 ? "archivo" : "archivos" }}</small>
                </div>
                <div class="row-meter"><span :style="{ width: `${item.percentage}%`, backgroundColor: item.color }"></span></div>
                <strong class="line-value">{{ formatNumber(item.lines) }}</strong>
                <span class="percentage-value">{{ formatPercentage(item.percentage) }}</span>
            </div>
        </div>
    </article>
</template>
