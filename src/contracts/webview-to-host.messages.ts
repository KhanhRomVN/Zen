export const WEBVIEW_TO_HOST_COMMANDS = [
  "requestTheme", "getSystemInfo", "openFile", "openFolder", "openExternalUrl",
  "openBrowserWithProfile", "pickPath", "listChromiumProfiles", "getChromeProfileDirs", 
  "openPath", "createFolderAndOpen",
  "openSkillsFolder", "openSkillFolder", "openTempImage", "importAccounts",
  "confirmImport", "exportAccounts", "toggleMaximizedSidebar",
  "setHistorySidebarVisible", "getHistory", "getConversation",
  "deleteConversation", "deleteAllConversations", "revertConversation",
  "getRevertPreview", "openConversationFolder", "saveConversationState",
  "setConversationTitle", "readFile", "writeFile", "replaceInFile",
  "listFiles", "findFiles",
  "getWorkspaceFiles", "getWorkspaceFolders", "validateFuzzyMatch",
  "getFileStats", "getFileContent", "checkPathExists",
  "deleteFile", "openFileDiff",
  "openWriteToFile", "openRevertFilePreview",
  "runCommand", "terminalInput", "closeTerminal", "stopCommand",
  "getProjectContext", "showError", "showInformation", "showWarning",
  "executeGrep", "storageGet", "storageSet",
  "storageDelete", "storageList", 
  "fetchSkillAPI", "listInstalledSkills",
  "installSkill", "uninstallSkill", "readSkillContent",
  "listInstalledMcp", "installMcp", "uninstallMcp",
  "loadSkillWorkspaceState", "saveSkillWorkspaceState", "syncFeatureSettings",
  "zipWorkspace",
  "checkGitRepo", "exportCommitPrompt",
] as const;

export type WebviewToHostCommand = (typeof WEBVIEW_TO_HOST_COMMANDS)[number];


const KNOWN_COMMANDS: ReadonlySet<string> = new Set(WEBVIEW_TO_HOST_COMMANDS);

export const isKnownWebviewCommand = (
  command: unknown,
): command is WebviewToHostCommand =>
  typeof command === "string" && KNOWN_COMMANDS.has(command);

export type EmptyPayload = Record<never, never>;

export interface PathAliasFields {
  path?: string;
  filePath?: string;
  file_path?: string;
}

export interface IgnoreBypassFields {
  bypassIgnore?: boolean;
}

export interface ConversationScopeFields {
  conversationId?: string;
  actionId?: string;
}

export interface ReadFilePayload
  extends PathAliasFields, IgnoreBypassFields, ConversationScopeFields {
  start_line?: number;
  end_line?: number;
  startLine?: number;
  endLine?: number;
  allowSensitive?: boolean;
}

export interface WriteFilePayload
  extends PathAliasFields, IgnoreBypassFields, ConversationScopeFields {
  content: string;
}

export interface ReplaceInFilePayload
  extends PathAliasFields, IgnoreBypassFields, ConversationScopeFields {
  old_str?: string;
  new_str?: string;
  diff?: string;
  messageId?: string;
  messageTimestamp?: number;
  responseNumber?: number;
}


export interface ListFilesPayload extends PathAliasFields, IgnoreBypassFields {
  type?: string;
  folder_path?: string;
  depth?: number | string;
  recursive?: boolean | string;
}

export interface FindFilesPayload {
  fileName?: string;
  file_name?: string;
  folderPath?: string;
  folder_path?: string;
}

export interface FilePathProbePayload {
  path: string;
  id?: string;
}

export interface ValidateFuzzyMatchPayload {
  path: string;
  diff: string;
  id?: string;
}

export interface DeleteFilePayload {
  file_path: string;
}

export interface RunCommandPayload {
  commandText: string;
  actionId?: string;
  folderPath?: string;
  _bypassDangerCheck?: boolean;
}

