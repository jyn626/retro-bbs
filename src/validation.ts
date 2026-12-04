import { z } from 'zod'

const PingSchema = z.object({
    type: z.literal('PING'),
    id: z.number(),
    payload: z.object({
        message: z.string(),
        timestamps: z.string(),
    })
})

const LoginSchema = z.object({
    type: z.literal('LOGIN'),
    id: z.number(),
    payload: z.object({
        username: z.string(),
        password: z.string()
    })
})

export const RegisterSchema = z.object({
    type: z.literal('REGISTER'),
    id: z.number(),
    payload: z.object({
        username: z.string(),
        password: z.string()
    })
})

export const CreateThreadSchema = z.object({
    type: z.literal('CREATE_THREAD'),
    id: z.number(),
    payload: z.object({
        boardId: z.number().int().positive(),
        title: z.string().trim().min(1).max(120),
        body: z.string().max(5000)
    })
})

export const ListThreadsSchema = z.object({
    type: z.literal('LIST_THREADS'),
    id: z.number(),
    payload: z.object({
        boardId: z.number().int().positive()
    })
})

export const GetThreadSchema = z.object({
    type: z.literal('GET_THREAD'),
    id: z.number(),
    payload: z.object({
        threadId: z.number().int().positive()
    })
})

export const CreateReplySchema = z.object({
    type: z.literal('CREATE_REPLY'),
    id: z.number(),
    payload: z.object({
        threadId: z.number().int().positive(),
        body: z.string().trim().min(1).max(5000)
    })
})

export type Register = z.infer<typeof RegisterSchema>;
export type CreateThread = z.infer<typeof CreateThreadSchema>;
export type CreateReply = z.infer<typeof CreateReplySchema>;

export const ProtocolSchema = z.discriminatedUnion("type", [
    PingSchema,
    LoginSchema,
    RegisterSchema,
    CreateThreadSchema,
    ListThreadsSchema,
    GetThreadSchema,
    CreateReplySchema
])
