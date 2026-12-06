/** 탭 전환 중: 질문 머리와 탭은 그대로 두고 아래만 스켈레톤 */
export default function Loading() {
  return (
    <div className="flex flex-col gap-3 px-4 pt-4" aria-busy="true" aria-label="불러오는 중">
      <div className="h-36 animate-pulse rounded-lg bg-card-sunken" />
      <div className="h-36 animate-pulse rounded-lg bg-card-sunken" />
      <div className="h-36 animate-pulse rounded-lg bg-card-sunken" />
    </div>
  );
}
