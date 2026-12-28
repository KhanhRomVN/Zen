export const markActionStatus = (actionId: string, isError: boolean): void => {
  window.postMessage(
    {
      command: isError ? "markActionFailed" : "markActionClicked",
      actionId,
    },
    "*",
  );
};