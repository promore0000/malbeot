# 우연톡 랜덤채팅: 배포 안내

외부 패키지 없이 Node.js만으로 돌아가는 1:1 랜덤채팅 서버입니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `server.js` | 서버 (매칭, 메시지 전달, 금지어·연락처 가림, 신고·차단) |
| `public/index.html` | 사용자가 보는 화면 |
| `package.json` | 실행 방법 (`npm start`) |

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

- **본인인증:** 지금은 "만 19세 이상" 확인란에 사용자가 직접 체크하는 방식입니다. 랜덤채팅은 청소년유해매체물 고시 대상이므로, 정식으로 운영하기 전에 PASS·NICE 같은 휴대폰 본인인증을 붙여 성인만 들어오게 해야 합니다. `server.js`의 `TODO` 주석이 그 자리입니다.
- **19금 표시, 이용약관, 개인정보처리방침**을 페이지에 넣어야 합니다.
- **유료 기능을 팔 경우:** 사업자등록과 통신판매업 신고가 필요합니다.
- 금지어 목록(`BAD`)은 최소한만 들어 있습니다. 운영하면서 계속 늘려 가세요.

## 5. 구글 검색 등록

- `robots.txt`와 `sitemap.xml`은 서버가 자동으로 만들어 줍니다.
- Google Search Console에서 "URL 접두어" 방식으로 사이트 주소를 등록하고, 소유권 확인을 "HTML 태그"로 고르세요.
- 화면에 나오는 `<meta name="google-site-verification" content="...">`에서 content 값을 Render의 환경 변수 `GOOGLE_SITE_VERIFICATION`에 넣으면 자동으로 페이지에 들어갑니다.
- 확인이 끝나면 Search Console의 "Sitemaps" 메뉴에 `sitemap.xml`을 제출하고, "URL 검사"에서 "색인 생성 요청"을 누르세요.
- 나중에 도메인을 연결하면 환경 변수 `SITE_URL`을 새 주소로 바꾸세요.
