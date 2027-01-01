import path from "node:path"
import js from "@eslint/js"
import svelte from "eslint-plugin-svelte"
import { defineConfig, includeIgnoreFile } from "eslint/config"
import globals from "globals"
import ts from "typescript-eslint"
import svelteConfig from "./svelte.config.js"
import "eslint-plugin-only-warn"

const gitignorePath = path.resolve(import.meta.dirname, ".gitignore")

// ESLint's --cache flag requires the config to be serializable. Strip
// non-serializable compiler callbacks that are only needed by Svelte itself.
const svelteLintConfig = {
    ...svelteConfig,
    compilerOptions: Object.fromEntries(
        Object.entries(svelteConfig.compilerOptions).filter(
            ([, value]) => typeof value !== "function"
        )
    )
}

export default defineConfig(
    includeIgnoreFile(gitignorePath),
    js.configs.recommended,
    ts.configs.recommended,
    svelte.configs.recommended,
    {
        languageOptions: { globals: { ...globals.browser, ...globals.node } },
        rules: {
            // typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
            // see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
            "no-undef": "off"
        },
        ignores: [
            'node_modules/**',
            '.svelte-kit/**',
            'build/**',
            'dist/**',
            'coverage/**',
        ],
    },
    {
        files: ["**/*.svelte", "**/*.svelte.ts", "**/*.svelte.js"],
        languageOptions: {
            parserOptions: {
                projectService: true,
                extraFileExtensions: [".svelte"],
                parser: ts.parser,
                svelteConfig: svelteLintConfig
            }
        }
    },
    {
        // Override or add rule settings here, such as:
        // 'svelte/button-has-type': 'error'
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-non-null-assertion": "off",
            "@typescript-eslint/no-unused-expressions": "off",
            "@typescript-eslint/ban-ts-comment": "off",

            "svelte/require-each-key": "off"
        }
    }
)
