/**
 * v2 화면 문구. 두 화면이 같은 문구를 써야 문구 차이로 결과가 갈리지 않는다 (handoff §3).
 *
 * 금지 문구 — 쓰지 않는다: "내 항목 n위", "한국의 순위", "전국민 1위", 일치율 %, "30초".
 * tests/unit/copy.test.ts 가 이 파일과 화면 컴포넌트에서 금지 문구를 찾는다.
 */
import { fmt, josaRo } from "./format";

export const SLOGAN = "사람들의 취향이 모이는 곳";

export const copy = {
  // O-10 첫 방문 안내
  onboarding: {
    kicker: "처음 오셨나요?",
    /** 두 줄 (줄바꿈 문자에서 나눈다) */
    title: "당신이 좋아하는 것,\n다른 사람들도 좋아할까요?",
    steps: [
      ["하나만 적어요", "정답 없는 질문에 떠오르는 것 하나면 충분해요"],
      ["남의 리스트를 구경해요", "사람들이 가장 많이 적은 것도 볼 수 있어요"],
      ["나와 겹친 사람을 확인해요", "같은 걸 고른 사람이 몇 명인지 바로 알려 드려요"],
    ] as const,
    cta: "오늘의 질문에 답하기",
    close: "먼저 둘러볼게요",
    help: "이용 방법",
    tip: "이용 방법은 여기서 언제든 다시 볼 수 있어요",
  },

  // Q-01 홈
  home: {
    /** Q-08 실시간 참여 줄 (10명 미만이면 숫자 없이) */
    liveFew: "지금 사람들이 고르는 중",
    liveMany: (n: number) => `${fmt(n)}명`,
    liveToday: (n: number) => `오늘 답변 ${fmt(n)}개`,
    swipeHint: "옆으로 넘겨 보세요 →",
    slots: { today: "오늘의 질문", hot: "인기 1위", new: "새 질문", closing: "마감 임박" },
    topAnswers: "지금 많이 적힌 답: ",
    hotTabs: { all: "전체", memory: "추억과 취향", food: "먹고 마시는", daily: "공감과 일상", shop: "소비와 브랜드", hobby: "취미와 라이프스타일" },
    hotLive: "실시간 1위",
    hotTopAnswer: "지금 1위 답",
    hotCollecting: "답변 모으는 중",
    plusToday: (n: number) => `+${fmt(n)} 오늘`,
    hotMoreAll: "카테고리별 질문 모두 보기 →",
    hotMore: (name: string) => `${name} 질문 모두 보기 →`,
    hotEmpty: "이 카테고리에 진행 중인 질문이 아직 없어요",
    results: "결과 나온 질문",
    resultsMore: "모두 보기 →",
    picks: "코리아픽",
    picksHint: "이번 주 사람들의 픽, 그다음 이야기",
    picksMore: "더 보기 →",
    keywords: "많이 찾는 키워드",
    keywordsHint: "이번 주",
    today: "오늘의 질문",
    popular: "지금 인기",
    popularHint: "48시간 답변 순",
    answeredBy: "명이 답했어요",
    inProgress: "진행 중",
    closedResult: "마감 · 결과",
    picked: (n: number) => `${fmt(n)}명 선택`,
    answers: (n: number) => `답변 ${fmt(n)}개`,
    fresh: "새 질문",
    resultReady: "내가 답한 질문의 결과가 나왔어요",
    empty: "지금 열려 있는 질문이 없어요. 곧 새 질문이 올라와요.",
    answerOne: "하나만 적어도 좋아요",
    seeAnswers: "답 구경하기",
    myAnswer: "내 답 보기",
    participated: "참여함",
    closed: "마감",
  },

  // Q-02 질문 상세
  tabs: { answers: "답변", result: "결과" },
  detail: {
    write: "나도 적기",
    edit: "내 답 수정",
    closed: "마감된 질문이에요",
    latest: "최신순",
    liked: "공감순",
    more: "더 보기",
    noAnswers: "아직 답이 없어요. 첫 번째로 적어보세요.",
    hidden: "신고가 쌓여 숨겨진 답이에요. 운영자가 확인하고 있어요.",
    pending: "확인 후 공개돼요.",
  },

  // A-01 답 작성
  compose: {
    lead: "하나만 적어도 좋아요. 최대 5개까지",
    leadMax: (max: number) => `하나만 적어도 좋아요. 최대 ${max}개까지`,
    itemsLabel: "항목",
    spacingHint: "띄어쓰기가 달라도 같은 항목으로 모여요 · 목록에 있으면 골라 주세요",
    addItem: "항목 추가",
    addNote: "한마디 남기기",
    notePlaceholder: "이 리스트에 붙일 한 줄",
    noteHint: (max: number) => `${max}자까지`,
    submit: "등록하기",
    submitEdit: "수정하기",
    submitting: "등록하는 중…",
    nicknameLater: "닉네임은 등록한 뒤에 정할 수 있어요",
    keepAsIs: (v: string) => `‘${v}’ 그대로 쓰기`,
    people: (n: number) => `${fmt(n)}명`,
    // A-05 유사 항목 안내
    similarAsk: (name: string) => `혹시 ‘${name}’인가요?`,
    similarWhy: "같은 항목으로 모이면 겹친 사람을 더 잘 찾아요",
    similarUse: "이걸로",
    similarKeep: "그대로 두기",
    close: "닫기",
  },

  // A-02 닉네임
  nickname: {
    registered: (name: string) => `${name}${josaRo(name)} 등록됐어요`,
    change: "이름 바꾸기",
    label: "닉네임",
    hint: "2~12자로 적어주세요",
    save: "저장",
    saved: "이름을 바꿨어요",
    giveName: "이름 붙이기",
  },

  // C-01 취향 비교 / R-02 내 항목 순위
  answerCard: { editor: "에디터 픽" },
  match: {
    title: "나와 겹친 사람",
    count: (n: number) => `${fmt(n)}명`,
    none: "아직 겹친 사람이 없어요",
    first: "첫 번째로 적었어요",
    overlap: (n: number) => `${n}개 겹침`,
    overlapWith: (n: number) => `나와 ${n}개 겹침`,
    overlapThis: (n: number) => `이 답과 ${n}개 겹쳐요`,
    topMatches: "나와 가장 많이 겹친 답",
    itemRank: (rank: number, n: number) => `전체 언급 ${rank}위 · ${fmt(n)}명이 선택했어요`,
    itemFirst: "당신이 처음 적었어요",
    firstChip: "처음 적었어요",
    seeAll: "결과 전체 보기",
    nextSeries: (name: string) => `다음 ${name}도 기다려 주세요`,
    nextSeriesDay: (weekday: number) => `같은 시리즈의 다음 질문은 ${"일월화수목금토"[weekday]}요일에 열려요`,
    registeredTitle: "등록됐어요",
    matchSub: (total: number) => `답변 ${fmt(total)}개 중 내 항목을 1개 이상 함께 적은 사람`,
    itemRankShort: (rank: number) => `전체 언급 ${rank}위`,
    itemPicked: (n: number) => `${fmt(n)}명이 선택했어요`,
    seeAllArrow: "결과 전체 보기 →",
    nextQuestion: "다음 질문",
    seeResult: "결과 보기",
    // S4 취향 티켓 (v2.3)
    ticket: "나의 취향 티켓",
    ticketSub: (total: number) => `답변 ${fmt(total)}개 중 내 항목을 하나 이상 함께 적었어요`,
    ticketNo: (n: number) => `No. ${String(n).padStart(4, "0")}`,
    myItems: "내가 적은 항목",
    rankHeader: "전체 언급 순위",
    rankN: (rank: number) => `${rank}위`,
    pickedShort: (n: number) => `${fmt(n)}명이 선택`,
    firstShort: "처음",
    overlapUnit: "개 겹침",
    overlapLabel: "겹친 항목",
    otherLabel: "다른 항목",
  },

  // R-01 결과 탭
  result: {
    topPick: "가장 많이 겹친 선택",
    ofTotal: (total: number, n: number) => `${fmt(total)}명 중 ${fmt(n)}명이 선택`,
    top10: "가장 많이 언급된 항목 TOP 10",
    surprises: "의외의 선택",
    surprisesHint: "1~2명만 적은 항목",
    moreSurprises: "다른 선택 보기",
    collectingTitle: "아직 모으는 중이에요",
    collecting: (min: number) => `아직 모으는 중이에요 · ${min}명부터 공개`,
    collectingNow: (n: number) => `지금 답변 ${fmt(n)}개`,
    noTop: "아직 두 번 이상 언급된 항목이 없어요",
    editorPick: "에디터 픽",
    editorPickHint: "운영자가 고른 답이에요. 순위에는 들어가지 않아요",
    saveCard: "결과 카드 저장",
    people: (n: number) => `${fmt(n)}명`,
  },

  // S-02·S-03 공유
  share: {
    saveListCard: "내 리스트 카드 저장",
    saving: "카드 만드는 중…",
    copyLink: "링크 복사",
    copied: "링크를 복사했어요",
    threads: "Threads 공유",
    threadsText: (title: string) => `${title} 내 리스트`,
    copyPrompt: "이 링크를 복사하세요",
    saveTicket: "이 티켓 저장하기",
    loginHint: "로그인하면 다른 기기에서도 이 리스트를 볼 수 있어요",
    threadsShort: "Threads",
  },

  // P-01 보관함
  vault: {
    title: "나의 취향 보관함",
    stats: { questions: "참여 질문", items: "적은 항목", shared: "겹친 취향" },
    myLists: "내 리스트",
    unanswered: "아직 답하지 않은 질문",
    empty: "아직 적은 답이 없어요.",
    goQuestions: "질문 보러 가기",
    edit: "수정",
    delete: "삭제",
    hiddenChip: "숨겨짐",
    pendingChip: "확인 중",
    // v2.3 상태 탭·정렬
    filters: { all: "전체", open: "진행 중", closed: "결과 나옴" },
    statusOpen: (left: string) => `진행 중 · ${left}`,
    statusClosed: "결과 나옴",
    joined: (days: number) => (days <= 0 ? "오늘 참여" : `${days}일 전 참여`),
    shared: (n: number) => `남과 ${n}개 겹침`,
    alone: "나 혼자",
    noMatch: "이 조건에 맞는 리스트가 없어요",
    seeResult: "결과 보기 →",
  },

  // T-01 질문 모음 (S8)
  list: {
    count: (n: number) => `질문 ${fmt(n)}개`,
    tabs: { open: "진행 중", closed: "결과 나옴" },
    empty: "곧 새 질문이 열려요",
    others: "다른 카테고리",
  },

  // S5 답 상세
  answer: {
    listOf: (name: string) => `${name}님의 리스트`,
    top3: "이 질문 결과 TOP 3",
    allResult: "결과 전체",
    allAnswers: "전체 답 보기",
    writeCompare: "나도 적고 비교하기",
  },

  // v3 하단 탭 4개
  gnb: {
    label: "하단 메뉴",
    tabs: { home: "홈", browse: "둘러보기", pick: "코리아픽", me: "내 페이지" },
    newResult: "새 결과",
  },

  // v2.4 N-05 탭별 소메뉴 (칩 한 줄 + 작은 글자 줄)
  subnav: {
    all: "전체",
    browse: {
      title: "둘러보기",
      chipsLabel: "카테고리",
      statusLabel: "상태",
      /** 보고 있는 쪽에만 개수를 붙인다 */
      status: { open: "진행 중", closed: "결과 나옴" },
      statusCount: (label: string, n: number) => `${label} ${fmt(n)}`,
      sortLabel: "정렬",
      sorts: { hot: "인기", new: "새 질문", closing: "마감 임박" },
      empty: "곧 새 질문이 열려요",
      closedSorts: { new: "최신", popular: "참여 많은" },
      closedEmpty: "아직 결과가 나온 질문이 없어요",
      closedEmptyCategory: "이 카테고리에 결과 나온 질문이 아직 없어요",
    },
    me: {
      chipsLabel: "내 페이지",
      tabs: { list: "내 리스트", questions: "내 질문", taste: "취향 요약" },
      statusLabel: "상태",
      sortLabel: "정렬",
      sorts: { recent: "최근 답한", overlap: "많이 겹친", deadline: "마감 순" },
      deviceOnly: "이 기기에만 저장돼요",
      loginSoon: "로그인은 곧 열려요",
      login: "로그인하고 이어 보기",
      memberNote: "모든 기기에서 이어져요",
      questionsSoon: "곧 질문을 제안할 수 있어요",
    },
  },

  // v2.4 내 페이지 · 취향 요약
  taste: {
    answered: "답한 질문",
    maxOverlap: "가장 많이 겹친 사람",
    alone: "나만 적은 항목",
    avgRank: "평균 내 항목 순위",
    people: (n: number) => `${fmt(n)}명`,
    items: (n: number) => `${fmt(n)}개`,
    rank: (n: number) => `${n}위`,
    categories: "많이 답한 카테고리",
    barHint: "막대를 누르면 둘러보기의 그 카테고리로 가요",
    empty: "질문에 답하면 여기에 내 취향이 모여요",
    cta: "오늘의 질문에 답하기",
  },

  // v2.4 S9 질문 제안 (준비 중)
  ask: {
    title: "질문하기",
    soonTitle: "질문 제안은 준비 중이에요",
    soon: "궁금한 질문을 직접 올리는 기능을 만들고 있어요. 그동안 오늘의 질문에 답해 보세요.",
    cta: "오늘의 질문 보기",
  },

  // 결과 카드 (둘러보기 › 결과 나옴, 홈)
  results: {
    open: "결과 공개",
    ready: "결과 나왔어요",
    closedAgo: (days: number) => (days <= 0 ? "오늘 마감" : `${days}일 전 마감`),
    ofTotal: (total: number, n: number) => `${fmt(total)}명 중 ${fmt(n)}명`,
    myItems: "내 항목: ",
    itemRank: (name: string, rank: number) => `${name} ${rank}위`,
    itemAlone: (name: string) => `${name} 나만`,
  },

  // v3 코리아픽
  pick: {
    title: "코리아픽",
    lead: ["Pickorea 참여자들이 고른 것, 그다음 이야기.", "순위는 참여자 답변으로만 정해요."],
    metaDescription: "Pickorea 참여자들이 고른 것, 그다음 이야기. 마감된 질문의 1~3위에 정보를 더했어요.",
    chipsLabel: "유형",
    themes: { all: "전체", travel: "여행", food: "음식", product: "제품", content: "콘텐츠" },
    latest: "이번 주 코리아픽",
    past: "지난 코리아픽",
    empty: "첫 코리아픽을 준비하고 있어요",
    emptySub: "질문이 마감되면 사람들이 가장 많이 고른 것에 이야기를 더해 실어요.",
    emptyCta: "열린 질문에 답하기",
    emptyTheme: "이 유형의 코리아픽은 곧 나와요",
    back: "코리아픽 목록으로",
    share: "공유",
    sponsored: "협찬",
    sponsoredBy: (name: string) => `${name} 협찬 · 순위에는 영향을 주지 않아요`,
    /** 실제 답으로 만든 편 */
    by: (who: string, n: number) => `${who}참여자 ${fmt(n)}명이 고른`,
    byResult: (who: string, n: number) => `${who}참여자 ${fmt(n)}명이 고른 결과`,
    /** 답이 30개가 안 되어 에디터가 쓴 편 */
    byEditor: "에디터가 고른 픽",
    basis: (n: number, date: string) => `Pickorea 참여자 답변 집계 · 답변 ${fmt(n)}개 · ${date} 기준`,
    asOf: (date: string) => `${date} 기준`,
    first: (name: string) => `1위 ${name}`,
    picked: (n: number, percent: number) => `${fmt(n)}명이 선택 · ${percent}%`,
    surprises: "의외의 선택",
    surprisesHint: "한두 명만 적었지만 눈에 띈 것",
    nextLead: "당신의 선택은요?",
    next: (title: string) => `이어지는 질문 · ${title}`,
    nextSame: (title: string) => `지금 열린 질문 · ${title}`,
    cta: "나도 적어보기",
    affiliate: "제휴",
    affiliateNote: "이 글에는 제휴 링크가 있어요. 링크로 예약·구매하면 Pickorea가 수수료를 받을 수 있고, 순위와는 관계없어요.",
    noteData: "순위는 Pickorea 참여자의 자유 답변 중 실제 사용자 답만 센 결과예요(에디터 픽 제외). 전체 인구를 대표하지 않아요.",
    noteEditor: "답변이 아직 적어 에디터가 고른 픽이에요. 참여자 순위가 아니에요.",
  },

  // v2.4 내 페이지·설정
  me: {
    title: "내 페이지",
    settings: "설정",
  },
  settings: {
    title: "설정",
    groups: { account: "계정", info: "내 정보", pickorea: "Pickorea", terms: "약관" },
    login: "로그인",
    loginSub: "다른 기기에서도 내 기록을 이어 봐요",
    admin: "관리자",
    nickname: "닉네임",
    about: "서비스 소개",
    howTo: "이용 방법",
    contact: "문의하기",
    terms: "이용약관",
    privacy: "개인정보처리방침",
    rules: "운영 원칙",
  },

  // v3 로그인·가입
  login: {
    title: "내 취향 기록,\n어디서나 이어 보기",
    sub: "로그인하면 이 기기에서 적은 답도 함께 이어져요",
    with: { kakao: "카카오로 시작하기", google: "Google로 시작하기" },
    back: "뒤로",
    noNeed: "답하기는 로그인 없이도 할 수 있어요",
    soon: "로그인은 준비 중이에요. 지금은 이 기기에 기록이 저장돼요.",
    errors: {
      cancelled: "로그인을 취소했어요",
      failed: "로그인하지 못했어요. 잠시 후 다시 시도해 주세요",
    },
    doneTitle: { withdrawn: "탈퇴했어요", cancelled: "가입을 그만뒀어요" },
    doneSub: {
      withdrawn: "로그인 정보와 회원 정보를 지웠어요",
      cancelled: "로그인 정보는 남기지 않았어요. 답하기는 그대로 할 수 있어요",
    },
    inApp: {
      title: "앱 안에서 열었나요?",
      bodyKakao: "이 화면에서는 Google 로그인이 막힐 수 있어요. 카카오로 시작하거나 외부 브라우저로 열어 주세요. 외부 브라우저에서는 여기서 적은 답이 이어지지 않아요.",
      body: "이 화면에서는 Google 로그인이 막힐 수 있어요. 외부 브라우저로 열어 주세요. 외부 브라우저에서는 여기서 적은 답이 이어지지 않아요.",
      open: "외부 브라우저로 열기",
      copy: "주소 복사하기",
      copied: "복사했어요. 브라우저에 붙여 넣어 주세요",
    },
  },
  welcome: {
    title: "반가워요, 어떻게 부를까요?",
    sub: "이 기기에서 적은 답은 가입하면 이어져요",
    nickHint: "2~12자 · 답에 함께 보여요",
    required: "(필수)",
    over14: "만 14세 이상이에요",
    agree: "동의",
    privacyAgree: "개인정보 수집·이용 동의",
    privacyRows: [
      ["모으는 정보", "카카오·구글 계정 번호, 이메일, 이름, 프로필 사진 주소, 닉네임"],
      ["쓰는 곳", "로그인한 사람 확인, 여러 기기의 답 잇기"],
      ["보관 기간", "탈퇴할 때까지"],
    ],
    privacyRefuse: "동의하지 않으면 가입할 수 없지만, 답하기는 로그인 없이도 할 수 있어요.",
    privacyMore: "처리방침 전체 보기",
    submit: "시작하기",
    submitting: "준비하는 중…",
    leave: "만 14세 미만이거나 가입하지 않을래요",
    leaveWhy: "방금 만든 로그인 정보를 지우고 나가요. 답하기는 그대로 할 수 있어요.",
    leaveOk: "지우고 나가기",
    stay: "계속 가입하기",
  },
  member: {
    optional: "(선택)",
    age: "연령대",
    ages: { "14_19": "14~19세", "20s": "20대", "30s": "30대", "40s": "40대", "50s": "50대", "60p": "60대 이상" },
    gender: "성별",
    genders: { female: "여성", male: "남성", none: "밝히지 않음" },
    demoWhy: "고르면 수집에 동의한 것으로 보고 ‘20대 참여자가 고른’ 같은 집계에만 써요. 탈퇴할 때까지 보관하고, 설정에서 언제든 비울 수 있어요. 고르지 않아도 모든 기능을 쓸 수 있어요.",
    saved: "저장했어요",
    logout: "로그아웃",
    logoutHint: "로그아웃하면 이 기기에서는 내 기록이 보이지 않아요. 다시 로그인하면 돌아와요.",
    withdraw: "탈퇴하기",
  },
  withdraw: {
    title: "탈퇴",
    lead: "닉네임·연령대·성별과 로그인 정보를 지워요. 탈퇴하면 되돌릴 수 없어요.",
    ask: "내가 쓴 답은 어떻게 할까요?",
    modes: {
      delete: ["모두 지우기", "모든 질문에서 내 답이 사라지고 순위에서도 빠져요"],
      keep: ["이름 없이 남기기", "‘탈퇴한 픽커’의 답으로 남아요. 나중에 지울 수 없어요"],
    },
    submit: "탈퇴하기",
    submitting: "탈퇴하는 중…",
    cancel: "그만두기",
  },

  // v2.4 이용 방법 시트 (? 버튼)
  help: {
    title: "Pickorea, 이렇게 써요",
    steps: [
      ["적기", "정답 없는 질문에 하나만 적어도 돼요"],
      ["구경", "남들은 뭘 적었는지, 마감 후 1위는 뭔지 봐요"],
      ["비교", "나와 겹친 사람이 몇 명인지 바로 알려 드려요"],
    ] as const,
    aboutLink: "Pickorea 소개 전체 보기",
    ok: "확인",
  },

  // v2.4 서비스 소개 /about (숫자·예시 답변은 시안의 예시값)
  about: {
    metaTitle: "Pickorea 서비스 소개",
    metaDescription: "사람들의 취향이 모이는 곳. 정답 없는 질문에 나만의 리스트를 적고, 나와 겹친 사람을 만나요.",
    back: "뒤로",
    hero: {
      title: "사람들의 취향이 모이는 곳",
      sub: "정답 없는 질문에 나만의 리스트를 적고, 나와 겹친 사람을 만나요",
      pickyBubble: "오늘의 질문 나왔어!",
      friendBubble: "나도 파전!",
      note: "가입 없이 바로 참여할 수 있어요",
    },
    story: {
      kicker: "Background",
      title: ["“비 오는 날, 다들 뭐 먹지?”", "정답 없는 질문이 제일 궁금해요"],
      body: "투표는 정해진 보기 안에서만 고르게 해요. 그런데 진짜 궁금한 건 사람들이 떠올리는 답 그 자체예요. Pickorea는 각자 적은 리스트를 모아 취향의 순위를 만들고, 나와 같은 걸 고른 사람을 찾아 줘요.",
      bubbles: ["내 플레이리스트, 나만 아나?", "남들 루틴 궁금해"],
      chipsTitle: "이런 궁금증에서 시작했어요",
      chips: ["남들은 비 오는 날 뭐 먹을까?", "다시 사도 또 살 물건, 다들 뭐야?", "내가 고른 1위, 나만 고른 걸까?", "주말 루틴 남들은 어때?"],
    },
    band: { kicker: "궁금하면, 직접 적어 보면 돼요", title: "그럼, 나의 리스트를 적어 볼까요?" },
    write: {
      kicker: "01 · Write",
      title: ["보기 없이,", "떠오르는 대로 적어요"],
      body: "질문마다 1~5개를 적어요. 자동완성이 다른 사람이 적은 항목을 보여 줘서 빠르게 쓰고, 같은 뜻의 항목은 하나로 묶여 순위가 깔끔해져요.",
      en: "Write 1–5 items freely. Autocomplete suggests what others wrote, and similar items are merged so the ranking stays clean.",
      notes: [
        ["자동완성", "다른 사람이 적은 항목이 몇 명인지 함께 보여요"],
        ["하나만 적어도 OK", "1개부터 등록할 수 있어요"],
        ["비슷한 항목 묶기", "‘떡볶이’와 ‘떡뽁이’는 같은 항목으로 세요"],
      ],
      friendBubble: "김치부침개 추천!",
    },
    ticket: {
      kicker: "02 · Taste ticket",
      title: ["답하자마자,", "나와 겹친 사람이 보여요"],
      body: "등록하면 바로 취향 티켓을 받아요. 나와 겹친 사람 수, 내 항목의 전체 순위, 나만 적은 항목이 한 장에 담겨서 저장하고 공유하기 좋아요.",
      en: "Right after you post, you get a taste ticket: how many people overlap with you, where your items rank, and what only you wrote.",
      notes: [
        ["나와 겹친 사람", "사람마다 다른 숫자라 결과가 나에게 돌아와요"],
        ["처음 적은 항목", "아무도 안 적은 답은 ‘처음’ 배지를 받아요"],
      ],
      pickyBubble: "84명이나 겹쳤어!",
      sample: "화면 속 숫자는 예시예요",
    },
    explore: {
      kicker: "03 · Explore",
      title: ["다섯 친구가 사는 카테고리를", "둘러봐요"],
      body: "하단 메뉴의 둘러보기에서 카테고리별 질문을 찾아요. 마감된 질문의 1위는 ‘결과 나옴’에서 모아 볼 수 있어요.",
      en: "Browse questions by category, and find every closed question's winner there too.",
      friendBubble: "주말엔 이거지!",
    },
    characters: {
      kicker: "Characters",
      title: "픽키와 다섯 친구를 소개해요",
      body: "취향 티켓에서 태어난 픽키와, 카테고리마다 사는 친구들이에요. 친구들의 모양은 카테고리 도형에서 왔어요.",
      en: "Picky was born from a taste ticket. Each friend lives in one category and takes its shape.",
      picky: { name: "픽키", role: "브랜드 대표 · 취향 티켓", desc: "자기 취향은 확실하지만 남의 리스트 구경을 제일 좋아해요. “오, 나도 그거 적었는데!”" },
      friends: {
        memory: { name: "모리", shape: "아치", desc: "옛날 노래와 만화 주제가를 다 외워요. “그 노래 나도 알아!”" },
        food: { name: "냠냠", shape: "꽃", desc: "하루 세 끼 메뉴 고민이 취미예요. “오늘 뭐 먹지?”" },
        daily: { name: "동글", shape: "원", desc: "누구 얘기든 고개를 끄덕여요. “완전 공감!”" },
        shop: { name: "구니", shape: "사다리꼴", desc: "장바구니를 늘 꽉 채워 둬요. “이거 내돈내산이야.”" },
        hobby: { name: "하비", shape: "마름모", desc: "주말마다 새 취미를 시작해요. “주말엔 이거지!”" },
      },
      note: "캐릭터 이름은 가안이에요",
    },
    outro: {
      slogan: "Pick your taste!",
      title: "오늘의 질문, 하나만 적어도 좋아요",
      note: "가입 없이 바로 참여할 수 있어요",
    },
    cta: "오늘의 질문에 답하기",
  },

  // v2.4 서비스 소개 진입·푸터
  aboutEntry: {
    kicker: "Pickorea가 처음이라면",
    title: "서비스 소개 보기",
  },
  footer: {
    about: "서비스 소개",
    terms: "이용약관",
    privacy: "개인정보처리방침",
    contact: "문의",
    copyright: "© Pickorea",
  },
} as const;

/** 문의 메일 (이용약관·개인정보처리방침에 적힌 주소와 같음) */
export const CONTACT_EMAIL = "kingggopsl@gmail.com";

/** 모든 결과·결과 카드에 붙는 집계 기준 (format.basisText 와 같음) */
export { basisText } from "./format";

/** 금지 문구 (tests/unit/copy.test.ts 에서 화면 코드 전체를 검사) */
export const FORBIDDEN_PHRASES = [/내 항목 ?\d+위/, /한국의 순위/, /전국민 ?1위/, /일치율/, /30초/] as const;
