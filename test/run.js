// GASのコード（src/Code.gs）をそのまま読み込み、シートに依存しない関数をテストする
// 実行：node test/run.js
// ※ vm の中で作られた配列は別の世界の Array なので、比べるときは [...x] で作り直す
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { module: { exports: {} }, console, Date };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'Code.gs'), 'utf8'), ctx);
const f = ctx.module.exports;
const data = require('./sample-data.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ' + name);
  } catch (e) {
    console.error('  NG  ' + name + '\n' + e.stack);
    process.exitCode = 1;
  }
}

test('設定シートを読んだとき、各項目の値になる', () => {
  const s = f.parseSettings(data.settings);
  assert.strictEqual(s.testMode, true);
  assert.strictEqual(s.adminEmail, 'admin@example.com');
  assert.strictEqual(s.senderName, 'さくら料理教室（架空）');
  assert.strictEqual(s.reminderHour, 8);
  assert.strictEqual(s.slackEnabled, true);
});

test('テストモードの値が空のとき、テストモードになる', () => {
  const rows = data.settings.map((r) => (r[0] === 'テストモード' ? ['テストモード', ''] : r));
  assert.strictEqual(f.parseSettings(rows).testMode, true);
});

test('管理者メールが空のとき、エラーになる', () => {
  const rows = data.settings.map((r) => (r[0] === '管理者メール' ? ['管理者メール', ''] : r));
  assert.throws(() => f.parseSettings(rows), /管理者メール/);
});

test('テストモードのとき、宛先は管理者になる', () => {
  const s = f.parseSettings(data.settings);
  assert.strictEqual(f.resolveRecipient('customer@example.jp', s), 'admin@example.com');
  assert.strictEqual(
    f.resolveRecipient('customer@example.jp', { ...s, testMode: false }),
    'customer@example.jp',
  );
});

test('コースに合う返信文がないとき、「その他」の文面になる', () => {
  const t = f.parseTemplates(data.templates);
  assert.ok(f.findTemplate(t, 'パンづくりコース').subject.includes('パンづくり'));
  assert.ok(f.findTemplate(t, '存在しないコース').subject.includes('お申し込みありがとう'));
});

test('知らない差し込み文字があるとき、そのまま残る', () => {
  const out = f.renderTemplate('{{お名前}} 様 / {{ 希望日 }} / {{不明}}', {
    お名前: '架空 花子',
    希望日: '12月24日',
  });
  assert.strictEqual(out, '架空 花子 様 / 12月24日 / {{不明}}');
});

test('フォームが送信されたとき、名前・メール・コースを読み取れる', () => {
  const a = f.answerFromNamedValues(data.namedValues);
  assert.strictEqual(a.name, '架空 花子');
  assert.strictEqual(a.email, 'hanako@example.com');
  assert.strictEqual(a.course, 'パンづくりコース');
  assert.strictEqual(f.templateVars(a)['希望日'], '2026年12月24日（木）');
});

test('メールアドレスが空のとき、エラーになる', () => {
  assert.throws(
    () => f.answerFromNamedValues({ ...data.namedValues, メールアドレス: [''] }),
    /メールアドレス/,
  );
});

test('Slackの通知文を作るとき、メールアドレスは含まれない', () => {
  const a = f.answerFromNamedValues(data.namedValues);
  const msg = f.buildSlackMessage(a, 'https://docs.google.com/spreadsheets/d/xxx');
  assert.ok(msg.includes('架空 花子 様'));
  assert.ok(msg.includes('パンづくりコース'));
  assert.ok(!msg.includes('hanako@example.com'));
});

test('ご質問が80文字を超えるとき、Slackでは80文字で切られる', () => {
  const a = { ...f.answerFromNamedValues(data.namedValues), note: 'あ'.repeat(200) };
  assert.ok(f.buildSlackMessage(a).includes('あ'.repeat(80) + '…'));
});

test('返信済みの印があるとき、二度目は送らない', () => {
  assert.strictEqual(f.isAlreadySent(''), false);
  assert.strictEqual(f.isAlreadySent('2026-12-20 10:00'), true);
});

test('キャンセル・送信済みが混ざっているとき、翌日の未送信の予約だけが対象になる', () => {
  const targets = f.pickReminderTargets(data.answers, new Date(2026, 11, 23, 8, 0));
  assert.deepStrictEqual([...targets.map((t) => t.answer.name)], ['架空 花子', '見本 一郎']);
  assert.deepStrictEqual([...targets.map((t) => t.row)], [2, 5]); // シートの行番号
});

test('日付が文字列（2026/12/24）のとき、リマインド対象になる', () => {
  const rows = [
    data.answers[0],
    ['', '例示 健', 'ken@example.com', '2026/12/24', '和食の基本コース', '', '未対応', 'x', ''],
  ];
  assert.strictEqual(f.pickReminderTargets(rows, new Date(2026, 11, 23)).length, 1);
});

test('月末・年末をまたぐとき、翌日を正しく判定する', () => {
  const rows = [
    data.answers[0],
    [
      '',
      '例示 健',
      'ken@example.com',
      new Date(2027, 0, 1),
      '和食の基本コース',
      '',
      '未対応',
      'x',
      '',
    ],
  ];
  assert.strictEqual(f.pickReminderTargets(rows, new Date(2026, 11, 31)).length, 1);
});

console.log(`\n${passed} 件のテストが通りました`);
