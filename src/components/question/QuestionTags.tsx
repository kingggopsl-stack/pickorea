import type { Question } from "@/lib/data/types";
import { CategoryChip, Chip } from "@/components/ui/Chip";

/** Q-02·Q-05 카테고리 · 시리즈 · 주제 태그. 카드에서는 max=2 (칩은 카드당 최대 2개) */
export function QuestionTags({ question, max = 3, onSoft = false }: { question: Question; max?: number; onSoft?: boolean }) {
  const tags: React.ReactNode[] = [<CategoryChip key="c" category={question.category} onSoft={onSoft} />];
  if (question.is_sponsored) tags.push(<Chip key="sp" variant="sponsor">협찬</Chip>);
  if (question.series) tags.push(<Chip key="s" variant={onSoft ? "on-soft" : "default"}>{question.series.name}</Chip>);
  if (question.topic) tags.push(<Chip key="t" variant="quiet">{question.topic.name}</Chip>);
  return <div className="relative z-[1] flex flex-wrap gap-1.5">{tags.slice(0, max)}</div>;
}
