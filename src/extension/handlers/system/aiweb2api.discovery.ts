import { execFile } from 'child_process';
import { promisify } from 'util';

const run = promisify(execFile);

export type AIWeb2APIInstance = { port: number; pid: number; version: string | null };

async function listeningPorts(): Promise<{ port: number; pid: number }[]> {
  const found = new Map<number, number>();
  if (process.platform === 'win32') {
    const { stdout } = await run('netstat', ['-ano', '-p', 'tcp']);
    for (const match of stdout.matchAll(/^\s*TCP\s+\S+:(\d+)\s+\S+:0\s+\S+\s+(\d+)/gm)) {
      found.set(Number(match[1]), Number(match[2]));
    }
  } else if (process.platform === 'darwin') {
    const { stdout } = await run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fpn']);
    let pid = 0;
    for (const line of stdout.split('\n')) {
      if (line.startsWith('p')) pid = Number(line.slice(1));
      const port = /^n.*:(\d+)$/.exec(line)?.[1];
      if (port) found.set(Number(port), pid);
    }
  } else {
    const { stdout } = await run('ss', ['-ltnpH']);
    for (const line of stdout.split('\n')) {
      const port = /:(\d+)$/.exec(line.trim().split(/\s+/)[3] ?? '')?.[1];
      const pid = /pid=(\d+)/.exec(line)?.[1];
      if (port && pid) found.set(Number(port), Number(pid));
    }
  }
  return [...found].map(([port, pid]) => ({ port, pid }));
}

async function health(port: number, route: string): Promise<any> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}${route}`, { signal: AbortSignal.timeout(800) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** Quét mọi port đang LISTEN, nhận diện theo service name 'aiweb2api' (không phụ thuộc ai khởi động). */
export async function findAIWeb2API(): Promise<AIWeb2APIInstance | null> {
  const probes = (await listeningPorts()).map(async ({ port, pid }) => {
    if ((await health(port, '/health'))?.service !== 'aiweb2api') return null;
    const version: string | null = (await health(port, '/v1/health'))?.version ?? null;
    return { port, pid, version };
  });
  return (await Promise.all(probes)).find((instance) => instance !== null) ?? null;
}