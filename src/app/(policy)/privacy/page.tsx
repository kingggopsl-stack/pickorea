import type { Metadata } from "next";

export const metadata: Metadata = { title: "개인정보처리방침" };

export default function PrivacyPage() {
  return (
    <>
      <h1>개인정보처리방침</h1>
      <p className="meta">초안 · 시행일 미정 (출시 전 검토 후 확정)</p>
      <h2>1. 모으는 정보</h2>
      <ul>
        <li>기기 ID: 브라우저 쿠키에 저장하는 무작위 값. 내가 쓴 답을 알아보고 중복 참여를 막는 데 씁니다.</li>
        <li>닉네임: 처음에는 &lsquo;픽커 1234&rsquo;처럼 자동으로 정해지고, 직접 바꿀 수 있습니다. 기기마다 하나입니다.</li>
        <li>내가 쓴 답(항목, 한마디)</li>
        <li>IP 주소의 해시값: 원래 IP는 저장하지 않습니다. 같은 곳에서 너무 많은 답이 들어오는지 확인하는 데만 쓰고, 7일 뒤 지웁니다.</li>
        <li>화면 배정값: 서비스 화면을 두 가지로 시험하는 동안 이 기기에 어느 화면(A 또는 C)을 보여 줄지 정한 값. 쿠키와 서버에 저장합니다.</li>
        <li>이용 기록: Google Analytics, Vercel Analytics로 어떤 화면을 봤는지, 어떤 버튼을 눌렀는지 등을 모읍니다. 기기 ID와 화면 배정값이 함께 기록됩니다.</li>
      </ul>
      <p>이름, 연락처, 생년월일, 이메일은 받지 않습니다. 답에 연락처나 링크를 적으면 등록되지 않습니다.</p>
      <h2>2. 보관 기간</h2>
      <ul>
        <li>답과 닉네임: 직접 지우거나 서비스가 끝날 때까지</li>
        <li>IP 해시: 7일</li>
        <li>기기 ID·닉네임·화면 배정값: 쿠키를 지우거나 서비스가 끝날 때까지</li>
      </ul>
      <h2>3. 지우기</h2>
      <p>[나의 취향 보관함]에서 이 기기로 쓴 답을 언제든 지울 수 있습니다.</p>
      <h2>4. 맡기는 곳</h2>
      <ul>
        <li>Supabase (데이터 저장)</li>
        <li>Vercel (서비스 운영, 통계)</li>
        <li>Google (통계)</li>
      </ul>
      <h2>5. 문의</h2>
      <p>운영자: (주)레몬브로즈</p>
      <p>
        개인정보 담당: <a href="mailto:kingggopsl@gmail.com">kingggopsl@gmail.com</a>
      </p>
    </>
  );
}
