"use client";

import { useCallback, useEffect, useState } from "react";
import { rememberSubnav, type SubnavTab } from "@/lib/subnav";

/**
 * 소메뉴 칩·정렬 상태. 처음 값은 서버가 주소 query 로 읽어 준 값.
 * 바꾸면 화면 이동 없이 주소만 history.replaceState 로 맞추고(Next 가 usePathname·useSearchParams 를 맞춰 줌),
 * 하단 메뉴로 돌아왔을 때 쓰게 세션에 기억한다.
 */
export function useSubnavState<S>(tab: SubnavTab, initial: S, toHref: (s: S) => string): [S, (next: S) => void] {
  const [state, setState] = useState(initial);
  useEffect(() => {
    rememberSubnav(tab, toHref(initial));
    // 처음 한 번만 (지금 주소를 기억)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = useCallback(
    (next: S) => {
      setState(next);
      const href = toHref(next);
      window.history.replaceState(window.history.state, "", href);
      rememberSubnav(tab, href);
    },
    [tab, toHref],
  );
  return [state, set];
}
