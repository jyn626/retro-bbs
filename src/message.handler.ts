import { Socket } from "node:net";
import { CreateThreadMessage, LoginMessage, ProtocolMessage, RegisterMessage, ResponseMessage, ThreadCreatedMessage } from "./protocol";
import { ClientManager } from "./client.manager";
import { db, User } from './db'
import { hashString } from './hash'
import { CreateThreadSchema, RegisterSchema } from "./validation";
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

        const { boardId, title, body } = validationResult.data.payload

        // make sure the board exists before inserting the thread
        const getBoard = db.prepare('SELECT id FROM boards WHERE id = ?')
        const board = getBoard.get(boardId)

        if (board === undefined) {
            handleError(socket, data.id, 'ERROR board not found.')
            return
        }

        // use the logged in user when there is a session, otherwise store
        // the thread as anonymous (author_id is nullable for now)
        const session = clientManager.findUserIdBySocket(socket)
        const getUser = db.prepare('SELECT id FROM users WHERE id = ?')
        const user = session ? getUser.get(session.userId) : undefined
        const authorId = user === undefined ? null : session!.userId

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
                default:
                    socket.write('PONG\n')
            }
        },

        (err, rawLine) => {
            console.error('Invalid JSON from server:', err.message, '| Line:', rawLine);
        }
    )


}
