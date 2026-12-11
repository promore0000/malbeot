// 우연톡 자동 시험: `npm test`
// 서버를 임시 포트로 띄우고, 가상의 사용자들이 접속·대화·신고하는 과정을 확인합니다. 외부 패키지가 필요 없습니다.
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const assert = require('assert');

const PORT = 4300 + Math.floor(Math.random() * 500);
const BASE = `http://localhost:${PORT}`;
let server;

function post(act, body) {
  return fetch(`${BASE}/api/${act}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let n = 0;
const id = p => (p + String(++n).padStart(4, '0')).padEnd(20, 'x');

// 실시간 수신 통로(SSE)에 붙어 받은 이벤트를 모아 두는 가상 사용자
function user(name) {
  const sid = id('s'), cid = id('c');
  const u = { sid, cid, name, events: [], async join(tag, prof = {}) { return post('join', { sid, nick: name, tag, adult: true, terms: true, age: '25~34세', gender: '여성', ...prof }); } };
  u.wait = (ev, ms = 2000) => new Promise((ok, no) => {
    const t0 = Date.now();
    (function poll() {
      const i = u.events.findIndex(e => e.event === ev);
      if (i >= 0) return ok(u.events.splice(i, 1)[0].data);
      if (Date.now() - t0 > ms) return no(new Error(`${name}: ${ev} 이벤트가 오지 않음`));
      setTimeout(poll, 20);
    })();
  });
  return new Promise(ok => {
    http.get(`${BASE}/events?sid=${sid}&cid=${cid}`, res => {
      u.close = () => res.destroy();
      let buf = '';
      res.on('data', d => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = /event: (.*)/.exec(block), data = /data: (.*)/.exec(block);
          if (ev) u.events.push({ event: ev[1], data: data ? JSON.parse(data[1]) : null });
        }
      });
      setTimeout(() => ok(u), 100);
    });
  });
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('페이지와 검색용 파일이 열린다', async () => {
  for (const p of ['/', '/terms', '/privacy', '/robots.txt', '/sitemap.xml', '/healthz', '/manifest.webmanifest', '/og.png', '/icon.png']) {
    const r = await fetch(BASE + p);
    assert.strictEqual(r.status, 200, p);
  }
  const html = await (await fetch(BASE + '/')).text();
  assert.ok(!html.includes('%%'), '치환되지 않은 자리표시가 남아 있음');
});

test('운영자 화면은 비밀번호가 있어야 열린다', async () => {
  assert.strictEqual((await fetch(BASE + '/admin')).status, 403);
  assert.strictEqual((await fetch(BASE + '/admin?key=test-key')).status, 200);
});

test('두 사람이 연결되고, 연락처·욕설이 가려진다', async () => {
  const a = await user('수달'), b = await user('고래');
  await a.join('음악'); await b.join('음악');
  const m = await a.wait('matched');
  assert.strictEqual(m.nick, '고래');
  const r = await post('send', { sid: a.sid, text: '내 번호 010-1234-5678 시발' });
  assert.ok(r.ok);
  const got = await b.wait('msg');
  assert.ok(got.text.includes('[연락처 가림]') && !got.text.includes('시발'), got.text);
  a.close(); b.close();
});

test('같은 말 세 번 연속은 막힌다', async () => {
  const a = await user('a'), b = await user('b');
  await a.join(); await b.join(); await a.wait('matched');
  for (let i = 0; i < 2; i++) { assert.ok((await post('send', { sid: a.sid, text: 'ㅋㅋ' })).ok); await sleep(650); }
  assert.strictEqual((await post('send', { sid: a.sid, text: 'ㅋㅋ' })).error, 'repeat');
  a.close(); b.close();
});

test('대화 뒤 한 번만 평가할 수 있고, 다음 상대에게 매너가 보인다', async () => {
  const a = await user('a'), b = await user('b');
  await a.join(); await b.join(); await a.wait('matched');
  await post('send', { sid: a.sid, text: '안녕' });
  await post('leave', { sid: a.sid });
  assert.ok((await post('rate', { sid: b.sid, good: true })).ok);
  assert.strictEqual((await post('rate', { sid: b.sid, good: true })).error, 'nothing to rate');
  b.close();
  const c = await user('c');
  await a.join(); await c.join();
  const m = await c.wait('matched');
  assert.strictEqual(m.manner.up, 1);
  a.close(); c.close();
});

test('서로 다른 3명에게 신고받으면 24시간 정지된다', async () => {
  const bad = await user('광고봇');
  for (let i = 0; i < 3; i++) {
    const r = await user('신고자' + i);
    await bad.join(); await r.join(); await r.wait('matched');
    await post('send', { sid: bad.sid, text: '광고' + i }); await sleep(650);
    assert.ok((await post('report', { sid: r.sid, reason: '광고·스팸' })).ok);
    r.close(); await sleep(100);
  }
  await bad.wait('suspended');
  const j = await bad.join();
  assert.strictEqual(j.error, 'suspended');
  const list = await (await fetch(BASE + '/admin/reports?key=test-key')).json();
  assert.ok(list.count >= 3);
  bad.close();
});

test('운영자가 추가한 금지어가 바로 가려지고, 신고를 확인함으로 표시할 수 있다', async () => {
  await fetch(BASE + '/admin/words?key=test-key&add=' + encodeURIComponent('바나나'), { redirect: 'manual' });
  const a = await user('a'), b = await user('b');
  await a.join(); await b.join(); await a.wait('matched');
  await post('send', { sid: a.sid, text: '바나나 먹자' });
  assert.strictEqual((await b.wait('msg')).text, '*** 먹자');
  assert.ok((await post('report', { sid: b.sid, reason: '기타' })).ok);
  const list = await (await fetch(BASE + '/admin/reports?key=test-key')).json();
  const id = list.reports[0].id;
  assert.ok(id, '신고에 번호가 없음');
  await fetch(BASE + `/admin/handle?key=test-key&id=${id}`, { redirect: 'manual' });
  const page = await (await fetch(BASE + '/admin?key=test-key')).text();
  assert.ok(page.includes('확인함</span>') && page.includes('바나나'));
  await fetch(BASE + '/admin/words?key=test-key&del=' + encodeURIComponent('바나나'), { redirect: 'manual' });
  a.close(); b.close();
});

test('백업 파일을 받고 다시 올릴 수 있다', async () => {
  const r = await fetch(BASE + '/admin/backup?key=test-key');
  assert.strictEqual(r.status, 200);
  const d = await r.json();
  assert.ok(Array.isArray(d.reports) && Array.isArray(d.banned));
  d.reports.push({ id: 'restore-test', at: '2026-01-01T00:00:00Z', reason: '복원 시험', target: { cid: 'x' }, reporter: {}, log: [] });
  d.banned.push('restore-ban');
  const back = await (await fetch(BASE + '/admin/restore?key=test-key', { method: 'POST', body: JSON.stringify(d) })).json();
  assert.ok(back.ok && back.reports === 1, JSON.stringify(back));
  const after = await (await fetch(BASE + '/admin/backup?key=test-key')).json();
  assert.ok(after.banned.includes('restore-ban') && after.reports.some(x => x.id === 'restore-test'));
  assert.strictEqual((await fetch(BASE + '/admin/backup')).status, 403);
});

test('사진은 서로 켜고 몇 마디 나눈 뒤에만 오가고, 사진이 아니면 막힌다', async () => {
  const jpg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64');
  const a = await user('a'), b = await user('b');
  await a.join(); await b.join(); await a.wait('matched');
  assert.strictEqual((await post('photo', { sid: a.sid, data: jpg })).error, 'too_early');
  for (let i = 0; i < 3; i++) {
    await post('send', { sid: a.sid, text: 'a' + i }); await post('send', { sid: b.sid, text: 'b' + i }); await sleep(650);
  }
  assert.strictEqual((await post('photo', { sid: a.sid, data: jpg })).error, 'me_off');
  await post('photo_toggle', { sid: a.sid, on: true });
  assert.strictEqual((await post('photo', { sid: a.sid, data: jpg })).error, 'partner_off');
  await post('photo_toggle', { sid: b.sid, on: true });
  const fake = 'data:image/jpeg;base64,' + Buffer.from('<script>').toString('base64');
  assert.strictEqual((await post('photo', { sid: a.sid, data: fake })).error, 'bad_photo');
  assert.ok((await post('photo', { sid: a.sid, data: jpg })).ok);
  assert.strictEqual((await b.wait('photo')).src, jpg);
  assert.strictEqual((await post('photo', { sid: a.sid, data: jpg })).error, 'photo_slow');
  assert.ok((await post('report', { sid: b.sid, reason: '음란한 대화' })).ok);
  const list = await (await fetch(BASE + '/admin/reports?key=test-key')).json();
  const logText = JSON.stringify(list.reports[0].log);
  assert.ok(logText.includes('[사진 ') && !logText.includes('base64'), '신고 기록에 사진 원본이 들어가면 안 됨');
  a.close(); b.close();
});

test('운영자가 진행 중 대화와 전송된 사진을 볼 수 있다', async () => {
  assert.strictEqual((await fetch(BASE + '/admin/watch')).status, 403);
  const jpg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9, 9]).toString('base64');
  const a = await user('감시수달'), b = await user('감시고래');
  await a.join(); await b.join(); await a.wait('matched');
  await post('send', { sid: a.sid, text: '모니터링테스트메시지' });
  for (let i = 0; i < 3; i++) { await post('send', { sid: a.sid, text: 'x' + i }); await post('send', { sid: b.sid, text: 'y' + i }); await sleep(650); }
  await post('photo_toggle', { sid: a.sid, on: true }); await post('photo_toggle', { sid: b.sid, on: true });
  assert.ok((await post('photo', { sid: a.sid, data: jpg })).ok);
  const page = await (await fetch(BASE + '/admin/watch?key=test-key')).text();
  assert.ok(page.includes('모니터링테스트메시지'), '대화가 모니터링 화면에 안 보임');
  assert.ok(page.includes('감시수달') && page.includes('감시고래'));
  const idm = /\/admin\/photo\?id=([a-f0-9]+)/.exec(page);
  assert.ok(idm, '사진 링크가 없음');
  const img = await fetch(BASE + `/admin/photo?key=test-key&id=${idm[1]}`);
  assert.strictEqual(img.status, 200);
  assert.strictEqual(img.headers.get('content-type'), 'image/jpeg');
  assert.strictEqual((await fetch(BASE + `/admin/photo?id=${idm[1]}`)).status, 403);
  a.close(); b.close();
});

test('연령대·성별이 상대에게 보이고, 처음 정한 프로필은 바뀌지 않는다', async () => {
  const a = await user('프로필a'), b = await user('프로필b');
  assert.strictEqual((await post('join', { sid: a.sid, nick: 'x', adult: true, terms: true })).error, 'profile');
  assert.strictEqual((await post('join', { sid: a.sid, nick: 'x', adult: true, age: '25~34세', gender: '남성' })).error, 'terms');
  assert.strictEqual((await post('join', { sid: a.sid, nick: 'x', adult: true, terms: true, age: '14세', gender: '남성' })).error, 'profile');
  const j = await a.join(undefined, { age: '19~24세', gender: '남성' });
  assert.deepStrictEqual(j.profile, { age: '19~24세', gender: '남성' });
  await b.join(undefined, { age: '35~44세', gender: '여성' });
  const m = await b.wait('matched');
  assert.strictEqual(m.gender, '남성'); assert.strictEqual(m.age, '19~24세');
  await post('leave', { sid: a.sid });
  const again = await a.join(undefined, { age: '45세 이상', gender: '여성' });
  assert.deepStrictEqual(again.profile, { age: '19~24세', gender: '남성' }, '프로필이 바뀌면 안 됨');
  a.close(); b.close();
});

test('보안 헤더가 붙고, 운영자는 키로 쿠키를 받아 이후엔 키 없이 접근한다', async () => {
  const r = await fetch(BASE + '/');
  assert.ok(/default-src/.test(r.headers.get('content-security-policy') || ''), 'CSP 없음');
  assert.strictEqual(r.headers.get('x-frame-options'), 'DENY');
  assert.strictEqual(r.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(/strict-origin/.test(r.headers.get('referrer-policy') || ''), '공개 페이지 referrer-policy');
  const a = await fetch(BASE + '/admin?key=test-key', { redirect: 'manual' });
  assert.strictEqual(a.status, 200);
  assert.strictEqual(a.headers.get('referrer-policy'), 'no-referrer', '운영자 페이지는 no-referrer');
  const sc = a.headers.get('set-cookie') || '';
  assert.ok(/uy_admin=[a-f0-9]+/.test(sc) && /HttpOnly/i.test(sc) && /Secure/i.test(sc), '관리자 쿠키');
  const cookie = (/(uy_admin=[a-f0-9]+)/.exec(sc) || [])[1];
  // 키 없이 쿠키만으로 접근
  assert.strictEqual((await fetch(BASE + '/admin/watch', { headers: { cookie } })).status, 200);
  // 키도 쿠키도 없으면 막힘
  assert.strictEqual((await fetch(BASE + '/admin/watch')).status, 403);
  // 틀린 쿠키도 막힘
  assert.strictEqual((await fetch(BASE + '/admin', { headers: { cookie: 'uy_admin=deadbeef' } })).status, 403);
});

(async () => {
  server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT, ADMIN_KEY: 'test-key', KV_URL: '', RENDER: '', PORTONE_STORE_ID: '', REDIRECT_TO: '' }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise(ok => server.stdout.once('data', ok));
  let fail = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('통과  ' + name); }
    catch (e) { fail++; console.log('실패  ' + name + '\n      ' + e.message); }
  }
  server.kill();
  console.log(fail ? `\n${fail}개 실패` : `\n모두 통과 (${tests.length}개)`);
  process.exit(fail ? 1 : 0);
})();
