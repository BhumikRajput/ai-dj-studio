# Server

Express + Socket.io + Mongoose. See [root README](../README.md) for full setup.

```bash
cp .env.example .env
npm install
npm run dev
```

| Script | Notes |
|--------|-------|
| `npm run dev` | API with `--watch` |
| `npm test` | unit tests |
| `npm run seed` | demo tracks if catalog empty |
| `npm run seed:admin` | platform admin |
| `npm run seed:reset-db` | needs `RESET_DB_CONFIRM=yes` |
| `npm run load:votes` | socket load helper |