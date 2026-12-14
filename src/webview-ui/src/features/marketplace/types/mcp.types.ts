export interface McpPublisher {
  name: string;
  avatarUrl?: string;
  verified?: boolean;
}

export interface McpServerSummary {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  classification?: string;
  transportType?: string[];
  stars?: number;
  npmWeeklyDownloads?: number;
  toolCount?: number;
  publisher?: McpPublisher;
}

export interface McpTool {
  id: string;
  name: string;
  description: string;
}

export interface McpInstallConfig {
  clientSlug: string;
  clientName: string;
  configJson: string;
  prerequisites?: string;
}

export interface McpServerDetail extends McpServerSummary {
  description?: string;
  githubUrl?: string;
  websiteUrl?: string;
  npmPackage?: string;
  categories?: string[];
  primaryLanguage?: string;
  license?: string;
  forks?: number;
  openIssues?: number;
  latestVersion?: string;
  installsWeek?: number;
  tools?: McpTool[];
  installConfigs?: McpInstallConfig[];
}

export interface McpServerConfig {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  headers?: Record<string, string>;
  [field: string]: unknown;
}

export interface InstalledMcp {
  slug: string;
  name: string;
  publisherName?: string;
  avatarUrl?: string;
  shortDescription?: string;
  serverConfig: McpServerConfig;
  values: Record<string, string>;
  installedAt: number;
}

export interface McpListResponse {
  servers: McpServerSummary[];
  total: number;
}