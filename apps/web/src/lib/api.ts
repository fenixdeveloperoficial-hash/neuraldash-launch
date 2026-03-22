import axios, { type AxiosError, type AxiosInstance } from 'axios';
import type {
  ApiResponse, AuthTokens, Dashboard, Widget, Dataset,
  DatasetRow, PaginatedRows, Rule, Template, ExportJob,
  LoginPayload, RegisterPayload, User, ExportFormat,
  DatasetColumn, PlanLimits, PlanName,
} from '@neuraldash/types';

// ─── Axios Instance ──────────────────────────────────────────────────────────
const api: AxiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// Token helpers
const getAccess  = () => localStorage.getItem('nd_access');
const getRefresh = () => localStorage.getItem('nd_refresh');
const setTokens  = (t: AuthTokens) => {
  localStorage.setItem('nd_access',  t.accessToken);
  localStorage.setItem('nd_refresh', t.refreshToken);
};
const clearTokens = () => {
  localStorage.removeItem('nd_access');
  localStorage.removeItem('nd_refresh');
};

// Request interceptor – attach Bearer token
api.interceptors.request.use((config) => {
  const token = getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── Plan-limit error bus ─────────────────────────────────────────────────────
// Listeners registered by the UpgradeModal to open itself on 403 plan errors.
type PlanErrorCode =
  | 'PLAN_LIMIT_DASHBOARDS'
  | 'PLAN_LIMIT_DATASETS'
  | 'PLAN_LIMIT_EXPORT_FORMAT'
  | 'PLAN_LIMIT_PUBLIC_SHARING';

type PlanLimitListener = (message: string, code: PlanErrorCode) => void;
const _planListeners: Set<PlanLimitListener> = new Set();

export const planLimitBus = {
  on:  (fn: PlanLimitListener) => { _planListeners.add(fn); },
  off: (fn: PlanLimitListener) => { _planListeners.delete(fn); },
  emit: (message: string, code: PlanErrorCode) => {
    _planListeners.forEach((fn) => fn(message, code));
  },
};

// Response interceptor – auto-refresh on 401, emit plan events on 403
let refreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (res) => res,
  async (err: AxiosError) => {
    const original = err.config as (typeof err.config) & { _retry?: boolean };

    // Auto-refresh on token expiry
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = api
          .post<ApiResponse<AuthTokens>>('/auth/refresh', { refreshToken: getRefresh() })
          .then((r) => { setTokens(r.data.data); return r.data.data.accessToken; })
          .catch(() => { clearTokens(); window.location.href = '/auth/login'; return ''; })
          .finally(() => { refreshPromise = null; });
      }
      const newToken = await refreshPromise;
      if (newToken) {
        original.headers!.Authorization = `Bearer ${newToken}`;
        return api(original);
      }
    }

    // Plan limit 403 — fire the upgrade modal bus
    if (err.response?.status === 403) {
      const body = err.response.data as { error?: string; code?: string } | undefined;
      const code  = body?.code as PlanErrorCode | undefined;
      const msg   = body?.error ?? 'This feature requires a Pro plan.';
      if (code?.startsWith('PLAN_LIMIT_')) {
        planLimitBus.emit(msg, code);
      }
    }

    return Promise.reject(err);
  },
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  login:    (p: LoginPayload)    => api.post<ApiResponse<{ user: User; tokens: AuthTokens }>>('/auth/login', p).then(r => r.data.data),
  register: (p: RegisterPayload) => api.post<ApiResponse<{ user: User; tokens: AuthTokens }>>('/auth/register', p).then(r => r.data.data),
  logout:   ()                   => { clearTokens(); return api.post('/auth/logout'); },
  me:       ()                   => api.get<ApiResponse<User>>('/auth/me').then(r => r.data.data),
  refresh:  ()                   => api.post<ApiResponse<AuthTokens>>('/auth/refresh', { refreshToken: getRefresh() }).then(r => r.data.data),
};

// ─── Dashboards ───────────────────────────────────────────────────────────────
export const dashboardsApi = {
  list:      ()               => api.get<ApiResponse<Dashboard[]>>('/dashboards').then(r => r.data.data),
  get:       (id: string)     => api.get<ApiResponse<Dashboard>>(`/dashboards/${id}`).then(r => r.data.data),
  create:    (name: string, description?: string) => api.post<ApiResponse<Dashboard>>('/dashboards', { name, description }).then(r => r.data.data),
  update:    (id: string, p: Partial<Dashboard>)  => api.patch<ApiResponse<Dashboard>>(`/dashboards/${id}`, p).then(r => r.data.data),
  delete:    (id: string)     => api.delete(`/dashboards/${id}`),
  duplicate: (id: string)     => api.post<ApiResponse<Dashboard>>(`/dashboards/${id}/duplicate`).then(r => r.data.data),
  share:     (id: string, isPublic: boolean) => api.post<ApiResponse<{ shareToken: string }>>(`/dashboards/${id}/share`, { isPublic }).then(r => r.data.data),
  getPublic: (token: string)  => api.get<ApiResponse<Dashboard>>(`/public/${token}`).then(r => r.data.data),
};

