/**
 * ------------------------------------------------------------------
 * Write To File Logic
 * ------------------------------------------------------------------
 * Logic dùng chung của tool write_to_file: thống kê thay đổi file, mô
 * tả action, tooltip, kiểm tra nội dung dồn một dòng và quét XML.
 *
 * Main features:
 * - formatAction()            : Mô tả action kèm file_path
 * - getFileChange()           : Đếm số dòng thêm

 * - scanXmlFileChanges()      : Quét thay đổi file từ nội dung XML
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ToolLogic } from "../tool-logic";

// ─── Functions ──────────────────────────────────────────────────────────
const countLines = (s: unknown): number =>
  typeof s === "string" && s.length > 0 ? s.split("\n").length : 0;

// ─── Constants ──────────────────────────────────────────────────────────

const WRITE_XML_PATTERN =
  /<write_to_file>\s*<file_path>([^<]+)<\/file_path>\s*<content>([\s\S]*?)<\/content>\s*<\/write_to_file>/g;

const writeToFileLogic: ToolLogic = {
  formatAction: (action) =>
    `write_to_file: ${action.params.file_path || "unknown"}`,

  getFileChange: (params) => ({
    additions: countLines(params.content),
    deletions: 0,
    deleted: false,
  }),



  scanXmlFileChanges: (content, changes) => {
    for (const match of content.matchAll(WRITE_XML_PATTERN)) {
      const filePath = match[1];
      if (!filePath) continue;
      if (!changes.has(filePath)) {
        changes.set(filePath, { additions: 0, deletions: 0 });
      }
      changes.get(filePath)!.additions += match[2].split("\n").length;
    }
  },
};

export default writeToFileLogic;