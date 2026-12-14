import {
  ExecutorContext,
  ExecutorOptions,
  ToolExecutor,
} from "../../types/executor.types";
import { useSensitiveReadStore } from "../../stores/sensitive_read.store";


export class ReadFileExecutor implements ToolExecutor {
  async execute(
    action: any,
    context: ExecutorContext,
    options: ExecutorOptions = {},
  ): Promise<string | null> {
    const { bypassIgnore = false } = options;
    const {
      setToolOutputs,
      getToolTimeout,
      extensionService,
      messageDispatcher,
    } = context;

    return new Promise((resolve) => {
      const filePath = action.params.path || action.params.file_path;
      const actionId = action.actionId;

      const fail = (error: string) => {
        setToolOutputs((prev) => ({
          ...prev,
          [actionId]: { output: `Error - ${error}`, isError: true },
        }));
        resolve(`[read_file for '${filePath}'] Result: Error - ${error}`);
      };

      const send = (allowSensitive: boolean) => {
        const requestId = `read-${Date.now()}-${Math.random()}`;
        messageDispatcher.register(
          requestId,
          (msg) => {
            if (msg.sensitive && !allowSensitive) {
              useSensitiveReadStore
                .getState()
                .ask(actionId, filePath)
                .then((allow) =>
                  allow ? send(true) : fail("Read rejected by user"),
                );
            } else if (msg.error) {
              fail(msg.error);
            } else {
              const content = msg.content || "";
              setToolOutputs((prev) => ({
                ...prev,
                [actionId]: { output: content, isError: false },
              }));
              resolve(
                `[read_file for '${filePath}'] Result:\n\`\`\`\n${content}\n\`\`\``,
              );
            }
          },
          getToolTimeout(action.type),
          () => {
            console.warn(`[read_file] Timeout`, { requestId, filePath });
            fail(
              `Operation timed out after ${
                getToolTimeout(action.type) / 1000
              }s. The file operation took too long to complete.`,
            );
          },
        );
        extensionService.postMessage({
          command: "readFile",
          path: filePath,
          start_line: action.params.start_line,
          end_line: action.params.end_line,
          requestId,
          bypassIgnore,
          allowSensitive,
        });
      };

      send(false);
    });
  }
}