import { CATEGORIES, CATEGORY_IDS } from "@/lib/categories";
import { DAY_MS, QTYPES, kstToIso, normalizeKst } from "./question";

/** 질문 CSV (docs/v3-status.md). 화면 미리보기와 서버가 같은 검사를 쓰고, DB 함수가 한 번 더 확인한다 */
export const CSV_COLUMNS = ["title", "category", "topics", "qtype", "period_days", "opens_at", "placeholder_hint", "editor_picks", "korea_pick_candidate"] as const;
const OPTIONAL = ["closes_at", "is_sponsored"] as const;
const REQUIRED = ["title", "category", "opens_at"] as const;
export const MAX_ROWS = 300;

export type CsvValues = Partial<Record<(typeof CSV_COLUMNS)[number] | (typeof OPTIONAL)[number], string>>;
export type CsvRow = { values: CsvValues; errors: string[]; notes: string[] };

/** 엑셀 한글판은 CSV 를 CP949 로 저장하기도 한다 */
export function decodeCsv(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("euc-kr").decode(buf);
  }
}

/** 따옴표("a, b", "그는 ""네"" 라고")와 칸 안 줄바꿈을 지킨다. 빈 줄은 뺀다 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') cell += s[++i];
      else quoted = false;
    } else if (c === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") endRow();
    else if (c !== "\r") cell += c;
  }
  endRow();
  return rows;
}

const list = (v = "") => v.split("|").map((x) => x.trim()).filter(Boolean);
const BOOL = /^(true|false)?$/i;

/** 한 행 검사. 시각은 "2026-12-22 09:00" 모양으로 맞춰 돌려준다 */
export function checkRow(raw: CsvValues, topics: string[], now = Date.now()): CsvRow {
  const values: CsvValues = {};
  for (const k of [...CSV_COLUMNS, ...OPTIONAL]) if (typeof raw[k] === "string") values[k] = raw[k].trim();
  const errors: string[] = [];
  const title = values.title ?? "";
  if (title.length < 2 || title.length > 40) errors.push("질문은 2~40자로 적어주세요");
  if (!(CATEGORY_IDS as readonly string[]).includes(values.category ?? "")) {
    errors.push(`카테고리는 ${CATEGORY_IDS.map((id) => `${id}(${CATEGORIES[id].name})`).join(", ")} 중 하나예요`);
  }
  if (values.qtype && !Object.hasOwn(QTYPES, values.qtype)) errors.push(`qtype 은 ${Object.keys(QTYPES).join(", ")} 중 하나예요`);

  const t = list(values.topics);
  if (t.length > 3) errors.push("주제는 3개까지예요");
  const unknown = t.filter((x) => !topics.includes(x));
  if (unknown.length) errors.push(`없는 주제: ${unknown.join(", ")}`);

  const opens = normalizeKst(values.opens_at ?? "");
  if (opens) values.opens_at = opens;
  else errors.push("opens_at 은 2026-12-22 09:00 모양으로 적어주세요");
  let end: number | null = null;
  if (values.closes_at) {
    const closes = normalizeKst(values.closes_at);
    if (closes) {
      values.closes_at = closes;
      end = Date.parse(kstToIso(closes));
      if (opens && end <= Date.parse(kstToIso(opens))) errors.push("마감은 시작보다 뒤여야 해요");
    } else errors.push("closes_at 은 2026-12-29 09:00 모양으로 적어주세요");
  } else if (/^\d{1,3}$/.test(values.period_days ?? "") && Number(values.period_days) > 0) {
    if (opens) end = Date.parse(kstToIso(opens)) + Number(values.period_days) * DAY_MS;
  } else errors.push("period_days(공개 일수)를 숫자로 적어주세요");

  if ((values.placeholder_hint ?? "").length > 40) errors.push("입력칸 힌트는 40자까지예요");
  const picks = list(values.editor_picks);
  if (picks.length > 5) errors.push("에디터 픽은 5개까지예요");
  if (picks.some((x) => x.length > 40)) errors.push("에디터 픽 항목은 40자까지예요");
  for (const k of ["korea_pick_candidate", "is_sponsored"] as const) if (!BOOL.test(values[k] ?? "")) errors.push(`${k} 은 true 또는 false 예요`);

  const notes: string[] = [];
  if (!errors.length && opens) {
    if (end !== null && end <= now) notes.push("이미 마감된 날짜예요");
    else if (Date.parse(kstToIso(opens)) <= now) notes.push("등록하면 바로 공개돼요");
  }
  return { values, errors, notes };
}

export function readQuestionCsv(text: string, topics: string[], now = Date.now()): { rows: CsvRow[]; error?: string } {
  const [head, ...body] = parseCsv(text);
  const cols = (head ?? []).map((c) => c.trim().toLowerCase());
  const missing = REQUIRED.filter((c) => !cols.includes(c));
  if (missing.length) return { rows: [], error: `첫 줄에 ${missing.join(", ")} 열이 없어요. 양식 파일의 첫 줄을 그대로 써 주세요` };
  if (!body.length) return { rows: [], error: "질문이 한 줄도 없어요" };
  if (body.length > MAX_ROWS) return { rows: [], error: `한 번에 ${MAX_ROWS}개까지 올릴 수 있어요` };
  const rows = body.map((cells) => {
    const row = checkRow(Object.fromEntries(cols.map((c, i) => [c, cells[i] ?? ""])) as CsvValues, topics, now);
    if (cells.length > cols.length && cells.slice(cols.length).some((c) => c.trim())) row.errors.push("칸이 첫 줄보다 많아요. 쉼표가 든 글은 큰따옴표로 감싸 주세요");
    return row;
  });
  return { rows };
}

export const CSV_TEMPLATE = `\uFEFF${CSV_COLUMNS.join(",")}\r\n겨울에 가장 가고 싶은 국내 여행지는?,hobby,여행|겨울,season,5,2026-12-22 09:00,예: 강릉,강릉|제주|전주,true\r\n`;
