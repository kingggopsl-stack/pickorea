import Link from "@/components/ui/Link";
import { copy } from "@/lib/copy";
import { Icon } from "@/components/ui/Icon";
import { Picky } from "@/components/about/Characters";

/** v2.4 홈 맨 아래 소개 띠: 점선, 배경 없음, 닫기 없음. 스크롤 끝에서만 보인다 */
export function AboutEntry() {
  return (
    <Link
      href="/about?from=home_footer"
      data-testid="about-entry"
      className="mx-4 flex items-center gap-3 rounded-[16px] border border-dashed border-[var(--line-dashed)] px-4 py-2.5"
    >
      <Picky size={32} label={null} className="flex-none" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[12px] leading-4 text-ink-muted">{copy.aboutEntry.kicker}</span>
        <b className="text-[14px] leading-5 font-bold">{copy.aboutEntry.title}</b>
      </span>
      <Icon name="back" size={20} className="flex-none rotate-180 text-ink-muted" />
    </Link>
  );
}
