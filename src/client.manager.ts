import { Socket } from "node:net";

type ClientSession = {
    userId: number;
}

// this handles the clients in a session
// if a client logins correctly then call the `add` function.
export class ClientManager {
    private clients = new Map<ClientSession, Socket>()

    add(session: ClientSession, socket: Socket): boolean {
        if (this.clients.has(session)) {
            return false;
        }

        // TODO: improve id format, maybe a randomized string ?
        this.clients.set(session, socket);
        return true;
    }

    get(userId: number) {
        return this.clients.get({ userId });
    }

    remove(session: ClientSession) {
        if (this.clients.has(session)) {
            this.clients.delete(session)
            return true
        }

        return false;
    }

    findUserIdBySocket(socket: Socket): ClientSession | undefined {
        for (const [key, value] of this.clients.entries()) {
            if (value == socket) {
                return key
            }
        }

        return undefined
    }
}
