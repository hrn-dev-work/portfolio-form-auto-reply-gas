/**
 * 体験レッスン申し込みフォームの自動化（サンプル）
 *
 * できること
 *  1. フォーム送信時：申込者へ自動返信（コースごとに文面を変える）、Slackへ通知、対応状況の列を追加
 *  2. 毎朝：翌日に予約がある方へリマインドメール
 *  3. 失敗したとき：管理者へエラー通知メール
 *
 * 文面・送り先は「設定」「返信文」シートで変えられます（コードを触らずに運用できる）。
 * 最初は「テストモード」がオンで、メールは管理者のアドレスにしか届きません。
 * データはすべて架空です。
 */

const SHEET = {
  ANSWERS: 'フォームの回答 1',
  SETTINGS: '設定',
  TEMPLATES: '返信文',
};

// 回答シートの見出し（フォームの質問名と同じ）
const Q = {
  NAME: 'お名前',
  EMAIL: 'メールアドレス',
  DATE: '希望日',
  COURSE: 'コース',
  NOTE: 'ご質問・ご要望',
};

// 回答シートに自動で足す列
const EXTRA = {
  STATUS: '対応状況',
  REPLIED: '自動返信',
  REMINDED: 'リマインド',
};

const STATUSES = ['未対応', '対応中', '完了', 'キャンセル'];
const COURSES = ['和食の基本コース', 'パンづくりコース', '親子で楽しむお菓子コース'];

/* ======================================================================
 * メニュー・初期設定
 * ==================================================================== */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('自動化')
    .addItem('① 設定シートを作る（最初に1回）', 'setupSheets')
    .addItem('② 申し込みフォームを作る（最初に1回）', 'createSampleForm')
    .addItem('③ 自動実行を設定する', 'setupTriggers')
    .addSeparator()
    .addItem('リマインドを今すぐ送る', 'sendReminders')
    .addItem('Slack通知のテスト', 'testSlack')
    .addToUi();
}

/** 「設定」「返信文」シートを架空の初期値で作る */
function setupSheets() {
  const ss = SpreadsheetApp.getActive();
  const me = Session.getActiveUser().getEmail();

  const settings = ss.getSheetByName(SHEET.SETTINGS) || ss.insertSheet(SHEET.SETTINGS);
  settings.clear();
  settings.getRange(1, 1, 7, 3).setValues([
    ['項目', '値', '説明'],
    ['テストモード', true, 'オンの間は、申込者ではなく管理者のアドレスにだけ送ります'],
    ['管理者メール', me, '通知・エラー・テストモードのメールの届け先'],
    ['差出人名', 'さくら料理教室（架空）', '自動返信メールの差出人として表示される名前'],
    ['返信先', me, 'お客様が「返信」したときの宛先'],
    ['リマインドの時刻', 8, '毎朝この時刻（時）ごろに、翌日の予約者へ送ります'],
    [
      'Slack通知',
      true,
      'オフにするとSlackへ通知しません（URLはスクリプトプロパティ SLACK_WEBHOOK_URL）',
    ],
  ]);
  settings.getRange('B2').insertCheckboxes();
  settings.getRange('B7').insertCheckboxes();
  settings.getRange('A1:C1').setFontWeight('bold').setBackground('#e7f0fd');
  settings.setColumnWidth(1, 140).setColumnWidth(2, 260).setColumnWidth(3, 520);

  const templates = ss.getSheetByName(SHEET.TEMPLATES) || ss.insertSheet(SHEET.TEMPLATES);
  templates.clear();
  const footer =
    '\n\n※ご予約の変更・キャンセルは、このメールにご返信ください。\n\nさくら料理教室（架空）\n※このメールはポートフォリオ用のサンプルです。';
  templates.getRange(1, 1, 6, 3).setValues([
    ['コース', '件名', '本文（{{お名前}} {{希望日}} {{コース}} が使えます）'],
    [
      '和食の基本コース',
      '【さくら料理教室】体験レッスンのお申し込みありがとうございます',
      '{{お名前}} 様\n\n和食の基本コースの体験レッスンにお申し込みいただき、ありがとうございます。\n\n■ 日時：{{希望日}} 10:00〜12:00\n■ 持ち物：エプロン、三角巾、ハンドタオル' +
        footer,
    ],
    [
      'パンづくりコース',
      '【さくら料理教室】パンづくり体験のお申し込みありがとうございます',
      '{{お名前}} 様\n\nパンづくりコースの体験レッスンにお申し込みいただき、ありがとうございます。\n\n■ 日時：{{希望日}} 13:00〜15:30\n■ 持ち物：エプロン、持ち帰り用の袋' +
        footer,
    ],
    [
      '親子で楽しむお菓子コース',
      '【さくら料理教室】親子お菓子体験のお申し込みありがとうございます',
      '{{お名前}} 様\n\n親子で楽しむお菓子コースの体験レッスンにお申し込みいただき、ありがとうございます。\n\n■ 日時：{{希望日}} 10:30〜12:00\n■ 持ち物：エプロン（お子さまの分も）' +
        footer,
    ],
    [
      'リマインド',
      '【さくら料理教室】明日の体験レッスンのご案内',
      '{{お名前}} 様\n\n明日は{{コース}}の体験レッスンです。お会いできるのを楽しみにしています。\n\n■ 日時：{{希望日}}' +
        footer,
    ],
    [
      'その他',
      '【さくら料理教室】お申し込みありがとうございます',
      '{{お名前}} 様\n\nお申し込みいただき、ありがとうございます。担当者から改めてご連絡します。' +
        footer,
    ],
  ]);
  templates.getRange('A1:C1').setFontWeight('bold').setBackground('#e7f0fd');
  templates.getRange('C2:C6').setWrap(true);
  templates.setColumnWidth(1, 200).setColumnWidth(2, 380).setColumnWidth(3, 520);

  ss.toast('設定シートと返信文シートを作りました');
}

