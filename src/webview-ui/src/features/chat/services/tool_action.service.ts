import type { ToolAction } from "../processing/parsers/response/response.parser";

export type IndexedToolAction = ToolAction & { _index: number };

export const indexToolActions = (actions: ToolAction[]): IndexedToolAction[] =>
  actions.map((a, idx) => ({ ...a, _index: idx }));

export const isActionHiddenByApproval = (
  index: number,
  firstUnclickedActionIndex: number | undefined,
  isClicked: boolean,
): boolean =>
  firstUnclickedActionIndex !== undefined &&
  index > firstUnclickedActionIndex &&
  !isClicked;

