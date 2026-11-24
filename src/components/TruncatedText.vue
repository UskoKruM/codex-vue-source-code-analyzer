<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

defineOptions({ name: "TruncatedText" });

const props = withDefaults(defineProps<{
    text: string;
    as?: "span" | "strong" | "small";
}>(), {
    as: "span"
});

const element = ref<HTMLElement>();
const isTruncated = ref(false);
let resizeObserver: ResizeObserver | undefined;

function updateTruncation(): void {
    if (!element.value) {
        return;
    }

    isTruncated.value = element.value.scrollWidth > element.value.clientWidth;
}

onMounted(async () => {
    await nextTick();
    updateTruncation();

    resizeObserver = new ResizeObserver(updateTruncation);
    if (element.value) {
        resizeObserver.observe(element.value);
    }
});

watch(() => props.text, async () => {
    await nextTick();
    updateTruncation();
});

onBeforeUnmount(() => resizeObserver?.disconnect());
</script>

<template>
    <UTooltip :disabled="!isTruncated" :delay-duration="250" :content="{ side: 'top', sideOffset: 8 }" arrow>
        <component
            :is="as"
            ref="element"
            class="truncated-text"
            :tabindex="isTruncated ? 0 : undefined"
        >
            {{ text }}
        </component>

        <template #content>
            <span class="file-tooltip-text">{{ text }}</span>
        </template>
    </UTooltip>
</template>
