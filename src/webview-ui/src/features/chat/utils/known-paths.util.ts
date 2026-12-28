const TOOL_PATH_REGEX =
  /<(?:file_path|folder_path)>([^<\n]+)<\/|"(?:file_path|folder_path)"\s*:\s*"([^"\n]+)"/g;

const cache = new WeakMap<object, string[]>();

const pathsOf = (msg: { content?: string }): string[] => {
  let paths = cache.get(msg);
  if (!paths) {
    paths = Array.from((msg.content || "").matchAll(TOOL_PATH_REGEX), (m) =>
      (m[1] ?? m[2]).trim().replace(/^\.\//, "").replace(/\/+$/, ""),
    );
    cache.set(msg, paths);
  }
  return paths;
};

const results = new WeakMap<object, Map<string | undefined, Map<string, string>>>();

/** Tên file/folder → path, lấy từ tool call tính đến message `uptoId`. Tên trùng nhiều path thì bỏ qua. */
export const getKnownPaths = (
  messages: { id: string; role: string; content?: string }[],
  uptoId?: string,
): Map<string, string> => {
  // trả cùng một Map cho cùng đầu vào để React.memo của MarkdownBlock không bị vô hiệu
  let byId = results.get(messages);
  if (!byId) results.set(messages, (byId = new Map()));
  const hit = byId.get(uptoId);
  if (hit) return hit;
  const byName = new Map<string, string | null>();
  for (const msg of messages) {
    if (msg.role === "assistant") {
      for (const path of pathsOf(msg)) {
        const name = path.split(/[/\\]/).pop();
        if (!name || name === path) continue;
        const prev = byName.get(name);
        if (prev === undefined) byName.set(name, path);
        // cùng một file viết dạng tuyệt đối và tương đối không tính là trùng
        else if (prev && prev !== path && !prev.endsWith(`/${path}`) && !path.endsWith(`/${prev}`))
          byName.set(name, null);
      }
    }
    if (msg.id === uptoId) break;
  }
  const result = new Map([...byName].filter((e): e is [string, string] => e[1] !== null));
  byId.set(uptoId, result);
  return result;
};