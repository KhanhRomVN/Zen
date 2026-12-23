/**
 * ------------------------------------------------------------------
 * Security Validator
 * ------------------------------------------------------------------
 * Kiểm tra bảo mật tĩnh: chặn truy cập file nhạy cảm (.env, .pem,
 * credentials...) và thư mục hệ thống.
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
  private static readonly SENSITIVE_PATTERNS = [
    /\.env$/,
    /\.env\..+$/,
    /\.env\.local$/,
    /credentials\.json$/,
    /credentials\.yaml$/,
    /\.pem$/,
    /\.key$/,
    /id_rsa$/,
    /id_ed25519$/,
    /\.ssh\/config$/,
    /\.netrc$/,
    /\.pgpass$/,
    /\.aws\/credentials$/,
    /\.docker\/config\.json$/,
    /secrets\.yaml$/,
    /secrets\.json$/,
    // FIX P1: bổ sung các pattern nhạy cảm còn thiếu
    /\.npmrc$/,
    /\.git-credentials$/,
    /\.htpasswd$/,
    /wp-config\.php$/,
    /settings\.json$/,
  ];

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
    allowSensitive: boolean = false,
  ): SecurityResult & { sensitive?: boolean } {
    if (!filePath || filePath.trim().length === 0) {
      return { safe: false, reason: "Empty or invalid path" };
    }

    // Check for null bytes (path injection)
    if (filePath.includes("\0")) {
      return { safe: false, reason: "Null byte in path" };
    }

    const resolved = path.resolve(filePath);
    const basename = path.basename(resolved);

    // Check sensitive file patterns
    for (const pattern of this.SENSITIVE_PATTERNS) {
      if (!allowSensitive && (pattern.test(resolved) || pattern.test(basename))) {
        return {
          safe: false,
          sensitive: true,
          reason: `Access to sensitive file blocked for security: ${basename}`,
        };
      }
    }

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
