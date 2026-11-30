# AI DJ Studio

Shared listening rooms: queue + upvotes, chat with a rolling mood score, Soundclash votes, and an AI DJ that picks the next track from Camelot/BPM rules and chat tone.

Stack: MongoDB, Express, React (Vite), Socket.io.

## Live demo

- **App:** [https://ai-dj-studio-eight.vercel.app](https://ai-dj-studio-eight.vercel.app)
- **API health:** [https://ai-dj-studio-api.onrender.com/api/health](https://ai-dj-studio-api.onrender.com/api/health)

Frontend on Vercel; API, Socket.io, and track media on Render. The free Render tier may sleep when idle—the first request after a while can take up to a minute to wake.

## Setup

Node 20+ and a MongoDB Atlas cluster (free tier is fine).

```bash
git clone <your-repo-url>
cd ai-dj-studio
npm run install:all
cp server/.env.example server/.env
cp client/.env.example client/.env
```

| Variable | File | Notes |
|----------|------|-------|
| `MONGODB_URI` | `server/.env` | required |
| `JWT_SECRET` | `server/.env` | required |
| `VITE_API_ORIGIN` | `client/.env` | defaults to `http://localhost:4000` |

Atlas: allow your IP under Network Access, use a connection string that includes the `ai-dj-studio` db name.

## Run

Two terminals (or `just dev` from the repo root on Windows if you have [just](https://github.com/casey/just)):

```bash
cd server && npm run dev    # http://localhost:4000
cd client && npm run dev    # http://localhost:5173
```

Register, create a lounge, open a second browser/incognito and join with the invite code. Host clicks **Start playback** once; you may need **Enable audio** because of autoplay policies.

Health: `GET http://localhost:4000/api/health`

## Tests

```bash
npm test
```

CI runs the same in `.github/workflows/ci.yml`.

## Repo layout

```
client/   React app
server/   API, sockets, demo mp3s in assets/audio/
```

While a lounge is live, queue state lives in `LoungeRuntime` in memory. Mongo holds users, tracks, lounge docs, and event logs; the server snapshots the queue instead of writing on every socket message.

Sockets: connect with `auth: { token: '<JWT>' }`, events look like `{ event, loungeId, payload, ts }`.

### Server scripts (from `server/`)

| Command | What it does |
|---------|----------------|
| `npm run seed:admin` | admin user `admin@aidjstudio.dev` |
| `npm run seed:reset-db` | wipe + re-seed tracks (`RESET_DB_CONFIRM=yes`) |
| `npm run load:votes` | quick socket vote load test |

Don't commit `.env` files.

MIT - see [LICENSE](LICENSE).