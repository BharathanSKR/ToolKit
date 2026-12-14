import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Check builds (npm run check) write to their own folder so they never clobber a running `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The admin "Seed database" button reads the CSV at runtime; make sure Vercel ships it.
  outputFileTracingIncludes: {
    "/api/admin/demo": ["./data/tools.csv"],
  },
};

export default nextConfig;
