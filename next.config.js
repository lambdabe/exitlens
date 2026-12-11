/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@solana/buffer-layout"],
  images: { unoptimized: true },
};
module.exports = nextConfig;
