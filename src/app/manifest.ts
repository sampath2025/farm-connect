import type { MetadataRoute } from "next";

/** The web app manifest: lets phones install FarmConnect, and is what the Android app is built from. */
export default function manifest(): MetadataRoute.Manifest {
    return {
        id: "/",
        name: "FarmConnect",
        short_name: "FarmConnect",
        description: "Vegetables, fruit and rice straight from farmers around Nizamabad, for homes and restaurants.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#ffffff",
        theme_color: "#2e5232",
        categories: ["food", "shopping"],
        icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
            { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
    };
}
