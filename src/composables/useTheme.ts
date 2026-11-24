import { computed, onMounted, ref } from "vue";

const STORAGE_KEY = "code-analyzer-theme";
type Theme = "light" | "dark";

const theme = ref<Theme>("light");
let initialized = false;
let transitionTimer: number | undefined;

function applyTheme(value: Theme, animate = false): void {
    const root = document.documentElement;

    if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        root.classList.add("theme-transition");
        window.clearTimeout(transitionTimer);
        transitionTimer = window.setTimeout(() => root.classList.remove("theme-transition"), 320);
    }

    root.classList.toggle("dark", value === "dark");
    root.style.colorScheme = value;
}

export function useTheme() {
    const isDark = computed(() => theme.value === "dark");

    onMounted(() => {
        if (!initialized) {
            const storedTheme = localStorage.getItem(STORAGE_KEY);
            const systemTheme: Theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
            theme.value = storedTheme === "dark" || storedTheme === "light" ? storedTheme : systemTheme;
            initialized = true;
        }
        applyTheme(theme.value);
    });

    function toggleTheme(): void {
        theme.value = theme.value === "dark" ? "light" : "dark";
        localStorage.setItem(STORAGE_KEY, theme.value);
        applyTheme(theme.value, true);
    }

    return { isDark, theme, toggleTheme };
}
