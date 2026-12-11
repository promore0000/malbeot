// 이용약관, 개인정보처리방침, 운영자 화면
'use strict';
const EFFECTIVE = '2026년 12월 11일';

const CSS = `:root{color-scheme:light dark;--bg:light-dark(#fff,#17110f);--ink:light-dark(#1d1a19,#f6efec);--mute:light-dark(#6d6461,#b3a7a2);--line:light-dark(#eee4e0,#3a2e2a);--card:light-dark(#fbf6f4,#221a17);--coral:#ff5a3c}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 "Noto Sans KR",system-ui,sans-serif}
header{background:var(--coral);color:#fff;padding:18px max(5vw,16px)}header a{color:#fff;text-decoration:none;font:28px/1 "Do Hyeon","Noto Sans KR",sans-serif}
main{max-width:760px;margin:0 auto;padding:28px max(4vw,14px) 56px}h1{font:34px/1.15 "Do Hyeon","Noto Sans KR",sans-serif;margin:0 0 6px}
h2{font-size:18px;margin:28px 0 6px}p,li{color:var(--ink)}.meta{color:var(--mute);font-size:14px}ol,ul{padding-left:22px}
table{width:100%;border-collapse:collapse;font-size:14.5px;margin:8px 0}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}th{background:var(--card)}
.blank{background:#ffd16655;padding:0 4px;border-radius:4px}footer{border-top:1px solid var(--line);padding:18px;text-align:center;font-size:13px;color:var(--mute)}footer a{color:inherit}`;

const shell = (title, desc, body, site) => `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} - 우연톡</title><meta name="description" content="${desc}"><link rel="canonical" href="${site}">
<link href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@400;700&display=swap" rel="stylesheet"><style>${CSS}</style></head>
<body><header><a href="/">우연톡</a></header><main>${body}</main>
<footer><a href="/">우연톡</a> · <a href="/terms">이용약관</a> · <a href="/privacy">개인정보처리방침</a></footer></body></html>`;

