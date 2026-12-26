import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-parse", "mammoth", "unpdf", "sharp"],
  // The sample route reads this file from disk, so ship it with the function.
  outputFileTracingIncludes: {
    "/api/documents/sample": ["./public/samples/**"],
  },
};

export default nextConfig;
