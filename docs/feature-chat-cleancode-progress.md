# Tiến độ cleancode feature-chat

Phiên mới: đọc file này trước, rồi đọc đúng mục task trong `docs/feature-chat-cleancode-plan.md` (file lớn, grep tiêu đề rồi đọc theo dòng).

## Trạng thái

| Task | Trạng thái | Ghi chú |
| --- | --- | --- |
| P0-T1 | DONE | 6 kịch bản đã có ở phụ lục cuối file plan |
| P1-T1 (F-001) | REVIEW | Đã sửa code; `tsc --noEmit` pass; chờ test tay kịch bản 2 |

| P1-T3 (F-003) | REVIEW | `find-files.renderer.tsx` strip hậu tố diagnostic, output cho model giữ nguyên; chờ test tay |

| P1-T4 (F-004) | REVIEW | Gộp validate vào `blocks/create-agent/create-agent.validation.ts`; chờ test tay |

| P1-T5 (F-005) | REVIEW | Gỡ comparator của `AIMessageBox`; chờ test tay và đo re-render khi stream |

| P1-T6 (F-006) | REVIEW | `useChatSession.ts`: `onToolRequest` (qua ref) và `onConversationTitleChange` giữ identity ổn định; chờ Profiler. Deps khác của `sendMessage` chưa kiểm tra |

| P1-T7 (F-007) | REVIEW | `useToolExecution.ts`: một hàm `flushToolResults` cho cả 2 đường. Đổi hành vi: đường effect giờ tính cờ theo lỗi (trước luôn `true, true`); đường inline thêm điều kiện đủ số kết quả. Chờ test tay |

| P1-T8 (F-008) | REVIEW | `useChatLLM.ts`: save thứ 2 nối sau save đầu. Không thêm `.catch` vì `saveConversation` tự bắt và log lỗi, không reject. Còn race với save từ `useMessageActionEvents`/`useConversationPersistence` (ngoài phạm vi task). Chờ test tay |

| P1-T9 (F-009) | REVIEW | `useChatLLM.ts`: `sendAnswer` kiểm tra conversation id, clear timer khi unmount; chờ test tay |

| P1-T10 (F-010) | REVIEW | `MarkdownBlock.tsx`: click mở file bằng path gốc; lệch plan: xoá logic cắt tiền tố `src/renderer/src` vì làm sai path của repo này. Chờ test tay |

| P1-T11 (F-030) | REVIEW | `event.data ?? {}` ở các listener; chỉ set account khi có `accountId`. Không tạo `event.util.ts`. Chờ test tay |

| P1-T2 (F-002) | REVIEW | D1 đã chốt: có confirm. `ChatHeader.tsx` mở drawer trước khi xoá; chờ test tay |

| P2-T1 (F-011) | REVIEW | types/constants/utils hết import từ `agents/`; `PRIMARY_AGENT` sang `agents/primary-agent.ts`; `constants/limits.constants.ts` mới. `mcp-tool-sets.ts` để lại cho P2-T5. Chờ test tay |

| P2-T2 (F-012) | REVIEW | `TOOL_ICONS`, `ToolIconKey` sang `tools/tool-icons.ts`; chờ test tay |

| P2-T3 (F-013) | REVIEW | D3: relative trong feature, `@/` cho cross-feature. Đã đổi import bằng script; chờ build và test tay |

## P2-T4 (F-014): REVIEW

Gộp `tool-tag.registry.ts` vào `tools/tool.registry.ts` và xoá file cũ; `response.validator.ts` dùng `TOOL_DEFS`. Bỏ `TAG_REGISTRY`, `getTagDef`, `shouldValidateFuzzyMatch`. `tsc --noEmit` pass; chờ test tay.

## P2-T5 (F-015): REVIEW

Nguồn role-tools: `agents/shared/role-tools.ts` (giá trị các list giữ nguyên). `ToolRole` suy từ `AgentType`; timeout read-skill và run-command dùng hằng có tên. D2: `run_command` đã có trong tập single-agent. `tsc --noEmit` pass; chờ test tay.

## P2-T6 (F-016): REVIEW

Literal `orchestrator` trong code logic đổi sang `PRIMARY_AGENT` (8 file). Giữ nguyên chuỗi trong prompt text. `tsc --noEmit` pass; chờ test tay.

