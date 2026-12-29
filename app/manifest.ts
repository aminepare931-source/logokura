import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lôgôkura — Le marché en ligne",
    short_name: "Lôgôkura",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#052773",
    lang: "fr",
    icons: [
      { src: "/assets/brand/logokura-icone.png", sizes: "512x512", type: "image/png" },
      { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
