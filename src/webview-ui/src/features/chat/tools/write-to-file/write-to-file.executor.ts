import { ExecutorContext, ExecutorOptions, ToolExecutor } from '../../types/executor.types';
import { TOOL_REGISTRY } from "@/features/chat/tools/tool.registry";


export class WriteToFileExecutor implements ToolExecutor {
  async execute(
    action: any,
    context: ExecutorContext,
    options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { bypassIgnore = false } = options;
    const {
      setToolOutputs,
      conversationIdRef,
      getToolTimeout,
      extensionService,
      messageDispatcher,
    } = context;

    return new Promise((resolve) => {
      const requestId = `write-${Date.now()}-${Math.random()}`;
      const filePath = action.params.path || action.params.file_path;
      const actionId = action.actionId;
      // Dùng tên tool gốc trong result string (vd: "create_file" khi convert từ Claude)
      const toolName = action.params.original_tool_name || TOOL_REGISTRY.writeToFile.id;

      const sendRequest = () =>
        extensionService.postMessage({
          command: 'writeFile',
          path: filePath,
          content: action.params.content,
          requestId,
          bypassIgnore,
          conversationId: conversationIdRef?.current,
          actionId: actionId,
        });

      messageDispatcher.register(
        requestId,
        (msg) => {
          if (msg.error) {
            console.error(`[write_to_file] Error response`, {
              requestId,
              filePath,
              error: msg.error,
            });
            setToolOutputs((prev) => ({
              ...prev,
              [actionId]: {
                output: `Error - ${msg.error}`,
                isError: true,
              },
            }));
            resolve(`[${toolName} for '${filePath}'] Result: Error - ${msg.error}`);
          } else {
            let result = `[${toolName} for '${filePath}'] Result: File written successfully`;

            setToolOutputs((prev) => ({
              ...prev,
              [actionId]: {
                output: action.params.content,
                isError: false,
              },
            }));

            resolve(result);
          }
        },
        getToolTimeout(action.type),
        () => {
          console.warn(`[write_to_file] Timeout`, { requestId, filePath });
          const timeoutError = `Operation timed out after ${
            getToolTimeout(action.type) / 1000
          }s. The file write took too long to complete (possibly waiting for diagnostics).`;
          setToolOutputs((prev) => ({
            ...prev,
            [actionId]: {
              output: timeoutError,
              isError: true,
            },
          }));
          resolve(`[${toolName} for '${filePath}'] Result: Error - ${timeoutError}`);
        },
      );
      sendRequest();
    });
  }
}
