import { CATEGORIES, CATEGORY_IDS, type CategoryId } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { TrackLink } from "@/components/ui/TrackLink";
import { Friend, Picky } from "@/components/about/Characters";
import { AboutTop } from "./AboutTop";

const A = copy.about;

/** 카테고리별 소개 페이지 색 (pickorea.css .pk-about 변수) */
const tone = (c: CategoryId) => ({ bg: `var(--about-${c}-bg)`, text: `var(--about-${c}-text)`, friend: `var(--friend-${c})` });

function Bubble({ children, bg, ink = false }: { children: React.ReactNode; bg?: string; ink?: boolean }) {
  return (
    <span className="pk-about-bubble" style={{ ...(bg ? { "--bubble": bg } : {}), ...(ink ? { "--bubble-text": "var(--ink)" } : {}) } as React.CSSProperties}>
      {children}
    </span>
  );
}

function SectionHead({ kicker, title, body, en }: { kicker: string; title: readonly string[]; body: string; en?: string }) {
  return (
    <div className="mx-auto flex max-w-[860px] flex-col items-center px-5 text-center">
      <p className="pk-about-kicker">{kicker}</p>
      <h2 className="pk-about-h2 mt-2">
        {title.map((t, i) => (
          <span key={t} className="block">
            {t}
            {i < title.length - 1 && " "}
          </span>
        ))}
      </h2>
      <div className="mt-5 grid gap-4 text-left sm:grid-cols-2 sm:gap-10">
        <p className="text-[15px] leading-[26px] text-ink-muted sm:text-[16px] sm:leading-7">{body}</p>
        {en && <p className="hidden text-[14px] leading-6 text-ink-muted sm:block">{en}</p>}
      </div>
    </div>
  );
}

function Notes({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <ul className="flex flex-col gap-5">
      {items.map(([t, d]) => (
        <li key={t} className="flex max-w-[200px] flex-col items-start gap-2">
          <span className="pk-about-note">{t}</span>
          <span className="text-[13px] leading-5 text-ink-muted">{d}</span>
        </li>
      ))}
    </ul>
  );
}

function PhoneNav() {
  return (
    <div className="pk-about-phone-nav">
      {Object.values(copy.gnb.tabs).map((t, i) => (
        <span key={t} className={i === 0 ? "font-extrabold text-ink" : ""}>
          {t}
        </span>
      ))}
    </div>
  );
}

/** 예시 화면: 홈 */
function PhoneHome() {
  return (
    <div className="pk-about-phone" aria-hidden="true">
      <b className="text-[13px] font-extrabold">
        Pickorea<span className="text-pick">.</span>
      </b>
      <div className="pk-cat-food mt-2 rounded-[14px] bg-cat-soft p-2.5">
        <div className="flex items-start justify-between">
          <span className="rounded-pill bg-card px-1.5 py-0.5 text-[7px] font-bold">{copy.home.today}</span>
          <b className="pk-num text-[20px] leading-5 font-extrabold">128</b>
        </div>
        <b className="mt-2 block text-[11px] font-extrabold">비 오는 날 생각나는 음식은?</b>
        <span className="text-[8px] text-ink-muted">파전 · 칼국수 · 짬뽕</span>
        <span className="mt-2 block rounded-pill bg-ink py-1.5 text-center text-[8px] font-bold text-on-ink">{copy.home.answerOne}</span>
      </div>
      <div className="mt-2 rounded-[14px] border border-line bg-card p-2.5">
        <b className="text-[9px] font-extrabold">{copy.home.popular}</b>
        {["나의 인생 플레이리스트 3곡은?", "주말에 꼭 하는 나만의 루틴은?", "다시 사도 또 살 물건은?", "여행 가면 꼭 사 오는 기념품은?"].map((q, i) => (
          <p key={q} className="mt-1.5 text-[8px]">
            <b className="mr-1.5">{i + 1}</b>
            {q}
          </p>
        ))}
      </div>
      <PhoneNav />
    </div>
  );
}

