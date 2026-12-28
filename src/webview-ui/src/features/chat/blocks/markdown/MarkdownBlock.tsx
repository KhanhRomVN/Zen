/**
 * ------------------------------------------------------------------
 * Markdown Block
 * ------------------------------------------------------------------
 * Khối render markdown, nhận diện đường dẫn file/thư mục thành chip bấm được.
 *
 * Main features:
 * - MarkdownBlock : Component render markdown
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { getFileIconPath, getFolderIconPath } from "@/shared/files/file_icon_mapper.util";
import { CodeBlock } from "@/shared/components/CodeBlock";
import { extensionService } from "@/shared/platform/extension.service";
import { parseMarkdown } from "./markdown.parser";

// DELIBERATE: đường dẫn có khoảng trắng không được nhận diện trong text thường
const PATH_TOKEN_REGEX =
  /((?<![\w:/.-])(?:\/|[A-Za-z]:\\|\.{1,2}\/)?(?:[\w@.-]+[/\\])+[\w@.-]*[\w@/-])/g;

const PathListContext = React.createContext<string[]>([]);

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
      const data = event.data ?? {};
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

const PathChip: React.FC<{ displayText: string; resolvedPath: string }> = ({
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

document.head.appendChild(
  Object.assign(document.createElement("style"), {
    textContent: `
.markdown-content-inline, .markdown-content { line-height: 1.6; font-size: var(--font-size-sm); color: var(--primary-text); }
.markdown-content-inline h1, .markdown-content-inline h2, .markdown-content-inline h3 { margin-top: 12px; margin-bottom: 8px; font-weight: 600; color: var(--vscode-foreground); }
.markdown-content-inline h1 { font-size: 1.25em; }
.markdown-content-inline h2 { font-size: 1.1em; }
.markdown-content-inline h3 { font-size: 1.05em; }
.markdown-content-inline p { margin-bottom: 8px; }
.markdown-content-inline ul, .markdown-content-inline ol { margin-bottom: 8px; padding-left: 24px !important; }
.markdown-content-inline ul { list-style-type: disc !important; }
.markdown-content-inline ul ul { list-style-type: circle !important; margin-top: 4px; margin-bottom: 4px; }
.markdown-content-inline ul ul ul { list-style-type: square !important; }
.markdown-content-inline ol { list-style-type: decimal !important; }
.markdown-content-inline ol ol { list-style-type: lower-alpha !important; margin-top: 4px; margin-bottom: 4px; }
.markdown-content-inline li { margin-bottom: 4px; display: list-item !important; }
.markdown-content-inline li > ul, .markdown-content-inline li > ol { margin-top: 4px; margin-bottom: 4px; }
.markdown-content-inline table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 0.9em; display: table; table-layout: fixed; overflow-x: auto; max-width: 100%; }
.markdown-content-inline thead, .markdown-content-inline tbody { display: table-row-group; width: 100%; }
.markdown-content-inline tr { display: table-row; width: 100%; }
.markdown-content-inline th, .markdown-content-inline td { border: 1px solid var(--vscode-panel-border); padding: 6px 10px; text-align: left; word-wrap: break-word; overflow-wrap: break-word; }
.markdown-content-inline td[data-file-path] { white-space: normal; }
.markdown-content-inline .file-link { display: inline-flex; align-items: center; gap: 4px; color: inherit; cursor: pointer; text-decoration: none; transition: opacity 0.15s; }
.markdown-content-inline .file-link:hover { opacity: 0.7; }
.markdown-content-inline th { background-color: var(--vscode-editor-lineHighlightBackground); font-weight: 600; }
.markdown-content-inline :not(pre) > code { background-color: var(--vscode-editor-lineHighlightBackground); padding: 2px 4px; border-radius: 4px; font-family: var(--vscode-editor-font-family, monospace); font-size: 0.9em; }
.markdown-content-inline pre > code { background: none !important; padding: 0; }
.markdown-content-inline pre { background-color: var(--vscode-textCodeBlock-background, var(--vscode-editor-background, #1e1e1e)); border-radius: 4px; padding: 10px 12px; overflow-x: auto; margin: 8px 0; font-family: var(--vscode-editor-font-family, monospace); font-size: 0.9em; line-height: 1.5; }
.markdown-content-inline a { color: var(--vscode-textLink-foreground); text-decoration: none; }
.markdown-content-inline a:hover { text-decoration: underline; }
.markdown-content-inline blockquote { border-left: 4px solid var(--vscode-panel-border); padding-left: 12px; color: var(--vscode-descriptionForeground); margin: 12px 0; }
`,
  }),
);

const ABSOLUTE_PATH_REGEX = /^(\/[^\s<>"'`]+|[A-Za-z]:\\[^\s<>"'`]+)/;
const RELATIVE_PATH_WITH_FOLDERS_REGEX =
  /^[^\s<>"'`|*?:]+[/\\][^\s<>"'`|*?:]+\.[a-zA-Z0-9]{1,10}$/;
const FILENAME_REGEX = /^[^\s/\\<>"'`]+\.[a-zA-Z0-9]{1,10}$/;
type ReactChild = React.ReactNode;

// Helper to extract filename from path
const getFilename = (path: string): string => {
  return path.split(/[/\\]/).pop() || path;
};

// Tỉ lệ theo ô dài nhất mỗi cột; chặn min/max để cột ngắn không bị bóp, cột dài không chiếm hết.
// Giới hạn: đếm ký tự chứ không đo pixel; cần chính xác hơn thì đo bằng canvas measureText.
const getColumnWidths = (table: Element): string[] => {
  const weights: number[] = [];
  table.querySelectorAll("tr").forEach((row) => {
    Array.from(row.children).forEach((cell, i) => {
      const text = cell.textContent?.trim() || "";
      const shown = isFilePath(text) ? getFilename(text) : text;
      weights[i] = Math.max(weights[i] ?? 8, Math.min(shown.length, 50));
    });
  });
  const total = weights.reduce((sum, w) => sum + w, 0);
  return weights.map((w) => `${(w / total) * 100}%`);
};

// Helper to check if text looks like a file path
const isFilePath = (text: string): boolean => {
  // Check for path patterns: contains / or \, and has file extension
  return (
    (text.includes("/") || text.includes("\\")) &&
    /\.[a-zA-Z0-9]{1,10}$/.test(text)
  );
};

const domNodeToReact = (
  node: Node,
  key: string | number,
  knownFilePaths: Map<string, string>,
): ReactChild => {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || "";
    if (node.parentElement?.closest("a, code, pre")) return text;
    const parts = text.split(PATH_TOKEN_REGEX);
    if (parts.length === 1) return text;
    return parts.map((part, i) =>
      i % 2 ? <PathChip key={`${key}-p${i}`} displayText={part} resolvedPath={part} /> : part,
    );
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  // Handle <pre><code> blocks → use CodeBlock component
  if (tag === "pre") {
    const codeEl = el.querySelector("code");

    if (codeEl) {
      const codeText = codeEl.textContent || "";
      // Extract language from class (e.g., "language-javascript")
      const className = codeEl.className || "";
      const languageMatch = className.match(/language-(\w+)/);
      const language = languageMatch ? languageMatch[1] : "text";

      return (
        <CodeBlock
          key={key}
          code={codeText}
          language={language}
          enableWordWrap={false}
        />
      );
    } else {
      // Fallback: if no <code> inside <pre>, treat whole content as code
      const codeText = el.textContent || "";

      return (
        <CodeBlock
          key={key}
          code={codeText}
          language="text"
          enableWordWrap={false}
        />
      );
    }
  }

  if (tag === "table") {
    return (
      <table key={key}>
        <colgroup>
          {getColumnWidths(el).map((width, i) => (
            <col key={i} style={{ width }} />
          ))}
        </colgroup>
        {Array.from(el.childNodes).map((child, i) =>
          // whitespace text giữa thead/tbody không hợp lệ trong <table>
          child.nodeType === Node.ELEMENT_NODE
            ? domNodeToReact(child, `${key}-${i}`, knownFilePaths)
            : null,
        )}
      </table>
    );
  }

  // Handle table cells with file paths
  if (tag === "td") {
    const text = el.textContent?.trim() || "";

    // Check if this cell contains a file path
    if (isFilePath(text)) {
      const filename = getFilename(text);

      const handleClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        extensionService.postMessage({ command: "openFile", path: text });
      };

      return (
        <td key={key} data-file-path="true">
          <span
            onClick={handleClick}
            className="file-link"
            title={`Click to open: ${text}`}
          >
            <img
              src={getFileIconPath(text)}
              alt=""
              style={{ width: "12px", height: "12px", flexShrink: 0 }}
            />
            <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
              {filename}
            </span>
          </span>
        </td>
      );
    }
  }

  // Inline <code> → path detection
  if (tag === "code" && !el.closest("pre")) {
    const text = el.textContent?.trim() || "";

    if (text.length >= 2) {
      // Case 1: absolute path → always a PathChip
      if (ABSOLUTE_PATH_REGEX.test(text)) {
        return <PathChip key={key} displayText={text} resolvedPath={text} />;
      }

      // Case 2: relative path containing folders → always a PathChip
      if (RELATIVE_PATH_WITH_FOLDERS_REGEX.test(text)) {
        return <PathChip key={key} displayText={text} resolvedPath={text} />;
      }

      // Case 3: basename-only with extension → only PathChip if found in history
      if (FILENAME_REGEX.test(text)) {
        const resolvedPath = knownFilePaths.get(text);
        if (resolvedPath) {
          return (
            <PathChip
              key={key}
              displayText={text}
              resolvedPath={resolvedPath}
            />
          );
        }
        // Not found in history → render as plain <code>
      }
    }
  }

  // <code> inside <pre> → already handled above by CodeBlock
  // Skip this section as pre blocks are now rendered by CodeBlock component

  // Recursively convert children
  const children: ReactChild[] = Array.from(el.childNodes).map((child, i) =>
    domNodeToReact(child, `${key}-${i}`, knownFilePaths),
  );

  // Build props, copying relevant HTML attributes
  const props: any = { key };
  if (el.hasAttribute("href")) {
    props.href = el.getAttribute("href");
    props.target = "_blank";
    props.rel = "noopener noreferrer";
  }
  if (el.hasAttribute("src")) props.src = el.getAttribute("src");
  if (el.hasAttribute("alt")) props.alt = el.getAttribute("alt");
  if (el.hasAttribute("class")) props.className = el.getAttribute("class");

  return React.createElement(tag, props, ...children);
};

// ─────────────────────────────────────────────────────────────────────────────

interface MarkdownBlockProps {
  content: string;
  className?: string;
  style?: React.CSSProperties;
  knownFilePaths?: Map<string, string>;
}

const MarkdownBlock: React.FC<MarkdownBlockProps> = React.memo(
  ({ content, className, style, knownFilePaths }) => {
    const resolvedMap = knownFilePaths || new Map<string, string>();

    const reactNodes = React.useMemo(() => {
      // 1. Preprocess custom tags, then render markdown → sanitized HTML
      const processedContent = parseMarkdown(content);
      const rawHtml = marked.parse(processedContent) as string;

      const sanitized = DOMPurify.sanitize(rawHtml, {
        USE_PROFILES: { html: true },
        FORBID_ATTR: [
          "onerror",
          "onload",
          "onclick",
          "onmouseover",
          "onfocus",
          "onblur",
          "onchange",
          "onsubmit",
        ],
        FORBID_TAGS: [
          "script",
          "style",
          "iframe",
          "object",
          "embed",
          "form",
          "input",
        ],
        ALLOW_DATA_ATTR: false,
      });

      // 2. Parse into DOM
      const wrapper = document.createElement("div");
      wrapper.innerHTML = sanitized;

      // 3. Walk DOM → React tree with path substitution
      return Array.from(wrapper.childNodes).map((child, i) =>
        domNodeToReact(child, i, resolvedMap),
      );
    }, [content, resolvedMap]);

    const allPaths = [...(content.match(PATH_TOKEN_REGEX) ?? []), ...resolvedMap.values()];

    return (
      <PathListContext.Provider value={allPaths}>
        <div className={`markdown-content-inline ${className || ""}`} style={style}>
          {reactNodes}
        </div>
      </PathListContext.Provider>
    );
  },
  (prev, next) => {
    // Custom comparison: skip re-render if content unchanged and map size unchanged
    return (
      prev.content === next.content &&
      prev.className === next.className &&
      prev.knownFilePaths === next.knownFilePaths &&
      prev.style === next.style
    );
  },
);

export { MarkdownBlock };
export default MarkdownBlock;
