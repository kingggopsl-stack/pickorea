/** 화면 아래 고정 버튼 영역 (좌우 16px, 아래 16px + 안전 영역). 본문에는 pb-32 로 자리를 비워 둔다 */
export function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20">
      <div className="mx-auto flex max-w-[480px] gap-2 border-t border-line bg-paper px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  );
}
