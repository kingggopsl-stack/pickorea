import { answerCount, getMyAnswer, getQuestion, getTop } from "@/lib/data/queries";
import { readDeviceId } from "@/lib/device";
import { catClass } from "@/lib/categories";
import { TOP_MIN_ANSWERS, josa } from "@/lib/format";
import { RankCollecting, RankList } from "@/components/rank/RankList";
import { TrackView } from "@/components/ui/TrackView";

type Props = { params: Promise<{ id: string }> };

/** S2 TOP 탭: 언급 TOP 20 */
export default async function TopPage({ params }: Props) {
  const id = Number((await params).id);
  const question = (await getQuestion(id))!;
  const deviceId = await readDeviceId();
  const [count, rows, myAnswer] = await Promise.all([answerCount(id), getTop(id, 20), getMyAnswer(id, deviceId)]);
  const myItemIds = new Set((myAnswer?.items ?? []).map((i) => i.item_id!).filter(Boolean));
  const noun = question.item_noun === "항목" ? "항목" : question.item_noun;

  return (
    <div className={`${catClass(question.category)} flex flex-col gap-3 px-4 pt-4`}>
      <TrackView event="top_tab_view" params={{ question_id: id }} />
      {count < TOP_MIN_ANSWERS ? (
        <RankCollecting count={count} min={TOP_MIN_ANSWERS} />
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-line bg-card p-5 text-body text-ink-muted">아직 두 번 이상 언급된 {noun}{josa(noun, "이", "가")} 없어요.</p>
      ) : (
        <>
          <p className="text-caption text-ink-muted">많이 언급된 {noun} · 언급 2회 이상만 표시</p>
          <RankList rows={rows} total={count} myItemIds={myItemIds} />
        </>
      )}
    </div>
  );
}
