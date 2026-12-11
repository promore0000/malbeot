# 우연톡 랜덤채팅: 배포 안내

> 고친 뒤에는 `npm test`로 자동 시험을 돌리세요. 다음 할 일은 `docs/ROADMAP.md`에 있습니다.

외부 패키지 없이 Node.js만으로 돌아가는 1:1 랜덤채팅 서버입니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `server.js` | 서버 (매칭, 메시지 전달, 금지어·연락처 가림, 신고·차단) |
| `public/index.html` | 사용자가 보는 화면 |
| `package.json` | 실행 방법 (`npm start`) |
| `store.js` | 신고·이용정지·통계·매너 평가 저장 (Render Key Value 또는 메모리) |
| `pages.js` | 이용약관, 개인정보처리방침, 운영자 화면 |
| `docs/수익화-계획.md` | 광고·유료 기능 계획 |
| `docs/ROADMAP.md` | 된 것, 운영자가 할 일, 다음 개발 후보 |
| `test/smoke.js` | 자동 시험 (`npm test`) |
| `public/img/` | 아이콘, 공유 미리보기 이미지 |

## 1. 내 컴퓨터에서 먼저 실행해 보기 (선택)

1. https://nodejs.org 에서 Node.js LTS 버전을 설치합니다.
2. 이 폴더에서 터미널을 열고 `npm start`를 입력합니다.
3. 브라우저에서 http://localhost:3000 을 엽니다. 창을 두 개 띄우되, 하나는 시크릿 창으로 열면 서로 연결됩니다.

## 2. 인터넷에 올리기 (Render 무료 플랜 기준)

### GitHub에 올리기
1. https://github.com 에 가입하고, 오른쪽 위 **+ → New repository**를 누릅니다.
2. 저장소 이름(예: `malbeot`)을 정하고 **Create repository**를 누릅니다.
3. **uploading an existing file** 링크를 눌러, 압축을 푼 폴더 안의 파일을 모두 끌어다 놓습니다. `public` 폴더도 폴더째 넣어야 합니다.
4. **Commit changes**를 누릅니다.

### Render에 배포하기
1. https://render.com 에 GitHub 계정으로 가입합니다.
2. **New + → Web Service**를 누르고, 방금 만든 저장소를 고릅니다.
3. 설정을 다음과 같이 입력합니다.
   - Runtime: **Node**
   - Build Command: 비워 두거나 `npm install`
   - Start Command: `npm start`
   - Instance Type: **Free**
4. **Environment Variables**에 `ADMIN_KEY`를 추가합니다. 값에는 남이 짐작하기 어려운 긴 비밀번호를 넣습니다.
5. **Create Web Service**를 누릅니다. 몇 분 뒤 `https://malbeot-xxxx.onrender.com` 같은 주소가 생기고, 그 주소를 공유하면 누구나 접속할 수 있습니다.

### 신고 내용 확인하기
`https://내주소/admin/reports?key=설정한ADMIN_KEY` 로 접속하면 최근 신고와 그때의 대화 20줄을 볼 수 있습니다.

## 3. 무료 플랜의 한계

- 한동안 접속자가 없으면 서버가 잠들 수 있습니다. 이 경우 다음 사람이 들어올 때 깨어나는 데 수십 초가 걸립니다.
- 서버가 다시 시작되면 `reports.jsonl`(신고 기록)이 지워질 수 있습니다. 신고 기록을 오래 보관하려면 유료 디스크를 붙이거나 데이터베이스(Supabase 등)에 저장하도록 바꿔야 합니다.
- 서버 한 대 기준으로 만들었습니다. 동시 접속자가 수천 명 규모가 되면 구조를 바꿔야 합니다.

## 4. 정식 운영 전 필수 확인 (한국)

- **본인인증:** 포트원(PortOne) V2 휴대폰 본인인증이 코드에 들어 있습니다. 아래 6번의 환경 변수를 넣기 전까지는 사용자가 직접 체크하는 방식으로 동작합니다.
- **19금 표시, 이용약관, 개인정보처리방침**을 페이지에 넣어야 합니다.
- **유료 기능을 팔 경우:** 사업자등록과 통신판매업 신고가 필요합니다.
- 금지어 목록(`BAD`)은 최소한만 들어 있습니다. 운영하면서 계속 늘려 가세요.

## 5. 구글 검색 등록

- `robots.txt`와 `sitemap.xml`은 서버가 자동으로 만들어 줍니다.
- Google Search Console에서 "URL 접두어" 방식으로 사이트 주소를 등록하고, 소유권 확인을 "HTML 태그"로 고르세요.
- 화면에 나오는 `<meta name="google-site-verification" content="...">`에서 content 값을 Render의 환경 변수 `GOOGLE_SITE_VERIFICATION`에 넣으면 자동으로 페이지에 들어갑니다.
- 확인이 끝나면 Search Console의 "Sitemaps" 메뉴에 `sitemap.xml`을 제출하고, "URL 검사"에서 "색인 생성 요청"을 누르세요.
- 나중에 도메인을 연결하면 환경 변수 `SITE_URL`을 새 주소로 바꾸세요.

