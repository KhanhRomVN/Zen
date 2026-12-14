import type { LegacyResponseMessage } from "./message-envelope.types";
import type { WebviewToHostCommand } from "./webview-to-host.messages";


export const HOST_TO_WEBVIEW_EVENTS = [
  "commandExecuted",
  "terminalOutput",
  "terminalStatusChanged",
  "updateTheme",
  "conversationReverted",
  "conversationRevertedError",
  "workspaceFilesResponse",
  "workspaceFoldersResponse",
  "revertPreviewResult",
  "closeTerminalResult",
  "dangerousCommandDetected",
  "validateFuzzyMatchResult",
] as const;

export type HostToWebviewEvent = (typeof HOST_TO_WEBVIEW_EVENTS)[number];

export interface HostWorkspaceItem {
  path: string;
  type: "file" | "folder";
}

export interface HostRevertPreviewFile {
  filePath: string;
  actionType: string;
  additions: number;
  deletions: number;
}

export interface HostEventPayloadMap {
  commandExecuted: {
    actionId?: string;
    output?: string;
    terminalId?: string;
    commandText?: string;
    error?: string;
  };
  terminalOutput: { terminalId: string; data: string };
  terminalStatusChanged: { terminalId: string; status: string };
  updateTheme: { theme: number; themeId?: string; themeVersion?: number };
  conversationReverted: { conversationId: string };
  conversationRevertedError: { error: string };
  workspaceFilesResponse: {
    files?: readonly HostWorkspaceItem[];
    error?: string;
  };
  workspaceFoldersResponse: {
    folders?: readonly HostWorkspaceItem[];
    error?: string;
  };
  revertPreviewResult: {
    messageId?: string;
    files: readonly HostRevertPreviewFile[];
  };
  closeTerminalResult: {
    terminalId?: string;
    actionId?: string;
    success: boolean;
  };
  dangerousCommandDetected: {
    requestId?: string;
    actionId?: string;
    commandText: string;
    folderPath?: string;
    reason: string;
  };
  validateFuzzyMatchResult: {
    id?: string;
    status: "invalid_format" | "exact" | "fuzzy" | "none";
    searchBlock?: string;
    foundBlock?: string;
    score?: number;
    startLine?: number;
  };
}

type MissingEventPayloads = Exclude<
  HostToWebviewEvent,
  keyof HostEventPayloadMap
>;
type ExtraEventPayloads = Exclude<keyof HostEventPayloadMap, HostToWebviewEvent>;
export const HOST_EVENT_PAYLOAD_MAP_IS_EXHAUSTIVE: [
  MissingEventPayloads,
  ExtraEventPayloads,
] extends [never, never]
  ? true
  : never = true;

export type HostEventPayload<E extends HostToWebviewEvent> =
  HostEventPayloadMap[E];

export type HostEventMessage = {
  [E in HostToWebviewEvent]: { command: E } & HostEventPayloadMap[E];
}[HostToWebviewEvent];

// Response của request có requestId (shape theo từng command nằm ở host-to-webview.messages.ts)
export type HostResponseMessage = LegacyResponseMessage;

export type HostToWebviewMessage =
  | HostNavigationMessage
  | HostEventMessage
  | HostResponseMessage;

export const isHostToWebviewEvent = (
  command: unknown,
): command is HostToWebviewEvent =>
  typeof command === "string" &&
  (HOST_TO_WEBVIEW_EVENTS as readonly string[]).includes(command);

export const HOST_NAVIGATION_COMMANDS = [
  "showSettings",
  "showHistory",
  "showAccounts",
  "showMarketplace",
  "newChat",
  "refreshProjectStructure",
  "addMention",
] as const;

export type HostNavigationCommand = (typeof HOST_NAVIGATION_COMMANDS)[number];

export type HostPlainNavigationCommand = Exclude<
  HostNavigationCommand,
  "addMention"
>;

export interface HostMentionItem {
  path: string;
  type: string;
}

export interface HostNavigationPayloadMap {
  showSettings: Record<never, never>;
  showHistory: Record<never, never>;
  showAccounts: Record<never, never>;
  showMarketplace: Record<never, never>;
  newChat: Record<never, never>;
  refreshProjectStructure: Record<never, never>;
  addMention: { items: readonly HostMentionItem[] };
}

export type HostNavigationMessage = {
  [C in HostNavigationCommand]: { command: C } & HostNavigationPayloadMap[C];
}[HostNavigationCommand];

export const isHostNavigationCommand = (
  command: unknown,
): command is HostNavigationCommand =>
  typeof command === "string" &&
  (HOST_NAVIGATION_COMMANDS as readonly string[]).includes(command);

