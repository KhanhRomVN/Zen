/**
 * ------------------------------------------------------------------
 * Run File Request
 * ------------------------------------------------------------------
 * Helper dùng chung cho các executor thao tác file: gửi yêu cầu tới
 * extension, xử lý timeout và hỏi người dùng khi host báo file nhạy
 * cảm. Operation lấy từ khai báo fileOperation trong tool registry.
 *
 * Main features:
 * - runFileRequest : Gửi request, xin phép nếu nhạy cảm, trả result string
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Stores ──
import {
  SENSITIVE_OPERATION_LABEL,
  useSensitiveFileStore,
} from "../../stores/sensitive_file.store";

// ── Utils ──
import { getToolDef } from "../tool.registry";

// ── Types ──
import type {
  ExecutableToolAction,
  ExecutorContext,
} from "../../types/tool/executor.types";

// ─── Interfaces ─────────────────────────────────────────────────────────
interface FileRequest {
  action: ExecutableToolAction;
  context: ExecutorContext;
  requestPrefix: string;
  filePath: string;
  timeoutDetail: string;
  buildMessage: (
    requestId: string,
    allowSensitive: boolean,
  ) => Record<string, unknown>;
  onSuccess: (msg: any) => string;
  fail: (error: string) => string;
}

// ─── Helper ─────────────────────────────────────────────────────────────
export const runFileRequest = ({
  action,
  context,
  requestPrefix,
  filePath,
  timeoutDetail,
  buildMessage,
  onSuccess,
  fail,
}: FileRequest): Promise<string> =>
  new Promise((resolve) => {
    const { getToolTimeout, extensionService, messageDispatcher } = context;
    const actionId = action.actionId;
    const operation = getToolDef(action.type)?.fileOperation;

    const send = (allowSensitive: boolean) => {
      const requestId = `${requestPrefix}-${Date.now()}-${Math.random()}`;
      messageDispatcher.register(
        requestId,
        (msg) => {
          if (msg.sensitive && !allowSensitive && operation) {
            useSensitiveFileStore
              .getState()
              .ask(actionId, filePath, operation)
              .then((allow) =>
                allow
                  ? send(true)
                  : resolve(
                      fail(
                        `${SENSITIVE_OPERATION_LABEL[operation]} rejected by user`,
                      ),
                    ),
              );
          } else if (msg.error) {
            resolve(fail(msg.error));
          } else {
            resolve(onSuccess(msg));
          }
        },
        getToolTimeout(action.type),
        () => {
          console.warn(`[${action.type}] Timeout`, { requestId, filePath });
          resolve(
            fail(
              `Operation timed out after ${
                getToolTimeout(action.type) / 1000
              }s. ${timeoutDetail}`,
            ),
          );
        },
      );
      extensionService.postMessage(buildMessage(requestId, allowSensitive));
    };

    send(false);
  });