// ─── Widgets ──────────────────────────────────────────────────────────────────
export const widgetsApi = {
  list:       (dashboardId: string)               => api.get<ApiResponse<Widget[]>>(`/widgets/${dashboardId}`).then(r => r.data.data),
  create:     (w: Partial<Widget>)                => api.post<ApiResponse<Widget>>('/widgets', w).then(r => r.data.data),
  update:     (id: string, p: Partial<Widget>)    => api.patch<ApiResponse<Widget>>(`/widgets/${id}`, p).then(r => r.data.data),
  delete:     (id: string)                        => api.delete(`/widgets/${id}`),
  bulkUpdate: (widgets: Array<{ id: string } & Partial<Widget>>) => api.patch('/widgets/bulk', { widgets }),
};

// ─── Datasets ─────────────────────────────────────────────────────────────────
export const datasetsApi = {
  list:       ()                                       => api.get<ApiResponse<Dataset[]>>('/datasets').then(r => r.data.data),
  get:        (id: string)                             => api.get<ApiResponse<Dataset>>(`/datasets/${id}`).then(r => r.data.data),
  create:     (name: string, columns: DatasetColumn[]) => api.post<ApiResponse<Dataset>>('/datasets', { name, columns }).then(r => r.data.data),
  update:     (id: string, p: Partial<Dataset>)        => api.patch<ApiResponse<Dataset>>(`/datasets/${id}`, p).then(r => r.data.data),
  delete:     (id: string)                             => api.delete(`/datasets/${id}`),
  getRows:    (id: string, params: { page: number; pageSize: number; sort?: string; filter?: string }) =>
    api.get<PaginatedRows>(`/datasets/${id}/rows`, { params }).then(r => r.data),
  updateCell: (id: string, rowIndex: number, column: string, value: unknown) =>
    api.patch(`/datasets/${id}/cell`, { rowIndex, column, value }),
  addRows:    (id: string, rows: Record<string, unknown>[]) =>
    api.post<ApiResponse<DatasetRow[]>>(`/datasets/${id}/rows`, { rows }).then(r => r.data.data),
  deleteRows: (id: string, rowIndexes: number[]) =>
    api.delete(`/datasets/${id}/rows`, { data: { rowIndexes } }),
  importCSV:  (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/datasets/${id}/import`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  addColumn:  (id: string, col: DatasetColumn) =>
    api.post<ApiResponse<Dataset>>(`/datasets/${id}/columns`, col).then(r => r.data.data),
  deleteColumn: (id: string, colId: string) => api.delete(`/datasets/${id}/columns/${colId}`),
};

// ─── Rules ────────────────────────────────────────────────────────────────────
export const rulesApi = {
  list:     (widgetId: string)       => api.get<ApiResponse<Rule[]>>(`/rules/${widgetId}`).then(r => r.data.data),
  create:   (r: Partial<Rule>)       => api.post<ApiResponse<Rule>>('/rules', r).then(r => r.data.data),
  update:   (id: string, p: Partial<Rule>) => api.patch<ApiResponse<Rule>>(`/rules/${id}`, p).then(r => r.data.data),
  delete:   (id: string)             => api.delete(`/rules/${id}`),
  evaluate: (dashboardId: string)    => api.post<ApiResponse<Rule[]>>('/rules/evaluate', { dashboardId }).then(r => r.data.data),
};

// ─── Templates ────────────────────────────────────────────────────────────────
export const templatesApi = {
  list:  ()                 => api.get<ApiResponse<Template[]>>('/templates').then(r => r.data.data),
  apply: (id: string, name: string) => api.post<ApiResponse<Dashboard>>(`/templates/${id}/apply`, { name }).then(r => r.data.data),
};

// ─── Exports ──────────────────────────────────────────────────────────────────
export const exportsApi = {
  create: (dashboardId: string, format: ExportFormat) =>
    api.post<ApiResponse<ExportJob>>('/exports', { dashboardId, format }).then(r => r.data.data),
  poll: (jobId: string) =>
    api.get<ApiResponse<ExportJob>>(`/exports/${jobId}`).then(r => r.data.data),
};

// ─── Users / Plan ─────────────────────────────────────────────────────────────
export interface UserUsage {
  plan:   PlanName;
  limits: PlanLimits;
  usage:  { dashboards: number; datasets: number };
}

export const usersApi = {
  profile: () => api.get<ApiResponse<User>>('/users/profile').then(r => r.data.data),
  updateProfile: (p: { name?: string; avatarUrl?: string }) =>
    api.patch<ApiResponse<User>>('/users/profile', p).then(r => r.data.data),
  usage:   () => api.get<ApiResponse<UserUsage>>('/users/usage').then(r => r.data.data),
  upgrade: (plan: 'pro' | 'enterprise' = 'pro') =>
    api.post<ApiResponse<{ status: string; message: string; billingReady: boolean }>>('/users/upgrade', { plan }).then(r => r.data.data),
};

export default api;
