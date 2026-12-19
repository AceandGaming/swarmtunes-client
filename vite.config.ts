import { defineConfig } from 'vite'
import path from 'node:path'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import basicSsl from '@vitejs/plugin-basic-ssl'

export default defineConfig(({ mode }) => {
    return {
        plugins: [
            svelte({
                onwarn: (warning, handler) => {
                    //silence accessibility warnings (will fix later)
                    if (warning.code.startsWith('a11y_')) {
                        return
                    }

                    handler(warning)
                }
            }),
            process.env.HTTPS === "true" ? basicSsl() : null
        ],
        resolve: {
            alias: {
                '@ts': path.resolve(__dirname, 'src/scripts'),
                '@ui': path.resolve(__dirname, 'src/ui'),
                '@debug': path.resolve(__dirname, 'src/debug'),
                '@css': path.resolve(__dirname, 'src/styles'),
                '@assets': path.resolve(__dirname, 'src/assets'),
            },
        },
        server: {
            proxy: {
                "/api": {
                    target: process.env.SERVER ?? "https://api.swarmtunes.com",
                    changeOrigin: true,
                    secure: false,
                    rewrite: (path) => path.replace(/^\/api/, ""),
                    configure: (proxy) => {
                        proxy.on('proxyRes', (proxyRes) => {
                        const setCookie = proxyRes.headers['set-cookie'];
                        if (setCookie) {
                            proxyRes.headers['set-cookie'] = setCookie.map((cookie) =>
                            cookie
                                .replace(/;\s*Secure/gi, '')
                                .replace(/;\s*SameSite=None/gi, '; SameSite=Lax')
                                .replace(/;\s*Domain=[^;]+/gi, '')
                            );
                        }
                        });
                    },
                },
            },
            watch: {
                ignored: ["**/src-tauri/**"],
            },
        },
        build: {
            target: 'ios15',
            cssTarget: 'ios15',

            sourcemap: true,
            rollupOptions: {
                input: {
                    main: path.resolve(__dirname, "index.html")
                },
            },
        },
    }
})