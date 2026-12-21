const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333';

export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

export function getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem('taskflow:token');
}

export function setToken(token: string){
    window.localStorage.setItem('taskflow:token', token);
}

export function clearToken() {
    window.localStorage.removeItem('taskflow:token');
}

export async function apiFetch<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const token = getToken();
    const headers = new Headers(options.headers);

    if(options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    if(token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers
    });

    if (response.status === 204) {
        return undefined as T;
    }

    const data = await response.json().catch(() => null)

    if(!response.ok) {
        const message = data?.message ?? `Request failed (${response.status})`;
        throw new ApiError(message, response.status);
    }

    return data as T;
}