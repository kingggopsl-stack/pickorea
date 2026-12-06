"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setNickname } from "@/app/actions/profile";
import { track } from "@/lib/analytics";

/** A-02 이름 바꾸기 (A·C 공통) */
export function useNickname(initial: string) {
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setError(null);
    start(async () => {
      const res = await setNickname(draft);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setName(res.nickname);
      setEditing(false);
      track("nickname_set", {});
      router.refresh();
    });
  }

  return { name, draft, setDraft, editing, setEditing: (v: boolean) => (setDraft(name), setError(null), setEditing(v)), error, pending, save };
}