// ASSUMED: các command dưới đây không gửi response (handler trả void/không postMessage theo requestId).
export const FIRE_AND_FORGET_COMMANDS = [
  "openFile",
  "openFolder",
  "openPath",
  "openExternalUrl",
  "openBrowserWithProfile",
  "createFolderAndOpen",
  "openSkillsFolder",
  "openSkillFolder",
  "openTempImage",
  "toggleMaximizedSidebar",
  "setHistorySidebarVisible",
  "showError",
  "showInformation",
  "showWarning",
  "syncFeatureSettings",
  "openConversationFolder",
  "saveConversationState",
  "terminalInput",
  "openFileDiff",
  "openWriteToFile",
  "openRevertFilePreview",
  "exportAccounts",
] as const satisfies readonly WebviewToHostCommand[];

export type FireAndForgetCommand = (typeof FIRE_AND_FORGET_COMMANDS)[number];

// Host trả kết quả bằng event không có requestId (docs/phase1/03 mục C) nên không dùng được bridge.request().
export const EVENT_REPLY_COMMANDS = [
  "requestTheme",
  "getWorkspaceFiles",
  "getWorkspaceFolders",
  "getRevertPreview",
  "revertConversation",
  "closeTerminal",
  "stopCommand",
  "validateFuzzyMatch",
] as const satisfies readonly WebviewToHostCommand[];

export type EventReplyCommand = (typeof EVENT_REPLY_COMMANDS)[number];

export type WebviewRequestCommand = Exclude<
  WebviewToHostCommand,
  FireAndForgetCommand | EventReplyCommand
>;

// Tên `command` của response có requestId (docs/phase1/03 mục B).
export const HOST_RESPONSE_COMMAND = {
  getSystemInfo: "systemInfo",
  getProjectContext: "projectContextResult",
  pickPath: "pathPicked",
  listChromiumProfiles: "chromiumProfilesResult",
  getChromeProfileDirs: "chromeProfileDirsResult",
  getHistory: "historyResult",
  getConversation: "conversationResult",
  deleteConversation: "deleteConversationResult",
  deleteAllConversations: "deleteAllConversationsResult",
  setConversationTitle: "setConversationTitleResult",
  readFile: "fileContent",
  writeFile: "writeFileResult",
  replaceInFile: "replaceInFileResult",

  listFiles: "listFilesResult",
  findFiles: "findFilesResult",
  getFileStats: "fileStatsResult",
  getFileContent: "getFileContentResult",
  checkPathExists: "pathExistsResult",
  deleteFile: "deleteFileResult",


  runCommand: "runCommandResult",
  executeGrep: "agentActionResult",
  storageGet: "storageGetResponse",
  storageSet: "storageSetResponse",
  storageDelete: "storageDeleteResponse",
  storageList: "storageListResponse",
  fetchSkillAPI: "fetchSkillAPIResponse",
  listInstalledSkills: "listInstalledSkillsResponse",
  installSkill: "installSkillResponse",
  uninstallSkill: "uninstallSkillResponse",
  readSkillContent: "readSkillContentResponse",
  listInstalledMcp: "listInstalledMcpResponse",
  installMcp: "installMcpResponse",
  uninstallMcp: "uninstallMcpResponse",
  loadSkillWorkspaceState: "loadSkillWorkspaceStateResponse",
  saveSkillWorkspaceState: "saveSkillWorkspaceStateResponse",
  zipWorkspace: "zipWorkspaceResult",
  checkGitRepo: "checkGitRepoResult",
  exportCommitPrompt: "exportCommitPromptResult",
} as const satisfies Partial<Record<WebviewToHostCommand, string>>;

// Host trả `{ requestId, result|preview|error }` không có `command` (AccountImportExportHandler).
export const REQUEST_ID_ONLY_RESPONSE_COMMANDS = [
  "importAccounts",
  "confirmImport",
] as const satisfies readonly WebviewToHostCommand[];

export type RequestIdOnlyResponseCommand =
  (typeof REQUEST_ID_ONLY_RESPONSE_COMMANDS)[number];

type UnclassifiedRequestCommands = Exclude<
  WebviewRequestCommand,
  | keyof typeof HOST_RESPONSE_COMMAND
  | keyof WebviewResponseMap
  | RequestIdOnlyResponseCommand
>;

export const WEBVIEW_REQUEST_RESPONSES_ARE_CLASSIFIED: [
  UnclassifiedRequestCommands,
] extends [never]
  ? true
  : never = true;

export type HostResponseCommandMap = typeof HOST_RESPONSE_COMMAND;



export interface WebviewResponseMap {


}

// Field của response còn là index signature — upgrade path: thay bằng field cụ thể theo từng handler
export type WebviewResponse<TCommand extends WebviewRequestCommand> =
  TCommand extends keyof WebviewResponseMap
    ? WebviewResponseMap[TCommand]
    : TCommand extends keyof HostResponseCommandMap
      ? LegacyResponseMessage & { command?: HostResponseCommandMap[TCommand] }
      : LegacyResponseMessage;

export const isFireAndForgetCommand = (
  command: WebviewToHostCommand,
): command is FireAndForgetCommand =>
  (FIRE_AND_FORGET_COMMANDS as readonly string[]).includes(command);