export interface CloseTerminalPayload {
  actionId?: string;
  terminalId?: string;
  kill?: boolean;
  finalize?: boolean;
}

export interface TerminalInputPayload {
  terminalId: string;
  data: string;
}

export interface FolderPathPayload {
  path?: string;
}

export interface OpenFilePayload extends PathAliasFields {
  line?: number;
  selection?: { startLine?: number; endLine?: number };
}

export interface OpenExternalUrlPayload {
  url: string;
}

export interface OpenBrowserWithProfilePayload {
  url?: string;
  userDataDir?: string;
  profileDirectory?: string;
}

export interface PickPathPayload {
  mode?: string;
  defaultPath?: string;
}

export interface ListChromiumProfilesPayload {
  path?: string;
}

export interface OpenTempImagePayload {
  content?: string;
  filePath?: string;
  filename?: string;
}

export interface ImportAccountsPayload {
  apiUrl?: string;
  content?: string;
  fileName?: string;
}

export interface ConfirmImportPayload {
  apiUrl?: string;
  selectedAccounts?: unknown[];
}

export interface ExportAccountsPayload {
  fileName: string;
  content: string;
}

export interface ConversationIdPayload {
  conversationId: string;
}

export interface RevertConversationPayload {
  conversationId?: string;
  messageId?: string;
  timestamp?: number;
  fileMutationTools?: string[];
}

export interface SaveConversationStatePayload {
  conversationId: string;
  messages?: unknown[];
  backendConversationId?: string;
  toolOutputs?: Record<string, unknown>;
  singleLineReviewActions?: Record<string, unknown>;
  conversationFileStats?: unknown;
  metadata?: object;
}

export interface SetConversationTitlePayload {
  conversationId?: string;
  title?: string;
}


export interface DiffViewPayload {
  filePath?: string;
  oldContent?: string;
  newContent?: string;
}

export interface OpenWriteToFilePayload {
  filePath?: string;
  content?: string;
}

export interface OpenRevertPreviewPayload {
  filePath?: string;
  actionType?: string;
  conversationId?: string;
}

export interface GrepActionPayload {
  file_pattern?: string;
  type?: string;
  path?: string;
  content?: string;
  command?: string;
  search_term?: string;
  file_path?: string;
  folder_path?: string;
  requestId?: string;
  timestamp?: number;
}

export interface ExecuteGrepPayload {
  action: GrepActionPayload;
}

export interface StorageKeyPayload {
  key: string;
}

export interface StorageSetPayload {
  key: string;
  value: string;
}

export interface StorageListPayload {
  prefix?: string;
}

export interface FetchSkillApiPayload {
  apiType?: string;
  query?: string;
  limit?: number;
  offset?: number;
  slug?: string;
}

export interface InstallSkillPayload {
  skill: { slug?: string; [field: string]: unknown };
}

export interface SkillSlugPayload {
  slug?: string;
}

export interface InstallMcpPayload {
  mcp: { slug?: string; [field: string]: unknown };
}

export interface SaveSkillWorkspaceStatePayload {
  state: object;
}
export interface WebviewPayloadMap {
  requestTheme: EmptyPayload;
  getSystemInfo: EmptyPayload;
  openFile: OpenFilePayload;
  openFolder: FolderPathPayload;
  openExternalUrl: OpenExternalUrlPayload;
  openBrowserWithProfile: OpenBrowserWithProfilePayload;
  pickPath: PickPathPayload;
  listChromiumProfiles: ListChromiumProfilesPayload;
  getChromeProfileDirs: EmptyPayload;
  openPath: FolderPathPayload;
  createFolderAndOpen: FolderPathPayload;
  openSkillsFolder: EmptyPayload;
  openSkillFolder: { slug?: string };
  openTempImage: OpenTempImagePayload;
  importAccounts: ImportAccountsPayload;
  confirmImport: ConfirmImportPayload;
  exportAccounts: ExportAccountsPayload;
  toggleMaximizedSidebar: EmptyPayload;
  setHistorySidebarVisible: { visible?: boolean };
  getHistory: EmptyPayload;
  getConversation: ConversationIdPayload;
  deleteConversation: ConversationIdPayload;
  deleteAllConversations: EmptyPayload;
  revertConversation: RevertConversationPayload;
  getRevertPreview: RevertConversationPayload;
  openConversationFolder: ConversationIdPayload;
  saveConversationState: SaveConversationStatePayload;
  setConversationTitle: SetConversationTitlePayload;
  readFile: ReadFilePayload;
  writeFile: WriteFilePayload;
  replaceInFile: ReplaceInFilePayload;

