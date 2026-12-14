import { execFile } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";


const GIT_MAX_BUFFER = 64 * 1024 * 1024;
// ASSUMED: ngân sách token cho toàn bộ file .md
const MAX_TOTAL_TOKENS = 100_000;
let countTokens: (text: string) => number;
// ASSUMED: commit message viết bằng tiếng Việt
const COMMIT_LANGUAGE = "Vietnamese";

export class CommitPromptExportHandler {
  public handleCheckGitRepo(message: any, webviewView: vscode.WebviewView) {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    webviewView.webview.postMessage({
      command: "checkGitRepoResult",
      requestId: message.requestId,
      isGitRepo: !!root && fs.existsSync(path.join(root, ".git")),
    });
  }

  public async handleExport(message: any, webviewView: vscode.WebviewView) {
    const reply = (extra: object) =>
      webviewView.webview.postMessage({
        command: "exportCommitPromptResult",
        requestId: message.requestId,
        ...extra,
      });

    try {
      const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      if (!root) throw new Error("No workspace folder open");

      const content = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: "Commit Message" },
        async (progress) => {
          progress.report({ message: "Đang lấy diff..." });
          // js-tiktoken là ESM nên phải import động từ module CommonJS
          const { getEncoding } = await import("js-tiktoken");
          const encoding = getEncoding("cl100k_base");
          countTokens = (text) => encoding.encode(text, [], []).length;

          const changes = await this.collectChanges(root);
          if (!changes.status.trim()) return undefined;

          progress.report({ message: "Đang đếm token..." });
          // nhường event loop để thông báo kịp hiển thị trước khi encode (chạy đồng bộ)
          await new Promise((resolve) => setTimeout(resolve, 50));
          return this.buildPrompt(changes.status, changes.diff);
        },
      );
      if (!content) {
        vscode.window.showWarningMessage("Không có thay đổi nào để tạo commit message.");
        reply({ cancelled: true });
        return;
      }

      const uris = await vscode.window.showOpenDialog({
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        defaultUri: vscode.Uri.file(root),
        openLabel: "Select Folder",
      });
      if (!uris?.length) {
        reply({ cancelled: true });
        return;
      }

      const branch = (await this.git(root, ["branch", "--show-current"])).trim() || "detached";
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const name = ["commit", path.basename(root), branch, stamp, `${countTokens(content)}tok`]
        .join("_")
        .replace(/[^\p{L}\p{N}._-]+/gu, "-");
      const filePath = path.join(uris[0].fsPath, `${name}.md`);
      await fs.promises.writeFile(filePath, content, "utf8");
      vscode.window.showInformationMessage(`Đã lưu ${filePath}`);
      reply({ filePath });
    } catch (error: any) {
      console.error("[CommitPromptExportHandler] export failed:", error);
      vscode.window.showErrorMessage(`Xuất commit-message.md thất bại: ${error.message}`);
      reply({ error: error.message });
    }
  }

  private git(cwd: string, args: string[], allowExitOne = false): Promise<string> {
    return new Promise((resolve, reject) => {
      execFile("git", args, { cwd, maxBuffer: GIT_MAX_BUFFER }, (error, stdout) => {
        if (error && !(allowExitOne && error.code === 1)) reject(error);
        else resolve(stdout);
      });
    });
  }

  // ASSUMED: có file staged thì chỉ lấy staged, nếu không thì lấy toàn bộ thay đổi (gồm file mới)
  private async collectChanges(root: string) {
    const stagedStatus = await this.git(root, ["diff", "--cached", "--name-status"]);
    if (stagedStatus.trim()) {
      return { status: stagedStatus, diff: await this.git(root, ["diff", "--cached"]) };
    }

    const status = await this.git(root, ["status", "--short", "--untracked-files=all"]);
    let diff = await this.git(root, ["diff"]);
    const untracked = (await this.git(root, ["ls-files", "-z", "--others", "--exclude-standard"]))
      .split("\0")
      .filter(Boolean);
    for (const file of untracked) {
      diff += await this.git(root, ["diff", "--no-index", "--", "/dev/null", file], true);
    }
    return { status, diff };
  }

  private fitDiff(diff: string, budget: number): string {
    let used = 0;
    let omitted = 0;
    const kept = diff.split(/^(?=diff --git )/m).filter((part) => {
      // chặn sớm để không phải encode những diff chắc chắn vượt ngân sách
      const tokens = part.length > budget * 10 ? Infinity : countTokens(part);
      if (used + tokens > budget) {
        omitted++;
        return false;
      }
      used += tokens;
      return true;
    });
    const note = omitted ? `\n... (${omitted} file diff(s) omitted: token budget)` : "";
    return kept.join("") + note;
  }

  private buildPrompt(status: string, diff: string): string {
    // chừa 2000 token cho phần hướng dẫn của prompt
    const clipped = this.fitDiff(diff, Math.max(0, MAX_TOTAL_TOKENS - 2000 - countTokens(status)));
    const diffSection = clipped.trim() ? `\n## Diff:\n\n\`\`\`\`diff\n${clipped}\n\`\`\`\`\n` : "";
    return `You are a Git commit message generator. Analyze the changes below and write one high-quality commit message.

## Output format (STRICT):

Reply with the commit message as PLAIN TEXT only. No markdown code fences, no XML or JSON, no tool calls, no explanation before or after. The reply is pasted directly into \`git commit\`.

<emoji> <type>(<scope>): <subject>

- <change 1>
- <change 2>
- <change n>

## Rules:

1. Emoji + type: ✨ feat, 🐛 fix, 📝 docs, 🎨 style, 🔧 chore, 🚀 perf, ♻️ refactor, ✅ test, 🔒 security, 🩹 hotfix, 🚧 wip, 📦 build, 🔥 remove
2. Scope is optional; use it only if it adds clarity (auth, ui, api, db, config...)
3. Subject: under 50 characters, lowercase, imperative mood, no trailing period
4. 3 to 7 bullet points, each starting with "-", each describing one specific, concrete change (no vague lines like "minor improvements")
5. Group changes by functional area, not by file. If changes are unrelated, focus on the dominant one
6. Write the entire commit message in ${COMMIT_LANGUAGE}

## Changed files:

\`\`\`
${status}
\`\`\`
${diffSection}
Now output only the commit message as plain text.`;
  }
}