## P2-T7 (F-017, F-031): REVIEW

Bỏ field `mcp` thừa trong `TagDefinition`; `IndexedToolAction` suy `_index` từ `ExecutableToolAction` (không alias thẳng vì cần `actionId`); import `ToolAction` trỏ về `types/chat/response.types`. `tsc --noEmit` pass.

## P2-T8 (F-037): REVIEW

Bước 1 xong: tách lọc/cắt history sang `hooks/llm/pipeline/history_prepare.service.ts`; `useChatLLM.ts` 1181 → 1150 dòng. Bước 2 xong: tách metadata/kết quả parse sang `pipeline/turn_result.service.ts`, còn 1118 dòng. Bước 3 xong: tách callback stream sang `pipeline/stream_callbacks.service.ts`, còn 989 dòng. Bước 4 xong: tách save và xử lý lỗi sang `pipeline/turn_persist.service.ts`, còn 957 dòng. Bước 5 xong: tách `handleSelectOption` sang `useQuestionAnswer.ts`, còn 858 dòng; `tsc --noEmit` pass. Bước 6 xong: tách dựng prompt/user message sang `pipeline/user_message.service.ts`, save đầu dùng `persistTurn`; còn 806 dòng; `tsc --noEmit` pass. Bước 7 xong: tách upload/payload/conversationId sang `pipeline/request_prepare.service.ts`, còn 779 dòng; `tsc --noEmit` pass. Bước 8 xong: tách finalize sau stream sang `pipeline/turn_finalize.service.ts`, `useChatLLM.ts` còn 749 dòng. Bước 9 xong: tách chỉ mục và helper layout sang `chatbody/chat-layout.service.ts`, `ChatBody.tsx` còn 1132 dòng; `tsc --noEmit` pass. Bước 10 xong: tách `renderOne`, `renderQuestionRow`, `renderIncoming` sang `chatbody/message-renderers.tsx`, `ChatBody.tsx` còn 1030 dòng; `tsc --noEmit` pass. Bước 11 xong: tách `splitByMarkdown` sang `chatbody/markdown-splitter.tsx`, `ChatBody.tsx` còn 955 dòng; `tsc --noEmit` pass. Bước 12 xong: tách vòng lặp dựng nhóm tool sang `chatbody/group-nodes.tsx`, `ChatBody.tsx` còn 622 dòng (đạt < 700); `tsc --noEmit` pass; chờ test tay. Bước 13 xong: tách stream call (`pipeline/stream_turn.service.ts`), điều khiển phiên (`useSessionControls.ts`), xử lý lỗi và adapter save (`pipeline/turn_persist.service.ts`); `useChatLLM.ts` còn 598 dòng (đạt < 600); `tsc --noEmit` pass. P2-T8 chuyển REVIEW: chờ test tay luồng chat-tool-full. Mục tiêu < 600 và < 700.

## P1-T1: thay đổi

- `utils/html_entities_decoder.util.ts`: thêm `escapeXmlText`.
- `json-format.parser.ts`, `deepseek-dsml.transformer.ts`: escape giá trị khi dựng pseudo-XML (DSML bỏ qua tool có `fromJson`).
- `tool_parser.util.ts` (`readTag`), `conversation-title.parser.ts`: decode entities để khớp với escape.

## Tiếp theo

P1-T2 đang chờ quyết định D1 (mục 14: xoá conversation có cần confirm không).
P1 đã code xong. Nên test tay T1-T11 trước khi vào P2. Đang làm: P2-T8.
## P2-T9 (F-037): REVIEW

Tách `question-answer-formatter.ts`, `question-draft.ts` khỏi `question.parser.ts`; `QuestionBlock.tsx` còn 183 dòng (styles, `QuestionContent` dùng bảng theo loại, `QuestionFooter`, `QuestionNavIcons`). `tsc --noEmit` pass; chờ test tay trả lời multi/text/confirm và restore conversation.

## P3-T3 (F-022): REVIEW

Đã xoá nhánh chết ở `useMessageParsing`, `useChatComposerActions`, `useConversationMenuActions`, `xml-format.parser`, `MessageBar`, replace/write renderer (`isPartial`), `mode-behaviors` (`readBeforeEdit`); `medium`/`long` dùng chung `FULL_PLAN`. Giữ lại: push group `thinking` ở `AIMessageBox` (xoá sẽ đổi `isLastGroup`/cách tách nhóm tool); `question.parser` optional và `send-message.parser` fallback chỉ đánh dấu TODO. `tsc --noEmit` pass; chờ test tay.

