/** PrintReveal: 위쪽 슬롯에서 티켓이 아래로 인쇄되듯 내려온다 (0.95s). 동작 줄이기면 바로 보인다 (CSS) */
export function PrintReveal({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="c-slot" aria-hidden="true" />
      <div className="c-print-wrap">
        <div className="c-print">{children}</div>
      </div>
    </div>
  );
}