/** 예시 화면: 취향 티켓 */
function PhoneTicket() {
  return (
    <div className="pk-about-phone" aria-hidden="true">
      <b className="text-[9px] font-bold">등록됐어요</b>
      <div className="mt-2 overflow-hidden rounded-[14px] border border-line bg-card">
        <div className="pk-cat-food bg-cat-soft p-2.5">
          <b className="text-[8px] font-bold">비 오는 날 생각나는 음식은?</b>
          <p className="mt-1 flex items-baseline gap-1">
            <b className="pk-num text-[32px] leading-8 font-extrabold">84</b>
            <span className="text-[7px] font-bold">명이 나와 겹쳤어요</span>
          </p>
        </div>
        <div className="border-t-2 border-dashed border-line p-2.5 text-[8px]">
          <p className="flex justify-between font-bold">
            <span>파전</span>
            <span>1위 · 312명</span>
          </p>
          <p className="mt-2 flex justify-between font-bold">
            <span>칼국수</span>
            <span>3위 · 198명</span>
          </p>
          <p className="mt-2 flex justify-between rounded-[6px] bg-pick-soft px-1.5 py-1 font-bold">
            <span>
              김치부침개 <span className="text-[6px] text-pick-text">처음</span>
            </span>
            <span>나만 적음</span>
          </p>
          <p className="mt-2 text-[6px] text-ink-muted">픽커 비오는밤 · 12.09 · Pickorea</p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5 text-[7px] font-bold">
        <span className="rounded-pill bg-ink py-2 text-center text-on-ink">{copy.share.saveTicket}</span>
        <span className="rounded-pill border border-line bg-card py-2 text-center">다른 질문 보기</span>
      </div>
      <PhoneNav />
    </div>
  );
}

/** 예시 화면: 답 작성 + 자동완성 */
function PhoneWrite() {
  return (
    <div className="pk-about-phone" aria-hidden="true">
      <span className="text-[7px] text-ink-muted">{CATEGORIES.food.name}</span>
      <b className="mt-1 text-[11px] leading-4 font-extrabold">
        비 오는 날
        <br />
        생각나는 음식은?
      </b>
      {["파전", "칼국수"].map((t, i) => (
        <span key={t} className="mt-1.5 rounded-[8px] border border-line bg-card px-2 py-2 text-[8px] font-bold">
          {i + 1}&nbsp;&nbsp;{t}
        </span>
      ))}
      <span className="mt-1.5 rounded-[8px] border-2 border-ink bg-card px-2 py-[7px] text-[8px] font-bold">
        3&nbsp;&nbsp;김치부<span className="text-pick">|</span>
      </span>
      <span className="mt-1 overflow-hidden rounded-[8px] bg-card text-[7px] shadow-menu">
        <span className="block bg-card-sunken px-2 py-1.5">김치부침개 · 86명</span>
        <span className="block px-2 py-1.5">김치부대찌개 · 12명</span>
      </span>
      <span className="mt-1.5 rounded-[8px] border border-dashed border-line px-2 py-2 text-[8px] text-ink-muted">4&nbsp;&nbsp;(선택)</span>
      <span className="mt-auto mb-3 rounded-pill bg-ink py-2 text-center text-[8px] font-bold text-on-ink">리스트 등록하기</span>
    </div>
  );
}

/** 예시 화면: 둘러보기 */
function PhoneBrowse() {
  return (
    <div className="pk-about-phone" aria-hidden="true">
      <b className="text-[10px] font-extrabold">{copy.gnb.tabs.browse}</b>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {["전체", "추억", "먹고 마시는", "공감", "소비"].map((t) => (
          <span key={t} className="rounded-pill border border-line bg-card px-1.5 py-0.5 text-[6px] font-bold">
            {t}
          </span>
        ))}
        <span className="rounded-pill bg-ink px-1.5 py-0.5 text-[6px] font-bold text-on-ink">{CATEGORIES.hobby.name}</span>
      </div>
      {(
        [
          ["주말에 꼭 하는 나만의 루틴은?", 214],
          ["요즘 빠진 취미 하나만 꼽는다면?", 156],
          ["여행 가면 꼭 사 오는 기념품은?", 92],
          ["혼자 있을 때 꼭 켜 두는 것은?", 71],
        ] as const
      ).map(([q, n]) => (
        <span key={q} className="pk-cat-hobby mt-1.5 flex items-center justify-between gap-2 rounded-[8px] bg-cat-soft px-2 py-2">
          <b className="text-[7px] leading-[10px] font-bold">{q}</b>
          <b className="pk-num text-[13px] font-extrabold">{n}</b>
        </span>
      ))}
      <PhoneNav />
    </div>
  );
}

function Cta() {
  return (
    <TrackLink href="/" event="about_cta_click" className="pk-btn pk-btn-primary !h-14 !px-8 !text-[17px] !font-bold">
      {A.cta}
    </TrackLink>
  );
}

