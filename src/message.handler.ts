import { Socket } from "node:net";
import {
    CreateReplyMessage,
    CreateThreadMessage,
    GetThreadMessage,
    ListThreadsMessage,
    LoginMessage,
    ProtocolMessage,
    RegisterMessage,
    ReplyCreatedMessage,
    ReplySummary,
    ResponseMessage,
    ThreadCreatedMessage,
    ThreadDetailMessage,
    ThreadListMessage,
    ThreadSummary,
} from "./protocol";
import { ClientManager } from "./client.manager";
import { db, User } from './db'
import { hashString } from './hash'
import { CreateReplySchema, CreateThreadSchema, GetThreadSchema, ListThreadsSchema, RegisterSchema } from "./validation";
import { createJsonLineReader, sendJson } from "./framing";
import { server } from "./server";

const handlePing = (socket: Socket, id: number) => {
    socket.write(JSON.stringify({
        type: 'PONG',
        id,
        payload: {
            message: 'PONG',
            timestamps: Date.now().toString()
        }
    }) + '\n')
}

const handleError = (socket: Socket, id: number, message: string) => {
    socket.write(JSON.stringify({
        type: 'ERROR',
        id,
        payload: {
            message,
            timestamps: Date.now().toString()
        }
    }) + '\n')
}

interface ThreadRow {
    id: number;
    board_id: number;
    title: string;
    author_id: number | null;
    author_name: string | null;
    created_at: string;
    reply_count?: number;
}

interface ThreadDetailRow {
    id: number;
    board_id: number;
    title: string;
    body: string;
    author_id: number | null;
    author_name: string | null;
    created_at: string;
}

interface ReplyRow {
    id: number;
    thread_id: number;
    author_id: number | null;
    author_name: string | null;
    body: string;
    created_at: string;
}

const toThreadSummary = (row: ThreadRow): ThreadSummary => ({
    id: row.id,
    boardId: row.board_id,
    title: row.title,
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    replyCount: Number(row.reply_count ?? 0),
})

const toReplySummary = (row: ReplyRow): ReplySummary => ({
    id: row.id,
    threadId: row.thread_id,
    authorId: row.author_id,
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at,
})

// TODO: handle real accounts from the databse
const handleLogin = (
    socket: Socket,
    data: LoginMessage,
    clientManager: ClientManager
) : ResponseMessage | undefined => {
    // ! TODO: implement a database to store account\
    // ! for now this account is TEMPORARY
    const account = {
        username: 'jyn',
        password: '1212'
    }
    const { payload } = data;

    // type narrowing ProtocolMessage, so we'll get the LoginMessage Type
    if ("username" in data.payload && "password" in data.payload) {
        if (
            payload.username == account.username &&
            payload.password == account.password
        ) {
            clientManager.add(socket)

            const response: ResponseMessage = {
                type: 'RESPONSE',
                id: data.id,
                payload: {
                    message: 'Authenticated successfully.',
                    timestamps: Date.now().toString()
                }
            }

            socket.write(JSON.stringify(response) + '\n')

            // ! TODO: pass a real user id
            server.login(1, socket)

            return response;
        } else {
            handleError(socket, data.id, 'ERROR invalid credentials')
        }
    } else {
        handleError(socket, data.id, 'ERROR invalid credentials')
    }

}

const handleRegister = async (
    socket: Socket,
    data: RegisterMessage
): Promise<ResponseMessage | undefined>  => {
  try {
      if ("username" in data.payload && "password" in data.payload) {
        // extract credentials
        const { username, password } = data.payload;

        // if (!username || !password) {
        //       throw new Error('ERROR missing required fields.')
        // }

        // validate with zod
          const validationResult = RegisterSchema.safeParse(data);

        if (!validationResult.success) {
            // TODO: make error message human readable
            throw new Error(validationResult.error.flatten().fieldErrors.toString())
        }

        // check if username already exists
        const getUserByUsername = db.prepare('SELECT * FROM users WHERE username = ?')
        const result = getUserByUsername.get(username) as User | undefined

        if (result !== undefined) {
          throw new Error('ERROR username already exists.')
        }

        // hash password
        const hashedPassword = await hashString(password);

        // store the new user
        const insertUser = db.prepare('INSERT INTO users (username, password) VALUES (?,?)');
        insertUser.run(username, hashedPassword)
        console.log('User registered successfully.')

        const response: ResponseMessage = {
            type: 'RESPONSE',
            id: data.id,
            payload: {
                message: 'Registered successfully.',
                timestamps: Date.now().toString()
            }
        }

        // send response to client
        sendJson(socket, response)
        return response;
      }

  } catch (error) {
    if (error instanceof Error) {
        console.log('ERROR ' + error.message)
    }
      console.log('ERROR somethign went wrong in handleRegister function.')
  }
}

