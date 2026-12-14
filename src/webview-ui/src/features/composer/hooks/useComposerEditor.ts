import * as React from "react";
import { flushSync } from "react-dom";
import { useMentionEditor } from "./useMentionEditor";
import {
  placeCaretAtEnd,
  renderMessageToEditor,
  resolveMentionTokens,
  serializeEditor,
} from "../utils/mention-editor.util";
import { savePromptToHistory } from "../utils/prompt-history.util";
import type { ComposerProps } from "../types/composer.types";

type Args = Pick<
  ComposerProps,
  | "message"
  | "setMessage"
  | "textareaRef"
  | "handleTextareaChange"
  | "handleSend"
  | "currentModel"
  | "currentAccount"
>;

export const useComposerEditor = ({
  message,
  setMessage,
  textareaRef,
  handleTextareaChange,
  handleSend,
  currentModel,
  currentAccount,
}: Args) => {
    const editorRef = React.useRef<HTMLDivElement>(null);
    const handleSendRef = React.useRef(handleSend);
    handleSendRef.current = handleSend;

    const syncEditorToMessage = React.useCallback(() => {
      const editor = editorRef.current;
      const hidden = textareaRef.current;
      if (!editor || !hidden) return;
      hidden.value = serializeEditor(editor);
      handleTextareaChange({
        target: hidden,
        currentTarget: hidden,
      } as React.ChangeEvent<HTMLTextAreaElement>);
    }, [textareaRef, handleTextareaChange]);

    const mention = useMentionEditor(editorRef, syncEditorToMessage);

    React.useEffect(() => {
      const editor = editorRef.current;
      if (!editor || serializeEditor(editor) === message) return;
      renderMessageToEditor(editor, message);
      if (document.activeElement === editor) placeCaretAtEnd(editor);
    }, [message]);

    const onSendMessage = () => {
      const resolved = resolveMentionTokens(message);
      if (resolved.trim()) {
        savePromptToHistory(resolved);
      }
      if (resolved !== message) {
        flushSync(() => setMessage(resolved));
        handleSendRef.current(currentModel, currentAccount);
        return;
      }
      handleSend(currentModel, currentAccount);
    };
    return { editorRef, mention, onSendMessage, syncEditorToMessage };
};
