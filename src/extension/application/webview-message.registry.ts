import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';
import { WebviewToHostCommand } from '../../contracts/webview-to-host.messages';
import { WebviewCommandHandler } from './webview-message.context';
import { FileLockManager } from '../infrastructure/managers/file-lock.manager';
import { TerminalManager } from '../infrastructure/managers/terminal.manager';
import { GlobalStorageManager } from '../infrastructure/storage/global-storage.adapter';
import { FeatureSettingsService } from '../handlers/system/services/feature-settings.service';
import { ProjectContextHandler } from '../handlers/system/project_context.handler';
import { StorageHandler } from '../handlers/storage/storage.handler';
import { ThemeHandler } from '../handlers/system/theme.handler';
import { FileOpenHandler } from '../handlers/system/file_open.handler';
import { ProfileFolderHandler } from '../handlers/system/profile_folder.handler';
import { AccountImportExportHandler } from '../handlers/account/account_import_export.handler';
import { DiffViewHandler } from '../handlers/system/diff_view.handler';
import { PreviewHandler } from '../handlers/system/preview.handler';

import { CloseTerminalHandler } from '../handlers/terminal/close_terminal.handler';
import { RunCommandHandler } from '../handlers/terminal/run_command.handler';
import { TerminalInputHandler } from '../handlers/terminal/terminal_input.handler';
import { DeleteAllConversationsHandler } from '../handlers/conversation/delete_all_conversations.handler';
import { DeleteConversationHandler } from '../handlers/conversation/delete_conversation.handler';
import { GetConversationHandler } from '../handlers/conversation/get_conversation.handler';
import { GetHistoryHandler } from '../handlers/conversation/get_history.handler';
import { OpenConversationFolderHandler } from '../handlers/conversation/open_conversation_folder.handler';
import { RevertConversationHandler } from '../handlers/conversation/revert_conversation.handler';
import { SaveConversationStateHandler } from '../handlers/conversation/save_conversation_state.handler';
import { SetConversationTitleHandler } from '../handlers/conversation/set_conversation_title.handler';
import { DeleteFileHandler } from '../handlers/files/delete_file.handler';
import { FileMiscHandler } from '../handlers/files/file_misc.handler';
import { FindFilesHandler } from '../handlers/files/find_files.handler';
import { ListFilesHandler } from '../handlers/files/list_files.handler';
import { ReadFileHandler } from '../handlers/files/read_file.handler';
import { ReplaceInFileHandler } from '../handlers/files/replace_in_file.handler';
import { WriteToFileHandler } from '../handlers/files/write_to_file.handler';
import { GrepHandler } from '../handlers/files/grep.handler';
import { SkillAPIHandler } from '../handlers/skills/skill_api.handler';
import { SkillInstallHandler } from '../handlers/skills/skill_install.handler';
import { McpInstallHandler } from '../handlers/mcp/mcp_install.handler';
import { SkillWorkspaceStateHandler } from '../handlers/skills/skill_workspace_state.handler';
import { WorkspaceZipHandler } from '../handlers/system/workspace_zip.handler';
import { WorkbenchLayoutHandler } from '../handlers/system/workbench_layout.handler';
import { WorkspaceItemsHandler } from '../handlers/workspace/workspace_items.handler';
import { AIWeb2APIHandler } from '../handlers/system/aiweb2api.handler';
import { CommitPromptExportHandler } from '../handlers/system/commit_message_prompt_file_export.handler';

export interface WebviewMessageDeps {
  storageManager: GlobalStorageManager | undefined;
  extContext: vscode.ExtensionContext;
  workspaceRoot: string;
  terminalManager: TerminalManager;
  fileLockManager: FileLockManager;
}

export type WebviewCommandRegistry = {
  [TCommand in WebviewToHostCommand]: WebviewCommandHandler<TCommand>;
};

