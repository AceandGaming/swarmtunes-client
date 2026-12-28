import { defineConfig, loadEnv } from "vite"
import path from "node:path"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import basicSsl from "@vitejs/plugin-basic-ssl"

function HomePrefetchPlugin(apiUrl: string) {
    const base = `${apiUrl.replace(/\/$/, "")}/v2`
    const script = `(() => {
  const known = ["library", "settings", "about", "setlists", "mediaview"];
  if (known.includes(location.pathname.split("/")[1])) return;
  const api = ${JSON.stringify(base)};
  window.__swarmtunesPrefetch = { responses: Object.create(null) };
  const responses = window.__swarmtunesPrefetch.responses;
  const idsQuery = (ids) => {
    const params = new URLSearchParams();
    for (const id of ids) params.append("id", id);
    params.set("limit", "100");
    return params.toString();
  };
  const json = (path) => {
    const promise = fetch(api + path, { credentials: "include", priority: "high" }).then((response) => {
      if (!response.ok) throw new Error("prefetch failed " + response.status);
      return response.json();
    });
    promise.catch(() => {});
    responses[path] = promise;
    return promise;
  };
  const homePromise = json("/home?originalType=collection&hydrate=true").then((home) => {
    if (home.hydrated) {
      window.__swarmtunesPrefetch.homeData = home;
      return home;
    }
    const collectionIds = [].concat(
      home.setlists || [],
      home.discs || [],
      home.recentlyPlayed || [],
      home.originals || []
    );
    const songIds = home.mashups || [];
    if (collectionIds.length > 0 && collectionIds.length <= 100) {
      json("/collections/?" + idsQuery(collectionIds));
    }
    if (songIds.length > 0 && songIds.length <= 100) {
      json("/songs/?" + idsQuery(songIds));
    }
    return home;
  });
  window.__swarmtunesPrefetch.ready = homePromise.catch(() => {});
})();`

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
                                test: /node_modules\/svelte\//
                            },
                            {
                                name: "app",
                                test: /\/src\/(app\.svelte|main\.ts|scripts\/(api\/(auth|collection|network|pages|playlist|song)\.ts|core\/(colour-cache|navigator\.svelte|radio\.svelte)\.ts|emotes\.ts|environment\/device\.svelte\.ts|features\/(collection\/(cache|model|provider)\.ts|playback\/(media-session|playback\.svelte|playback|player-manager|song-queue)\.ts|playlist\/(downloads|model)\.ts|song\/(cache|downloads\.svelte|model|provider)\.ts)|state\/(auth\.svelte|settings\.svelte|theme\.svelte|ui\.svelte)\.ts|utils\/(format|indexed-db\.svelte|interaction|misc|stored-value|tauri)\.ts)|ui\/(components\/(cover\.svelte|emote\.svelte|item-cards\.svelte|item-list\.svelte|item-sticks\.svelte|link\.svelte|markup\.svelte|media-controls\.svelte|seek\.svelte|volume-button\.svelte)|context-menu\/state\.svelte\.ts|current-song-bar\/.*\.svelte|now-playing\.svelte|pages\/home\/.*|popup\/state\.svelte\.ts|toasts\/.*\.svelte))/
                            }
                        ]
                    }
                }
            }
        }
    }
})
