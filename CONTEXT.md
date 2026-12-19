# portfolio-form-auto-reply-gas

Portfolio sample: Google Apps Script bound to a spreadsheet. On form submit it sends an auto-reply, posts to Slack, and tracks status. A daily trigger sends next-day reminders. Test mode is on by default.

Detailed human docs live in `README.md` (ja) and `README.en.md` (en). This file is the domain glossary and implementation traps for agents. Read it plus `docs/agents/` before non-trivial work.

---

## Domain Language

**Response row**:
One form submission in the response sheet. Extra columns: 対応状況 (status), 自動返信 (auto-reply sent at), リマインド (reminder sent at).
_Avoid_: record, entry

**Settings sheet (設定)**:
Key/value settings editable by non-engineers: test mode, admin email, sender name, reply-to, reminder hour, Slack on/off.

**Reply text sheet (返信文)**:
Subject and body per course, plus reminder text. Placeholders: `{{お名前}}`, `{{希望日}}`, `{{コース}}`.

**Test mode**:
When on (or empty), every email goes to the admin address only, with a `[テスト]` subject prefix.

## System Architecture & Constraints

See [docs/agents/stack.md](docs/agents/stack.md).

## Implementation traps

- Empty or unreadable settings must fall back to test mode (fail safe).
- A non-empty 自動返信 / リマインド cell means "already sent". Never send twice.
- Wrap the submit handler in `LockService`.
- Slack text must not include email addresses.
- `SLACK_WEBHOOK_URL` lives in script properties only, never in code.
- Keep pure logic in functions exported via `module.exports` so `test/run.js` can test them in Node.
- All data is fictional. Use `@example.com` addresses.
