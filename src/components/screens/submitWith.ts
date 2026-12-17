import { startTransition } from "react";

/** 폼 값을 Server Action 으로 보내되, 끝난 뒤에도 입력한 값을 남긴다 (<form action> 은 칸을 비운다) */
export function submitWith(action: (data: FormData) => void, form: HTMLFormElement) {
  const data = new FormData(form);
  startTransition(() => action(data));
}
