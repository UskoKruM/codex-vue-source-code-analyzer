import { fileURLToPath } from "node:url";
import { preview } from "vite";

const port = 4173;
const workspaceRoot = fileURLToPath(new URL("..", import.meta.url));

export default async function globalSetup(): Promise<() => Promise<void>> {
    const server = await preview({
        configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
        logLevel: "error",
        preview: {
            host: "127.0.0.1",
            port,
            strictPort: true
        },
        root: workspaceRoot
    });

    return async () => server.close();
}