## 6. 휴대폰 본인인증 켜기 (포트원)

1. 포트원(portone.io)에 가입하고 휴대폰 본인인증 서비스(예: 다날)를 신청합니다. 사업자등록증이 필요할 수 있습니다.
2. 포트원 관리자 콘솔에서 아래 세 값을 확인합니다.
   - 상점 아이디 → `PORTONE_STORE_ID`
   - 본인인증 채널 키 → `PORTONE_CHANNEL_KEY`
   - V2 API Secret → `PORTONE_API_SECRET` (절대 공개하지 마세요)
3. Render 환경 변수에 세 값을 넣으면 자동으로 다시 배포되고, 입장 화면에 "휴대폰 본인인증" 버튼이 생깁니다.
4. `SESSION_SECRET`은 이용권 서명용 비밀값입니다. 바꾸면 모든 사용자가 다시 인증해야 합니다.

동작 방식
- 인증 결과는 서버가 포트원에 직접 다시 조회해서 확인합니다. 브라우저가 보낸 결과만 믿지 않습니다.
- 그해 19세가 되는 사람부터 통과합니다(청소년보호법의 연 나이 기준).
- 이름, 생년월일, 전화번호는 저장하지 않습니다. 같은 사람인지 알아보기 위한 암호화된 번호만 사용합니다.
- 한 번 인증하면 30일 동안 다시 인증하지 않아도 됩니다.
- 신고 목록의 `target.cid` 값으로 `/admin/ban?key=ADMIN_KEY&cid=값` 에 접속하면 그 사람을 이용정지할 수 있습니다. 현재는 서버가 다시 시작되면 정지 목록이 초기화됩니다.

## 7. 운영자 화면과 설정값 모음

- 운영자 화면: `https://wooyeontalk.onrender.com/admin?key=ADMIN_KEY` — 한 번 들어가면 브라우저에 12시간짜리 쿠키가 생겨, 이후에는 주소에 key 없이 이용돼요(키가 URL·기록에 남는 걸 줄임). 공용 PC에서는 사용 후 브라우저 쿠키를 지우세요 (최근 14일 통계, 신고 목록, 이용정지/해제 버튼, 금지어, 백업)
- 대화 모니터링: `/admin/watch?key=ADMIN_KEY` (진행 중·최근 대화와 사진). 입장 화면에 열람 사실을 명시하고 동의받은 뒤에만 운영하세요. 대화 글은 7일, 사진 원본은 서버 메모리에 약 6시간 보관 후 자동 삭제됩니다. 미성년자 관련 등 심각한 불법 사진은 발견 즉시 경찰(사이버수사대)에 신고하고 지워야 합니다 — 기능이 아닌 운영자의 의무입니다.
- 서버 잠들기 방지: Render에서 실행되면 10분마다 자기 주소에 접속합니다. 끄려면 `KEEPALIVE=off`.

| 환경 변수 | 용도 |
|---|---|
| `ADMIN_KEY` | 운영자 화면 비밀번호 |
| `SITE_URL` | 사이트 주소 (도메인 연결 시 변경) |
| `KV_URL` | Render Key Value 내부 주소. 없으면 서버 메모리에 저장 |
| `OPERATOR_NAME`, `OPERATOR_EMAIL` | 이용약관·개인정보처리방침에 들어갈 운영자 이름과 연락처 |
| `ADSENSE_CLIENT`, `ADSENSE_SLOT` | 애드센스 승인 후 광고 표시 |
| `PORTONE_*`, `SESSION_SECRET` | 휴대폰 본인인증 |
| `GOOGLE_SITE_VERIFICATION` | Search Console 소유권 확인 |
| `REDIRECT_TO` | 이 서버를 예전 주소용으로 쓸 때, 모든 접속을 넘길 새 주소 |
| `MONITOR` | 대화·사진 운영자 열람. 기본 켜짐. 끄려면 `off` |
| `RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET` | 입장 시 로봇 확인(구글 reCAPTCHA v2 체크박스). 두 값을 넣으면 켜짐 |

- 이용약관과 개인정보처리방침은 일반적인 초안입니다. 정식 운영 전에 전문가 검토를 받으세요.
- Render 무료 Key Value는 디스크에 저장하지 않아서, 저장소 자체가 다시 시작되면 기록이 사라질 수 있습니다. 웹 서버가 잠들거나 다시 배포되는 것과는 상관없이 유지됩니다.

## 8. 로봇 확인(reCAPTCHA) 켜기

1. https://www.google.com/recaptcha/admin/create 에 구글 계정으로 들어갑니다.
2. 유형은 **reCAPTCHA v2 → "로봇이 아닙니다" 체크박스**를 고르고, 도메인에 `wooyeontalk.onrender.com`을 넣습니다.
3. 받은 **사이트 키**는 `RECAPTCHA_SITE_KEY`, **비밀 키**는 `RECAPTCHA_SECRET`으로 Render 환경 변수에 넣습니다.
4. 넣으면 입장 화면에 "보안 확인"이 생기고, 이용약관·개인정보처리방침에도 자동으로 해당 내용이 들어갑니다.