/** 架空の申し込みフォームを作り、このスプレッドシートにつなぐ */
function createSampleForm() {
  const ss = SpreadsheetApp.getActive();
  const form = FormApp.create('【架空】さくら料理教室 体験レッスン申し込み');
  form.setDescription('ポートフォリオ用のサンプルフォームです。実在の教室ではありません。');
  form.addTextItem().setTitle(Q.NAME).setRequired(true);
  form
    .addTextItem()
    .setTitle(Q.EMAIL)
    .setRequired(true)
    .setValidation(FormApp.createTextValidation().requireTextIsEmail().build());
  form.addDateItem().setTitle(Q.DATE).setRequired(true);
  form.addMultipleChoiceItem().setTitle(Q.COURSE).setChoiceValues(COURSES).setRequired(true);
  form.addParagraphTextItem().setTitle(Q.NOTE);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  SpreadsheetApp.flush();
  ss.toast('フォームを作りました。URLは実行ログに出ています');
  console.log('回答用URL: ' + form.getPublishedUrl());
  console.log('編集用URL: ' + form.getEditUrl());
}

/** トリガーを作り直す（担当者が変わったら、新しい担当者のアカウントで実行する） */
function setupTriggers() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers()
    .filter((t) => ['onFormSubmitHandler', 'sendReminders'].includes(t.getHandlerFunction()))
    .forEach((t) => ScriptApp.deleteTrigger(t));

  const hour = Number(readSettings().reminderHour) || 8;
  ScriptApp.newTrigger('onFormSubmitHandler').forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger('sendReminders').timeBased().everyDays(1).atHour(hour).create();
  ss.toast(`フォーム送信時の処理と、毎朝${hour}時ごろのリマインドを設定しました`);
}

/* ======================================================================
 * 1. フォーム送信時
 * ==================================================================== */

function onFormSubmitHandler(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30 * 1000); // 同時に送信されても順番に処理する
  try {
    const settings = readSettings();
    const sheet = e.range.getSheet();
    const row = e.range.getRow();
    const header = ensureExtraColumns(sheet);
    const answer = answerFromNamedValues(e.namedValues);

    const statusCell = sheet.getRange(row, header.indexOf(EXTRA.STATUS) + 1);
    statusCell.setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build(),
    );
    statusCell.setValue('未対応');

    // 二重送信の防止：すでに返信済みの印があれば送らない
    const repliedCell = sheet.getRange(row, header.indexOf(EXTRA.REPLIED) + 1);
    if (!isAlreadySent(repliedCell.getValue())) {
      const template = findTemplate(readTemplates(), answer.course);
      sendMail(settings, answer.email, template, answer);
      repliedCell.setValue(formatDateTime(new Date()) + (settings.testMode ? '（テスト）' : ''));
    }

    if (settings.slackEnabled) {
      postToSlack(buildSlackMessage(answer, sheet.getParent().getUrl()));
    }
  } catch (err) {
    notifyError('フォーム送信時の処理', err);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

/* ======================================================================
 * 2. 前日リマインド
 * ==================================================================== */

function sendReminders() {
  try {
    const settings = readSettings();
    const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET.ANSWERS);
    const header = ensureExtraColumns(sheet);
    const values = sheet.getDataRange().getValues();
    const template = findTemplate(readTemplates(), 'リマインド');

    const targets = pickReminderTargets(values, new Date());
    targets.forEach((t) => {
      sendMail(settings, t.answer.email, template, t.answer);
      sheet
        .getRange(t.row, header.indexOf(EXTRA.REMINDED) + 1)
        .setValue(formatDateTime(new Date()) + (settings.testMode ? '（テスト）' : ''));
    });

    SpreadsheetApp.getActive().toast(`リマインドを${targets.length}件送りました`);
    return targets.length;
  } catch (err) {
    notifyError('リマインド', err);
    throw err;
  }
}

