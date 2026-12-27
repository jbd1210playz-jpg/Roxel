export default function manifest() {
  return {
    name: "Roxel", short_name: "Roxel", start_url: "/home", display: "standalone", background_color: "#191b1d", theme_color: "#191b1d",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}
