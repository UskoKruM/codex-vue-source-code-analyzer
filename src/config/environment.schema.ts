import { z } from "zod";

export const environmentSchema = z.object({
    VITE_APP_NAME: z
        .string()
        .trim()
        .min(1, "VITE_APP_NAME is required.")
        .regex(/^[A-Za-z0-9 _-]+$/, "VITE_APP_NAME contains unsupported characters."),
    VITE_BASE_PATH: z
        .string()
        .trim()
        .regex(/^\/(?:[A-Za-z0-9._~-]+\/)*$/u, "VITE_BASE_PATH must be an absolute path ending in '/'.")
        .refine(
            (value) => !value.split("/").some((segment) => segment === "." || segment === ".."),
            "VITE_BASE_PATH cannot contain relative segments."
        )
        .default("/")
});

export type Environment = z.infer<typeof environmentSchema>;

export function parseEnvironment(input: unknown): Environment {
    return environmentSchema.parse(input);
}
