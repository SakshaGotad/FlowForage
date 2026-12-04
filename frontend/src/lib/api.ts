/**
 * FlowForage API Client
 * Seamlessly interfaces with the NestJS backend at http://localhost:3000
 */

export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  return process.env.BACKEND_URL || 'http://localhost:3000';
}

export interface StoredUser {
  id: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
  authProvider?: string;
}

const SESSION_COOKIE_NAME = 'flowforage_session';

function setCookie(name: string, value: string, maxAgeSeconds = 60 * 60 * 24 * 7) {
  if (typeof document !== 'undefined') {
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
  }
}

function deleteCookie(name: string) {
  if (typeof document !== 'undefined') {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem('flowforage_user');
  if (!stored) return null;
  try {
    const parsed = JSON.parse(stored);
    if (parsed && parsed.id) return parsed as StoredUser;
  } catch (e) {
    // ignore malformed JSON
  }
  return null;
}

export function getUserId(): string {
  const user = getStoredUser();
  return user?.id || '';
}

export function setStoredUser(user: StoredUser) {
  if (typeof window !== 'undefined' && user?.id) {
    localStorage.setItem('flowforage_user', JSON.stringify(user));
    setCookie(SESSION_COOKIE_NAME, user.id);
  }
}

export function clearStoredUser() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('flowforage_user');
    deleteCookie(SESSION_COOKIE_NAME);
    deleteCookie('flowforage_onboarded');
  }
}

export function isUserOnboarded(userId: string): boolean {
  if (typeof window === 'undefined' || !userId) return false;
  return localStorage.getItem(`flowforage_onboarded_${userId}`) === 'true';
}

export function setUserOnboarded(userId: string) {
  if (typeof window !== 'undefined' && userId) {
    localStorage.setItem(`flowforage_onboarded_${userId}`, 'true');
    setCookie(`flowforage_onboarded_${userId}`, 'true');
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${getApiBaseUrl()}${endpoint}`;
  const userId = getUserId();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-user-id': userId,
    ...(options.headers as Record<string, string>),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `HTTP error ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorData.error || errorMessage;
    } catch (e) {
      // ignore
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

// -----------------------------------------------------------------------------
// Auth API
// -----------------------------------------------------------------------------
export const authApi = {
  login: (data: { email: string; password: string }) =>
    request<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  register: (data: { email: string; password: string; name?: string }) =>
    request<any>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  me: () => request<any>('/auth/me'),

  getGoogleAuthUrl: () => `${getApiBaseUrl()}/auth/google`,
};

// -----------------------------------------------------------------------------
// Workflows API
// -----------------------------------------------------------------------------
export const workflowsApi = {
  list: () => request<any[]>('/workflows'),

  get: (id: string) => request<any>(`/workflows/${id}`),

  create: (data: any) =>
    request<any>('/workflows', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: string, data: any) =>
    request<any>(`/workflows/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  updateStatus: (id: string, status: string) =>
    request<any>(`/workflows/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  delete: (id: string) =>
    request<any>(`/workflows/${id}`, {
      method: 'DELETE',
    }),

  testStep: (data: {
    provider: string;
    operationKey: string;
    connectionId?: string;
    input: Record<string, any>;
  }) =>
    request<any>('/workflows/test-step', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  testWorkflow: (id: string, payload?: Record<string, any>) =>
    request<any>(`/workflows/${id}/test`, {
      method: 'POST',
      body: JSON.stringify({ payload }),
    }),
};

// -----------------------------------------------------------------------------
// Integrations & Connections API
// -----------------------------------------------------------------------------
export const integrationsApi = {
  list: () => request<any[]>('/integrations'),
  getTriggers: (provider: string) =>
    request<any[]>(`/integrations/${provider}/triggers`),
  getActions: (provider: string) =>
    request<any[]>(`/integrations/${provider}/actions`),
};

export const connectionsApi = {
  list: () => request<any[]>('/connections'),

  createManual: (data: {
    provider: string;
    name?: string;
    displayName?: string;
    token?: string;
    credentials?: Record<string, any>;
    externalAccountId?: string;
  }) => {
    const token =
      data.token ||
      data.credentials?.accessToken ||
      data.credentials?.token ||
      data.credentials?.apiKey ||
      '';
    const displayName = data.displayName || data.name || `${data.provider} Account`;
    return request<any>('/connections/manual', {
      method: 'POST',
      body: JSON.stringify({
        provider: data.provider,
        token,
        displayName,
        name: displayName,
        externalAccountId: data.externalAccountId || displayName,
        credentials: data.credentials || { accessToken: token },
      }),
    });
  },

  getOAuthConnectUrl: (provider: string) =>
    `${getApiBaseUrl()}/connections/${provider}/connect?userId=${getUserId()}&redirect=true`,

  disconnect: (id: string) =>
    request<any>(`/connections/${id}`, {
      method: 'DELETE',
    }),
};

// -----------------------------------------------------------------------------
// Analytics API
// -----------------------------------------------------------------------------
export const analyticsApi = {
  getDashboard: () => request<any>('/analytics/dashboard'),
  getWorkflow: (id: string) => request<any>(`/analytics/workflows/${id}`),
};

// -----------------------------------------------------------------------------
// Runs & Execution History API
// -----------------------------------------------------------------------------
export const runsApi = {
  list: (params?: {
    status?: string;
    workflowId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.workflowId) query.set('workflowId', params.workflowId);
    if (params?.search) query.set('search', params.search);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    return request<any>(`/runs?${query.toString()}`);
  },

  get: (id: string) => request<any>(`/runs/${id}`),

  getSteps: (id: string) => request<any[]>(`/runs/${id}/steps`),

  retry: (id: string) =>
    request<any>(`/runs/${id}/retry`, {
      method: 'POST',
    }),
};
