# Sample app: auto-reply to Google Form sign-ups, notify Slack, and send a reminder the day before

[![日本語](https://img.shields.io/badge/%E6%97%A5%E6%9C%AC%E8%AA%9E-57606a?style=for-the-badge)](./README.md) [![English](https://img.shields.io/badge/English-0969da?style=for-the-badge)](./README.en.md)

## What it is

An automation built into Google Forms and Google Sheets. When a sign-up arrives, it **sends the applicant an auto-reply**, **notifies staff on Slack**, **adds status columns to the response sheet**, and **sends a reminder email on the morning before** the booked day.
It is a sample for the problems "we notice form sign-ups too late" and "we send confirmation emails by hand".

| Sign-up form | Auto-reply received (test mode) |
|---|---|
| ![Sign-up form](docs/screenshots/1-form.png) | ![Auto-reply email](docs/screenshots/2-auto-reply.png) |

Response sheet: the "status", "auto-reply", and "reminder" columns are filled in automatically (the day-before reminder went only to the 2 bookings for the next day).

![Response sheet](docs/screenshots/3-sheet.png)

## Who it is for

- People who run classes, salons, or events and take sign-ups with Google Forms
- People who send confirmation or reminder emails by hand

## What you can do

| When | What happens automatically |
|---|---|
| A form is submitted | Auto-reply to the applicant (**text changes per course**) / Slack notice / status set to "not handled" with choices (not handled, in progress, done, cancelled) |
| Every morning (time set in the settings sheet) | Reminder email to people booked for the next day (not to cancelled or already reminded people) |
| An error occurs | Error details emailed to the admin |

## What it deliberately does not do

- **Test mode** is on at first, and email goes only to the admin address. Customers receive email only after you turn test mode off in the settings sheet.
- No booking-slot management and no payments.
- **All data is fictional** ("Sakura Cooking Class (fictional)" does not exist).

## Run it without touching code

| Sheet | What you can change |
|---|---|
| Settings | Test mode on/off, admin email, sender name, reply-to address, reminder time, Slack notice on/off |
| Reply text | Subject and body per course, reminder text (`{{お名前}}` name, `{{希望日}}` date, `{{コース}}` course can be inserted) |

## How it works

```mermaid
flowchart LR
    F[Google Form] -->|submit| S[Response sheet]
    S -->|on form submit trigger| G[Apps Script]
    G -->|reply text per course| M[Auto-reply to applicant]
    G -->|Incoming Webhook| K[Slack notice]
    G -->|status and send log| S
    T[Daily morning trigger] --> G2[Apps Script]
    G2 -->|only next-day bookings| R[Reminder email]
```

## Safety measures

| Measure | Reason |
|---|---|
| Test mode (on at first; an empty value counts as on) | No email reaches customers by mistake while you set things up |
| Send time is recorded in the "auto-reply" and "reminder" columns, and nothing is sent twice | Prevents duplicate emails |
| Simultaneous submissions are processed in order (LockService) | No sign-up is missed when they overlap |
| Slack notices do not include email addresses | Personal data does not spread into chat |
| The Slack webhook URL is stored in script properties, not in code | Anyone with the URL could post |
| Errors are emailed to the admin | You notice when it stops |
| Sender name and reply-to are set | Avoids spam filtering and lost replies |
| A function recreates the triggers | Triggers run under the account that created them, so recreate them when the owner changes |

## Tests

[![test](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/test.yml/badge.svg)](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/test.yml) [![secret-audit](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/secret-audit.yml/badge.svg)](https://github.com/hrn-dev-work/portfolio-form-auto-reply-gas/actions/workflows/secret-audit.yml)

Parts that do not depend on sheets or email (reading settings, choosing and filling reply text, Slack text, choosing reminder targets, etc.) are split into functions and covered by 14 tests in Node.js (also run automatically by GitHub Actions).

```bash
npm test
```

Main tests: in test mode, send only to the admin / empty settings fall back to the safe side (test mode) / if no reply text matches the course, use "other" / Slack text does not include the email address / choose only next-day bookings, excluding cancelled and already sent / correct across the year end (12/31 → 1/1)

## Getting started (copy and paste)

1. Create a new Google Spreadsheet
2. Open "Extensions" → "Apps Script", paste the contents of `src/Code.gs`, and save
3. Reload the spreadsheet. An "自動化" (Automation) menu appears
4. "自動化" → "① 設定シートを作る" (create settings sheets). The first run asks for permission
5. "自動化" → "② 申し込みフォームを作る" (create the form). The form URL appears in the Apps Script execution log
6. For Slack notices: create a Slack app, issue an Incoming Webhook URL, and save it as `SLACK_WEBHOOK_URL` under Apps Script "Project Settings" → "Script Properties"
7. "自動化" → "③ 自動実行を設定する" (set up triggers)
8. Submit fictional data through the form. The admin address receives an auto-reply marked "[テスト]" (test), and Slack gets a notice

For real use, uncheck test mode in the "設定" (settings) sheet.

### Developing with clasp

```bash
npm install -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json   # replace scriptId
clasp push
```

## Limits and notes (as of December 2026)

- Email recipients: 100 per day on a free Google account, 1,500 per day on Google Workspace. Check in advance if you expect many sign-ups.
- Total trigger run time: 90 minutes per day on a free account.
- LINE Notify ended in March 2025, so it is not used. To notify on LINE, use the Messaging API (free plan: 200 messages per month).
- Check the latest limits on the [official Apps Script quotas page](https://developers.google.com/apps-script/guides/services/quotas).

## Technologies used

Google Apps Script (SpreadsheetApp, FormApp, MailApp, UrlFetchApp, LockService, PropertiesService, triggers) / Slack Incoming Webhook / Node.js (tests) / clasp / GitHub Actions

Notes for agents (AI) are in English only (`CONTEXT.md`, `docs/agents/`).

---

Author: HRN (portfolio sample)
