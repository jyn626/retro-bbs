export interface BaseMessage {
    id: number;
}

export interface PongMessage extends BaseMessage {
    type: "PONG",
    payload: {
        message: string;
        timestamps: string;
    },
}

export interface PingMessage extends BaseMessage {
    type: "PING",
    payload: {
        message: string;
        timestamps: string;
    },
}

export interface LoginMessage extends BaseMessage {
    type: "LOGIN",
    payload: {
        username: string;
        password: string;
    }
}

export interface RegisterMessage extends BaseMessage {
  type: "REGISTER",
  payload: {
    username: string;
    password: string;
  }
}

export interface CreateThreadMessage extends BaseMessage {
  type: "CREATE_THREAD",
  payload: {
    boardId: number;
    title: string;
    body: string;
  }
}

export interface ThreadCreatedMessage extends BaseMessage {
  type: "THREAD_CREATED",
  payload: {
    threadId: number;
    boardId: number;
    authorId: number | null;
    title: string;
    body: string;
    createdAt: string;
  }
}

export interface ResponseMessage extends BaseMessage {
    type: "RESPONSE",
    payload: {
        message: string;
        timestamps: string;
    }
}

export interface ErrorMessage extends BaseMessage {
    type: "ERROR",
    payload: {
        message: string;
        code: string;
    }
}

export type ProtocolMessage =
    | PongMessage
    | ErrorMessage
    | PingMessage
    | LoginMessage
    | RegisterMessage
    | ResponseMessage
    | CreateThreadMessage
    | ThreadCreatedMessage