## P3-T2 (F-021): REVIEW

Đã gỡ props chết ở `ChatBodyProps`, `ChatPanel`, `ChatBody`, `message-renderers`, `MessageBox`, `AIMessageBox` (cả `isInteractionBlocked`), `GroupRouter`, `GrepBlock`, `run-command.renderer`, `options` của 4 executor. ASSUMED (XC-2): nhóm truyền mà không dùng được gỡ, không wire; gỡ thêm `executionState` vì chỉ truyền xuyên tầng. Giữ `onRegenerateRequest` nội bộ (còn dùng). Chưa làm: `currentChat` của saveConversation (D6, để P4-T2); prop `onLoadConversation` còn khai báo ở `ChatPanel`. `tsc --noEmit` pass; chờ test tay.

## P3-T1 (F-020): REVIEW

Đã xoá: `SqButton.tsx`, `formatActionForDisplay`, `hasRegisteredTag`, cờ `validateFuzzyMatch`, export `getFilename`/`parseQuestionAnswerTag`, prop `onConversationIdChange`, `lastStreamEndRef`, `renderStartTime`, `prevDepsRef`. `tsc --noEmit` pass. Đợt 2: đã dọn barrel agents, `parseToolAction`, `xmlCall`, `BASE_MODE_BEHAVIORS` (bỏ export), re-export `ModeBehaviorConfig`/`McpEndpointInfo`/`ChatBodyProps`, export lẻ ở components/blocks/tool-ids, var/import chết ở hooks. `tsc --noEmit` pass; chờ build và test tay.

## P3-T4 (F-023): REVIEW

Bỏ warn size ở conversation cache, bỏ fullContent/preview trong warn của xml parser, bỏ tag [DEBUG]; log của grep/replace/read-skill/write parser gate chung bằng `DEBUG_PARSER` (`utils/tool_parser.util.ts`). Log QuestionLayout và `_loggedOutputs` đã không còn từ trước. `tsc --noEmit` pass; chờ test tay.

## P3-T5 (F-025): REVIEW

Thêm `tools/shared/executor-request.ts` (`requestAndAwait`), chuyển 7 executor sang dùng chung; chuỗi output và prefix requestId giữ nguyên. `tsc --noEmit` pass; chưa diff output lúc chạy thật, chờ test tay.

## P3-T6 (F-026): REVIEW

Thêm `hooks/tools/useToolActionStatus.ts` (12 renderer), `blocks/shared/AgentLineMeta.tsx`; `RetryConfirmDrawer` dùng lại `DeleteAgentConfirmDrawer`. Chưa gộp `RevertConfirmDrawer`/`RawDrawer` (ngoài danh sách file của task). `tsc --noEmit` pass; chờ so sánh giao diện.

## P3-T7 (F-024): IN_PROGRESS

Đã thêm `agents/shared/prompt-fragments.ts` cho các rule trùng nguyên văn giữa `code` và `executor`; xoá dòng mồ côi ở `orchestrator/prompt/constraints.ts`. Dump 180 biến thể prompt trước/sau: diff 0 (trừ dòng mồ côi). `tsc --noEmit` pass.

Còn lại: rule của orchestrator/reviewer (CORE và full), các biến thể khác chữ (encoding JSON, DESTRUCTIVE, identity, ngưỡng 2 minutes/500 lines), thư mục identity/workflow/system-context/tool-validation; `promptLengthMode` chờ quyết định D4.

## P3-T8 (F-027): IN_PROGRESS

Xong bước 1-3: hằng và helper wrap/strip trong `utils/user-message.util.ts`; `utils/mark-action.util.ts` (`markActionStatus`, 3 chỗ gọi); `revertThenSend` + `parseRawRequest` trong `useMessageActions.ts`. `tsc --noEmit` pass; chờ test tay edit/revert/resend.

Còn lại: bước 4 (`SystemInfo`), 5 (`tick`/`callText`), 6 (`selectOpenSubAgents`), 7 (tiền tố `Ý kiến:`/`Other:`).