/* ======================================================================
 * メール・Slack
 * ==================================================================== */

function sendMail(settings, customerEmail, template, answer) {
  const to = resolveRecipient(customerEmail, settings);
  const vars = templateVars(answer);
  let subject = renderTemplate(template.subject, vars);
  let body = renderTemplate(template.body, vars);
  if (settings.testMode) {
    subject = '[テスト] ' + subject;
    body =
      `（テストモードのため、本来の宛先 ${customerEmail} ではなく管理者に送っています）\n\n` + body;
  }
  MailApp.sendEmail({ to, subject, body, name: settings.senderName, replyTo: settings.replyTo });
}

function postToSlack(text) {
  const url = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL');
  if (!url) throw new Error('スクリプトプロパティ SLACK_WEBHOOK_URL が設定されていません');
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ text }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) {
    throw new Error(`Slack通知に失敗しました（${res.getResponseCode()}）`);
  }
}

function testSlack() {
  postToSlack('Slack通知のテストです（さくら料理教室・架空）');
  SpreadsheetApp.getActive().toast('Slackに送りました');
}

function notifyError(where, err) {
  try {
    const settings = readSettings();
    MailApp.sendEmail(
      settings.adminEmail,
      `[エラー] 申し込みフォームの自動化：${where}`,
      `${where}で次のエラーが起きました。\n\n${err && err.stack ? err.stack : err}\n\n${SpreadsheetApp.getActive().getUrl()}`,
    );
  } catch (e) {
    console.error('エラー通知にも失敗しました', e);
  }
}

/* ======================================================================
 * シートの読み書き
 * ==================================================================== */

function readSettings() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET.SETTINGS);
  if (!sheet)
    throw new Error(
      '「設定」シートがありません。メニューの「① 設定シートを作る」を実行してください',
    );
  return parseSettings(sheet.getDataRange().getValues());
}

function readTemplates() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET.TEMPLATES);
  if (!sheet)
    throw new Error(
      '「返信文」シートがありません。メニューの「① 設定シートを作る」を実行してください',
    );
  return parseTemplates(sheet.getDataRange().getValues());
}

/** 回答シートに「対応状況」「自動返信」「リマインド」の列がなければ足し、見出し行を返す */
function ensureExtraColumns(sheet) {
  let header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  [EXTRA.STATUS, EXTRA.REPLIED, EXTRA.REMINDED].forEach((name) => {
    if (!header.includes(name)) {
      sheet
        .getRange(1, header.length + 1)
        .setValue(name)
        .setFontWeight('bold');
      header = header.concat(name);
    }
  });
  return header;
}

/* ======================================================================
 * ここから下は、シートやメールに依存しない純粋な関数（Node.jsでテストする）
 * ==================================================================== */

/** 「設定」シートの値（2次元配列）を読みやすい形にする */
function parseSettings(values) {
  const map = {};
  values.slice(1).forEach((r) => {
    if (r[0] !== '') map[String(r[0]).trim()] = r[1];
  });
  const required = ['管理者メール', '差出人名'];
  required.forEach((k) => {
    if (!map[k]) throw new Error(`「設定」シートの「${k}」が空です`);
  });
  return {
    testMode: map['テストモード'] !== false && map['テストモード'] !== 'FALSE', // 迷ったら安全側（テストモード）
    adminEmail: String(map['管理者メール']).trim(),
    senderName: String(map['差出人名']).trim(),
    replyTo: String(map['返信先'] || map['管理者メール']).trim(),
    reminderHour: Number(map['リマインドの時刻']) || 8,
    slackEnabled: map['Slack通知'] === true || map['Slack通知'] === 'TRUE',
  };
}

