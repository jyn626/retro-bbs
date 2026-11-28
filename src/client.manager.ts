import { Socket } from "node:net";

type ClientSession = {
    userId: number;
}

// this handles the clients in a session
// if a client logins correctly then call the `add` function.
export class ClientManager {
    private clients = new Map<ClientSession, Socket>()

    add(userId: number; socket: Socket): boolean {
        if (this.clients.has({ userId })) {
            return false;
        }

        // TODO: improve id format, maybe a randomized string ?
        this.clients.set({ userId }, socket);
        return true;
    }

    get(userId: number) {
        return this.clients.get({ userId });
    }

}
