# Googleフォームの申し込みに自動で返信し、Slackへ知らせ、前日にリマインドを送る（見本アプリ）

[![日本語](https://img.shields.io/badge/%E6%97%A5%E6%9C%AC%E8%AA%9E-0969da?style=for-the-badge)](./README.md) [![English](https://img.shields.io/badge/English-57606a?style=for-the-badge)](./README.en.md)

## これは何か

Googleフォームとスプレッドシートに組み込む自動化です。申し込みが届くと、**申込者へ自動返信**、**スタッフへSlackで通知**、**回答シートに対応状況の列**を追加し、**前日の朝にリマインドメール**を送ります。
「フォームの申し込みに気づくのが遅い」「受付メールを手で送っている」という困りごとに向けた見本です。

| 申し込みフォーム | 届いた自動返信（テストモード） |
|---|---|
| ![申し込みフォーム](docs/screenshots/1-form.png) | ![自動返信メール](docs/screenshots/2-auto-reply.png) |

回答シート：「対応状況」「自動返信」「リマインド」の列が自動で入ります（前日リマインドは翌日予約の2件だけに送信）。

![回答シート](docs/screenshots/3-sheet.png)

## 誰向けか

- 教室・サロン・イベントなどを運営していて、Googleフォームで申し込みを受けている人
- 受付メールやリマインドを手で送っている人

## できること

| 場面 | 自動で行うこと |
|---|---|
| フォームが送信されたとき | 申込者へ自動返信メール（**コースごとに文面を変える**）／Slackへ通知／「対応状況」を「未対応」にして選択肢（未対応・対応中・完了・キャンセル）を付ける |
| 毎朝（時刻は設定シートで変更） | 翌日に予約がある方へリマインドメール（キャンセルの方・送信済みの方には送らない） |
| エラーが起きたとき | 管理者へエラー内容をメールで通知 |

## やらないこと

- 最初は **テストモード** がオンで、メールは管理者のアドレスにしか届きません。お客様に送るのは、設定シートでテストモードを外したときだけです。
- 予約の空き枠の管理や、支払いは扱いません。
- **データはすべて架空**です（「さくら料理教室（架空）」は実在しません）。

## コードを触らずに運用できる

| シート | 変えられること |
|---|---|
| 設定 | テストモードのオン・オフ、管理者メール、差出人名、返信先、リマインドの時刻、Slack通知のオン・オフ |
| 返信文 | コースごとの件名・本文、リマインドの文面（`{{お名前}}` `{{希望日}}` `{{コース}}` を差し込めます） |

## 仕組み

```mermaid
flowchart LR
    F[Googleフォーム] -->|送信| S[回答シート]
    S -->|フォーム送信時のトリガー| G[Apps Script]
    G -->|コース別の返信文| M[申込者へ自動返信]
    G -->|Incoming Webhook| K[Slackへ通知]
    G -->|対応状況・送信記録| S
    T[毎朝のトリガー] --> G2[Apps Script]
    G2 -->|翌日の予約者だけ| R[リマインドメール]
```

## 安全のための工夫

| 工夫 | 理由 |
|---|---|
| テストモード（最初はオン。値が空でもオン扱い） | 設定中に、お客様へ誤ってメールが届かないように |
| 「自動返信」「リマインド」の列に送信日時を記録し、記録があれば送らない | 二重送信を防ぐ |
| 同時に送信されても順番に処理（LockService） | 申し込みが重なったときの取りこぼしを防ぐ |
| Slackの通知にメールアドレスを載せない | チャットに個人情報を広げない |
| SlackのWebhook URLはコードに書かず、スクリプトプロパティに保存 | URLが漏れると誰でも投稿できてしまうため |
| エラー時は管理者へメール | 止まったことに気づけるように |
| 差出人名と返信先（replyTo）を設定 | 迷惑メール扱いや、返信が届かない問題を防ぐ |
| トリガーを作り直す関数を用意 | トリガーは作った人のアカウントで動くため、担当者が変わったら作り直す |

## テスト

[![test](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/test.yml/badge.svg)](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/test.yml) [![secret-audit](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/secret-audit.yml/badge.svg)](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/secret-audit.yml)

シートやメールに依存しない部分（設定の読み込み、返信文の選び方と差し込み、Slackの文面、リマインド対象の選び方など）を関数に分け、Node.jsで14本のテストをしています（GitHub Actionsでも自動実行）。

```bash
npm test
```

主なテスト：テストモードでは管理者にだけ送る／設定が空なら安全側（テストモード）にする／コースに合う返信文がなければ「その他」を使う／Slackの文面にメールアドレスを含めない／翌日の予約だけを選び、キャンセル・送信済みは除く／年末（12/31→1/1）をまたいでも正しく判定する

## 動かし方（コピペで試す場合）

1. 新しいGoogleスプレッドシートを作る
2. 「拡張機能」→「Apps Script」を開き、`src/Code.gs` の中身を貼り付けて保存
3. スプレッドシートを再読み込みすると、メニューに「自動化」が出る
4. 「自動化」→「① 設定シートを作る」（初回は権限の確認が出ます）
5. 「自動化」→「② 申し込みフォームを作る」→ Apps Scriptの「実行ログ」にフォームのURLが出る
6. Slackに通知する場合：Slackアプリを作って Incoming Webhook のURLを発行し、Apps Scriptの「プロジェクトの設定」→「スクリプト プロパティ」に `SLACK_WEBHOOK_URL` として保存
7. 「自動化」→「③ 自動実行を設定する」
8. フォームから架空の内容で申し込むと、管理者のアドレスに「[テスト]」付きの自動返信が届き、Slackに通知が来る

本番で使うときは、「設定」シートのテストモードのチェックを外します。

### clasp で開発する場合

```bash
npm install -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json   # scriptId を書き換える
clasp push
```

## 上限と注意（2026年12月時点）

- メールの宛先数：無料のGoogleアカウントは1日100人、Google Workspaceは1日1,500人まで。申し込みが多い場合は事前に確認します。
- トリガーの合計実行時間：無料アカウントは1日90分まで。
- LINE Notifyは2025年3月で終了しているため使っていません。LINEで通知したい場合は Messaging API を使います（無料プランは月200通まで）。
- 最新の上限は[Apps Scriptの公式ページ](https://developers.google.com/apps-script/guides/services/quotas?hl=ja)で確認してください。

## 使った技術

Google Apps Script（SpreadsheetApp、FormApp、MailApp、UrlFetchApp、LockService、PropertiesService、トリガー）/ Slack Incoming Webhook / Node.js（テスト）/ clasp / GitHub Actions

エージェント（AI）向けのメモは英語のみです（`CONTEXT.md`、`docs/agents/`）。

---

作成：HRN（ポートフォリオ用のサンプル）
