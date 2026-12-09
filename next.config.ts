import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OG·카드 이미지 생성 시 public/fonts 의 TTF를 함께 배포
  outputFileTracingIncludes: {
    "/q/[id]/opengraph-image": ["./public/fonts/**"],
    "/a/[id]/opengraph-image": ["./public/fonts/**"],
    "/a/[id]/card": ["./public/fonts/**"],
    "/about/opengraph-image": ["./public/fonts/**"],
  },
};

export default nextConfig;
