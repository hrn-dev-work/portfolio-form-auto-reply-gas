# Stack

| Layer | Choice |
|-------|--------|
| Runtime | Google Apps Script (V8), container-bound to a spreadsheet |
| Services | SpreadsheetApp, FormApp, MailApp, UrlFetchApp, LockService, PropertiesService, triggers |
| Notifications | Slack Incoming Webhook (`SLACK_WEBHOOK_URL` script property) |
| Deploy | clasp (`.clasp.json` is local only; see `.clasp.json.example`) |
| Tests | Node.js, `test/run.js` loads `src/Code.gs` with `vm`; no Google APIs |
| CI | GitHub Actions: `test.yml`, `secret-audit.yml` |

## Commands

```bash
npm test
clasp push
```

## Formatting and lint

Prettier (`.prettierrc.json`) and ESLint `@eslint/js` recommended (`eslint.config.js`). CI runs `npm ci`, `npm run lint`, `npm run format:check`, `npm test`. Test names follow "〜のとき、〜になる".
