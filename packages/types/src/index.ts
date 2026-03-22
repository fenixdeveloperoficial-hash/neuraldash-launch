// ─── Plan ─────────────────────────────────────────────────────────────────────
export type PlanName = 'free' | 'pro' | 'enterprise';

export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'none';

/** Hard limits per plan.  null = unlimited. */
export interface PlanLimits {
  maxDashboards:   number | null;
  maxDatasets:     number | null;
  /** Export formats permitted */
  exportFormats:   Array<'png' | 'pdf' | 'csv' | 'json'>;
  /** Can make dashboards publicly accessible */
  publicSharing:   boolean;
  /** Access to templates marked is_featured = false */
  premiumTemplates: boolean;
  /** Custom theme color editing */
  customThemes:    boolean;
}

export const PLAN_LIMITS: Record<PlanName, PlanLimits> = {
  free: {
    maxDashboards:   3,
    maxDatasets:     3,
    exportFormats:   ['png', 'csv', 'json'],
    publicSharing:   false,
    premiumTemplates: false,
    customThemes:    false,
  },
  pro: {
    maxDashboards:   null,
    maxDatasets:     null,
    exportFormats:   ['png', 'pdf', 'csv', 'json'],
    publicSharing:   true,
    premiumTemplates: true,
    customThemes:    true,
  },
  enterprise: {
    maxDashboards:   null,
    maxDatasets:     null,
    exportFormats:   ['png', 'pdf', 'csv', 'json'],
    publicSharing:   true,
    premiumTemplates: true,
    customThemes:    true,
  },
};

// ─── User ────────────────────────────────────────────────────────────────────
export interface User {
  id:                 string;
  email:              string;
  name:               string;
  avatarUrl?:         string;
  plan:               PlanName;
  subscriptionStatus: SubscriptionStatus;
  planExpiresAt?:     string | null;
  createdAt:          string;
  updatedAt:          string;
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
}

// ─── Theme ───────────────────────────────────────────────────────────────────
export interface ThemeConfig {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  panel: string;
  text: string;
  textMuted: string;
  borderColor: string;
  fontFamily: string;
  borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'xl';
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
export interface Dashboard {
  id: string;
  userId: string;
  name: string;
  description?: string;
  theme: Partial<ThemeConfig>;
  canvasConfig: CanvasConfig;
  shareToken?: string;
  isPublic: boolean;
  templateId?: string;
  widgets?: Widget[];
  createdAt: string;
  updatedAt: string;
}

export interface CanvasConfig {
  zoom: number;
  offsetX: number;
  offsetY: number;
  snapGrid: boolean;
  gridSize: number;
  background: 'grid' | 'dots' | 'lines' | 'none';
}

// ─── Widget ──────────────────────────────────────────────────────────────────
export type WidgetType =
  | 'bar_chart'
  | 'line_chart'
  | 'area_chart'
  | 'pie_chart'
  | 'donut_chart'
  | 'radar_chart'
  | 'heatmap'
  | 'funnel'
  | 'metric_card'
  | 'progress_bar'
  | 'gauge'
  | 'data_table';

export interface WidgetPosition {
  x: number;
  y: number;
  w: number;
  h: number;
  layer: number;
  minW?: number;
  minH?: number;
}

export interface FieldMapping {
  xAxis?: string;
  yAxis?: string;
  series?: string;
  colorField?: string;
  valueField?: string;
  labelField?: string;
}

export interface WidgetStyle {
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  padding?: number;
  shadow?: 'none' | 'sm' | 'md' | 'lg';
  opacity?: number;
  titleColor?: string;
  titleSize?: number;
}

export interface Widget {
  id: string;
  dashboardId: string;
  type: WidgetType;
  title: string;
  position: WidgetPosition;
  config: Record<string, unknown>;
  style: WidgetStyle;
  datasetId?: string;
  fieldMapping: FieldMapping;
  rules?: Rule[];
  createdAt: string;
  updatedAt: string;
}

// ─── Dataset ─────────────────────────────────────────────────────────────────
export type ColumnType =
  | 'text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'formula';

export interface DatasetColumn {
  id: string;
  name: string;
  type: ColumnType;
  formula?: string;
  width?: number;
  frozen?: boolean;
}

export interface Dataset {
  id: string;
  userId: string;
  name: string;
  columns: DatasetColumn[];
  rowCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DatasetRow {
  id: string;
  datasetId: string;
  rowIndex: number;
  data: Record<string, unknown>;
  createdAt: string;
}

export interface PaginatedRows {
  rows: DatasetRow[];
  total: number;
  page: number;
  pageSize: number;
}

// ─── Rules ───────────────────────────────────────────────────────────────────
export type RuleOperator =
  | '>'
  | '<'
  | '>='
  | '<='
  | '=='
  | '!='
  | 'contains'
  | 'not_contains'
  | 'is_null'
  | 'is_not_null';

export type RuleAction =
  | 'highlight'
  | 'warn'
  | 'hide'
  | 'badge'
  | 'pulse';

export type AggregationMode =
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'last'
  | 'count'
  | 'delta_pct';

export interface RuleCondition {
  field: string;
  operator: RuleOperator;
  value: string | number | boolean | null;
  aggregation?: AggregationMode;
}

export interface Rule {
  id: string;
  widgetId: string;
  name: string;
  conditions: RuleCondition[];
  logic: 'AND' | 'OR';
  action: RuleAction;
  actionColor?: string;
  message?: string;
  isActive: boolean;
  isTriggered?: boolean;
  createdAt: string;
}

// ─── Template ────────────────────────────────────────────────────────────────
export interface Template {
  id: string;
  name: string;
  category: string;
  thumbnail?: string;
  description?: string;
  config: Partial<Dashboard>;
  tags: string[];
  isFeatured: boolean;
}

// ─── Export ──────────────────────────────────────────────────────────────────
export type ExportFormat = 'png' | 'pdf' | 'csv' | 'json';

export interface ExportJob {
  id: string;
  userId: string;
  dashboardId: string;
  format: ExportFormat;
  status: 'pending' | 'processing' | 'done' | 'error';
  fileUrl?: string;
  createdAt: string;
  completedAt?: string;
}

// ─── API Responses ───────────────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ApiError {
  success: false;
  error: string;
  code?: string;
  statusCode: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}
