/**
 * ------------------------------------------------------------------
 * Security Validator
 * ------------------------------------------------------------------
 * Kiểm tra bảo mật tĩnh: chặn đường dẫn không hợp lệ và ghi vào thư mục
 * hệ thống.
 *
 * Main functions:
 * - validatePath()    : Kiểm tra đường dẫn file có an toàn không
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Node ──
import * as path from "path";

// ─── Interfaces ─────────────────────────────────────────────────────────
export interface SecurityResult {
  safe: boolean;
  reason?: string;
}

// ─── Class ──────────────────────────────────────────────────────────────
export class SecurityValidator {

  // FIX P1 Bảo mật: Bổ sung Windows paths
  private static readonly PROTECTED_DIRS = [
    // Linux / macOS
    "/etc",
    "/usr",
    "/sbin",
    "/boot",
    "/sys",
    "/proc",
    "/var/log",
    "/root",
    // Windows
    "C:\\Windows",
    "C:\\Program Files",
    "C:\\Program Files (x86)",
    "C:\\ProgramData",
    "C:\\System Volume Information",
    "C:\\Users\\All Users",
  ];

  /**
   * Validate a file path for safety.
   */
  public static validatePath(
    filePath: string,
    isWrite: boolean = false,
  ): SecurityResult {
    if (!filePath || filePath.trim().length === 0) {
      return { safe: false, reason: "Empty or invalid path" };
    }

    // Check for null bytes (path injection)
    if (filePath.includes("\0")) {
      return { safe: false, reason: "Null byte in path" };
    }

    const resolved = path.resolve(filePath);

    // Check protected directories for writes
    // FIX P1: Normalize case + dùng path.sep để hoạt động cross-platform (Windows dùng '\')
    if (isWrite) {
      const normalizedResolved = path.resolve(resolved).toLowerCase();
      for (const dir of this.PROTECTED_DIRS) {
        const normalizedDir = path.resolve(dir).toLowerCase();
        if (
          normalizedResolved === normalizedDir ||
          normalizedResolved.startsWith(normalizedDir + path.sep) ||
          normalizedResolved.startsWith(normalizedDir + "/") ||
          normalizedResolved.startsWith(normalizedDir + "\\")
        ) {
          return {
            safe: false,
            reason: `Writing to protected system directory is blocked: ${dir}`,
          };
        }
      }
    }

    return { safe: true };
  }
}
