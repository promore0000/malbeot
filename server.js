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
const SITE_URL = (process.env.SITE_URL || 'https://malbeot-hs93.onrender.com').replace(/\/+$/, '');
// 구글 Search Console 소유권 확인 코드 (HTML 태그 방식의 content 값만)
const VERIFY = (process.env.GOOGLE_SITE_VERIFICATION || '').replace(/[^A-Za-z0-9_\-]/g, '');
const INDEX = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8')
  .split('%%SITE_URL%%').join(SITE_URL)
  .replace('%%VERIFY%%', VERIFY ? `<meta name="google-site-verification" content="${VERIFY}">` : '');
const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /events\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n</urlset>\n`;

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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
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
    const sid = url.searchParams.get('sid'), cid = url.searchParams.get('cid');
    if (!okId(sid) || !okId(cid) || users.has(sid)) return json(res, 400, { error: 'bad id' });
    if ((ipConns.get(ip) || 0) >= 6) return json(res, 429, { error: 'too many' });
    ipConns.set(ip, (ipConns.get(ip) || 0) + 1);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    const u = { sid, cid, ip, res, state: 'idle', partner: null, pair: null, nick: '', tag: TAGS[0], lastMsg: 0, last: null };
    users.set(sid, u);
    send(u, 'stats', { online: users.size, waiting: queue.length });
    req.on('close', () => {
      endChat(u, '상대의 연결이 끊어졌어요.');
      unqueue(sid); users.delete(sid);
      ipConns.set(ip, Math.max(0, (ipConns.get(ip) || 1) - 1));
    });
    return;
  }

  // 운영자 신고 열람: /admin/reports?key=비밀번호
  if (req.method === 'GET' && url.pathname === '/admin/reports') {
    if (!ADMIN_KEY || url.searchParams.get('key') !== ADMIN_KEY) return json(res, 403, { error: 'forbidden' });
    let lines = [];
    try { lines = fs.readFileSync(REPORT_FILE, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch (e) {}
    return json(res, 200, { count: lines.length, reports: lines.slice(-200).reverse() });
  }

  if (req.method !== 'POST' || !url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });
  let body;
  try { body = await readBody(req); } catch (e) { return json(res, 400, { error: 'bad body' }); }
  const u = users.get(body.sid);
  if (!u) return json(res, 400, { error: 'no session' });
  const act = url.pathname.slice(5);

  if (act === 'join') {
    // TODO 정식 운영 전: 여기서 휴대폰 본인인증(PASS·NICE 등) 결과를 확인해 만 19세 이상만 통과시키세요.
    if (body.adult !== true) return json(res, 400, { error: 'adult' });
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
