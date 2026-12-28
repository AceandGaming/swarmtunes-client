import { defineConfig, loadEnv } from "vite"
import path from "node:path"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import basicSsl from "@vitejs/plugin-basic-ssl"

const homePrefetchSource = readFileSync(
    fileURLToPath(new URL("./vite/home-prefetch.js", import.meta.url)),
    "utf8"
)

function HomePrefetchPlugin(apiUrl: string) {
    const base = `${apiUrl.replace(/\/$/, "")}/v2`
    const script = homePrefetchSource
        .replace("__API_BASE__", JSON.stringify(base))
        .replace("__CACHE_MARKER__", JSON.stringify("swarmtunes-cache-v1"))

    return {
        name: "swarmtunes-home-prefetch",
        transformIndexHtml() {
            return [
                {
                    tag: "script",
                    attrs: { "data-home-prefetch": "" },
                    children: script,
                    injectTo: "head-prepend"
                }
            ]
        }
    }
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "")
    const apiUrl = process.env.VITE_API_URL || env.VITE_API_URL

    return {
        plugins: [
            svelte({
                onwarn: (warning, handler) => {
                    //silence accessibility warnings (will fix later)
                    if (warning.code.startsWith("a11y_")) {
                        return
                    }

                    handler(warning)
                }
            }),
            apiUrl ? HomePrefetchPlugin(apiUrl) : null,
            process.env.HTTPS === "true" ? basicSsl() : null
        ],
        resolve: {
            alias: {
                "@ts": path.resolve(__dirname, "src/scripts"),
                "@ui": path.resolve(__dirname, "src/ui"),
                "@debug": path.resolve(__dirname, "src/debug"),
                "@css": path.resolve(__dirname, "src/styles"),
                "@assets": path.resolve(__dirname, "src/assets")
            }
        },
        server: {
            proxy: {
                "/api": {
                    target: process.env.SERVER ?? "https://api.swarmtunes.com",
                    changeOrigin: true,
                    secure: false,
                    rewrite: path => path.replace(/^\/api/, ""),
                    configure: proxy => {
                        proxy.on("proxyRes", proxyRes => {
                            const setCookie = proxyRes.headers["set-cookie"]
                            if (setCookie) {
                                proxyRes.headers["set-cookie"] = setCookie.map(cookie =>
                                    cookie
                                        .replace(/;\s*Secure/gi, "")
                                        .replace(/;\s*SameSite=None/gi, "; SameSite=Lax")
                                        .replace(/;\s*Domain=[^;]+/gi, "")
                                )
                            }
                        })
                    }
                }
            },
            watch: {
                ignored: ["**/src-tauri/**"]
            }
        },
        build: {
            target: "ios15",
            cssTarget: "ios15",
            modulePreload: {
                polyfill: false
            },
            sourcemap: true,
            rollupOptions: {
                input: {
                    main: path.resolve(__dirname, "index.html")
                },
                output: {
                    codeSplitting: {
                        groups: [
                            {
                                name: "svelte",
                                test: /node_modules[\\/]svelte[\\/]/,
                                priority: 10
                            },
                            {
                                name: "app",
                                test: /[\\/]src[\\/]/,
                                tags: ["$initial"]
                            }
                        ]
                    }
                }
            }
        }
    }
})
