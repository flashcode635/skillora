import type { NextConfig } from 'next';
const config: NextConfig = {
  allowedDevOrigins: ["*.vercel.run"], 
  poweredByHeader: false,
  devIndicators: false,
};
export default config;