/** v2.4 서비스 소개 (A-01·A-02): 히어로 → 이야기 → 띠 → 01·02·03 → 캐릭터 → 마무리. 하단 메뉴 없음, 위 왼쪽 뒤로 */
export function About() {
  return (
    <div className="pk-about min-h-dvh overflow-x-hidden">
      <AboutTop />

      {/* 1. 히어로 */}
      <section style={{ background: "var(--about-hero)" }} className="px-5 pt-16 pb-14 text-center">
        <p className="text-[56px] leading-[60px] font-extrabold tracking-[-0.05em] text-pick sm:text-[88px] sm:leading-[92px]" aria-hidden="true">
          pickorea
        </p>
        <h1 className="mt-3 text-[24px] leading-8 font-extrabold tracking-[-0.02em] sm:text-[30px]">{A.hero.title}</h1>
        <p className="mt-2 text-[15px] leading-6 text-ink-muted">{A.hero.sub}</p>
        <div className="relative mx-auto mt-10 flex max-w-[640px] items-end justify-center">
          <div className="absolute bottom-2 left-0 z-10 hidden flex-col items-center gap-3 sm:flex">
            <Bubble>{A.hero.pickyBubble}</Bubble>
            <Picky size={120} face="joy" wave label={null} />
          </div>
          <div className="relative z-0 flex origin-bottom items-end max-[380px]:scale-[.88]">
            <div className="-mr-6 translate-y-6 scale-90 sm:scale-100">
              <PhoneHome />
            </div>
            <div className="relative">
              <PhoneTicket />
            </div>
          </div>
          <div className="absolute top-10 right-0 z-10 hidden flex-col items-center gap-3 sm:flex">
            <Bubble bg="var(--friend-shop)" ink>
              {A.hero.friendBubble}
            </Bubble>
            <Friend category="food" size={90} face="joy" />
          </div>
        </div>
        <div className="mt-6 flex items-end justify-center gap-3 sm:hidden" aria-hidden="true">
          <Picky size={72} face="joy" wave label={null} />
          <Friend category="food" size={56} face="joy" />
          <Friend category="daily" size={48} />
        </div>
        <div className="mt-10 flex flex-col items-center gap-3">
          <Cta />
          <p className="text-caption text-ink-muted">{A.hero.note}</p>
        </div>
      </section>

      {/* 2. 이야기 */}
      <section className="mx-auto max-w-[960px] px-5 pt-16 pb-14">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-[520px]">
            <p className="pk-about-kicker">{A.story.kicker}</p>
            <h2 className="pk-about-h2 mt-2">
              <span className="block">{A.story.title[0]}</span>
              <span className="block">{A.story.title[1]}</span>
            </h2>
            <p className="mt-5 text-[15px] leading-[26px] text-ink-muted">{A.story.body}</p>
          </div>
          <div className="flex items-end justify-center gap-8" aria-hidden="true">
            <div className="flex flex-col items-center gap-3">
              <Bubble bg="var(--friend-memory)" ink>
                {A.story.bubbles[0]}
              </Bubble>
              <Friend category="memory" size={84} />
            </div>
            <div className="mb-10 flex flex-col items-center gap-3">
              <Bubble bg="var(--friend-hobby)" ink>
                {A.story.bubbles[1]}
              </Bubble>
              <Friend category="shop" size={84} face="wow" />
            </div>
          </div>
        </div>
        <p className="mt-12 text-center text-caption !font-semibold text-ink-muted">{A.story.chipsTitle}</p>
        <ul className="mt-3 flex flex-wrap justify-center gap-2.5">
          {A.story.chips.map((c, i) => {
            const t = i === 0 ? { bg: "var(--about-pick-bg)", text: "var(--pick-text)" } : tone((["hobby", "shop", "daily"] as const)[i - 1]);
            return (
              <li key={c} className="rounded-pill px-4 py-3 text-[14px] font-bold" style={{ background: t.bg, color: t.text }}>
                {c}
              </li>
            );
          })}
        </ul>
      </section>

      {/* 3. 띠 */}
      <section style={{ background: "var(--about-band)" }} className="relative overflow-hidden px-5 pt-14 pb-16 text-center">
        <span className="absolute top-8 -left-16 h-40 w-40 rounded-pill bg-card opacity-15" aria-hidden="true" />
        <Picky size={120} face="wow" wave label={null} className="mx-auto" />
        <p className="mt-4 text-[15px] font-bold">{A.band.kicker}</p>
        <h2 className="pk-about-h2 mt-2">{A.band.title}</h2>
      </section>

      {/* 4-1. 적기 */}
      <section className="pt-20 pb-16">
        <SectionHead kicker={A.write.kicker} title={A.write.title} body={A.write.body} en={A.write.en} />
        <div className="mx-auto mt-12 flex max-w-[860px] flex-col items-center gap-10 px-5 sm:flex-row sm:items-center sm:justify-center sm:gap-14">
          <div className="order-2 sm:order-1">
            <Notes items={A.write.notes.slice(0, 2)} />
          </div>
          <div className="order-1 sm:order-2">
            <PhoneWrite />
          </div>
          <div className="order-3 flex flex-col items-start gap-6">
            <Notes items={A.write.notes.slice(2)} />
            <div className="flex flex-col items-center gap-3 self-center sm:self-start">
              <Bubble bg="var(--friend-food)" ink>
                {A.write.friendBubble}
              </Bubble>
              <Friend category="food" size={84} face="wink" />
            </div>
          </div>
        </div>
      </section>

      {/* 4-2. 취향 티켓 */}
      <section style={{ background: "var(--about-glow)" }} className="pt-20 pb-16">
        <SectionHead kicker={A.ticket.kicker} title={A.ticket.title} body={A.ticket.body} en={A.ticket.en} />
        <div className="mx-auto mt-12 flex max-w-[860px] flex-col items-center gap-10 px-5 sm:flex-row sm:justify-center sm:gap-14">
          <div className="flex flex-col items-center gap-3">
            <Bubble>{A.ticket.pickyBubble}</Bubble>
            <Picky size={140} face="joy" wave label={null} />
          </div>
          <PhoneTicket />
          <Notes items={A.ticket.notes} />
        </div>
        <p className="mt-8 text-center text-caption text-ink-muted">{A.ticket.sample}</p>
      </section>

      {/* 4-3. 둘러보기 */}
      <section className="pt-20 pb-16">
        <SectionHead kicker={A.explore.kicker} title={A.explore.title} body={A.explore.body} en={A.explore.en} />
        <div className="mx-auto mt-12 flex max-w-[860px] flex-col items-center gap-10 px-5 sm:flex-row sm:justify-center sm:gap-12">
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-2 sm:gap-3" aria-hidden="true">
            {(["memory", "food", "daily", "shop"] as const).map((c) => (
              <span key={c} className="flex h-[72px] w-[72px] items-center justify-center rounded-[20px] sm:h-[110px] sm:w-[110px]" style={{ background: tone(c).bg }}>
                <Friend category={c} size={56} className="sm:h-[78px] sm:w-[75px]" />
              </span>
            ))}
          </div>
          <PhoneBrowse />
          <div className="flex flex-col items-center gap-3">
            <Bubble bg="var(--friend-hobby)" ink>
              {A.explore.friendBubble}
            </Bubble>
            <span className="flex h-[170px] w-[170px] items-center justify-center rounded-[28px]" style={{ background: tone("hobby").bg }}>
              <Friend category="hobby" size={120} face="joy" />
            </span>
            <span className="text-[14px] font-bold" style={{ color: tone("hobby").text }}>
              {CATEGORIES.hobby.name}
            </span>
          </div>
        </div>
      </section>

      {/* 5. 캐릭터 */}
      <section style={{ background: "var(--about-warm)" }} className="pt-20 pb-16">
        <SectionHead kicker={A.characters.kicker} title={[A.characters.title]} body={A.characters.body} en={A.characters.en} />
        <ul className="mx-auto mt-10 grid max-w-[960px] gap-3 px-5 sm:grid-cols-2 lg:grid-cols-3">
          <li className="flex items-center gap-4 rounded-lg bg-card p-6">
            <Picky size={64} label={null} className="flex-none" />
            <div>
              <b className="text-title !font-extrabold">{A.characters.picky.name}</b>
              <p className="text-caption !font-bold text-pick-text">{A.characters.picky.role}</p>
              <p className="mt-2 text-[14px] leading-[22px] text-ink-muted">{A.characters.picky.desc}</p>
            </div>
          </li>
          {CATEGORY_IDS.map((c) => {
            const f = A.characters.friends[c];
            return (
              <li key={c} className="flex items-center gap-4 rounded-lg p-6" style={{ background: tone(c).bg }}>
                <Friend category={c} size={64} className="flex-none" />
                <div>
                  <b className="text-title !font-extrabold">{f.name}</b>
                  <p className="text-caption !font-bold" style={{ color: tone(c).text }}>
                    {CATEGORIES[c].name} · {f.shape}
                  </p>
                  <p className="mt-2 text-[14px] leading-[22px] text-ink-muted">{f.desc}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-center text-caption text-ink-muted">{A.characters.note}</p>
      </section>

      {/* 6. 마무리 */}
      <section style={{ background: "var(--about-outro)" }} className="px-5 pt-20 pb-[calc(56px+env(safe-area-inset-bottom))] text-center">
        <p className="text-[40px] leading-[48px] font-extrabold tracking-[-0.03em] text-pick sm:text-[56px] sm:leading-[64px]">{A.outro.slogan}</p>
        <h2 className="pk-about-h2 mt-3">{A.outro.title}</h2>
        <p className="mt-2 text-[15px]">{A.outro.note}</p>
        <div className="mt-8 flex items-end justify-center gap-1 sm:gap-3" aria-hidden="true">
          <Friend category="memory" size={48} />
          <Friend category="food" size={48} face="joy" />
          <Picky size={88} face="joy" wave label={null} />
          <Friend category="daily" size={48} face="wink" />
          <Friend category="shop" size={48} />
          <Friend category="hobby" size={48} face="joy" />
        </div>
        <div className="mt-6">
          <Cta />
        </div>
      </section>
    </div>
  );
}
