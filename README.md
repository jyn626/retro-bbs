# Retro BBS

A terminal-based bulletin board system (BBS) with a keyboard-first interface, built with TypeScript, `blessed`, and SQLite.

## Introduction

This project is inspired by the aesthetics of early 2000s bulletin boards: CRT terminals, ASCII frames, cyan-on-black panels, and the feeling of dialing into a small online community. It is a modern take on that experience — a text UI in your terminal backed by a TCP server and a real database — rather than a history exhibit.

You can browse boards, start threads, open a thread to read its replies, and post replies of your own. Threads and replies are stored in SQLite, so they survive server and client restarts.

## Features

- **Terminal UI** built with [`blessed`](https://github.com/chjj/blessed): login/registration screens, a board list, a thread list, a thread detail view, and modal forms.
- **Persistent discussion board**: categories, boards, threads, and replies stored in SQLite.
- **Threaded conversations**: each thread has a title, body, author, timestamp, and a list of replies.
- **Request/response protocol** over TCP using newline-delimited JSON.
- **Schema validation** with [`zod`](https://zod.dev/) for incoming requests.
- **Password hashing** with [`argon2`](https://github.com/ranisalt/node-argon2) for registration.
- **Session tracking** in memory, with cleanup when a client disconnects.

## Tech stack

| Concern | Choice |
| --- | --- |
| Language | TypeScript (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| Runtime | Node.js 22.5+ (`node:net`, built-in `node:sqlite`) |
| TUI | `blessed` |
| Transport | TCP on `127.0.0.1:6678` |
| Wire format | Newline-delimited JSON (JSON Lines) |
| Validation | `zod` |
| Password hashing | `argon2` (argon2id) |
| Database | SQLite via `node:sqlite` (`DatabaseSync`), file `app.db` |

> `node:sqlite` is still marked experimental in Node.js, so you may see an `ExperimentalWarning` when the server starts.

## Getting started

### Prerequisites

- Node.js 22.5 or newer (for the built-in `node:sqlite` module)
- npm

### Install

```bash
npm install
```

### Run

The server and the TUI client are separate processes. Start the server first, then the client in a second terminal.

```bash
# terminal 1 — TCP server
npm run dev

# terminal 2 — terminal UI
npm run screen
```

The server listens on `127.0.0.1:6678` and creates/opens `app.db` in the current working directory on startup, seeding the default categories and boards if they are missing.

### Log in

The current demo login is the temporary account:

```
username: jyn
password: 1212
```

Registration is implemented and stores passwords hashed with argon2, but logging in against registered accounts is still on the roadmap (see [Current limitations](#current-limitations)).

## Using the board

After logging in, the discussion board is shown.

| Screen | Keys |
| --- | --- |
| Login / registration | `Tab` next field, `Enter` submit, `1` back to menu, `Esc` / `Ctrl-C` quit |
| Boards panel | `↑` / `↓` navigate, `Enter` load threads, `n` new thread |
| Threads panel | `↑` / `↓` navigate, `Enter` open thread, `n` new thread, `b` back to boards |
| Thread detail | `↑` / `↓` scroll, `r` reply, `b` back to threads |
| New thread / reply form | `Tab` next field, `Ctrl-S` submit, buttons are clickable |

Boards are grouped under category headings (General, Technology, Music); headings are not selectable for posting. The thread list only shows threads for the board you loaded.

## Architecture

At a high level there are two processes talking over a TCP socket:

```
┌───────────────────────────────┐        newline-delimited JSON        ┌───────────────────────────────┐
│        blessed TUI client     │  ───────────────────────────────▶    │        Node.js TCP server     │
│                               │                                      │                               │
│  src/ui/main.ts               │  ◀───────────────────────────────    │  src/server.ts                │
│  src/ui/board.ts              │         127.0.0.1:6678                │  src/message.handler.ts       │
└───────────────────────────────┘                                      └───────────────┬───────────────┘
                                                                                       │
                                                                         ┌─────────────▼─────────────┐
                                                                         │  SQLite (node:sqlite)     │
                                                                         │  app.db                   │
                                                                         └───────────────────────────┘
```

### Layers

1. **Transport — `src/server.ts` / `src/client.ts`**
   `server.ts` boots a `net.Server`, accepts connections, wires each socket to the message handler, and removes the client's session on `end` and `error` (the socket is destroyed on timeout). `client.ts` opens the single client socket used by the UI.

2. **Framing — `src/framing.ts`**
   Every message is one JSON object followed by `\n`. `sendJson` serializes with the trailing newline; `createJsonLineReader` buffers incoming chunks and emits one parsed object per line. This handles TCP packet fragmentation without a length-prefix protocol.

3. **Protocol — `src/protocol.ts`**
   TypeScript interfaces for every message plus the `ProtocolMessage` union. Each message has the shape:

   ```json
   { "id": 42, "type": "CREATE_REPLY", "payload": { "threadId": 1, "body": "hello" } }
   ```

   The `id` lets a response be correlated with its request.

4. **Validation — `src/validation.ts`**
   `zod` schemas for the message types that mutate state (`REGISTER`, `CREATE_THREAD`, `LIST_THREADS`, `GET_THREAD`, `CREATE_REPLY`), plus a `ProtocolSchema` discriminated union for whole-message validation.

5. **Dispatch and handlers — `src/message.handler.ts`**
   `messageHandler` reads JSON lines from a socket and switches on `type`:
   - `LOGIN` / `REGISTER` — authentication and account creation
   - `CREATE_THREAD` — validate, require a session, check the board exists, insert the thread
   - `LIST_THREADS` — list one board's threads with reply counts
   - `GET_THREAD` — fetch a thread body and all of its replies
   - `CREATE_REPLY` — validate, require a session, check the thread exists, insert the reply
   - `PING` — respond with `PONG`

   Handlers query the database directly through prepared statements and send a typed response back over the same socket.

6. **Persistence — `src/db/index.ts`**
   Opens `./app.db` with `DatabaseSync`, creates the schema with `CREATE TABLE IF NOT EXISTS`, and seeds the default categories and boards. The `db` export is shared by the handlers. See [Data model](#data-model).

7. **Sessions — `src/client.manager.ts`**
   `ClientManager` keeps an in-memory `Map<{ userId }, Socket>`. `server.login` adds a session, `server.logout` removes one, and disconnects clean up by socket.

8. **UI — `src/ui/main.ts` and `src/ui/board.ts`**
   `main.ts` builds the `blessed` screen, the main menu, and the login/registration forms, then wires the board to the socket. `board.ts` owns the discussion board: board list, thread list, thread detail box, and the new-thread/reply dialogs. Responses from the server are applied in the `createJsonLineReader` callback in `main.ts`.

### Request lifecycle

Example: posting a reply.

```
User presses r → types → Ctrl-S
        │
        ▼
board.ts calls onCreateReply({ threadId, body })
        │
        ▼
main.ts writes {"type":"CREATE_REPLY", ...} + "\n" to the socket
        │
        ▼
server.ts (per-socket) → createJsonLineReader → messageHandler
        │
        ▼
handleCreateReply: zod validate → find session → check thread → INSERT INTO replies
        │
        ▼
server sends {"type":"REPLY_CREATED", "payload":{ "reply": ... }} + "\n"
        │
        ▼
main.ts switch → board.addReply(reply) → re-render thread detail
```

## Data model

SQLite tables created in `src/db/index.ts`:

| Table | Columns | Notes |
| --- | --- | --- |
| `users` | `id`, `username`, `password` | `password` stores an argon2 hash for registered users |
| `categories` | `id`, `name` | Seeded with General, Technology, Music |
| `boards` | `id`, `category_id`, `name` | Seeded with Introductions, Programming, Networking, Retro Setups, Music Recommendations |
| `threads` | `id`, `board_id`, `author_id`, `title`, `body`, `created_at` | `board_id` cascades on delete; `author_id` is nullable and set to `NULL` if the author is deleted |
| `replies` | `id`, `thread_id`, `author_id`, `body`, `created_at` | Cascades when a thread is deleted |

Posts may have no author (`author_id = NULL`) when the session does not map to a row in `users`; the UI displays these as `anonymous`.

## Protocol reference

| Type | Direction | Purpose |
| --- | --- | --- |
| `PING` / `PONG` | client → server / server → client | Connectivity check and keepalive exercise |
| `LOGIN` / `RESPONSE` / `ERROR` | client → server / server → client | Authenticate; report success or failure |
| `REGISTER` / `RESPONSE` / `ERROR` | client → server / server → client | Create an account |
| `CREATE_THREAD` / `THREAD_CREATED` | client → server / server → client | Start a thread in a board |
| `LIST_THREADS` / `THREAD_LIST` | client → server / server → client | List a board's threads with reply counts |
| `GET_THREAD` / `THREAD_DETAIL` | client → server / server → client | Fetch a thread and its replies |
| `CREATE_REPLY` / `REPLY_CREATED` | client → server / server → client | Add a reply to a thread |

## Project layout

```
src/
  server.ts             TCP server bootstrap, session lifecycle
  client.ts             shared client socket
  message.handler.ts    request dispatch and all handlers
  protocol.ts           message interfaces and ProtocolMessage union
  validation.ts         zod schemas
  framing.ts            newline-delimited JSON read/write
  client.manager.ts     in-memory session map
  db/
    index.ts            SQLite schema, seed data, exported db
  hash/
    index.ts            argon2 password hashing helper
  ui/
    main.ts             blessed screen, menu, login/registration, socket wiring
    board.ts            discussion board UI (boards, threads, replies)
  __tests__/
    message.test.ts     Jest placeholder (currently commented out)
```

### npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the TCP server with `tsx --watch` |
| `npm run screen` | Start the `blessed` TUI client with `tsx --watch` |
| `npm run client` | Start the headless client socket |
| `npm test` | Run Jest |

## Testing

Jest and `ts-jest` are configured (`jest.config.js`), but the only test file is currently a commented-out placeholder. There is no automated test suite yet; features have been verified with end-to-end socket scripts against a throwaway database.

## Current limitations

These are known rough edges in the current iteration, not parts of the intended design:

- **Temporary login.** `LOGIN` only accepts the hardcoded `jyn` / `1212` account. Registration stores hashed credentials, but login does not yet check the `users` table.
- **Hardcoded user identity.** On successful login the server assigns user id `1`. If that id does not exist in `users`, new posts are stored as anonymous.
- **In-memory sessions.** Sessions live in a `Map` and are lost when the server restarts.
- **Fixed network location.** The server always binds `127.0.0.1:6678`; there is no configuration yet.
- **Single server, local only.** There is no TLS, rate limiting, or multi-server support.
- **UI wiring.** The discussion board is the active screen after login; the original main menu is still reachable with `1`.

## License

This project is licensed under the [MIT licence](LICENSE)
