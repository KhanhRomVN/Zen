import React from "react";
import { getFileIconPath, getFolderIconPath } from "@/shared/files/file_icon_mapper.util";
import { extensionService } from "@/shared/platform/extension.service";

// DELIBERATE: đường dẫn có khoảng trắng không được nhận diện trong text thường
export const PATH_TOKEN_REGEX =
  /((?<![\w:/.-])(?:\/|[A-Za-z]:\\|\.{1,2}\/)?(?:[\w@.-]+[/\\])+[\w@.-]*[\w@/-])/g;

export const PathListContext = React.createContext<string[]>([]);

const existing = new Set<string>();

const segmentsOf = (p: string) => p.split(/[/\\]/).filter((s) => s && s !== ".");

const shortLabel = (path: string, all: string[]): string => {
  const own = segmentsOf(path);
  const full = own.join("/");
  const others = all
    .map((p) => segmentsOf(p).join("/"))
    .filter((o) => o !== full && !o.endsWith(`/${full}`) && !full.endsWith(`/${o}`));
  let n = 1;
  while (n < own.length) {
    const tail = own.slice(-n).join("/");
    if (!others.some((o) => o === tail || o.endsWith(`/${tail}`))) break;
    n++;
  }
  return own.slice(-n).join("/") || path;
};

const usePathExists = (path: string): boolean => {
  const [exists, setExists] = React.useState(() => existing.has(path));

  React.useEffect(() => {
    if (existing.has(path)) {
      setExists(true);
      return;
    }
    setExists(false);
    const requestId = `path-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data?.command !== "pathExistsResult" || data.requestId !== requestId) return;
      window.removeEventListener("message", onMessage);
      if (data.exists) existing.add(path);
      setExists(!!data.exists);
    };
    window.addEventListener("message", onMessage);
    extensionService.postMessage({ command: "checkPathExists", path, requestId });
    return () => window.removeEventListener("message", onMessage);
  }, [path]);

  return exists;
};

const isLikelyFolder = (path: string): boolean => {
  if (/[/\\]$/.test(path)) return true;
  return !(segmentsOf(path).pop() || "").includes(".");
};

const BADGE_BG = "color-mix(in srgb, var(--primary-text) 10%, transparent)";
const BADGE_HOVER_BG = "color-mix(in srgb, var(--vscode-textLink-foreground) 28%, transparent)";

export const PathChip: React.FC<{ displayText: string; resolvedPath: string }> = ({
  displayText,
  resolvedPath,
}) => {
  const allPaths = React.useContext(PathListContext);
  const exists = usePathExists(resolvedPath);

  if (!exists) return <>{displayText}</>;

  const isFolder = isLikelyFolder(resolvedPath);

  return (
    <span
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        extensionService.postMessage({
          command: isFolder ? "openFolder" : "openFile",
          path: resolvedPath,
        });
      }}
      title={resolvedPath}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        padding: "1px 6px",
        borderRadius: "4px",
        background: BADGE_BG,
        color: "var(--primary-text)",
        cursor: "pointer",
        verticalAlign: "middle",
        userSelect: "none",
        transition: "background 0.15s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = BADGE_HOVER_BG)}
      onMouseLeave={(e) => (e.currentTarget.style.background = BADGE_BG)}
    >
      <img
        src={isFolder ? getFolderIconPath(resolvedPath) : getFileIconPath(resolvedPath)}
        alt=""
        style={{ width: "12px", height: "12px", flexShrink: 0 }}
      />
      {shortLabel(resolvedPath, allPaths)}
    </span>
  );
};