const handleCreateThread = (
    socket: Socket,
    data: CreateThreadMessage,
    clientManager: ClientManager
) => {
    try {
        const validationResult = CreateThreadSchema.safeParse(data)

        if (!validationResult.success) {
            handleError(socket, data.id, 'ERROR invalid thread data.')
            return
        }

        const session = clientManager.findUserIdBySocket(socket)

        if (session === undefined) {
            handleError(socket, data.id, 'ERROR you must be logged in to create a thread.')
            return
        }

        const { boardId, title, body } = validationResult.data.payload

        // make sure the board exists before inserting the thread
        const getBoard = db.prepare('SELECT id FROM boards WHERE id = ?')
        const board = getBoard.get(boardId)

        if (board === undefined) {
            handleError(socket, data.id, 'ERROR board not found.')
            return
        }

        // the hardcoded login does not always have a matching database row,
        // so fall back to an anonymous thread when that user is missing
        const getUser = db.prepare('SELECT id FROM users WHERE id = ?')
        const user = getUser.get(session.userId)
        const authorId = user === undefined ? null : session.userId

        const insertThread = db.prepare(
            'INSERT INTO threads (board_id, author_id, title, body) VALUES (?, ?, ?, ?)'
        )
        const result = insertThread.run(boardId, authorId, title, body)
        const threadId = Number(result.lastInsertRowid)

        const getThread = db.prepare('SELECT created_at FROM threads WHERE id = ?')
        const thread = getThread.get(threadId) as { created_at: string } | undefined

        const response: ThreadCreatedMessage = {
            type: 'THREAD_CREATED',
            id: data.id,
            payload: {
                threadId,
                boardId,
                authorId,
                title,
                body,
                createdAt: thread?.created_at ?? new Date().toISOString()
            }
        }

        sendJson(socket, response)
        console.log('Thread created successfully.')
    } catch (error) {
        console.log('ERROR something went wrong in handleCreateThread function.')
        if (error instanceof Error) {
            console.log('ERROR ' + error.message)
        }
        handleError(socket, data.id, 'ERROR failed to create thread.')
    }
}

const handleListThreads = (
    socket: Socket,
    data: ListThreadsMessage
) => {
    try {
        const validationResult = ListThreadsSchema.safeParse(data)

        if (!validationResult.success) {
            handleError(socket, data.id, 'ERROR invalid board id.')
            return
        }

        const { boardId } = validationResult.data.payload

        const rows = db.prepare(`
            SELECT t.id, t.board_id, t.title, t.author_id, u.username AS author_name, t.created_at,
                   (SELECT COUNT(*) FROM replies r WHERE r.thread_id = t.id) AS reply_count
            FROM threads t
            LEFT JOIN users u ON u.id = t.author_id
            WHERE t.board_id = ?
            ORDER BY t.created_at DESC, t.id DESC
        `).all(boardId) as unknown as ThreadRow[]

        const response: ThreadListMessage = {
            type: 'THREAD_LIST',
            id: data.id,
            payload: {
                boardId,
                threads: rows.map(toThreadSummary)
            }
        }

        sendJson(socket, response)
    } catch (error) {
        console.log('ERROR something went wrong in handleListThreads function.')
        if (error instanceof Error) {
            console.log('ERROR ' + error.message)
        }
        handleError(socket, data.id, 'ERROR failed to list threads.')
    }
}