/** 「返信文」シートの値を { コース名: {subject, body} } にする */
function parseTemplates(values) {
  const map = {};
  values.slice(1).forEach((r) => {
    if (r[0] !== '') map[String(r[0]).trim()] = { subject: String(r[1]), body: String(r[2]) };
  });
  return map;
}

/** コースに合う返信文を選ぶ。なければ「その他」 */
function findTemplate(templates, course) {
  const t = templates[course] || templates['その他'];
  if (!t) throw new Error(`「返信文」シートに「${course}」も「その他」もありません`);
  return t;
}

/** {{お名前}} などを置き換える。知らない差し込み名はそのまま残す */
function renderTemplate(text, vars) {
  return String(text).replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : m,
  );
}

/** フォームの回答（namedValues）を扱いやすい形にする */
function answerFromNamedValues(namedValues) {
  const get = (key) =>
    namedValues[key] && namedValues[key][0] !== undefined ? String(namedValues[key][0]).trim() : '';
  const answer = {
    name: get(Q.NAME),
    email: get(Q.EMAIL),
    date: get(Q.DATE),
    course: get(Q.COURSE),
    note: get(Q.NOTE),
  };
  if (!answer.email) throw new Error('メールアドレスが空の回答です');
  return answer;
}

function templateVars(answer) {
  return {
    お名前: answer.name,
    希望日: formatDateJa(answer.date),
    コース: answer.course,
  };
}

/** テストモードのときは管理者に送る */
function resolveRecipient(customerEmail, settings) {
  return settings.testMode ? settings.adminEmail : customerEmail;
}

/** 返信済みの印があるか */
function isAlreadySent(cellValue) {
  return cellValue !== '' && cellValue !== null && cellValue !== undefined;
}

/** Slackに送る文。メールアドレスなどの個人情報は載せない */
function buildSlackMessage(answer, sheetUrl) {
  const lines = [
    ':bell: *体験レッスンの申し込みがありました*',
    `• お名前：${answer.name} 様`,
    `• コース：${answer.course}`,
    `• 希望日：${formatDateJa(answer.date)}`,
  ];
  if (answer.note)
    lines.push(
      `• ご質問：${answer.note.length > 80 ? answer.note.slice(0, 80) + '…' : answer.note}`,
    );
  if (sheetUrl) lines.push(`<${sheetUrl}|回答シートを開く>`);
  return lines.join('\n');
}

/**
 * 翌日に予約があり、まだリマインドを送っていない行を選ぶ
 * @param {Array[]} values 回答シート全体（1行目は見出し）
 * @param {Date} today
 * @return {{row: number, answer: Object}[]} row はシートの行番号（1始まり）
 */
function pickReminderTargets(values, today) {
  const header = values[0];
  const col = (name) => header.indexOf(name);
  const tomorrow = dateKey(addDays(today, 1));
  const targets = [];

  values.slice(1).forEach((r, i) => {
    const date = toDate(r[col(Q.DATE)]);
    if (!date || dateKey(date) !== tomorrow) return;
    if (col(EXTRA.STATUS) >= 0 && r[col(EXTRA.STATUS)] === 'キャンセル') return;
    if (col(EXTRA.REMINDED) >= 0 && isAlreadySent(r[col(EXTRA.REMINDED)])) return;
    const email = String(r[col(Q.EMAIL)] || '').trim();
    if (!email) return;
    targets.push({
      row: i + 2,
      answer: {
        name: r[col(Q.NAME)],
        email,
        date,
        course: r[col(Q.COURSE)],
        note: r[col(Q.NOTE)] || '',
      },
    });
  });
  return targets;
}

/* ---------- 日付の小道具 ---------- */

function toDate(v) {
  if (v instanceof Date) return isNaN(v) ? null : v;
  if (typeof v === 'string' && /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(v.trim())) {
    const [y, m, d] = v.trim().split(/[-/]/).map(Number);
    return new Date(y, m - 1, d);
  }
  return null;
}

function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

function dateKey(date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function formatDateJa(v) {
  const d = toDate(v);
  if (!d) return String(v);
  const w = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${w}）`;
}

function formatDateTime(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* Node.js のテストから読み込むため（GASでは module がないので何もしない） */
if (typeof module !== 'undefined') {
  module.exports = {
    parseSettings,
    parseTemplates,
    findTemplate,
    renderTemplate,
    answerFromNamedValues,
    templateVars,
    resolveRecipient,
    isAlreadySent,
    buildSlackMessage,
    pickReminderTargets,
    toDate,
    formatDateJa,
  };
}
