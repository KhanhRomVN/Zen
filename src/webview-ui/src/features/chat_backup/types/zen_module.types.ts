export interface SelectableCapability {
  options: readonly string[];
  default: string;
}


export interface ZenModuleCapabilities {
  promptLength?: boolean | SelectableCapability;
  styleCode?: boolean | SelectableCapability;

  skill?: boolean;
  toolFormats?: Array<'xml' | 'json'>;
  multiAgent?: boolean;
}

export interface McpToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: {
    type: "object";
    properties?: Record<string, unknown>;
    required?: string[];
  };
  annotations?: Record<string, unknown>;
}

export interface McpEndpointConfig {
  url: string;
  connectorName?: string;
}