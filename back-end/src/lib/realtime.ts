export type RealtimeClient = {
    readyState: number;
    send(data: string): void;
};

type RealtimeEvent = {
    type: 'board:updated';
    workspaceId: string;
};

const WS_OPEN = 1
const rooms = new Map<string, Set<RealtimeClient>>();

export function addClientToRoom(workspaceId: string, client: RealtimeClient) {
    let clients = rooms.get(workspaceId);
    if(!clients) {
        clients = new Set();
        rooms.set(workspaceId, clients);
    }
    clients.add(client);
}

export function removeClientFromRoom(workspaceId: string, client: RealtimeClient) {
    const clients = rooms.get(workspaceId);
    if(!clients) return;

    clients.delete(client);
    if(clients.size === 0) {
        rooms.delete(workspaceId);
    }
}

export function broadcastToWorkspace(workspaceId: string, event: RealtimeEvent) {
    const clients = rooms.get(workspaceId);
    if(!clients) return;

    const payload = JSON.stringify(event);

    for (const client of clients){
        if(client.readyState == WS_OPEN) {
            client.send(payload);
        }
    }
}