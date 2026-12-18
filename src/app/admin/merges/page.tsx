import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminMerges, adminMergesDone, type MergeRow } from "@/lib/data/admin";
import { kstLabel } from "@/lib/admin/question";
import { fmt } from "@/lib/format";
import { CARD, PageHead, Tabs } from "@/components/admin/ui";
import { MergeButtons, ReopenMerge } from "@/components/admin/ModerationButtons";
import { NeedSql } from "@/components/admin/NeedSql";
import { Chip } from "@/components/ui/Chip";

export const metadata: Metadata = { title: "답변 항목 정리" };

const VIEWS = { pending: "검토할 것", done: "처리한 것" } as const;
type View = keyof typeof VIEWS;

const MERGE = ["오타·맞춤법: 김치찌게 → 김치찌개", "흔한 다른 표기: 자장면 / 짜장면", "영문·한글: 뉴진스 / NewJeans", "곡 제목·가수 순서: 너의 의미 (산울림) / 너의 의미 - 산울림", "행정구역 접미사: 경주 / 경주시"];
const KEEP = ["숫자·시즌·버전이 다름: 무빙 시즌1 / 시즌2", "큰 범위·작은 범위: 제주 / 제주 우도, 라면 / 신라면", "한 글자로 뜻이 다름: 치즈볼 / 치즈롤", "같은 제목의 다른 작품·가수", "종류 구분에 뜻이 있음: 아메리카노 / 아이스아메리카노"];

/** 판단 기준 (docs/merge-guide.md 요약) */
function Guide() {
  return (
    <details className={`${CARD} p-4`}>
      <summary className="flex min-h-11 cursor-pointer items-center text-label">판단 기준 보기</summary>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        {[
          ["합친다: 같은 것을 표기만 다르게 적음", MERGE],
          ["따로 둔다: 비슷해 보여도 다른 것", KEEP],
        ].map(([t, l]) => (
          <div key={t as string}>
            <p className="text-label">{t}</p>
            <ul className="mt-1 list-disc pl-5 text-body">
              {(l as string[]).map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

function Side({ name, mentions, spellings, keep }: { name: string; mentions: number; spellings: string[]; keep: boolean }) {
  const others = spellings.filter((x) => x !== name);
  return (
    <div className={`min-w-0 flex-1 rounded-md p-3 ${keep ? "bg-card-sunken" : "border border-line"}`}>
      <p className="text-caption text-ink-muted">{keep ? "남는 쪽" : "합쳐지는 쪽"}</p>
      <p className="text-body-lg !font-bold break-words">{name}</p>
      <p className="pk-num text-caption text-ink-muted">
        언급 {fmt(mentions)}
        {others.length > 0 && ` · 다른 표기 ${others.join(", ")}`}
      </p>
    </div>
  );
}

function Pair({ m }: { m: MergeRow }) {
  const a = { name: m.a_name, mentions: m.a_mentions, spellings: m.a_spellings };
  const b = { name: m.b_name, mentions: m.b_mentions, spellings: m.b_spellings };
  const [keep, drop] = m.keep_a ? [a, b] : [b, a];
  return (
    <li className={`${CARD} flex flex-col gap-3 p-4`}>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/q/${m.question_id}/result`} className="flex min-h-11 flex-1 items-center text-caption text-ink-muted underline-offset-4 hover:underline">
          {m.question_title}
        </Link>
        <Chip variant="quiet">비슷함 {Math.round(m.similarity * 100)}%</Chip>
        {m.question_closed && <Chip variant="quiet">마감 · 합치면 결과 순위가 바뀌어요</Chip>}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Side {...keep} keep />
        <Side {...drop} keep={false} />
      </div>
      <div className="flex justify-end">
        <MergeButtons id={m.id} keep={keep.name} drop={drop.name} />
      </div>
    </li>
  );
}

export default async function Merges({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requireAdmin();
  const { s } = await searchParams;
  const view: View = s === "done" ? "done" : "pending";
  const tabs = (
    <>
      <Guide />
      <Tabs items={(Object.keys(VIEWS) as View[]).map((v) => ({ href: `/admin/merges?s=${v}`, label: VIEWS[v], on: v === view }))} />
    </>
  );
  const head = (
    <PageHead title="답변 항목 정리" sub="같은 것을 다르게 적은 답을 합쳐 순위를 맞춰요. 언급이 많은 쪽이 남고, 답 카드에는 쓴 사람의 원문이 그대로 보여요. 애매하면 그대로 두세요" />
  );
  if (view === "done") {
    const done = await adminMergesDone();
    return (
      <>
        {head}
        {tabs}
        {!done.length && <p className={`${CARD} p-6 text-body text-ink-muted`}>아직 처리한 후보가 없어요</p>}
        <ul className="flex flex-col gap-2">
          {done.map((d) => (
            <li key={d.id} className={`${CARD} flex flex-col gap-2 p-4 sm:flex-row sm:items-center`}>
              <div className="min-w-0 flex-1">
                <p className="text-caption text-ink-muted">{d.question}</p>
                <p className="text-body-lg break-words">
                  {d.a} · {d.b}
                </p>
                <p className="pk-num text-caption text-ink-muted">
                  {d.status === "merged" ? "합침 (되돌릴 수 없어요)" : "따로 둠"}
                  {d.decided_at && ` · ${kstLabel(d.decided_at)}`}
                </p>
              </div>
              {d.status === "kept" && <ReopenMerge id={d.id} />}
            </li>
          ))}
        </ul>
      </>
    );
  }
  const list = await adminMerges();
  return (
    <>
      {head}
      {tabs}
      {list === null && <NeedSql />}
      {list?.length === 0 && <p className={`${CARD} p-6 text-body text-ink-muted`}>검토할 후보가 없어요. 비슷한 답이 새로 들어오면 여기에 쌓여요</p>}
      <ul className="flex flex-col gap-2">{list?.map((m) => <Pair key={m.id} m={m} />)}</ul>
    </>
  );
}
