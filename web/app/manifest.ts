import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Од хүргэлт",
    short_name: "Од хүргэлт",
    description: "Хүргэлтээ бодит цагаар хянах",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f5f8",
    theme_color: "#14213d",
    lang: "mn",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