module.exports = function pages({ SITE_URL, OPERATOR, CONTACT, IV_ON }) {
  const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const op = OPERATOR ? e(OPERATOR) : '<span class="blank">운영자 이름</span>';
  const mail = CONTACT ? e(CONTACT) : '<span class="blank">연락용 이메일</span>';

  const terms = shell('이용약관', '우연톡 익명 1:1 랜덤채팅 서비스 이용약관', `
<h1>이용약관</h1><p class="meta">시행일: ${EFFECTIVE}</p>
<h2>제1조 (목적)</h2><p>이 약관은 ${op}(이하 "운영자")가 제공하는 익명 1:1 랜덤채팅 서비스 "우연톡"(이하 "서비스")의 이용 조건과 절차, 운영자와 이용자의 권리와 의무를 정합니다.</p>
<h2>제2조 (이용 자격)</h2><p>서비스는 만 19세 이상(청소년보호법에 따라 그해 19세가 되는 사람 포함)만 이용할 수 있습니다. ${IV_ON ? '이용자는 휴대폰 본인인증으로 나이를 확인받아야 합니다.' : '이용자는 입장 전에 만 19세 이상임을 확인해야 하며, 운영자는 휴대폰 본인인증을 도입할 수 있습니다.'} 나이를 속여 이용한 경우 그 책임은 이용자에게 있습니다.</p>
<h2>제3조 (서비스 내용)</h2><p>서비스는 접속 중인 이용자 두 사람을 무작위로 연결해 텍스트로 대화할 수 있게 합니다. 운영자는 서비스의 내용을 바꾸거나 중단할 수 있으며, 중요한 변경은 서비스 화면에 미리 알립니다.</p>
<h2>제4조 (금지 행위)</h2><p>이용자는 다음 행위를 해서는 안 됩니다.</p>
<ol><li>음란한 대화, 성적 수치심을 주는 표현, 성매매나 조건만남을 권유하거나 유인하는 행위</li><li>욕설, 괴롭힘, 협박, 혐오 표현</li><li>자신이나 다른 사람의 연락처, 메신저 아이디, 주소 등 개인정보를 주고받거나 요구하는 행위</li><li>광고, 스팸, 다른 서비스로 이용자를 유도하는 행위</li><li>음란한 사진, 다른 사람의 얼굴이나 몸이 나온 사진, 상대의 동의 없이 찍은 사진, 다른 사람의 권리를 침해하는 사진을 보내는 행위 (불법촬영물과 아동·청소년성착취물은 법에 따라 처벌되며, 운영자는 수사기관에 협조합니다)</li><li>미성년자의 이용 또는 미성년자를 대상으로 한 모든 부적절한 행위</li><li>서비스의 정상적인 운영을 방해하는 행위와 그 밖의 법령을 위반하는 행위</li></ol>
<h2>제5조 (신고와 이용 제한)</h2><p>이용자는 금지 행위를 한 상대를 신고하거나 차단할 수 있습니다. 운영자는 신고 내용을 확인해 해당 이용자의 이용을 제한하거나 정지할 수 있으며, 범죄가 의심되는 경우 수사기관의 적법한 요청에 협조할 수 있습니다.</p>
<h2>제6조 (대화 내용과 사진, 운영자 열람)</h2><p><b>안전한 운영을 위해 운영자는 이용자 사이의 대화 내용과 주고받은 사진을 열람할 수 있습니다.</b> 이 사실은 입장 화면에 안내되며, 이용자는 이에 동의한 뒤에만 서비스를 이용할 수 있습니다. 대화 글은 7일, 사진은 약 6시간 동안 보관된 뒤 자동으로 삭제됩니다. 사진은 대화하는 두 사람이 모두 '사진 주고받기'를 켜고 서로 몇 마디를 나눈 뒤부터 보낼 수 있으며, 받은 사진은 흐리게 표시되어 이용자가 눌러야 보입니다. 자세한 내용은 <a href="/privacy">개인정보처리방침</a>을 따릅니다.</p>
<h2>제7조 (책임의 제한)</h2><p>서비스는 이용자 사이의 대화를 연결할 뿐이며, 이용자가 대화에서 주고받은 내용과 그로 인한 결과에 대해 운영자는 고의나 중대한 과실이 없는 한 책임을 지지 않습니다. 이용자는 대화 상대를 서비스 밖에서 만나거나 금전을 주고받지 않도록 주의해야 합니다.</p>
<h2>제8조 (유료 서비스)</h2><p>운영자가 유료 기능을 제공하는 경우 그 내용, 가격, 환불 조건을 구매 화면에 따로 알립니다.</p>
<h2>제9조 (약관의 변경)</h2><p>운영자는 관련 법령을 어기지 않는 범위에서 이 약관을 바꿀 수 있으며, 바뀐 약관은 시행 7일 전부터 서비스 화면에 알립니다. 이용자에게 불리한 변경은 30일 전부터 알립니다.</p>
<h2>제10조 (문의)</h2><p>서비스 이용과 관련한 문의는 ${mail} 로 보내 주세요.</p>
<p class="meta">부칙: 이 약관은 ${EFFECTIVE}부터 시행합니다.</p>`, SITE_URL + '/terms');

  const privacy = shell('개인정보처리방침', '우연톡 익명 1:1 랜덤채팅 서비스 개인정보처리방침', `
<h1>개인정보처리방침</h1><p class="meta">시행일: ${EFFECTIVE}</p>
<p>${op}(이하 "운영자")는 "우연톡"(이하 "서비스") 이용자의 개인정보를 개인정보 보호법에 따라 처리합니다. 서비스는 회원가입이 없으며, 실명이나 연락처를 받지 않습니다.</p>
<h2>1. 처리하는 개인정보와 목적</h2>
<table><tr><th>항목</th><th>목적</th><th>보관 기간</th></tr>
<tr><td>닉네임, 선택한 대화 주제</td><td>대화 상대에게 표시</td><td>접속이 끝나면 삭제</td></tr>
<tr><td>브라우저 식별값(무작위 번호), 접속 IP</td><td>차단·신고 처리, 부정 이용 방지, 접속 통계</td><td>접속 중에만 사용. 신고 기록에 포함된 경우 신고 기록과 같음</td></tr>
<tr><td>대화 내용(텍스트)</td><td>대화 전달, 안전한 운영을 위한 운영자 열람</td><td>최대 7일 보관 후 자동 삭제</td></tr>
<tr><td>주고받은 사진</td><td>대화 상대에게 전달, 안전한 운영을 위한 운영자 열람</td><td>서버 메모리에 약 6시간 보관 후 자동 삭제(디스크에 저장하지 않음). 보내기 전에 이용자의 기기에서 크기를 줄이며 촬영 위치 등 사진 속 정보(EXIF)를 지움</td></tr>
<tr><td>신고된 대화의 최근 20개 메시지, 신고 사유, 양쪽의 닉네임·식별값·IP</td><td>신고 처리, 이용 제한, 수사기관의 적법한 요청 대응</td><td>최근 신고 1,000건까지 보관하며, 오래된 것부터 삭제</td></tr>
<tr><td>매너 평가(좋았어요/별로였어요 횟수)</td><td>대화 상대에게 매너 점수 표시</td><td>마지막 평가 후 180일</td></tr>
${IV_ON ? '<tr><td>휴대폰 본인인증 결과 중 연계정보(CI)를 암호화한 값, 생년도</td><td>만 19세 이상 확인, 이용정지 대상 재가입 방지</td><td>이름·생년월일·전화번호는 저장하지 않음. 암호화 값은 이용권 유효기간(30일)과 이용정지 기록에만 사용</td></tr>' : ''}
</table>
<h2>2. 개인정보의 제3자 제공</h2><p>운영자는 이용자의 개인정보를 제3자에게 제공하지 않습니다. 다만 법령에 따라 수사기관이 적법한 절차로 요청하는 경우에는 예외로 합니다.</p>
<h2>3. 처리 위탁</h2>
<table><tr><th>받는 곳</th><th>맡기는 일</th></tr><tr><td>Render Services, Inc. (미국, 서버는 싱가포르)</td><td>서비스 서버와 저장소 운영</td></tr>
${IV_ON ? '<tr><td>(주)포트원 및 본인확인기관</td><td>휴대폰 본인인증</td></tr>' : ''}</table>
<h2>4. 이용자의 권리</h2><p>이용자는 자신의 개인정보에 대해 열람, 정정, 삭제, 처리정지를 요구할 수 있습니다. 서비스는 회원 계정이 없으므로, 요청 시 본인임을 확인할 수 있는 정보(접속 일시, 닉네임 등)를 함께 알려 주세요.</p>
<h2>5. 쿠키와 브라우저 저장소</h2><p>서비스는 브라우저 저장소에 무작위 식별값${IV_ON ? '과 본인인증 이용권' : ''}을 저장합니다. 브라우저 설정에서 사이트 데이터를 지우면 삭제됩니다. ${'광고가 표시되는 경우 광고 제공자(구글)가 쿠키를 사용할 수 있습니다.'}</p>
<h2>6. 안전성 확보 조치</h2><p>모든 통신은 HTTPS로 암호화되며, 운영자 화면은 비밀번호로 보호됩니다. 대화 내용은 원칙적으로 저장하지 않습니다.</p>
<h2>7. 개인정보 보호책임자</h2><p>이름: ${op}<br>연락처: ${mail}</p>
<p class="meta">이 방침은 ${EFFECTIVE}부터 시행합니다.</p>`, SITE_URL + '/privacy');

  return { terms, privacy };
};

