import type { MetadataRoute } from "next";

// Lets the mehfil be installed to a phone's home screen and open full screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mehfil-e-Ghazal",
    short_name: "Mehfil",
    description: "An evening of ghazals: Jagjit Singh, Gulzar, Ghalib and a long night.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1a0f14",
    theme_color: "#1a0f14",
    lang: "en",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