const handleGetThread = (
    socket: Socket,
    data: GetThreadMessage
) => {
    try {
        const validationResult = GetThreadSchema.safeParse(data)

        if (!validationResult.success) {
            handleError(socket, data.id, 'ERROR invalid thread id.')
            return
        }

        const { threadId } = validationResult.data.payload

        const thread = db.prepare(`
            SELECT t.id, t.board_id, t.title, t.body, t.author_id, u.username AS author_name, t.created_at
            FROM threads t
            LEFT JOIN users u ON u.id = t.author_id
            WHERE t.id = ?
        `).get(threadId) as unknown as ThreadDetailRow | undefined

        if (thread === undefined) {
            handleError(socket, data.id, 'ERROR thread not found.')
            return
        }

        const replies = db.prepare(`
            SELECT r.id, r.thread_id, r.author_id, u.username AS author_name, r.body, r.created_at
            FROM replies r
            LEFT JOIN users u ON u.id = r.author_id
            WHERE r.thread_id = ?
            ORDER BY r.created_at ASC, r.id ASC
        `).all(threadId) as unknown as ReplyRow[]

        const response: ThreadDetailMessage = {
            type: 'THREAD_DETAIL',
            id: data.id,
            payload: {
                thread: {
                    id: thread.id,
                    boardId: thread.board_id,
                    title: thread.title,
                    body: thread.body,
                    authorId: thread.author_id,
                    authorName: thread.author_name,
                    createdAt: thread.created_at
                },
                replies: replies.map(toReplySummary)
            }
        }

        sendJson(socket, response)
    } catch (error) {
        console.log('ERROR something went wrong in handleGetThread function.')
        if (error instanceof Error) {
            console.log('ERROR ' + error.message)
        }
        handleError(socket, data.id, 'ERROR failed to load thread.')
    }
}

const handleCreateReply = (
    socket: Socket,
    data: CreateReplyMessage,
    clientManager: ClientManager
) => {
    try {
        const validationResult = CreateReplySchema.safeParse(data)

        if (!validationResult.success) {
            handleError(socket, data.id, 'ERROR invalid reply.')
            return
        }

        const session = clientManager.findUserIdBySocket(socket)

        if (session === undefined) {
            handleError(socket, data.id, 'ERROR you must be logged in to reply.')
            return
        }

        const { threadId, body } = validationResult.data.payload

        const thread = db.prepare('SELECT id FROM threads WHERE id = ?').get(threadId)

        if (thread === undefined) {
            handleError(socket, data.id, 'ERROR thread not found.')
            return
        }

        // the hardcoded login does not always have a matching database row,
        // so fall back to an anonymous reply when that user is missing
        const getUser = db.prepare('SELECT id FROM users WHERE id = ?')
        const user = getUser.get(session.userId)
        const authorId = user === undefined ? null : session.userId

        const insertReply = db.prepare(
            'INSERT INTO replies (thread_id, author_id, body) VALUES (?, ?, ?)'
        )
        const result = insertReply.run(threadId, authorId, body)
        const replyId = Number(result.lastInsertRowid)

        const reply = db.prepare(`
            SELECT r.id, r.thread_id, r.author_id, u.username AS author_name, r.body, r.created_at
            FROM replies r
            LEFT JOIN users u ON u.id = r.author_id
            WHERE r.id = ?
        `).get(replyId) as unknown as ReplyRow | undefined

        if (reply === undefined) {
            handleError(socket, data.id, 'ERROR failed to load the new reply.')
            return
        }

        const response: ReplyCreatedMessage = {
            type: 'REPLY_CREATED',
            id: data.id,
            payload: {
                reply: toReplySummary(reply)
            }
        }

        sendJson(socket, response)
        console.log('Reply created successfully.')
    } catch (error) {
        console.log('ERROR something went wrong in handleCreateReply function.')
        if (error instanceof Error) {
            console.log('ERROR ' + error.message)
        }
        handleError(socket, data.id, 'ERROR failed to create reply.')
    }
}

// TODO: complete all message types
export const messageHandler = (
    socket: Socket,
    clientManager: ClientManager
    ) => {
    // handle message base on its type

    createJsonLineReader(
        socket,
        (data: ProtocolMessage) => {
            console.log('Client received:', data);
            const type = data.type;
            switch (type) {
                case 'PING':
                    // socket.write('PONG\n')
                    handlePing(socket, data.id)
                    break;
                case 'LOGIN':
                    handleLogin(socket, data, clientManager)
                    break;
              case 'REGISTER':
                    // TODO: solve the error here
                    handleRegister(socket, data)
                    break;
                case 'CREATE_THREAD':
                    handleCreateThread(socket, data, clientManager)
                    break;
                case 'LIST_THREADS':
                    handleListThreads(socket, data)
                    break;
                case 'GET_THREAD':
                    handleGetThread(socket, data)
                    break;
                case 'CREATE_REPLY':
                    handleCreateReply(socket, data, clientManager)
                    break;
                default:
                    socket.write('PONG\n')
            }
        },

        (err, rawLine) => {
            console.error('Invalid JSON from server:', err.message, '| Line:', rawLine);
        }
    )


}
