export type Role = 'ADMIN' | 'MEMBER' | 'VIEWER';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type WorkspaceSummary = {
    id: string;
    name: string;
    createdAt: string;
    role: Role;
};

export type Subtask = {
    id: string;
    title: string;
    completed: boolean;
    cardId: string;
};

export type Card = {
    id: string;
    title: string;
    description: string | null;
    position: number;
    priority: Priority;
    estimateHours: number | null;
    columnId: string;
    createdAt: string;
    updatedAt: string;
    subtasks: Subtask[];
};

export type Column = {
    id: string;
    name: string;
    position: number;
    workspaceId: string;
    createdAt: string;
    cards: Card[];
};

export type WorkspaceMember = {
    id: string;
    role: Role;
    createdAt: string;
    user: {
        id: string;
        name: string;
        email: string;
    };
};

export type WorkspaceBoard = {
    id: string;
    name: string;
    createdAt: string;
    members: WorkspaceMember[];
    columns: Column[];
};