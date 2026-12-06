import { CATEGORIES } from "@/lib/categories";
import type { Question } from "@/lib/data/types";

/** 카테고리 · 시리즈 · 주제 태그 (C안 모양) */
export function QuestionTagsC({ question, max = 3 }: { question: Question; max?: number }) {
  const tags = [CATEGORIES[question.category].name];
  if (question.is_sponsored) tags.push("협찬");
  if (question.series) tags.push(question.series.name);
  if (question.topic) tags.push(question.topic.name);
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, max).map((t) => (
        <span key={t} className="c-tag c-tag-light">
          {t}
        </span>
      ))}
    </div>
  );
}

export function ToastC({ children }: { children: React.ReactNode }) {
  return (
    <div className="c-toast" role="status">
      <span>{children}</span>
    </div>
  );
}
