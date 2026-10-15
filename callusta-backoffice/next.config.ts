import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // A stray package-lock.json two levels up (unrelated to this project)
  // makes Next.js infer the wrong workspace root — pin it explicitly.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
