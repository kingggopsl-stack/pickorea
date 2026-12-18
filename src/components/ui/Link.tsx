"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * 사용자 화면의 링크. 화면에 보이는 것만으로는 미리 읽지 않고, 손가락이나 마우스가 닿으면 그때 읽는다.
 * (next/link 기본값은 보이는 링크마다 서버에 2번씩 요청해서 홈 한 번에 16번이 나갔다)
 */
export default function Link({ onPointerEnter, ...props }: ComponentProps<typeof NextLink>) {
  const [touched, setTouched] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={touched ? null : false}
      onPointerEnter={(e) => {
        setTouched(true);
        onPointerEnter?.(e);
      }}
    />
  );
}
