import type { MetadataRoute } from "next";
import { APP_FULL_TITLE, APP_NAME, APP_TAGLINE, APP_THEME_COLOR } from "@/config/app";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_FULL_TITLE,
    short_name: APP_NAME,
    description: APP_TAGLINE,
    start_url: "/",
    display: "standalone",
    background_color: APP_THEME_COLOR,
    theme_color: APP_THEME_COLOR,
    orientation: "portrait",
    icons: [
      {
        src: "/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
