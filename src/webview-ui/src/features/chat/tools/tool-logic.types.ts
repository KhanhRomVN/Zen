/**
 * ------------------------------------------------------------------
 * Tool Logic Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu của logic từng tool. Không import registry hay loader
 * để registry và các file logic có thể dùng chung mà không tạo vòng.
 *
 * Main types:
 * - ToolFileChange   : Thống kê thay đổi file của tool
 * - XmlFileChangeMap : Map thống kê thay đổi file theo đường dẫn
 * - ToolLogic        : Interface logic của một tool
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export interface ToolFileChange {
  additions: number;
  deletions: number;
  deleted: boolean;
}

export type XmlFileChangeMap = Map<
  string,
  { additions: number; deletions: number }
>;

export interface ToolLogic {
  formatAction?: (action: { params: Record<string, any> }) => string;
  getFileChange?: (params: Record<string, any>) => ToolFileChange | null;

  scanXmlFileChanges?: (content: string, changes: XmlFileChangeMap) => void;
}