// 운영자 화면
module.exports.admin = function admin({ esc, days, reps, bans, k, online, waiting, storeKind, IV_ON, ADS_ON, handled = new Set(), baseWords = [], extraWords = [] }) {
  const rid = r => String(r.id || ((r.at || '') + (r.target && r.target.cid || ''))).replace(/[^A-Za-z0-9:.-]/g, '').slice(0, 40);
  const open = reps.filter(r => !handled.has(rid(r))).length;
  const rows = days.map(([d, s]) => `<tr><td>${esc(d)}</td><td class="n">${+s.visitors || 0}</td><td class="n">${+s.visits || 0}</td><td class="n">${+s.matches || 0}</td><td class="n">${+s.messages || 0}</td><td class="n">${+s.reports || 0}</td><td class="n">${+s.peak || 0}</td></tr>`).join('');
  const banSet = new Set(bans);
  const repRows = reps.map(r => {
    const t = r.target || {}, f = r.reporter || {};
    const log = (r.log || []).map(m => `<div><b>${esc(m.from)}</b> ${esc(m.text)}</div>`).join('') || '<div class="mute">대화 없음</div>';
    const c = String(t.cid || '');
    const act = banSet.has(c) ? `<a class="btn ghost" href="/admin/unban?key=${k}&cid=${encodeURIComponent(c)}">정지 풀기</a>` : `<a class="btn" href="/admin/ban?key=${k}&back=1&cid=${encodeURIComponent(c)}">이용정지</a>`;
    const done = handled.has(rid(r));
    const mark = done ? '<span class="ok">확인함</span>' : `<a class="btn ghost" href="/admin/handle?key=${k}&id=${encodeURIComponent(rid(r))}">확인함 표시</a>`;
    return `<tr${done ? ' class="done"' : ''}><td>${esc(String(r.at || '').replace('T', ' ').slice(0, 16))}<br><span class="mute">UTC</span></td><td>${esc(r.reason)}</td><td><b>${esc(t.nick)}</b><br><span class="mute">${esc(c)}</span></td><td>${esc(f.nick)}</td><td class="log">${log}</td><td><div class="acts">${act}${mark}</div></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="mute">아직 신고가 없어요.</td></tr>';
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>우연톡 운영자</title><style>${CSS}
.n{text-align:right;font-variant-numeric:tabular-nums}.mute{color:var(--mute);font-size:13px}.wrap{overflow-x:auto}.log{max-width:340px;font-size:13.5px}
.kpi{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 4px}.kpi div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 16px}.kpi b{display:block;font-size:26px}
.acts{display:flex;flex-direction:column;gap:6px;align-items:flex-start}.ok{color:#1f9d57;font-weight:700;font-size:14px}tr.done td{opacity:.55}
.wf{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.wf input{min-height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;background:var(--bg);color:var(--ink)}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{border:1px solid var(--line);border-radius:99px;padding:4px 12px;font-size:14px}.chip a{color:var(--coral);margin-left:4px}
.btn{border:0;cursor:pointer;font-family:inherit;display:inline-block;background:var(--coral);color:#fff;border-radius:10px;padding:8px 12px;text-decoration:none;font-weight:700;font-size:14px;white-space:nowrap}.btn.ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}</style></head>
<body><header><a href="/">우연톡</a></header><main style="max-width:1100px">
<h1>운영자 화면</h1>
<div class="kpi"><div>지금 접속<b>${online}</b></div><div>대기 중<b>${waiting}</b></div><div>오늘 방문자<b>${+(days[0][1].visitors) || 0}</b></div><div>오늘 연결<b>${+(days[0][1].matches) || 0}</b></div><div>확인 안 한 신고<b>${open}</b></div></div>
<p class="mute">저장소: ${storeKind === 'kv' ? 'Render Key Value (서버를 다시 켜도 유지)' : '서버 메모리 (서버를 다시 켜면 사라짐)'} · 본인인증: ${IV_ON ? '켜짐' : '꺼짐'} · 광고: ${ADS_ON ? '켜짐' : '꺼짐'}</p>
<p><a class="btn" href="/admin/watch?key=${k}">진행 중·최근 대화 보기 →</a></p>
<h2>최근 14일 (한국 시간)</h2><div class="wrap"><table><tr><th>날짜</th><th>방문자</th><th>접속 수</th><th>대화 연결</th><th>메시지</th><th>신고</th><th>최대 동시 접속</th></tr>${rows}</table></div>
<h2 id="reports">신고 (최근 100건)</h2><div class="wrap"><table><tr><th>시각</th><th>사유</th><th>신고당한 사람</th><th>신고한 사람</th><th>최근 대화</th><th>조치</th></tr>${repRows}</table></div>
<p class="mute">이용정지 중: ${bans.length}명</p>
<h2 id="words">금지어</h2>
<p class="mute">대화에서 아래 단어는 * 로 가려져요. 기본 금지어는 코드에 들어 있고, 여기서 추가한 단어는 저장소에 보관돼요.</p>
<form class="wf" action="/admin/words" method="get"><input type="hidden" name="key" value="${esc(decodeURIComponent(k))}"><input name="add" maxlength="20" placeholder="추가할 단어" required aria-label="추가할 금지어"><button class="btn" type="submit">추가</button></form>
<div class="chips">${extraWords.map(w => `<span class="chip">${esc(w)} <a href="/admin/words?key=${k}&del=${encodeURIComponent(w)}" aria-label="${esc(w)} 삭제">삭제</a></span>`).join('') || '<span class="mute">추가한 금지어가 없어요.</span>'}</div>
<p class="mute">기본 금지어: ${baseWords.map(esc).join(', ')}</p>
<h2 id="backup">백업</h2>
<p class="mute">무료 저장소는 드물게 다시 시작되면 기록이 사라질 수 있어요. 가끔 백업 파일을 받아 두세요. 신고·이용정지·금지어·확인 표시가 들어가요.</p>
<div class="wf"><a class="btn" href="/admin/backup?key=${k}">백업 파일 받기</a>
<label class="btn ghost" style="cursor:pointer">백업 파일로 복원<input type="file" id="rf" accept="application/json,.json" hidden></label></div>
<p class="mute" id="rmsg" aria-live="polite"></p>
<script>document.getElementById('rf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const m=document.getElementById('rmsg');m.textContent='복원하는 중…';
try{const r=await (await fetch('/admin/restore?key=${k}',{method:'POST',headers:{'Content-Type':'application/json'},body:await f.text()})).json();m.textContent=r.ok?'복원했어요. 신고 '+(+r.reports||0)+'건을 되살렸어요. 새로고침하면 반영돼요.':'복원하지 못했어요. 우연톡 백업 파일이 맞는지 확인해 주세요.'}catch(err){m.textContent='복원하지 못했어요.'}}</script>
</main></body></html>`;
};

// 운영자: 진행 중 / 최근 대화 열람 (사진 포함). 입장 화면에 열람 사실을 명시하고 동의받은 뒤에만 운영.
module.exports.watch = function watch({ esc, live, ended, saved, k, on, havePhoto }) {
  const line = (cv, m) => {
    const mine = m.cid === cv.a.cid;
    const who = esc(m.nick || (mine ? cv.a.nick : cv.b.nick));
    let body;
    if (m.photoId) body = havePhoto(m.photoId)
      ? `<a href="/admin/photo?key=${k}&id=${esc(m.photoId)}" target="_blank" rel="noopener"><img src="/admin/photo?key=${k}&id=${esc(m.photoId)}" alt="전송된 사진"></a>`
      : '<span class="gone">[사진 · 보관 기간 지남]</span>';
    else body = esc(m.text || '');
    return `<div class="line ${mine ? 'l' : 'r'}"><span class="nm">${who}</span><span class="bd">${body}</span></div>`;
  };
  const card = (cv, badge) => `<div class="cv"><div class="cvh"><b>${esc(cv.a.nick)}</b> ↔ <b>${esc(cv.b.nick)}</b>${cv.tag ? ` · ${esc(cv.tag)}` : ''} ${badge}<span class="btns"><a class="mini" href="/admin/ban?key=${k}&back=1&cid=${encodeURIComponent(cv.a.cid)}">${esc(cv.a.nick)} 정지</a><a class="mini" href="/admin/ban?key=${k}&back=1&cid=${encodeURIComponent(cv.b.cid)}">${esc(cv.b.nick)} 정지</a></span></div><div class="msgs">${(cv.msgs || []).map(m => line(cv, m)).join('') || '<span class="mute">아직 대화 없음</span>'}</div></div>`;
  const savedRows = saved.map(c => `<div class="cv"><div class="cvh"><b>${esc(c.a)}</b> ↔ <b>${esc(c.b)}</b>${c.tag ? ` · ${esc(c.tag)}` : ''} <span class="mute">${esc(String(c.at || '').replace('T', ' ').slice(0, 16))} UTC</span></div><div class="msgs">${(c.msgs || []).map(m => `<div class="line"><span class="nm">${esc(m.nick)}</span><span class="bd">${esc(m.text || '')}</span></div>`).join('') || '<span class="mute">내용 없음</span>'}</div></div>`).join('') || '<p class="mute">보관된 대화 기록이 없어요.</p>';
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>우연톡 대화 모니터링</title><style>${CSS}
.top2{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.cv{border:1px solid var(--line);border-radius:14px;margin:12px 0;overflow:hidden}
.cvh{background:var(--card);padding:10px 14px;font-size:14.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.cvh .btns{margin-left:auto;display:flex;gap:6px}.mini{font-size:12.5px;border:1px solid var(--line);border-radius:8px;padding:3px 8px;text-decoration:none;color:var(--ink)}
.msgs{padding:10px 14px;display:flex;flex-direction:column;gap:6px}
.line{display:flex;gap:8px;align-items:flex-start;font-size:14.5px}.line.r{flex-direction:row-reverse;text-align:right}
.nm{color:var(--mute);font-size:12.5px;min-width:60px;flex:none}.line.r .nm{text-align:right}
.bd{overflow-wrap:anywhere}.bd img{max-width:220px;max-height:220px;border-radius:10px;display:block}
.gone{color:var(--mute);font-style:italic}.badge{background:#1fbf6b;color:#fff;border-radius:99px;padding:2px 10px;font-size:12px;font-weight:700}
.live{background:#ff5a3c}</style></head>
<body><header><a href="/admin?key=${k}">← 운영자 화면</a></header><main style="max-width:900px">
<div class="top2"><h1 style="margin:0">대화 모니터링</h1><label style="font-size:14px"><input type="checkbox" id="auto" checked> 자동 새로고침</label></div>
<p class="mute">진행 중인 대화와 사진이 실시간으로 보여요. 사진 원본은 서버 메모리에만 약 6시간 동안 보관된 뒤 자동으로 지워져요. 대화 글은 7일 보관돼요.${on ? '' : ' <b>지금 모니터링이 꺼져 있어요(MONITOR=off).</b>'}</p>
<h2>진행 중 (${live.length})</h2>${live.map(c => card(c, '<span class="badge live">진행 중</span>')).join('') || '<p class="mute">진행 중인 대화가 없어요.</p>'}
<h2>방금 끝난 대화 (사진 포함)</h2>${ended.map(c => card(c, '<span class="mute">끝남</span>')).join('') || '<p class="mute">없어요.</p>'}
<h2>최근 대화 기록 (텍스트, 7일 보관)</h2>${savedRows}
</main><script>let a=document.getElementById('auto');let t=setTimeout(()=>{if(a.checked)location.reload()},6000);a.onchange=()=>{if(!a.checked)clearTimeout(t)}</script></body></html>`;
};