  listFiles: ListFilesPayload;
  findFiles: FindFilesPayload;
  getWorkspaceFiles: EmptyPayload;
  getWorkspaceFolders: EmptyPayload;
  validateFuzzyMatch: ValidateFuzzyMatchPayload;
  getFileStats: FilePathProbePayload;
  getFileContent: FilePathProbePayload;
  checkPathExists: FilePathProbePayload;
  deleteFile: DeleteFilePayload;

  openFileDiff: DiffViewPayload;
  openWriteToFile: OpenWriteToFilePayload;
  openRevertFilePreview: OpenRevertPreviewPayload;
  runCommand: RunCommandPayload;
  terminalInput: TerminalInputPayload;
  closeTerminal: CloseTerminalPayload;
  stopCommand: CloseTerminalPayload;
  getProjectContext: EmptyPayload;
  showError: { message: string };
  showInformation: { message: string };
  showWarning: { message: string };
  executeGrep: ExecuteGrepPayload;
  storageGet: StorageKeyPayload;
  storageSet: StorageSetPayload;
  storageDelete: StorageKeyPayload;
  storageList: StorageListPayload;
  fetchSkillAPI: FetchSkillApiPayload;
  listInstalledSkills: EmptyPayload;
  installSkill: InstallSkillPayload;
  uninstallSkill: SkillSlugPayload;
  readSkillContent: SkillSlugPayload;
  listInstalledMcp: EmptyPayload;
  installMcp: InstallMcpPayload;
  uninstallMcp: SkillSlugPayload;
  loadSkillWorkspaceState: EmptyPayload;
  saveSkillWorkspaceState: SaveSkillWorkspaceStatePayload;
  syncFeatureSettings: {
    checkpointEnabled?: boolean;
  };
  zipWorkspace: EmptyPayload;
  checkGitRepo: EmptyPayload;
  exportCommitPrompt: EmptyPayload;
}

type MissingPayloadCommands = Exclude<
  WebviewToHostCommand,
  keyof WebviewPayloadMap
>;
type ExtraPayloadCommands = Exclude<
  keyof WebviewPayloadMap,
  WebviewToHostCommand
>;
export const WEBVIEW_PAYLOAD_MAP_IS_EXHAUSTIVE: [
  MissingPayloadCommands,
  ExtraPayloadCommands,
] extends [never, never]
  ? true
  : never = true;

export type WebviewPayload<TCommand extends WebviewToHostCommand> =
  WebviewPayloadMap[TCommand];

export type WebviewOutboundCommand = WebviewToHostCommand;

export type WebviewOutboundPayload<TCommand extends WebviewOutboundCommand> =
  WebviewPayloadMap[TCommand];

export type WebviewOutboundMessage = {
  [C in WebviewOutboundCommand]: {
    command: C;
    requestId?: string;
    chatUuid?: string;
  } & WebviewOutboundPayload<C> &
    ConversationScopeFields;
}[WebviewOutboundCommand];

export type WebviewMessage<
  TCommand extends WebviewToHostCommand = WebviewToHostCommand,
> = {
  [C in TCommand]: {
    command: C;
    requestId?: string;
    chatUuid?: string;
  } & WebviewPayloadMap[C] &
    ConversationScopeFields;
}[TCommand];
