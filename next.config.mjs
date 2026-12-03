/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "20mb"
    },
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"]
  },
  serverExternalPackages: ["unpdf", "tesseract.js"]
};

export default nextConfig;
