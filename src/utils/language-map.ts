interface LanguageDefinition {
    language: string;
    color: string;
}

const languageByExtension: Record<string, LanguageDefinition> = {
    asm: { language: "Assembly", color: "#6E4C13" },
    astro: { language: "Astro", color: "#FF5D01" },
    bash: { language: "Shell", color: "#4EAA25" },
    c: { language: "C", color: "#A8B9CC" },
    cc: { language: "C++", color: "#00599C" },
    cjs: { language: "JavaScript", color: "#F7DF1E" },
    clj: { language: "Clojure", color: "#DB5855" },
    coffee: { language: "CoffeeScript", color: "#244776" },
    cpp: { language: "C++", color: "#00599C" },
    cs: { language: "C#", color: "#512BD4" },
    css: { language: "CSS", color: "#1572B6" },
    dart: { language: "Dart", color: "#0175C2" },
    ex: { language: "Elixir", color: "#4E2A8E" },
    exs: { language: "Elixir", color: "#4E2A8E" },
    fs: { language: "F#", color: "#B845FC" },
    go: { language: "Go", color: "#00ADD8" },
    gql: { language: "GraphQL", color: "#E10098" },
    graphql: { language: "GraphQL", color: "#E10098" },
    h: { language: "C/C++ Header", color: "#A8B9CC" },
    hpp: { language: "C++ Header", color: "#00599C" },
    htm: { language: "HTML", color: "#E34F26" },
    html: { language: "HTML", color: "#E34F26" },
    java: { language: "Java", color: "#E76F00" },
    jl: { language: "Julia", color: "#9558B2" },
    js: { language: "JavaScript", color: "#F7DF1E" },
    json: { language: "JSON", color: "#A8A8A8" },
    jsx: { language: "JavaScript JSX", color: "#F7DF1E" },
    kt: { language: "Kotlin", color: "#7F52FF" },
    kts: { language: "Kotlin", color: "#7F52FF" },
    less: { language: "Less", color: "#1D365D" },
    lua: { language: "Lua", color: "#2C2D72" },
    m: { language: "Objective-C", color: "#438EFF" },
    md: { language: "Markdown", color: "#083FA1" },
    mjs: { language: "JavaScript", color: "#F7DF1E" },
    php: { language: "PHP", color: "#777BB4" },
    pl: { language: "Perl", color: "#0298C3" },
    prisma: { language: "Prisma", color: "#2D3748" },
    ps1: { language: "PowerShell", color: "#5391FE" },
    py: { language: "Python", color: "#3776AB" },
    r: { language: "R", color: "#276DC3" },
    rb: { language: "Ruby", color: "#CC342D" },
    rs: { language: "Rust", color: "#CE422B" },
    sass: { language: "Sass", color: "#CC6699" },
    scala: { language: "Scala", color: "#DC322F" },
    scss: { language: "SCSS", color: "#CC6699" },
    sh: { language: "Shell", color: "#4EAA25" },
    sol: { language: "Solidity", color: "#6B7280" },
    sql: { language: "SQL", color: "#E38C00" },
    svelte: { language: "Svelte", color: "#FF3E00" },
    swift: { language: "Swift", color: "#F05138" },
    toml: { language: "TOML", color: "#9C4221" },
    ts: { language: "TypeScript", color: "#3178C6" },
    tsx: { language: "TypeScript JSX", color: "#3178C6" },
    vue: { language: "Vue", color: "#42B883" },
    xml: { language: "XML", color: "#0060AC" },
    yaml: { language: "YAML", color: "#CB171E" },
    yml: { language: "YAML", color: "#CB171E" },
    zig: { language: "Zig", color: "#F7A41D" }
};

const languageByFilename: Record<string, LanguageDefinition> = {
    dockerfile: { language: "Dockerfile", color: "#2496ED" },
    gemfile: { language: "Ruby", color: "#CC342D" },
    makefile: { language: "Makefile", color: "#427819" },
    rakefile: { language: "Ruby", color: "#CC342D" }
};

export const ignoredDirectoryNames = new Set([
    ".git",
    ".idea",
    ".next",
    ".nuxt",
    ".output",
    ".turbo",
    ".vscode",
    "build",
    "coverage",
    "dist",
    "node_modules",
    "out",
    "playwright-report",
    "target",
    "test-results",
    "vendor"
]);

export const ignoredFileExtensions = new Set([
    "7z", "avi", "bmp", "class", "dll", "doc", "docx", "eot", "exe", "gif", "gz", "ico", "jar", "jpeg", "jpg",
    "lock", "map", "mov", "mp3", "mp4", "otf", "pdf", "png", "rar", "so", "svg", "tar", "ttf", "wav", "webm", "webp",
    "woff", "woff2", "xls", "xlsx", "zip"
]);

export function getExtension(path: string): string {
    const filename = path.split("/").pop() ?? path;
    const dotIndex = filename.lastIndexOf(".");
    return dotIndex > 0 ? filename.slice(dotIndex + 1).toLowerCase() : "";
}

export function getLanguageDefinition(path: string): LanguageDefinition | undefined {
    const filename = (path.split("/").pop() ?? path).toLowerCase();
    return languageByFilename[filename] ?? languageByExtension[getExtension(filename)];
}

export function shouldIgnorePath(path: string): boolean {
    const normalizedParts = path.replaceAll("\\", "/").split("/").filter(Boolean);
    if (normalizedParts.some((part) => ignoredDirectoryNames.has(part.toLowerCase()))) {
        return true;
    }

    const extension = getExtension(path);
    return ignoredFileExtensions.has(extension) || !getLanguageDefinition(path);
}
