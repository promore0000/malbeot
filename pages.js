// 이용약관, 개인정보처리방침, 운영자 화면
'use strict';

const CSS = `:root{color-scheme:light dark;--bg:light-dark(#fff,#17110f);--ink:light-dark(#1d1a19,#f6efec);--mute:light-dark(#6d6461,#b3a7a2);--line:light-dark(#eee4e0,#3a2e2a);--card:light-dark(#fbf6f4,#221a17);--coral:#ff5a3c}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 "Noto Sans KR",system-ui,sans-serif}
header{background:var(--coral);color:#fff;padding:18px max(5vw,16px)}header a{color:#fff;text-decoration:none;font:28px/1 "Do Hyeon","Noto Sans KR",sans-serif}
main{max-width:760px;margin:0 auto;padding:28px max(4vw,14px) 56px}h1{font:34px/1.15 "Do Hyeon","Noto Sans KR",sans-serif;margin:0 0 6px}
h2{font-size:18px;margin:28px 0 6px}p,li{color:var(--ink)}.meta{color:var(--mute);font-size:14px}ol,ul{padding-left:22px}
table{width:100%;border-collapse:collapse;font-size:14.5px;margin:8px 0}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}th{background:var(--card)}
.blank{background:#ffd16655;padding:0 4px;border-radius:4px}footer{border-top:1px solid var(--line);padding:18px;text-align:center;font-size:13px;color:var(--mute)}footer a{color:inherit}`;

const shell = (title, desc, body, site, extra = '') => `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} - 우연톡</title><meta name="description" content="${desc}"><link rel="canonical" href="${site}">
<link href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@400;700&display=swap" rel="stylesheet"><style>${CSS}${extra}</style></head>
<body><header><a href="/">우연톡</a></header><main>${body}</main>
<footer><a href="/">우연톡</a> · <a href="/terms">이용약관</a> · <a href="/privacy">개인정보처리방침</a></footer></body></html>`;

module.exports = function pages({ SITE_URL, OPERATOR, CONTACT, IV_ON, RC_ON = false, ADS_ON = false }) {
  const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const op = OPERATOR ? e(OPERATOR) : '<span class="blank">운영자 이름</span>';
  const mail = CONTACT ? e(CONTACT) : '<span class="blank">연락용 이메일</span>';
  const { termsBody, privacyBody, DOC_CSS } = require('./legal')({ e, op, mail, IV_ON, RC_ON, ADS_ON, SITE_URL });
  const terms = shell('이용약관', '우연톡 익명 1:1 랜덤채팅 서비스 이용약관', termsBody, SITE_URL + '/terms', DOC_CSS);
  const privacy = shell('개인정보처리방침', '우연톡 익명 1:1 랜덤채팅 서비스 개인정보처리방침', privacyBody, SITE_URL + '/privacy', DOC_CSS);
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
