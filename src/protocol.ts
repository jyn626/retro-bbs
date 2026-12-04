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

export interface ThreadSummary {
  id: number;
  boardId: number;
  title: string;
  authorId: number | null;
  authorName: string | null;
  createdAt: string;
  replyCount: number;
}

export interface ReplySummary {
  id: number;
  threadId: number;
  authorId: number | null;
  authorName: string | null;
  body: string;
  createdAt: string;
}

export interface ThreadDetail {
  id: number;
  boardId: number;
  title: string;
  body: string;
  authorId: number | null;
  authorName: string | null;
  createdAt: string;
}

export interface ListThreadsMessage extends BaseMessage {
  type: "LIST_THREADS",
  payload: {
    boardId: number;
  }
}

export interface ThreadListMessage extends BaseMessage {
  type: "THREAD_LIST",
  payload: {
    boardId: number;
    threads: ThreadSummary[];
  }
}

export interface GetThreadMessage extends BaseMessage {
  type: "GET_THREAD",
  payload: {
    threadId: number;
  }
}

export interface ThreadDetailMessage extends BaseMessage {
  type: "THREAD_DETAIL",
  payload: {
    thread: ThreadDetail;
    replies: ReplySummary[];
  }
}

export interface CreateReplyMessage extends BaseMessage {
  type: "CREATE_REPLY",
  payload: {
    threadId: number;
    body: string;
  }
}

export interface ReplyCreatedMessage extends BaseMessage {
  type: "REPLY_CREATED",
  payload: {
    reply: ReplySummary;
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
    | ListThreadsMessage
    | ThreadListMessage
    | GetThreadMessage
    | ThreadDetailMessage
    | CreateReplyMessage
    | ReplyCreatedMessage
