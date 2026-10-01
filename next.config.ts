import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a phone on the same Wi-Fi open the dev server (http://<mac-ip>:3000)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // react-pdf runs in Node as-is (its ESM subpath exports don't survive bundling)
  serverExternalPackages: ["@react-pdf/renderer"],
  // Fonts and avatar are read from disk when rendering PDFs (route + background jobs)
  outputFileTracingIncludes: { "/**": ["./src/fonts/**", "./src/assets/**"] },
};

export default nextConfig;
