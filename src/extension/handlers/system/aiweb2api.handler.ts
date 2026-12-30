import * as vscode from 'vscode';
import { findAIWeb2API } from './aiweb2api.discovery';

const RELEASES = 'https://github.com/KhanhRomVN/AIWeb2API/releases';

export class AIWeb2APIHandler {
  private latest: string | null = null;

  public async handle(message: any, webviewView: vscode.WebviewView) {
    const { action, requestId } = message;
    if (action === 'kill') await this.kill();
    const running = await findAIWeb2API();
    webviewView.webview.postMessage({
      command: 'aiweb2apiResult',
      requestId,
      state: { latest: await this.fetchLatest(), running },
    });
  }

  private async kill() {
    const running = await findAIWeb2API();
    if (!running) return;
    process.kill(running.pid);
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      if ((await findAIWeb2API())?.pid !== running.pid) return;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    throw new Error(`AIWeb2API (pid ${running.pid}) did not stop`);
  }

  private async fetchLatest(): Promise<string | null> {
    if (this.latest) return this.latest;
    try {
      // /releases/latest redirect sang /releases/tag/<tag>, không bị rate limit như REST API
      const res = await fetch(`${RELEASES}/latest`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(5000),
      });
      this.latest = /\/tag\/(v\d+\.\d+\.\d+)$/.exec(res.url)?.[1] ?? null;
    } catch (error) {
      console.warn('[AIWeb2API] Cannot check latest version', error);
    }
    return this.latest;
  }
}
