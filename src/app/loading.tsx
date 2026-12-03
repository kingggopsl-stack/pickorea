/** 카드 모양 스켈레톤 */
export default function Loading() {
  return (
    <div className="mx-auto flex max-w-[480px] flex-col gap-3 px-4 pt-16" aria-busy="true" aria-label="불러오는 중">
      <div className="h-80 animate-pulse rounded-lg bg-card-sunken" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-48 animate-pulse rounded-lg bg-card-sunken" />
        <div className="h-48 animate-pulse rounded-lg bg-card-sunken" />
      </div>
    </div>
  );
}
