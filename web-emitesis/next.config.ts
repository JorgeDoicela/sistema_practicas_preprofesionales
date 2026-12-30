import type { NextConfig } from "next";

const apiOrigin = process.env.INTERNAL_API_URL
  || (process.env.NEXT_PUBLIC_API_URL?.startsWith("http")
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/?$/, "")
    : process.env.NODE_ENV === "production"
      ? "http://api:5000"
      : "http://127.0.0.1:5000");

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      canvas: "events",
    },
  },
  webpack: (config, { isServer }) => {
    const webpack = require("webpack");

    config.plugins = config.plugins || [];
    config.plugins.push(
      new webpack.IgnorePlugin({
        resourceRegExp: /^canvas$/,
      }),
    );

    if (!isServer) {
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        canvas: false,
      };
      config.resolve.fallback = {
        ...(config.resolve.fallback || {}),
        canvas: false,
      };
    }
    return config;
  },
  async redirects() {
    return [
      { source: '/admin/dashboard', destination: '/dashboard', permanent: false },
      { source: '/coordinador/dashboard', destination: '/dashboard', permanent: false },
      { source: '/estudiante/dashboard', destination: '/dashboard', permanent: false },
      { source: '/tutor/dashboard', destination: '/tutor-academico/dashboard', permanent: false },
      { source: '/tutor-empresarial/dashboard', destination: '/empresa/dashboard', permanent: false },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination: `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
