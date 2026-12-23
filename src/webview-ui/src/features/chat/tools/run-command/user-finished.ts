/**
 * ------------------------------------------------------------------
 * User Finished
 * ------------------------------------------------------------------
 * Hằng số ghi chú khi người dùng kết thúc lệnh trước khi lệnh tự hoàn tất.
 *
 * Main features:
 * - USER_FINISHED_NOTE : Ghi chú kết quả lệnh bị dừng giữa chừng
 * ------------------------------------------------------------------
 */

export const userFinishedActions = new Set<string>();

export const USER_FINISHED_NOTE =
  ' Note: the user clicked "Finish" before the command completed on its own. The process was stopped, so the output is partial and success is unknown.';