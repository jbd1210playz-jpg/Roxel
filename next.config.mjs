/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['draco3d'],
  outputFileTracingIncludes: { '/api/ugc': ['./node_modules/draco3d/*'], '/api/items': ['./node_modules/draco3d/*'] },
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.rbxcdn.com'
      }
    ]
  }
};

export default nextConfig;
