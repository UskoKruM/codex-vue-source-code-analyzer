import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const port = 4173;
const globalSetup = fileURLToPath(new URL("./global-setup.ts", import.meta.url));

export default defineConfig({
    forbidOnly: Boolean(process.env.CI),
    fullyParallel: true,
    globalSetup,
    workers: process.env.CI ? 2 : 4,
    outputDir: "../test-results",
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] }
        }
    ],
    reporter: [["list"], ["html", { open: "never", outputFolder: "../playwright-report" }]],
    retries: process.env.CI ? 2 : 0,
    testDir: "./e2e",
    use: {
        baseURL: `http://127.0.0.1:${port}`,
        screenshot: "only-on-failure",
        trace: "on-first-retry"
    }
});
