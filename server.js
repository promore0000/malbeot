// 우연톡 랜덤채팅 서버 — 외부 패키지 없이 Node.js 18 이상에서 실행됩니다.
// 실시간 전달: 서버 → 브라우저는 SSE(EventSource), 브라우저 → 서버는 fetch POST.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || '';          // 신고 열람용 비밀번호 (꼭 설정하세요)
const REPORT_FILE = process.env.REPORT_FILE || path.join(__dirname, 'reports.jsonl');
const SITE_URL = (process.env.SITE_URL || 'https://wooyeontalk.onrender.com').replace(/\/+$/, '');
// 구글 Search Console 소유권 확인 코드 (HTML 태그 방식의 content 값만)
const VERIFY = (process.env.GOOGLE_SITE_VERIFICATION || '').replace(/[^A-Za-z0-9_\-]/g, '');
const INDEX = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8')
  .split('%%SITE_URL%%').join(SITE_URL)
  .replace('%%VERIFY%%', VERIFY ? `<meta name="google-site-verification" content="${VERIFY}">` : '');
const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /events\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n</urlset>\n`;

// 휴대폰 본인인증 (포트원 V2). 세 값을 모두 넣으면 켜지고, 하나라도 없으면 지금처럼 체크박스로 확인합니다.
const PO_STORE = process.env.PORTONE_STORE_ID || '';
const PO_CHANNEL = process.env.PORTONE_CHANNEL_KEY || '';
const PO_SECRET = process.env.PORTONE_API_SECRET || '';
const PO_BASE = process.env.PORTONE_API_BASE || 'https://api.portone.io';
const IV_ON = !!(PO_STORE && PO_CHANNEL && PO_SECRET);
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_DAYS = 30;
const usedIv = new Set();          // 한 번 쓴 본인인증 번호는 다시 못 씀
const banned = new Set();          // 운영자가 이용 정지한 사람 (서버 재시작 시 초기화)

const b64 = s => Buffer.from(s).toString('base64url');
const sign = s => crypto.createHmac('sha256', TOKEN_SECRET).update(s).digest('base64url');
function makeToken(uid) {
  const body = b64(JSON.stringify({ u: uid, exp: Date.now() + TOKEN_DAYS * 864e5 }));
  return body + '.' + sign(body);
}
function readToken(t) {
  if (typeof t !== 'string' || t.length > 400) return null;
  const [body, sig] = t.split('.');
  if (!body || !sig) return null;
  const a = Buffer.from(sign(body)), b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() && typeof p.u === 'string' ? p : null; }
  catch (e) { return null; }
}
// 청소년보호법 기준: 그해 19세가 되는 사람부터 이용 가능 (연 나이)
function adultByYear(birthDate) {
  const m = /^(\d{4})-\d{2}-\d{2}$/.exec(String(birthDate || ''));
  if (!m) return false;
  const yearKST = new Date(Date.now() + 9 * 3600e3).getUTCFullYear();
  return yearKST - Number(m[1]) >= 19;
}
async function checkIdentity(id) {
  const r = await fetch(PO_BASE + '/identity-verifications/' + encodeURIComponent(id), {
    headers: { Authorization: 'PortOne ' + PO_SECRET },
  });
  if (!r.ok) return { error: 'lookup' };
  const iv = await r.json();
  if (iv.status !== 'VERIFIED' || !iv.verifiedCustomer) return { error: 'not_verified' };
  const c = iv.verifiedCustomer;
  if (!adultByYear(c.birthDate)) return { error: 'minor' };
  const key = c.ci || c.di || '';
  if (!key) return { error: 'no_ci' };
  const uid = crypto.createHmac('sha256', TOKEN_SECRET + ':uid').update(key).digest('hex').slice(0, 32);
  return { uid };
}

const TAGS = ['아무 얘기', '음악', '게임', '고민 상담', '영화·드라마', '공부·일'];
const BAD = ['씨발', '시발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '개새', '지랄', '섹스', '몸캠', '조건만남', '야동', '죽어'];

// sid(접속 하나) → 사용자 상태
const users = new Map();
// cid(브라우저 하나, 재접속해도 유지) → 차단한 cid 목록
const blocks = new Map();
const queue = []; // 대기 중인 sid
const ipConns = new Map();

function clean(t) {
  t = String(t || '').replace(/[\u0000-\u001f​-‏‪-‮]/g, '').slice(0, 150).trim();
  t = t.replace(/01[016789][\s.\-]*\d{3,4}[\s.\-]*\d{4}/g, '[연락처 가림]');
  t = t.replace(/(https?:\/\/|www\.)\S+/gi, '[링크 가림]');
  t = t.replace(/(카톡|카카오톡|오픈채팅|라인|텔레|인스타)\s*(아이디|id|ID)?\s*[:：]?\s*[A-Za-z0-9_.\-]{4,}/g, '[아이디 가림]');
  for (const w of BAD) t = t.split(w).join('*'.repeat(w.length));
  return t;
}
const okId = s => typeof s === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(s);

function send(u, event, data) {
  if (u && u.res) u.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
function isBlocked(a, b) {
  return (blocks.get(a.cid) || new Set()).has(b.cid) || (blocks.get(b.cid) || new Set()).has(a.cid);
}
function block(a, b) {
  if (!blocks.has(a.cid)) blocks.set(a.cid, new Set());
  blocks.get(a.cid).add(b.cid);
}
function unqueue(sid) {
  const i = queue.indexOf(sid);
  if (i >= 0) queue.splice(i, 1);
}

function match() {
  for (let i = 0; i < queue.length; i++) {
    const a = users.get(queue[i]);
    if (!a) { queue.splice(i--, 1); continue; }
    let best = -1;
    for (let j = i + 1; j < queue.length; j++) {
      const b = users.get(queue[j]);
      if (!b || b.cid === a.cid || isBlocked(a, b)) continue;
      if (a.last === b.cid && b.last === a.cid) continue; // 방금 대화한 상대는 건너뜀
      if (best < 0) best = j;
      if (b.tag === a.tag) { best = j; break; }        // 같은 주제를 먼저
    }
    if (best < 0) continue;
    const b = users.get(queue[best]);
    queue.splice(best, 1); queue.splice(i, 1); i--;
    const pairId = crypto.randomUUID();
    const log = [];
    a.partner = b.sid; b.partner = a.sid; a.pair = b.pair = { id: pairId, log };
    a.state = b.state = 'chat';
    send(a, 'matched', { nick: b.nick, tag: b.tag });
    send(b, 'matched', { nick: a.nick, tag: a.tag });
  }
}

function endChat(u, reason) {
  if (!u || !u.partner) return;
  const p = users.get(u.partner);
  u.last = p ? p.cid : null;
  u.partner = null; u.pair = null; u.state = 'idle';
  if (p) {
    p.last = u.cid; p.partner = null; p.pair = null; p.state = 'idle';
    send(p, 'ended', { reason });
  }
}

function stats() {
  const online = users.size, waiting = queue.length;
  for (const u of users.values()) send(u, 'stats', { online, waiting });
}
setInterval(stats, 3000);
setInterval(() => { for (const u of users.values()) if (u.res) u.res.write(': ping\n\n'); }, 20000);

function readBody(req) {
  return new Promise((ok, no) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 4000) { no(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } });
  });
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

// 예전 주소로 운영할 때: REDIRECT_TO에 새 주소를 넣으면 모든 접속을 새 주소로 넘깁니다
const REDIRECT_TO = (process.env.REDIRECT_TO || '').replace(/\/+$/, '');

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (REDIRECT_TO && /^https:\/\//.test(REDIRECT_TO)) {
    res.writeHead(301, { Location: REDIRECT_TO + url.pathname + url.search });
    return res.end();
  }
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    return res.end(INDEX);
  }
  if (req.method === 'GET' && url.pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(ROBOTS);
  }
  if (req.method === 'GET' && url.pathname === '/sitemap.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    return res.end(SITEMAP);
  }

  // 실시간 수신 통로
  if (req.method === 'GET' && url.pathname === '/events') {
    const sid = url.searchParams.get('sid');
    let cid = url.searchParams.get('cid');
    if (!okId(sid) || !okId(cid) || users.has(sid)) return json(res, 400, { error: 'bad id' });
    // 본인인증을 마친 사람은 사람 단위로 차단·이용정지가 걸리도록 인증 아이디를 씁니다
    const tok = IV_ON ? readToken(url.searchParams.get('token')) : null;
    if (tok) cid = 'v-' + tok.u;
    if ((ipConns.get(ip) || 0) >= 6) return json(res, 429, { error: 'too many' });
    ipConns.set(ip, (ipConns.get(ip) || 0) + 1);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    const u = { sid, cid, ip, res, verified: !!tok, state: 'idle', partner: null, pair: null, nick: '', tag: TAGS[0], lastMsg: 0, last: null };
    users.set(sid, u);
    send(u, 'stats', { online: users.size, waiting: queue.length });
    req.on('close', () => {
      endChat(u, '상대의 연결이 끊어졌어요.');
      unqueue(sid); users.delete(sid);
      ipConns.set(ip, Math.max(0, (ipConns.get(ip) || 1) - 1));
    });
    return;
  }

  // 본인인증 설정 (브라우저에 공개해도 되는 값만)
  if (req.method === 'GET' && url.pathname === '/config') {
    return json(res, 200, IV_ON ? { iv: true, storeId: PO_STORE, channelKey: PO_CHANNEL } : { iv: false });
  }

  // 운영자 이용정지: /admin/ban?key=비밀번호&cid=신고목록의cid
  if (req.method === 'GET' && url.pathname === '/admin/ban') {
    if (!ADMIN_KEY || url.searchParams.get('key') !== ADMIN_KEY) return json(res, 403, { error: 'forbidden' });
    const c = String(url.searchParams.get('cid') || '').slice(0, 80);
    if (!c) return json(res, 400, { error: 'cid' });
    banned.add(c);
    for (const x of users.values()) if (x.cid === c) { endChat(x, '상대의 연결이 끊어졌어요.'); unqueue(x.sid); send(x, 'banned', {}); }
    return json(res, 200, { ok: true, banned: banned.size });
  }

  // 운영자 신고 열람: /admin/reports?key=비밀번호
  if (req.method === 'GET' && url.pathname === '/admin/reports') {
    if (!ADMIN_KEY || url.searchParams.get('key') !== ADMIN_KEY) return json(res, 403, { error: 'forbidden' });
    let lines = [];
    try { lines = fs.readFileSync(REPORT_FILE, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch (e) {}
    return json(res, 200, { count: lines.length, reports: lines.slice(-200).reverse() });
  }

  if (req.method !== 'POST' || !url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });

  // 휴대폰 본인인증 결과 확인 → 30일짜리 이용권(token) 발급
  if (url.pathname === '/api/verify') {
    if (!IV_ON) return json(res, 400, { error: 'off' });
    let b; try { b = await readBody(req); } catch (e) { return json(res, 400, { error: 'bad body' }); }
    const id = String(b.identityVerificationId || '');
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(id) || usedIv.has(id)) return json(res, 400, { error: 'bad id' });
    let r; try { r = await checkIdentity(id); } catch (e) { r = { error: 'lookup' }; }
    if (r.error) return json(res, r.error === 'minor' ? 403 : 400, { error: r.error });
    usedIv.add(id);
    if (banned.has('v-' + r.uid)) return json(res, 403, { error: 'banned' });
    return json(res, 200, { token: makeToken(r.uid), days: TOKEN_DAYS });
  }
  let body;
  try { body = await readBody(req); } catch (e) { return json(res, 400, { error: 'bad body' }); }
  const u = users.get(body.sid);
  if (!u) return json(res, 400, { error: 'no session' });
  const act = url.pathname.slice(5);

  if (act === 'join') {
    if (banned.has(u.cid)) return json(res, 403, { error: 'banned' });
    if (IV_ON ? !u.verified : body.adult !== true) return json(res, 400, { error: 'adult' });
    endChat(u, '상대가 대화를 끝냈어요.');
    u.nick = clean(body.nick).slice(0, 12) || '익명';
    u.tag = TAGS.includes(body.tag) ? body.tag : TAGS[0];
    u.state = 'wait';
    unqueue(u.sid); queue.push(u.sid);
    match(); stats();
    return json(res, 200, { ok: true });
  }
  if (act === 'cancel') { unqueue(u.sid); u.state = 'idle'; return json(res, 200, { ok: true }); }
  if (act === 'leave') { endChat(u, '상대가 대화를 끝냈어요.'); return json(res, 200, { ok: true }); }

  const p = u.partner && users.get(u.partner);
  if (act === 'send') {
    if (!p) return json(res, 409, { error: 'no partner' });
    const now = Date.now();
    if (now - u.lastMsg < 600) return json(res, 429, { error: 'slow' });
    u.lastMsg = now;
    const text = clean(body.text);
    if (!text) return json(res, 400, { error: 'empty' });
    u.pair.log.push({ from: u.nick, cid: u.cid, text, at: now });
    if (u.pair.log.length > 40) u.pair.log.shift();
    send(p, 'msg', { text });
    return json(res, 200, { ok: true, text });
  }
  if (act === 'typing') { if (p) send(p, 'typing', { on: !!body.on }); return json(res, 200, { ok: true }); }
  if (act === 'block' || act === 'report') {
    if (!p) return json(res, 409, { error: 'no partner' });
    block(u, p);
    if (act === 'report') {
      const rep = { at: new Date().toISOString(), reason: clean(body.reason).slice(0, 30), reporter: { nick: u.nick, cid: u.cid, ip: u.ip }, target: { nick: p.nick, cid: p.cid, ip: p.ip }, log: u.pair.log.slice(-20) };
      fs.appendFile(REPORT_FILE, JSON.stringify(rep) + '\n', () => {});
    }
    endChat(u, '상대가 대화를 끝냈어요.');
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'unknown' });
});

server.listen(PORT, () => console.log(`우연톡 서버 실행 중: http://localhost:${PORT}`));
