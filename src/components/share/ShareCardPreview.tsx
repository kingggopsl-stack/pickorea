import { catClass } from "@/lib/categories";
import type { Question } from "@/lib/data/types";
import { CategoryShape } from "@/components/ui/CategoryShape";
import { Wordmark } from "@/components/ui/Wordmark";

/** 리스트 카드 미리보기 (288×360, 4:5). 실제 저장 이미지는 /a/[id]/card 가 1080×1350 으로 만든다 */
export function ShareCardPreview({ question, items, nickname }: { question: Question; items: string[]; nickname: string }) {
  return (
    <div className={`pk-share ${catClass(question.category)}`}>
      <h2 className="pk-share-q">{question.title}</h2>
      <ol>
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ol>
      <CategoryShape category={question.category} className="pk-shape" />
      <div className="pk-share-foot">
        <span>@{nickname}</span>
        <Wordmark size={18} />
      </div>
    </div>
  );
}
