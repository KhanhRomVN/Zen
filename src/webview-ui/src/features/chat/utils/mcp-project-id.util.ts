/**
 * ------------------------------------------------------------------
 * MCP Project Id
 * ------------------------------------------------------------------
 * Sinh project id ổn định cho MCP từ đường dẫn thư mục, gồm slug tên
 * thư mục và hash ngắn của toàn bộ đường dẫn.
 *
 * Main functions:
 * - getMcpProjectId() : Tạo project id dạng "<slug>-<hash>"
 * ------------------------------------------------------------------
 */

// ─── Functions ──────────────────────────────────────────────────────────
// 6 ký tự hex FNV-1a, đủ cho số project trên một máy — upgrade path: tăng độ dài hash nếu bị trùng
const shortHash = (value: string): string => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash = Math.imul(hash ^ value.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0").slice(0, 6);
};

export const getMcpProjectId = (folderPath: string): string => {
  const folderName = folderPath.split(/[\\/]/).filter(Boolean).pop() ?? "";
  const slug = folderName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "project"}-${shortHash(folderPath)}`;
};