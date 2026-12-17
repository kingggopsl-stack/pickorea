"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { importQuestions, type AdminResult } from "@/app/actions/admin";
import { CSV_TEMPLATE, decodeCsv, readQuestionCsv, type CsvRow } from "@/lib/admin/csv";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { CARD, Result } from "./ui";

const HEAD = ["번호", "질문", "카테고리", "주제", "시작", "기간", "에디터 픽"];

/** CSV 를 브라우저에서 읽어 먼저 보여 주고, [등록하기]를 눌러야 저장한다 */
export function CsvImport({ topics }: { topics: string[] }) {
  const [file, setFile] = useState<{ name: string; rows: CsvRow[]; error?: string } | null>(null);
  const [state, setState] = useState<AdminResult>({});
  const [pending, start] = useTransition();
  const rows = file?.rows ?? [];
  const bad = rows.filter((r) => r.errors.length).length;

  const read = async (f: File | undefined) => {
    if (!f) return;
    setState({});
    if (f.size > 500_000) return setFile({ name: f.name, rows: [], error: "파일이 너무 커요 (500KB까지)" });
    try {
      setFile({ name: f.name, ...readQuestionCsv(decodeCsv(await f.arrayBuffer()), topics) });
    } catch {
      setFile({ name: f.name, rows: [], error: "파일을 읽지 못했어요" });
    }
  };
  const save = () =>
    start(async () => {
      try {
        setState(await importQuestions(rows.map((r) => r.values)));
      } catch {
        setState({ error: "잠시 후 다시 시도해 주세요. 이미 등록된 질문은 다시 올려도 늘지 않아요" });
      }
    });

  return (
    <>
      <section className={`${CARD} flex flex-col gap-3 p-5`}>
        <div className="flex flex-wrap items-center gap-3">
          <label className="pk-btn pk-btn-outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
            CSV 파일 고르기
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={pending}
              onChange={(e) => {
                void read(e.target.files?.[0]);
                e.target.value = ""; // 같은 파일을 고쳐서 다시 고를 수 있게
              }}
            />
          </label>
          <a className="pk-btn pk-btn-ghost !h-12" download="pickorea-questions.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(CSV_TEMPLATE)}`}>
            양식 받기
          </a>
          {file && <span className="text-body text-ink-muted">{file.name}</span>}
        </div>
        <p className="text-caption text-ink-muted">여러 값은 | 로 나눠요 (여행|겨울). 시각은 한국 시간이에요. 쓸 수 있는 주제: {topics.join(", ")}</p>
        {file?.error && <p className="text-body text-pick-text">{file.error}</p>}
      </section>

      {rows.length > 0 && (
        <>
          <section className={`${CARD} flex flex-wrap items-center gap-3 p-4`}>
            <p className="flex-1 text-body">
              질문 {rows.length}개{bad > 0 && <span className="text-pick-text"> · 고칠 질문 {bad}개. 파일을 고쳐서 다시 골라 주세요</span>}
            </p>
            {!pending && <Result state={state} />}
            {state.ok ? (
              <Link href="/admin/questions?s=scheduled" className="pk-btn pk-btn-primary">
                예약 목록 보기
              </Link>
            ) : (
              <button type="button" className="pk-btn pk-btn-primary" disabled={pending || bad > 0} onClick={save}>
                {pending ? "등록하는 중" : `${rows.length}개 등록하기`}
              </button>
            )}
          </section>
          <div className={`${CARD} overflow-x-auto`}>
            <table className="w-full min-w-[860px] text-left text-body">
              <thead className="text-caption text-ink-muted">
                <tr className="border-b border-line">
                  {HEAD.map((h) => (
                    <th key={h} scope="col" className="px-3 py-3 !font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ values: v, errors, notes }, i) => (
                  <tr key={i} className={`border-b border-line align-top last:border-b-0 ${errors.length ? "bg-pick-soft" : ""}`}>
                    <td className="pk-num px-3 py-3 text-ink-muted">{i + 1}</td>
                    <td className="px-3 py-3">
                      {v.title}
                      {errors.map((e) => (
                        <p key={e} className="text-caption text-pick-text">
                          {e}
                        </p>
                      ))}
                      {notes.map((n) => (
                        <p key={n} className="text-caption text-ink-muted">
                          {n}
                        </p>
                      ))}
                    </td>
                    <td className="px-3 py-3">{CATEGORIES[v.category as CategoryId]?.name ?? v.category}</td>
                    <td className="px-3 py-3">{v.topics?.replaceAll("|", ", ")}</td>
                    <td className="pk-num px-3 py-3 whitespace-nowrap">{v.opens_at}</td>
                    <td className="pk-num px-3 py-3 whitespace-nowrap">{v.closes_at ? `~ ${v.closes_at}` : `${v.period_days ?? ""}일`}</td>
                    <td className="px-3 py-3">{v.editor_picks?.replaceAll("|", ", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
