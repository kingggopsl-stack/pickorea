import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 개발 서버를 같은 와이파이의 휴대폰·태블릿에서 열 때 (개발 서버에서만 쓰임)
  allowedDevOrigins: ["192.168.*.*"],
  // OG·카드 이미지 생성 시 public/fonts 의 TTF를 함께 배포
  outputFileTracingIncludes: {
    "/q/[id]/opengraph-image": ["./public/fonts/**"],
    "/a/[id]/opengraph-image": ["./public/fonts/**"],
    "/a/[id]/card": ["./public/fonts/**"],
    "/about/opengraph-image": ["./public/fonts/**"],
  },
};

export default nextConfig;