export const createWebviewMessageRegistry = (deps: WebviewMessageDeps) => {
  const { storageManager, extContext, workspaceRoot, terminalManager, fileLockManager } = deps;

  const themeHandler = new ThemeHandler();
  const projectContext = new ProjectContextHandler();
  const fileOpen = new FileOpenHandler();
  const profileFolder = new ProfileFolderHandler();
  const accountIO = new AccountImportExportHandler();
  const diffView = new DiffViewHandler();
  const preview = new PreviewHandler();
  const workbenchLayout = new WorkbenchLayoutHandler();
  const getHistory = new GetHistoryHandler(storageManager);
  const getConversation = new GetConversationHandler(storageManager);
  const deleteConversation = new DeleteConversationHandler();
  const deleteAllConversations = new DeleteAllConversationsHandler();
  const openConversationFolder = new OpenConversationFolderHandler();
  const saveConversationState = new SaveConversationStateHandler(fileLockManager);
  const setConversationTitle = new SetConversationTitleHandler(fileLockManager);
  const revertConversation = new RevertConversationHandler(fileLockManager);
  const readFile = new ReadFileHandler();
  const writeToFile = new WriteToFileHandler(fileLockManager);
  const replaceInFile = new ReplaceInFileHandler(fileLockManager);
  const deleteFile = new DeleteFileHandler();

  const listFiles = new ListFilesHandler();
  const findFiles = new FindFilesHandler();
  const fileMisc = new FileMiscHandler();
  const workspaceItems = new WorkspaceItemsHandler();

  const grep = new GrepHandler(workspaceRoot);
  const runCommand = new RunCommandHandler(terminalManager);
  const closeTerminal = new CloseTerminalHandler(terminalManager);
  const terminalInput = new TerminalInputHandler(terminalManager);
  const storage = new StorageHandler(storageManager);
  const skillAPI = new SkillAPIHandler();
  const skillInstall = new SkillInstallHandler();
const mcpInstall = new McpInstallHandler();
  const skillWorkspaceState = new SkillWorkspaceStateHandler(extContext);

  const workspaceZip = new WorkspaceZipHandler();
  const commitPrompt = new CommitPromptExportHandler();
  const aiweb2api = new AIWeb2APIHandler();

  const storageOp: WebviewCommandHandler = ({ message, webviewView }) =>
    storage.handleStorageOperation(message, webviewView);
  const skillInstallOp: WebviewCommandHandler = ({ message, webviewView }) =>
    skillInstall.handleSkillInstall(message, webviewView);
  const skillStateOp: WebviewCommandHandler = ({ message, webviewView }) =>
    skillWorkspaceState.handleSkillWorkspaceState(message, webviewView);
  const workspaceItemsOp: WebviewCommandHandler = ({ webviewView }) =>
    workspaceItems.handleGetWorkspaceItems(webviewView);
  const closeTerminalOp: WebviewCommandHandler = ({ message, webviewView }) =>
    closeTerminal.handleCloseTerminal(message, webviewView);
  const openFolderOp: WebviewCommandHandler = ({ message }) => fileOpen.handleOpenFolder(message);

  const handlers: WebviewCommandRegistry = {
    // Theme & System
    requestTheme: ({ webviewView }) => themeHandler.handleRequestTheme(webviewView),
    getSystemInfo: ({ message, webviewView }) =>
      projectContext.handleGetSystemInfo(message, webviewView),
    openFile: ({ message }) => fileOpen.handleOpenFile(message),
    openFolder: openFolderOp,
    openPath: openFolderOp,
    openExternalUrl: ({ message }) => fileOpen.handleOpenExternalUrl(message),
    openBrowserWithProfile: ({ message }) => fileOpen.handleOpenBrowserWithProfile(message),
    pickPath: ({ message, webviewView }) => fileOpen.handlePickPath(message, webviewView),
    listChromiumProfiles: ({ message, webviewView }) =>
      profileFolder.handleListChromiumProfiles(message, webviewView),
    getChromeProfileDirs: ({ message, webviewView }) =>
      profileFolder.handleGetChromeProfileDirs(message, webviewView),
    createFolderAndOpen: ({ message }) => fileOpen.handleCreateFolderAndOpen(message),
    openSkillsFolder: () =>
      fileOpen.handleOpenFolder({
        path: path.join(os.homedir(), '.khanhromvn-zen', 'skills'),
      }),
    openSkillFolder: ({ message }) => {
      if (message.slug) {
        return fileOpen.handleOpenFolder({
          path: skillInstall.getRevealPath(message.slug),
        });
      }
    },
    openTempImage: ({ message }) => preview.handleOpenTempImage(message),
    toggleMaximizedSidebar: () => workbenchLayout.handleToggleMaximizedSidebar(),
    setHistorySidebarVisible: async ({ message }) => {
      await vscode.commands.executeCommand(
        'setContext',
        'zen.historySidebarVisible',
        !!message.visible,
      );
    },
    showError: ({ message }) => {
      vscode.window.showErrorMessage(message.message);
    },
    showInformation: ({ message }) => {
      vscode.window.showInformationMessage(message.message);
    },
    showWarning: ({ message }) => {
      vscode.window.showWarningMessage(message.message);
    },
    syncFeatureSettings: ({ message }) => {
      FeatureSettingsService.getInstance().sync({
        checkpointEnabled: message.checkpointEnabled,
      });
    },
    zipWorkspace: ({ message, webviewView }) =>
      workspaceZip.handleZipWorkspace(message, webviewView),
    checkGitRepo: ({ message, webviewView }) =>
      commitPrompt.handleCheckGitRepo(message, webviewView),
    exportCommitPrompt: ({ message, webviewView }) =>
      commitPrompt.handleExport(message, webviewView),
    getProjectContext: ({ message, webviewView }) =>
      projectContext.handleGetProjectContext(message, webviewView),

    aiweb2api: ({ message, webviewView }) => aiweb2api.handle(message, webviewView),

    // Account
    importAccounts: ({ message, webviewView }) =>
      accountIO.handlePreviewImport(message, webviewView),
    confirmImport: ({ message, webviewView }) =>
      accountIO.handleConfirmImport(message, webviewView),
    exportAccounts: ({ message }) => accountIO.handleExportAccounts(message),

    // Conversation
    getHistory: ({ message, webviewView }) => getHistory.handleGetHistory(message, webviewView),
    getConversation: ({ message, webviewView }) =>
      getConversation.handleGetConversation(message, webviewView),
    deleteConversation: ({ message, webviewView }) =>
      deleteConversation.handleDeleteConversation(message, webviewView),
    deleteAllConversations: ({ message, webviewView }) =>
      deleteAllConversations.handleDeleteAllConversations(message, webviewView),
    revertConversation: ({ message, webviewView }) =>
      revertConversation.handleRevertConversation(message, webviewView),
    getRevertPreview: ({ message, webviewView }) =>
      revertConversation.handleGetRevertPreview(message, webviewView),
    openConversationFolder: ({ message }) =>
      openConversationFolder.handleOpenConversationFolder(message),
    saveConversationState: ({ message }) =>
      saveConversationState.handleSaveConversationState(message),
    setConversationTitle: ({ message, webviewView }) =>
      setConversationTitle.handleSetConversationTitle(message, webviewView),

    // Files
    readFile: ({ message, webviewView }) => readFile.handleReadFile(message, webviewView),
    writeFile: ({ message, webviewView }) => writeToFile.handleWriteToFile(message, webviewView),
    replaceInFile: ({ message, webviewView }) =>
      replaceInFile.handleReplaceInFile(message, webviewView),

    listFiles: ({ message, webviewView }) => listFiles.handleListFiles(message, webviewView),
    findFiles: ({ message, webviewView }) => findFiles.handleFindFiles(message, webviewView),
    getWorkspaceFiles: workspaceItemsOp,
    getWorkspaceFolders: workspaceItemsOp,
    validateFuzzyMatch: ({ message, webviewView }) =>
      replaceInFile.handleValidateFuzzyMatch(message, webviewView),
    getFileStats: ({ message, webviewView }) => fileMisc.handleGetFileStats(message, webviewView),

    getFileContent: ({ message, webviewView }) =>
      fileMisc.handleGetFileContent(message, webviewView),
    checkPathExists: ({ message, webviewView }) =>
      fileMisc.handleCheckPathExists(message, webviewView),
    deleteFile: ({ message, webviewView }) => deleteFile.handleDeleteFile(message, webviewView),
    openFileDiff: ({ message }) => diffView.handleFileDiff(message),
    openWriteToFile: ({ message }) => preview.handleOpenWriteToFile(message),

    openRevertFilePreview: ({ message }) => preview.handleOpenRevertFilePreview(message),

    // Terminal
    runCommand: ({ message, webviewView }) => runCommand.handleRunCommand(message, webviewView),
    terminalInput: ({ message }) => terminalInput.handleTerminalInput(message),
    closeTerminal: closeTerminalOp,
    stopCommand: closeTerminalOp,

    // Workspace search
    executeGrep: ({ message, webviewView }) => grep.handleGrep(message, webviewView),

    // Storage
    storageGet: storageOp,
    storageSet: storageOp,
    storageDelete: storageOp,
    storageList: storageOp,

    // Skills
    fetchSkillAPI: ({ message, webviewView }) => skillAPI.handleFetchSkillAPI(message, webviewView),
    listInstalledSkills: skillInstallOp,
    installSkill: skillInstallOp,
    uninstallSkill: skillInstallOp,
    readSkillContent: skillInstallOp,
  listInstalledMcp: ({ message, webviewView }) =>
    mcpInstall.handleMcpInstall(message, webviewView),
  installMcp: ({ message, webviewView }) =>
    mcpInstall.handleMcpInstall(message, webviewView),
  uninstallMcp: ({ message, webviewView }) =>
    mcpInstall.handleMcpInstall(message, webviewView),
    loadSkillWorkspaceState: skillStateOp,
    saveSkillWorkspaceState: skillStateOp,
  };

  return { handlers, themeHandler };
};
