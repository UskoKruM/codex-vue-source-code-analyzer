import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv, type UserConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import ui from "@nuxt/ui/vite";
import vueDevTools from "vite-plugin-vue-devtools";
import webfontDownload from "vite-plugin-webfont-dl";
import { parseEnvironment } from "./src/config/environment.schema.ts";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export function createViteConfig(enableDevTools: boolean, base = "/"): UserConfig {
    return {
        base,
        build: {
            outDir: "dist"
        },
        plugins: [
            tailwindcss(),
            ui({
                colorMode: false
            }),
            vue(),
            enableDevTools && vueDevTools(),
            webfontDownload(["https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100..900;1,100..900&display=swap"])
        ],
        resolve: {
            alias: {
                "@": fileURLToPath(new URL("./src", import.meta.url)),
                "@tests": fileURLToPath(new URL("./tests", import.meta.url))
            }
        },
        server: {
            port: 3000
        }
    };
}

export default defineConfig(({ command, mode }) => {
    const environment = parseEnvironment(loadEnv(mode, projectRoot, "VITE_"));

    return createViteConfig(command === "serve" && mode === "development", environment.VITE_BASE_PATH);
});
