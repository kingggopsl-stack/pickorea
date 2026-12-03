"use client";

import { useState, useTransition } from "react";
import { toggleLike } from "@/app/actions/reaction";
import { track } from "@/lib/analytics";
import { fmt } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";

export function LikeButton({ answerId, liked: initLiked, count: initCount }: { answerId: string; liked: boolean; count: number }) {
  const [liked, setLiked] = useState(initLiked);
  const [count, setCount] = useState(initCount);
  const [, start] = useTransition();

  function onClick() {
    const next = !liked;
    setLiked(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));
    start(async () => {
      const res = await toggleLike(answerId);
      if (res.ok) {
        setLiked(res.liked);
        setCount(res.likeCount);
        if (res.liked) track("like", { answer_id: answerId });
      } else {
        setLiked(!next);
        setCount((c) => Math.max(0, c + (next ? -1 : 1)));
      }
    });
  }

  return (
    <button
      type="button"
      className={`pk-like ${liked ? "is-on" : ""} min-h-11 cursor-pointer`}
      aria-pressed={liked}
      aria-label="공감"
      onClick={onClick}
    >
      <Icon name="heart" size={16} />
      <span className="pk-num">{fmt(count)}</span>
    </button>
  );
}
