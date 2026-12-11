import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.e2b.app", "**.e2b.app", "localhost", "127.0.0.1"],
  serverExternalPackages: [
    "@prisma/client",
    "@prisma/adapter-mariadb",
    "mariadb",
    "bcryptjs",
  ],
  experimental: {
    serverActions: {
      bodySizeLimit: "16mb",
      allowedOrigins: ["*.e2b.app", "**.e2b.app", "localhost:3000"],
    },
  },
}

export default nextConfig
