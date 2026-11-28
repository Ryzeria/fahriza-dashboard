import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fahriza Dashboard",
    short_name: "Fahriza",
    description: "Dashboard pribadi untuk pekerjaan, riset, kesehatan, dan keuangan.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f8f9fc",
    theme_color: "#4f46e5",
    lang: "id",
    categories: ["productivity", "health", "finance"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Proyek & Tugas", url: "/proyek" },
      { name: "Kesehatan", url: "/kesehatan" },
      { name: "Riset", url: "/riset" },
    ],
  };
}
