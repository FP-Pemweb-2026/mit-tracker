import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MIT Tracker",
    short_name: "MIT Tracker",
    description: "Sistem pelacakan dan penjadwalan Mentoring IT (MIT)",
    start_url: "/",
    display: "standalone",
    background_color: "#edf2f6",
    theme_color: "#4a8db3",
    icons: [
      {
        src: "/logo.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
