/**
 * FlowForage API Client
 * Seamlessly interfaces with the NestJS backend at http://localhost:3000
 */

export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    // Client-side: use relative path so Next.js rewrites proxy to backend at localhost:3000
    return '';
  }
  // Server-side SSR: default to backend URL
  return process.env.BACKEND_URL || 'http://localhost:3000';
}

export function getUserId(): string {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('flowforage_user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed.id) return parsed.id;
      } catch (e) {
        // ignore
      }
    }
  }
  return 'usr_demo_developer_1';
}

export function setStoredUser(user: any) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('flowforage_user', JSON.stringify(user));
  }
}

export function clearStoredUser() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('flowforage_user');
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
