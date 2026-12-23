# Audit & PLAN: chat (module `upload/chat_extracted`)

> File này là BÁO CÁO audit + PLAN sửa lỗi, dùng để giao từng task cho một AI ở phiên mới. Đọc mục 10 «Cách dùng» trước khi thực thi.

## 1. Tóm tắt

- Đã đọc: **324/324 file (100%)** · 35.624 dòng TS/TSX · S1: **2**, S2: **19**, S3: **56**, S4: **29** (106 mục, đã gộp cùng loại theo PRO-13/PRO-14)
- Vấn đề gốc lớn nhất:
  1. **Không có hợp đồng lỗi xuyên suốt** parser → ToolAction → executor → UI: mỗi cụm tự chế (`isError`, `errorMessage`, `_validationError`), nhiều đầu ra chết hoàn toàn (`action.isError` không producer, `onMalformedTool` không được gọi) — trực tiếp sinh lỗi mất dữ liệu S1 (ghi đè file rỗng).
  2. **Trạng thái hội thoại phân mảnh chủ sở hữu**: `setMessages` được ≥5 nơi gọi, id conversation tồn tại song song ở state + ref (không đồng bộ hai chiều), god hook `useChatLLM` 1.146 dòng — sinh họ bug stop/abort/stale-closure.
  3. **Nhân bản thủ công thay vì một nguồn sự thật**: 4 bản parser `<question>`, 4 bản giao thức revert-preview, prompt nhân bản giữa 6 role (đã lệch giá trị), mẫu «executor định dạng chuỗi → UI parse lại chuỗi» — các bản sao đã drift thực tế.
- Kết quả mong muốn: mỗi task trong PLAN có nghiệm thu bằng lệnh grep hoặc bước thử tay cụ thể (mục 15).
- Trong phạm vi: toàn bộ `upload/chat_extracted` (feature chat của app lớn, bóc bằng zip). Ngoài phạm vi: app ngoài zip (`@/shared`, `@/context`, `@/features/composer`, `@/features/marketplace`, host extension, marketplace), hạ tầng build.
- Baseline: **CHƯA CHẠY** build/type-check/lint/test — module không có `package.json`, `tsconfig`, cấu hình lint, không có test nào (0 file `*.test.*`); không phải git repo (zip giải nén, không commit). Nghiệm thu thay thế: grep + đọc code + thao tác thủ công trong webview.

## 2. Lỗi

Xếp theo mức. Vị trí dùng đường dẫn tương đối từ gốc module `chat_extracted/`.

### F-001 · S1 · BUG-04 · write_to_file: parser phát hiện lỗi format nhưng executor bỏ qua → ghi đè file đích thành file rỗng

- Vị trí: `tools/write-to-file/write-to-file.parser.ts:89-96,115-122`; `tools/write-to-file/write-to-file.executor.ts:30-51`
- Vấn đề: LLM gửi `<write_to_file><file_path>a.ts</file_path><content>mã mới` (thiếu `</content>` nhưng đóng `</write_to_file>`). Parser trả về `content: ""` kèm `isError: true, errorMessage: 'Missing closing tag(s)...'` — nhưng executor không đọc `isError`/`errorMessage`, vẫn gửi `writeFile` với `content: ""` (việc ghi file rỗng là hợp lệ theo chính comment của parser). Đúng: chặn như `replace-in-file.executor.ts:38-44` làm với `_validationError` — trả lỗi, không gửi request.
- Bằng chứng (đã kiểm chứng): grep toàn module `params.isError|params.errorMessage|_validationError` — không nơi nào đọc `params.isError` của write-to-file; đã dò toàn đường gọi `xml-format.parser → createToolAction → useToolExecution → WriteToFileExecutor`, không có guard trung gian. Còn 1 điều kiện ngoài module: host có từ chối ghi content rỗng không (mục 5).
- Hậu quả: Một lỗi format phổ biến của LLM biến thành mất dữ liệu im lặng ở file đích; parser có sẵn cơ chế phát hiện nhưng tín hiệu chết.
- Cách sửa: Executor kiểm tra cờ lỗi trước khi gửi; chuẩn hoá quy ước tên trường với replace-in-file. · Cỡ: S · Phá vỡ tương thích: không

### F-002 · S1 · DAT-04/ERR-01 · workflow.store persist localStorage không try-catch → crash toàn webview khi storage hỏng

- Vị trí: `stores/workflow.store.ts:93-116`
- Vấn đề: `getItem: (name) => { const raw = localStorage.getItem(name); return raw ? JSON.parse(raw) : null; }` — JSON.parse không try-catch; zustand persist rehydrate đồng bộ ngay khi `create()` chạy lúc import module → một giá trị `zen-agent-workflow` hỏng làm mọi importer (ChatHeader, ChatBody, useChatSession, mcp-tool-sets) ném exception → webview trắng. `setItem` cũng ném khi quota đầy (persist messages/inbox không giới hạn dung lượng).
- Bằng chứng (đã kiểm chứng): đã đọc cả file; `merge()` chỉ xử lý field thiếu, không xử lý JSON hỏng; đọc trực tiếp đoạn 93-116 và trace zustand persist; không nhánh bắt lỗi nào phía trên.
- Hậu quả: App không khởi động được cho tới khi user tự xoá storage; quota đầy làm sập khi đang chạy.
- Cách sửa: Bọc getItem/setItem try-catch (return null / log); thêm giới hạn dung lượng persist + xoá rác `configs/stats/activity` của agent đã xoá. · Cỡ: S · Phá vỡ tương thích: không

### F-003 · S2 · BUG-04 · Hợp đồng `action.isError`/`action.errorMessage` không có producer → toàn bộ UI validation chết

- Vị trí: `types/chat/response.types.ts:62-63` (khai báo); đọc: `tools/write-to-file/write-to-file.renderer.tsx:71`, `tools/replace-in-file/replace-in-file.renderer.tsx:197`, `tools/delete-file/delete-file.renderer.tsx:78`, `components/chatbody/aimessagebox/TagRouter.tsx:248`, `hooks/llm/pipeline/parse_debug_info.service.ts:20`, `components/chatbody/ChatBody.tsx:634`
- Vấn đề: 6 nơi đọc `action.isError` nhưng không một code path nào (XML/JSON parser, factory, restore) gán giá trị này — chỉ `assistantMessage.isError` ở message-level được gán. Input: action lỗi parse → thực: `hasValidationError` luôn false → đúng: hiển thị khối «Validation Error».
- Bằng chứng (đã kiểm chứng): grep `\.isError\s*=` và `isError: true` toàn module; đọc `createToolAction`, `xml-format.parser.ts:566-571`, `json-format.parser.ts:39` — không producer.
- Hậu quả: Người dùng không bao giờ thấy lí do tool lỗi format; write-to-file rơi vào F-001.
- Cách sửa: Nâng `isError`/`errorMessage` từ `params` lên `action` trong `processing/parsers/tool-calls/tool-action.factory.ts` khi tạo action; xoá quy ước `_validationError` riêng của replace-in-file hoặc chuẩn hoá về một tên. · Cỡ: M · Phá vỡ tương thích: không (chỉ thêm producer)

### F-004 · S2 · BUG-03 · replace-in-file.logic quét tag Claude cũ `<str_replace>` → thống kê file thay đổi bỏ sót toàn bộ edit

- Vị trí: `tools/replace-in-file/replace-in-file.logic.ts:25-26,43-54`
- Vấn đề: `REPLACE_XML_PATTERN` quét `<str_replace><file_path>...<old_str>` (định dạng Claude cũ) trong khi tool hiện hành phát hành `<replace_in_file>` với `old_content/new_content` (đối chiếu `write-to-file.logic.ts:28` quét đúng tag của chính nó, và prompt `prompts/shared/tool-names.ts` chỉ dẫn dùng `replace_in_file`).
- Bằng chứng (đã kiểm chứng): pattern trong file vs format thật do parser replace-in-file bóc; grep `str_replace` toàn module — chỉ có trong comment và pattern này; không code nào phát hành `<str_replace>`.
- Hậu quả: `conversationFileStats` (hiển thị header + persist qua `useConversationPersistence`) luôn thiếu dòng +/- của tool chỉnh sửa chính; delete-file không có scanXmlFileChanges nên cũng bỏ sót.
- Cách sửa: Sửa pattern về format hiện hành (hoặc quét cả hai nếu cần tương thích dữ liệu cũ). · Cỡ: S · Phá vỡ tương thích: không

### F-005 · S2 · BUG-04 · `isToolResultError` dò chuỗi con trên toàn result → dương tính khi nội dung file chứa «Result: Error»

- Vị trí: `hooks/tools/tool-result.service.ts:20-23`; nguồn dữ liệu: `tools/read-file/read-file.executor.ts:58`
- Vấn đề: Detector: `result.includes("Result: Error")` — không anchor prefix. read_file nhúng toàn bộ nội dung file vào result; đọc file log/test chứa literal `Result: Error` → bị coi là lỗi → `useToolExecution.ts:282-304` set isError, renderer đổi tone đỏ, insights đếm sai, nhánh gửi tiếp đổi hành vi.
- Bằng chứng (đã kiểm chứng): đọc `useToolExecution.ts:280-282` (isError tính từ result thô trước khi strip); strip chạy sau nên không cứu được.
- Hậu quả: UI báo sai trạng thái cho thao tác đọc thành công; ảnh hưởng mọi executor nhúng nội dung không kiểm soát.
- Cách sửa: Anchor regex về đầu chuỗi `^\[[^\]]*\] Result: Error` hoặc dùng isError có cấu trúc từ toolOutputs. · Cỡ: S · Phá vỡ tương thích: không

### F-006 · S2 · BUG-10/INF-09 · create_agent trùng id agent thuộc workflow khác → xoá âm thầm agent đó

- Vị trí: `tools/create-agent/create-agent.executor.ts:61-66` (kèm 92-97)
- Vấn đề: `if (isAgentInCurrentWorkflow(existing)) { return fail(...); } store.removeAgent(agent_id);` — list_agents chỉ liệt kê agent của workflow hiện tại nên LLM không thể biết id đã dùng ở workflow khác; khi trùng, executor xoá agent cũ (mất config model/account, inbox đang chờ) rồi tạo mới; nhánh rollback khi mở tab fail chỉ hoàn agent mới.
- Bằng chứng (đã kiểm chứng): đọc `workflow.store.removeAgent` (xoá agents/openAgentIds/inbox), `isAgentInCurrentWorkflow` (324-327), doc create_agent chỉ dặn "not used by any agent in list_agents".
- Hậu quả: Agent ở workflow khác biến mất không lời báo, tin nhắn chờ mất, lịch sử chat mồ côi liên kết.
- Cách sửa: Từ chối id trùng bất kể workflow (báo LLM chọn id khác), hoặc chuyển agent cũ sang id mới trước khi takeover. · Cỡ: S · Phá vỡ tương thích: không

### F-007 · S2 · INF-09 · delete_agent auto-chạy không xác nhận, không hoàn tác

- Vị trí: `tools/delete-agent/delete-agent.executor.ts:40-43`; auto-trigger: `hooks/tools/useToolActions.ts:212-322`
- Vấn đề: Auto-trigger chạy executor ngay khi LLM phát thẻ; renderer chỉ hiển thị trạng thái. Đường xoá thủ công của người dùng (ChatHeader.tsx:922-934) lại có DeleteAgentConfirmDrawer — chính codebase coi xoá agent là thao tác cần xác nhận.
- Bằng chứng (đã kiểm chứng): đọc useToolActions (auto-execute không lọc tool phá huỷ), delete-agent.definition (không hideUntilApproved).
- Hậu quả: Agent kèm inbox đang chờ bị xoá theo lệnh của LLM trước khi người dùng can thiệp.
- Cách sửa: Áp gate xác nhận kiểu dangerous-command/hideUntilApproved cho delete_agent, hoặc cơ chế undo. · Cỡ: M · Phá vỡ tương thích: không

### F-008 · S2 · BUG-04 · Round-trip question-answer: format ghi số vị trí, parse đọc thành questionId

- Vị trí: `tools/question/question-answer.util.ts:35-42,74-77` (đối chiếu `agents/orchestrator/prompt/tools-reference.ts:90`)
- Vấn đề: `formatQuestionAnswerPrompt` ghi dòng «N. answer» theo số thứ tự; `parseQuestionAnswerTag` lấy N làm questionId. Luồng sống chạy được nhờ `msg.selectedOption` (key id thật), nhưng đường restore (ChatBody.tsx:436, question_continuation.service.ts:37) suy lại từ `<question-answer>` → answers keyed "1","2". LLM dùng id phi số ("auth_approach") → không khớp `deriveQuestionDraft` → question bị coi là chưa trả lời, TagRouter ẩn khối question sau reload.
- Bằng chứng (đã kiểm chứng): đọc cả 2 hàm + mọi nơi gọi (ChatBody:415-438, useChatLLM:1074, TagRouter:137-149, useQuestionDraft); đường sống dùng selectedOption nên chỉ restore bị hụt.
- Hậu quả: Trạng thái đã trả lời mất sau reload/đổi hội thoại với id phi số; bất biến «id phải là số thứ tự» không được ép ở parser lẫn prompt.
- Cách sửa: Format ghi kèm id thật (ví dụ `N. [id] answer`) hoặc chuẩn hoá prompt + validate parser bắt buộc id số tăng dần; một nguồn duy nhất cho format. · Cỡ: M · Phá vỡ tương thích: có (định dạng chuỗi `<question-answer>` — cần giữ fallback đọc bản cũ)

### F-009 · S2 · BUG-10/CCY-01/STA-01 · Stop lượt đầu: conversation bị xoá rồi ghi lại ngay dưới id cũ

- Vị trí: `hooks/handlers/useChatComposerActions.ts:215-256`; `hooks/llm/useChatLLM.ts:238-262,176-184`
- Vấn đề: `stopGeneration` (useChatLLM:245-252) khi lượt đầu (≤2 tin) gọi `deleteConversation + setMessages([]) + setCurrentConversationId("")`; nhưng `handleStopGeneration` tiếp tục chạy với `messages` của closure render trước → `setMessages([user, assistant cancelled])` ghi đè lên state vừa clear, rồi `saveConversation(..., currentConversationId cũ)` lưu lại conversation vừa xoá. `currentConversationIdRef` không reset (effect sync chỉ cho phép ref←state khi ref rỗng) → lượt gửi sau tái dùng id đã xoá.
- Bằng chứng (đã kiểm chứng): đọc trực tiếp cả hai hàm; đọc `conversation.service.ts:181-195` (saveConversation upsert lại key vừa xoá); ChatFooter.tsx:313,408 xác nhận nút Stop duy nhất đi qua handleStopGeneration.
- Hậu quả: Logic «dọn hội thoại rỗng khi stop» vô hiệu; conversation «sống lại»; ref/state id lệnh nhau hết phiên.
- Cách sửa: Dồn việc dọn state vào một owner (stopGeneration); handleStopGeneration dùng functional `setMessages` và bỏ nhánh set/save khi đã clear; reset ref khi xoá. · Cỡ: M · Phá vỡ tương thích: không

### F-010 · S2 · ERR-05/BUG-10 · Abort/timeout để lại assistant placeholder rỗng trong lịch sử và payload API

- Vị trí: `hooks/llm/useChatLLM.ts:934-941` (catch AbortError return), `317-338` (cleanup cặp tin), `530-535` (payload chỉ lọc isError)
- Vấn đề: Huỷ giữa chừng (user stop hoặc timer 305s) → catch trả về ngay → placeholder assistant `content: ""` (được thêm ở dòng 603) ở lại. Lượt gửi sau, cleanup chỉ bỏ «user cuối» hoặc «assistant isError»; assistant rỗng (kể cả isCancelled) được coi là cặp hoàn chỉnh và `filter((m) => !m.isError)` vẫn đưa vào payload.
- Bằng chứng (đã kiểm chứng): trace handleStopGeneration (chỉ đánh isCancelled — ChatBody giấu UI nhưng payload không lọc) và nhánh timer (không handler nào đánh dấu); đọc cleanup 317-338.
- Hậu quả: Mỗi lượt sau gửi kèm assistant rỗng lên API (nhiều provider từ chối content rỗng); nhánh timer còn hiển thị bubble rỗng vì không ai đánh isCancelled.
- Cách sửa: Trong catch AbortError xóa placeholder (hoặc đánh isCancelled) bằng functional setMessages; lọc cả `!m.isCancelled && m.content !== ""` khi dựng payload. · Cỡ: S · Phá vỡ tương thích: không

### F-011 · S2 · INF-07/BUG-08 · sendMessage/handleSelectOption thiếu deps: settings và callbacks bị stale

- Vị trí: `hooks/llm/useChatLLM.ts:980-989` (deps), `383-398,466,873-874,899,924`; `1091` (deps handleSelectOption) vs `1037` (dùng promptLengthMode)
- Vấn đề: deps thiếu `systemPromptMode, promptLengthMode, useSkillEnabled, onToolRequest, onConversationTitleChange` → useCallback giữ closure render đầu → đổi prompt mode/skill giữa phiên hoặc parent truyền callback mới, sendMessage vẫn dùng giá trị cũ (buildPrompt sai mode). File đã dùng ref pattern cho onTurnComplete nhưng không áp dụng cho 5 giá trị còn lại.
- Bằng chứng (đã kiểm chứng): đối chiếu từng biến dùng trong thân sendMessage với deps; onTurnCompleteRef (122-125) là pattern có sẵn trong cùng file.
- Hậu quả: Đổi settings không tác dụng với lượt gửi tiếp theo (đến khi đổi tab/apiUrl); callback cũ được gọi.
- Cách sửa: Bổ sung đủ deps hoặc thống nhất ref pattern như onTurnCompleteRef. · Cỡ: S · Phá vỡ tương thích: không

### F-012 · S2 · BUG-04 · uploadLocalFiles luôn truyền conversationId=undefined dù doc của useFileUpload ghi rõ Claude bắt buộc

- Vị trí: `hooks/llm/pipeline/chat_request.service.ts:98,113`; `hooks/workspace/useFileUpload.ts:31-37,109-111`
- Vấn đề: Doc useFileUpload mô tả đúng failure mode («Claude upload endpoint gắn file với conversation cụ thể — nếu thiếu… lỗi 'file not found'») nhưng chữ ký tham số thứ 3 bị khoá `undefined` và caller truyền cứng undefined, trong khi `effectiveChatUuid` đã có sẵn trước khi upload (useChatLLM:340).
- Bằng chứng (đã kiểm chứng): grep mọi caller của uploadFiles (chỉ qua uploadLocalFiles); không chỗ nào truyền conversationId. CẦN XÁC NHẬN trên backend Claude thật (comment là bằng chứng duy nhất).
- Hậu quả: Với provider Claude, file đính kèm upload vào conversation sai → lỗi file not found khi gửi.
- Cách sửa: Đổi chữ ký `conversationId?: string` và truyền `effectiveChatUuid` tại useChatLLM:523. · Cỡ: S · Phá vỡ tương thích: không

### F-013 · S2 · BUG-03/DAT-04 · useFileStats chỉ quét XML trong khi DEFAULT_TOOL_FORMAT='json' → stats luôn 0 và bị persist

- Vị trí: `hooks/messages/useFileStats.ts:105-112`; `prompts/shared/tool-format.ts:3`; logic tool: `tools/write-to-file/write-to-file.logic.ts:46-55`
- Vấn đề: `getToolLogic(name)?.scanXmlFileChanges?.(msg.content, ...)` — nội dung format json không khớp XML pattern → totalFiles/additions/deletions luôn 0; kết quả persist (useConversationPersistence) và đưa vào Changes dropdown. Trong khi `useConversationInsights` tính đúng theo parsed actions nhưng bị gọi rồi vứt kết quả (useChatSession.ts:361).
- Bằng chứng (đã kiểm chứng): đọc logic files (chỉ có scanXmlFileChanges); xác nhận user toggle được toolFormat (conversationToolFormat, handleToolFormatToggle) nên đường JSON tồn tại thực tế.
- Hậu quả: Thống kê file sai toàn bộ ở chế độ json; dữ liệu sai được lưu bền.
- Cách sửa: Tính fileStats từ parsed actions (getFileChange như useConversationInsights) hoặc thêm scan JSON; gắn consumer cho useConversationInsights hoặc bỏ. · Cỡ: M · Phá vỡ tương thích: không

### F-014 · S2 · BUG-10/CCY-05 · Skip câu hỏi cuối không chống gửi kép; nút Skip không disabled

- Vị trí: `hooks/tools/useQuestionDraft.ts:243-250`; `tools/question/QuestionBlock.tsx:324-325`
- Vấn đề: `skip()` ở câu cuối gọi `onAllAnswered?.(answers)` không có hasSubmittedRef/isLocked; double-click Skip → 2 lần handleSelectOption (isProcessingRef chưa kịp bật vì sendAnswer delay 100ms) → 2 chuỗi sendAnswer. `advance()` (302-304) và `handleTextSubmit` (154-156) đều có guard — chứng tỏ hazard đã biết.
- Bằng chứng (đã kiểm chứng): đọc QuestionBlock 324-355 (nút Skip không disabled, goPrev/goNext có) và trace handleSelectOption→sendAnswer (useChatLLM:1061-1088) xác nhận cửa sổ 100ms.
- Hậu quả: Answer trùng lặp trong hội thoại.
- Cách sửa: Thêm hasSubmittedRef vào skip() và disabled cho nút Skip theo isLocked. · Cỡ: S · Phá vỡ tương thích: không

### F-015 · S2 · BUG-04/STR-04 · promptLengthMode xử lý không nhất quán giữa 6 role; 'none' làm orchestrator mất toàn bộ system prompt

- Vị trí: `agents/orchestrator/index.ts:46-48`, `agents/planner/index.ts:38`, `agents/reviewer/index.ts:41` (return "") vs `agents/executor/index.ts:25-26`, `agents/runner/index.ts:27` (không đọc promptLengthMode); `prompts/shared/types.ts:38` (inheritSubAgentConfig không bao giờ được gọi)
- Vấn đề: `prompt_builder.service.ts:153-156` truyền nguyên thiết đặt toàn cục của user vào buildAgentPrompt cho MỌI role. User chọn 'none': orchestrator/planner/reviewer mất TOÀN BỘ role prompt (orchestrator mất chỉ dẫn điều phối — đã đọc trực tiếp `if (promptLengthMode === "none") return "";`), executor/runner vẫn nhận prompt đầy đủ. Hàm `inheritSubAgentConfig` (docstring «sub-agent luôn long») chết — trong khi `mode` (styleCode) lại được kế thừa cẩn thận qua workflowStore, chứng tỏ promptLength cho sub-agent lẽ ra cũng phải chốt.
- Bằng chứng (đã kiểm chứng): grep `promptLengthMode|inheritSubAgentConfig|buildAgentPrompt` — caller duy nhất prompt_builder:153; inheritSubAgentConfig chỉ có định nghĩa; nguồn giá trị là useSettings() toàn cục (useChatLLM:157,409); ChatHeader.tsx:64,1159 xác nhận 'none' là lựa chọn hợp lệ. CẦN XÁC NHẬN chủ đích sản phẩm (mục 5).
- Hậu quả: Kịch bản xấu nhất: user để 'none' → orchestrator chạy không system prompt → workflow suy yếu không báo lỗi.
- Cách sửa: Chuẩn hoá 1 lần tại prompt_builder: sub-agent luôn 'long' (dùng inheritSubAgentConfig hoặc ép giá trị), hoặc xử lý 'none'/'short' đồng bộ cả 6 role. · Cỡ: M · Phá vỡ tương thích: không

### F-016 · S2 · SEC-05/STR-04 · mcp-tool-sets thiếu 'runner' → tab runner duy nhất mở MỌI tool qua MCP (kể cả write/replace/delete)

- Vị trí: `mcp/mcp-tool-sets.ts:26-33,38-44`; `agents/runner/index.ts:38` (RUNNER_TOOLS tồn tại nhưng không được dùng)
- Vấn đề: `ROLE_TOOLS` chỉ có orchestrator/planner/executor/reviewer. Vòng lặp `ROLE_TOOLS[role] ?? []` với role runner cộng vào Set rỗng → nếu runner là tab agent duy nhất đang mở, `names.size === 0` → fallback `SINGLE_AGENT_TOOLS` = TOÀN BỘ tool (TOOL_DOCS), trái với RUNNER_TOOLS đã xuất sẵn và constraint «FOREGROUND-ONLY» của runner.
- Bằng chứng (đã kiểm chứng): đọc trực tiếp toàn file mcp-tool-sets.ts (26-44) và runner/index.ts.
- Hậu quả: Runner (agent chỉ chạy lệnh foreground) nhận được write_to_file/replace_in_file/delete_file qua MCP — phá vỡ ranh giới phân quyền theo role.
- Cách sửa: Thêm `runner: RUNNER_TOOLS` vào ROLE_TOOLS (và xét cả agent mặc định PRIMARY). · Cỡ: S · Phá vỡ tương thích: không

### F-017 · S2 · ERR-01/ERR-04 · conversation.service catch rỗng → ghi đè metadata cũ bằng mặc định khi parse lỗi

- Vị trí: `services/conversation.service.ts:114-139`
- Vấn đề: `const parsed = JSON.parse(existingData.value); ... } catch (error) {}` — bản ghi cũ hỏng JSON hoặc storage.get reject → mọi biến existing* giữ undefined → data lưu lại với `createdAt: Date.now()`, title "New Conversation", `toolOutputs` chỉ còn phần mới; lỗi không được log.
- Bằng chứng (đã kiểm chứng): đọc toàn bộ saveConversation; ConversationCache.get không thay thế được dữ liệu từ storage.
- Hậu quả: Mất silent tiêu đề/createdAt/backendConversationId/toolOutputs của conversation khi bản ghi cũ parse lỗi.
- Cách sửa: Log lỗi trong catch; khi parse lỗi thì skip save (giữ nguyên bản ghi cũ) thay vì ghi đè. · Cỡ: S · Phá vỡ tương thích: không

### F-018 · S2 · BUG-03 · Tag display «file» rơi vào nhánh tool của XML parser → action rỗng giả

- Vị trí: `processing/parsers/response/formats/xml-format.parser.ts:75,561-571`; `utils/tool_parser.util.ts:162-174`
- Vấn đề: `file` được khai báo trong toolPatterns là display tag nhưng không có nhánh riêng (markdown/code/question/conversation_title đều có) → rơi vào nhánh else «It's a tool». `getToolDef('file')` = undefined → createToolAction null → fallback `parseToolAction` (no-op passthrough) trả `{type:'file', params:{}}` → action rỗng được push vào actions. Kết quả grep của LLM (`<file path=...>` do grep_formatter sinh ra) bị echo sẽ sinh action giả.
- Bằng chứng (đã kiểm chứng): đọc tool.registry (không có 'file'), tool-tag.registry, tools/index.ts getToolParser; parseToolAction luôn trả object ≠ null.
- Hậu quả: Action `file` rỗng render box tool trống, phá việc gom section, có thể bị auto-dispatch → «No executor for action type file».
- Cách sửa: Thêm nhánh riêng bỏ qua/hiển thị `file`, hoặc cho parseToolAction trả null để caller bỏ action không parse được. · Cỡ: M · Phá vỡ tương thích: không

### F-019 · S2 · DES-05/BUG-09 · Logic parse `<question>` nhân bản 4 nơi và đã lệch nhau

- Vị trí: `tools/question/question.parser.ts:22-163` (bản chuẩn) vs `processing/parsers/response/formats/xml-format.parser.ts:351-539` (bản copy ~150 dòng, không validate qType, có biến chết qTagCount/processedCount) vs `processing/parsers/response/formats/json-format.parser.ts:202-237` (validate chặt hơn) vs `components/chatbody/UserMessageBox.tsx:50-75` (parser `<question-answer>` key `q${n}`, không convert true/false)
- Vấn đề: Một định dạng `<question>`/`<question-answer>` có 4 parser tay; đã lệch: bản XML inline không validate qType; UserMessageBox dùng key khác hẳn `q${n}` so với `n` của question-answer.util và thêm "(no answer)".
- Bằng chứng (đã kiểm chứng): đọc song song 4 bản, so từng khối logic; diff key format "q1" ≠ "1" (question-answer.util.ts:42).
- Hậu quả: Sửa schema question ở 1 nơi khiến 3 nơi còn lại lệch hành vi; type không hợp lệ vào QuestionBlock; khoá câu trả lời không khớp giữa các đường restore.
- Cách sửa: Gộp về question.parser.ts + question-answer.util.ts làm nguồn duy nhất; cả xml/json-format và UserMessageBox gọi lại. · Cỡ: M · Phá vỡ tương thích: không (giữ hành vi chuẩn hoá theo bản chính)

### F-020 · S2 · INT-04/INF-06 · SearchBar highlight DOM không cleanup khi unmount — sót `<mark>`, can thiệp DOM React quản lý

- Vị trí: `components/chatbody/SearchBar.tsx:88-155`
- Vấn đề: Effect chỉ dỡ `<mark.zen-search-hl>` ở ĐẦU mỗi lần chạy, không có cleanup return → khi user đóng search (unmount), các mark vẫn nằm trong DOM message do React quản lý. React sau đó re-render/xoá vùng đó có thể gây NotFoundError (node đã bị thay).
- Bằng chứng (đã kiểm chứng): đọc đủ file; không có `return () =>` cho effect highlight. Khả năng crash React cần thử tay (mục 5); phần mark sót là chắc chắn.
- Hậu quả: Highlight vàng sót lại vĩnh viễn; nguy cơ crash cục bộ message khi React reconcile vùng DOM đã bị sửa.
- Cách sửa: Trả cleanup function dỡ mark (tách đoạn 91-98 thành hàm dùng lại), hoặc highlight bằng CSS/overlay không sửa DOM React. · Cỡ: S · Phá vỡ tương thích: không

### F-021 · S2 · SOL-02/INF-04 · ChatBody god container: engine gom section ~700 dòng chạy trong render IIFE mỗi render

- Vị trí: `components/chatbody/ChatBody.tsx:399-1095` (IIFE), `340-348` (filter parseAgentMessage mỗi render)
- Vấn đề: Toàn bộ tính messageToResponseNumber, isGroupable, splitByMarkdown, merge ToolSection nằm trong IIFE render — không useMemo, chạy lại mỗi render; trong streaming messages đổi tham chiếu mỗi chunk → O(n×blocks) mỗi token. IIFE còn mutate Map `leadingDoneByMessage` (side-effect trong render); `visibleMessages` gọi parseAgentMessage (regex) cho từng message mỗi render.
- Bằng chứng (đã kiểm chứng): đọc cả file; không memo nào bọc IIFE; ChatBody React.memo vô ích vì messages đổi ref mỗi chunk.
- Hậu quả: Chat dài giật khi stream; logic gom section không test được; side-effect trong render dễ sai giữa strict-mode/Concurrent.
- Cách sửa: Tách grouping engine thành module thuần (messages+toolOutputs → sections) + useMemo; cache kết quả parseAgentMessage theo message id. · Cỡ: L · Phá vỡ tương thích: không (thuần cấu trúc, giữ hành vi)

### F-022 · S3 · CLN-01 · Cụm export chết agents/prompts (~15 symbol, gồm cả 6 builder reminder)

- Vị trí: 6 file `agents/*/prompt/tool-format-reminder.ts` (buildToolFormatReminder, buildExecutorToolFormatReminder, buildOrchestratorToolFormatReminder, buildPlannerToolFormatReminder, buildReviewerToolFormatReminder); `agents/orchestrator/prompt/tools-reference.ts:25,41` (SUB_AGENT_IDS, fenceMarkdown); `agents/planner/prompt/workflow.ts:21` (PLAN_FORMAT, buildPlanFormat); `agents/executor/prompt/workflow.ts` (RESULT_FORMAT); `agents/orchestrator/prompt/workflow.ts` (MESSAGE_FORMAT); `agents/reviewer/prompt/workflow.ts` (REVIEW_FORMAT); `agents/runner/prompt/workflow.ts` (RUNNER_RESULT_FORMAT); `prompts/agent-prompts.ts:51` (getAgentCapabilities kéo theo 6 hằng CAPABILITIES không được tiêu thụ); `prompts/shared/types.ts:38` (inheritSubAgentConfig)
- Vấn đề: Grep toàn module từng symbol — chỉ có nơi định nghĩa + re-export qua index role; không lời gọi nào; không nằm trong chat.exports.ts.
- Hậu quả: ~100 dòng ballast; người đọc tưởng reminder/capability đang dùng thực.
- Cách sửa: Hoặc host gọi reminder khi phát hiện lỗi format (nối vào response.validator), hoặc xoá. Vì là feature con của app lớn, phải grep app ngoài trước khi xoá (mục 5). · Cỡ: S · Phá vỡ tương thích: có thể (CẦN XÁC NHẬN app ngoài)

### F-023 · S3 · CLN-01 · File/tính năng chết: agent-scope.context, ContinueTaskButton, useExternalMessages (no-op), useMessagePagination, nửa dưới useToolGroupState, ConversationTitleExecutor

- Vị trí: `contexts/agent-scope.context.ts` (cả file — không Provider, không consumer); `components/chatbody/ContinueTaskButton.tsx` (không ai import); `hooks/events/useExternalMessages.ts:41-76` (chỉ sync ref, không listener nào); `hooks/ui/useMessagePagination.ts:34-140` (140 dòng không consumer); `hooks/tools/useToolGroupState.ts:27-61,153` (fuzzyStatus/isPreviewing/storedOutput/collapsedActions không trả ra, IPC vẫn chạy); `tools/conversation-title/conversation-title.definition.ts:13-16` + executor (cả 2 parser đẩy contentBlocks, không action nào tới executor; isToolClickable chặn vì hidden)
- Vấn đề: Đã grep từng symbol toàn module + kiểm tra chat.exports/index — không consumer nội bộ.
- Hậu quả: Dead code hoạt động (IPC, re-render) hoặc gây hiểu nhầm cơ chế đang chạy.
- Cách sửa: Xoá từng mục (grep app ngoài trước); conversation-title chọn 1 trong 2 cơ chế (hiện tiêu đề áp qua useChatLLM.ts:870-874). · Cỡ: M · Phá vỡ tương thích: có thể với app ngoài

### F-024 · S3 · CLN-01 · Plumbing chết: conversationToolOverrides, onMalformedTool, handleClearConfirmed, xmlSyntaxReminder, props chết cuối tuyến

- Vị trí: `hooks/llm/useChatLLM.ts:166-168,230,357` + `useChatSession.ts:203,213-214,365-370` (state luôn {}, không reader); `useChatLLM.ts:72` (khai báo onMalformedTool nhưng không destructure, không gọi — handler thật chết ở useChatSession:215-228); `hooks/conversation/useConversationRestore.ts:280-287` (handleClearConfirmed không ai gọi); `hooks/llm/pipeline/prompt_builder.service.ts:94-106` (hasMalformedError tính rồi bỏ, xmlSyntaxReminder luôn ''); props chết: isPulsing (warning.renderer:25), isLast/isLastMessage (error.renderer:25-26), errorCode (ErrorBlock:18), optional (QuestionBlock:35), onContinue (chat-body.types:78), footerPaddingBottom (ChatFooter:368-373 truyền xuống nhưng View render paddingBottom:0), StatsBadge 4 prop, collapseOnMount (ToolSection:38)
- Hậu quả: Nhiễu kiến trúc; API lừa người gọi (truyền prop không tác dụng).
- Cách sửa: Xoá state/param/wiring/props chết hoặc hiện thực hành vi. · Cỡ: M · Phá vỡ tương thích: không (props chết không có caller truyền giá trị có ý nghĩa — onContinue/footerPaddingBottom đang được truyền nhưng không tác dụng, xoá prop + xoá nơi truyền)

### F-025 · S3 · CLN-01/TYP-02 · Type/hằng chết + định nghĩa trùng tên khác shape

- Vị trí: `types/tool/tool.types.ts:29-50` (CodeBlock, MarkdownBlockProps, ThinkingBlock, QuestionBlock — chết, MarkdownBlockProps trùng tên với bản sống ở tools/markdown/MarkdownBlock.tsx:256 khác shape); `utils/grep_formatter.util.ts:3` (GrepResultData trùng tên với GrepBlock.tsx:40); `types/chat/workspace.types.ts:24` (ExternalFile); `types/agent/zen_module.types.ts:43` (McpEndpointConfig); `services/conversation_cache.service.ts:21` (CachedConversation); `services/conversation.service.ts:22` (ChatMetadata); `types/tool/renderer.types.ts:60` (GroupType 'streaming_text' không ai tạo), `:107` (DiffStats); `constants/chat-retry.constants.ts:17` (MAX_UNPARSED_RETRY); `tools/thinking/thinking.parser.ts:19` (ThinkingExtractResult); `tools/question/question-draft.util.ts` (QuestionDraft)
- Hậu quả: Auto-import nhầm bản trùng tên; hiểu sai contract.
- Cách sửa: Xoá các type chết; gộp GrepResultData/MarkdownBlockProps về 1 nơi. · Cỡ: S · Phá vỡ tương thích: không

### F-026 · S3 · CLN-01/DEP-05 · 13 barrel index.ts của tool không ai import; barrel delete-file thiếu export

- Vị trí: `tools/{write-to-file,replace-in-file,read-file,read-skill,delete-file,list-files,find-files,grep,run-command,list-agents,create-agent,delete-agent,conversation-title}/index.ts`
- Vấn đề: Mọi import trong module trỏ trực tiếp file cụ thể hoặc qua load* động; barrel re-export tĩnh executor+renderer còn phá code-split (ghi chú tại tool.registry.ts:22-23). `tools/delete-file/index.ts` thiếu export util/definition; 2 barrel (send/receive) trơ trụi khác chuẩn 4 barrel UI-only (chỉ xuất renderer).
- Cách sửa: Xoá 13 barrel hoặc thống nhất một quy ước có chủ đích. · Cỡ: S · Phá vỡ tương thích: có thể với app ngoài

### F-027 · S3 · CLN-02/DES-06 · ~20 bộ đếm debug chết + 4 biến global `window.__zen*` ghi không đọc + biến chết renderer

- Vị trí: debug refs: `useChatLLM.ts:127,149,153,773`, `useConversationRefs.ts:33-34`, `streaming.service.ts:217,251,279`, `useToolExecution.ts:100,133,442,451`, `useFileStats.ts:39-40`, `useContextUsage.ts:35-36`, `useConversationPersistence.ts:28-37`, `useConversationCache.ts:44-48,95-96`, `useDraftManagement.ts:8-14`, `useScrollBehavior.ts:9-24`, `useCollapseSections.ts:20-23`, `useTextareaHandlers.ts:39-41`, `AIMessageBox.tsx:112-113,129,170,550-564`, `ChatFooter.tsx:145-157`, `xml-format.parser.ts:12-14,20-22,284-307,373,378,498`; globals: `ChatBody.tsx:711-728,979-984,1090-1093`, `TagRouter.tsx:143-147` (`__zenGroupSig/__zenSecRows/__zenQHidden/__zenMergeSig`); biến chết renderer: `replace-in-file.renderer.tsx:41,44-77,86-93,95,102-105,109,194`, `write-to-file.renderer.tsx:27,56`, `read-file.renderer.tsx:50,67-68`, `TerminalBlock.tsx:139,168-181,225-227`, `run-command.parser.ts:28,36` (`_is_sandbox`)
- Vấn đề: Chỉ ghi không đọc (đã grep từng tên); `allPaths` useMemo quét toàn bộ messages mỗi render rồi bỏ; ChatBody:1097-1099 IIFE return null chết.
- Cách sửa: Xoá toàn bộ; cần debug thì logger có gate. · Cỡ: M · Phá vỡ tương thích: không

### F-028 · S3 · CLN-06/DES-05 · Trùng lặp prompt giữa 6 role — đã có bản lệch giá trị

- Vị trí: jsonNote ×3 (`agents/{orchestrator,planner,reviewer}/prompt/tools-reference.ts:46-47/49-52/50-53`); LINE_BUDGET_NOTE ×2 giống hệt từng chữ (planner:35-36 = reviewer:36-37); wrapper callText/fenceCall/tick ×3 (orchestrator:29-39, planner:23-33, reviewer:24-34); system-context executor ≈ 90% bản sao của code, runner lại tái dùng nguyên bản executor; logging-override ×3 (executor/index:39 = reviewer/index:58,73); 2 bảng SAMPLE params đã LỆCH nhau (`prompts/shared/tool-format-reminder.ts:7-22` dùng `folder_path` vs `agents/code/prompt/tool-format-reminder.ts:6-17` dùng `file_path`); tick ×2 (tools/tool-docs.ts:31 = prompts/shared/tool-format.ts:11)
- Hậu quả: Đổi 1 quy tắc phải đụng 3-6 nơi; quên 1 nơi là các role nhận chỉ dẫn lệch nhau (đã xảy ra với SAMPLE).
- Cách sửa: Gom jsonNote/LINE_BUDGET_NOTE/wrapper/tick/logging-override vào prompts/shared; 1 system-context builder nhận tuỳ chọn (readOnly?, writeLimits?, branchTasks?). · Cỡ: M · Phá vỡ tương thích: không

### F-029 · S3 · CLN-07/INT-03 · Giao thức «revert preview» nhân bản 4 bản + timeout hiển thị thành «không có gì để revert»

- Vị trí: `components/RevertConfirmDrawer.tsx:386-389` (timeout 4s), `components/chatbody/UserMessageBox.tsx:271-276,324-328` (3s), `components/chatbody/aimessagebox/MessageBar.tsx:373-377` (3s)
- Vấn đề: 4 nơi tự cài addMessageListener + postMessage getRevertPreview + clearTimeout (~40 dòng/bản). RevertConfirmDrawer sau timeout render «No file changes to revert» (573-576) và nút Revert vẫn bấm được — timeout mạng bị diễn đạt thành «an toàn».
- Cách sửa: Tách service `requestRevertPreview(conversationId, messageId): Promise<FileEntry[]>` dùng chung, trạng thái lỗi tách bạch timeout/empty. · Cỡ: M · Phá vỡ tương thích: không

### F-030 · S3 · CLN-07 · Viết lại thứ đã có trong module (6 cặp)

- Vị trí: (1) `UserMessageBox.tsx:152-177` vs `utils/user-message.util.ts:14-27` (regex user-message trùng); (2) DOM entity-decode ×2 trong parser (`xml-format.parser.ts:431-435`, `tools/question/question.parser.ts:95-99`) dù có `utils/html_entities_decoder.util.ts` — parser tầng thuần lại phụ thuộc DOM, không chạy được Node/SSR; (3) receive-render copy 2 bản (`ChatBody.tsx:676-695` vs `UserMessageBox.tsx:341-364`); (4) `detectMissingClosingTag` copy chữ-by-chữ (`write-to-file.parser.ts:33-55` = `replace-in-file.parser.ts:32-54`); (5) 2 khối flush gần copy-paste trong `useToolExecution.ts:353-436` vs `442-512` (đã lệch tham số flag); (6) ErrorBlock 2 nhánh JSX lặp ~30 dòng (`ErrorBlock.tsx:89-133` vs `154-201`); kèm 2 drawer xác nhận ~90% trùng (`RetryConfirmDrawer.tsx` vs `DeleteAgentConfirmDrawer.tsx`) và divider `'-'.repeat(500)` ×2 (UserMessageBox:800, MessageBar:430)
- Cách sửa: Dùng lại util có sẵn; gom về 1 nguồn cho từng cặp; tách component dùng chung. · Cỡ: M · Phá vỡ tương thích: không

### F-031 · S3 · CLN-16/DES-05 · Mẫu «executor định dạng chuỗi cho agent → UI parse lại chuỗi»

- Vị trí: grep (`utils/grep_formatter.util.ts:24-29` format ↔ `tools/grep/GrepBlock.tsx:48-100` parse lại); create-agent (`create-agent.executor.ts:100-104` format ↔ `create-agent.renderer.tsx:107-118` regex bóc lại model/account); run-command (`run-command.renderer.tsx:127-136` regex trích output từ nextUserMessage.content)
- Vấn đề: Quan hệ format↔parse ngầm, đổi văn bản kết quả là mất dữ liệu hiển thị; regex bóc chuỗi dễ vỡ.
- Cách sửa: toolOutputs lưu dữ liệu cấu trúc (JSON), chuỗi format chỉ là view cho LLM. · Cỡ: M · Phá vỡ tương thích: không (thêm field)

### F-032 · S3 · INF-11/STR-02 · Chuỗi `<style>` inline mỗi instance ×5 + TerminalBlock.css chứa style của component khác

- Vị trí: `tools/shared/tool-row.tsx:219` (mỗi ToolRow inject ~1KB CSS global), `tools/shared/agent-card.tsx:94`, `tools/shared/reveal.tsx:50`, `tools/shared/sensitive-file.box.tsx:39-44`, `tools/list-agents/list-agents.renderer.tsx:55-71,252`; `tools/run-command/TerminalBlock.css:16-355` chứa `.terminal-name`, `.user-message-container`… dùng bởi warning/error/LegacyOptionsQuestion/UserMessageBox nhưng chỉ nạp theo chunk run_command
- Hậu quả: DOM phình theo số message; conversation có question/warning/error nhưng chưa từng chạy run_command render thiếu style «ngẫu nhiên».
- Cách sửa: Chuyển 4 khối CSS inline ra file .css import một lần; tách class dùng chung ra file riêng. · Cỡ: S · Phá vỡ tương thích: không

### F-033 · S3 · BUG-07 · Nhận lỗi bằng heuristic chuỗi con trên dữ liệu do LLM/host kiểm soát

- Vị trí: `tools/grep/GrepBlock.tsx:176-183` (output.includes("not found") → kết quả hợp lệ hiển thị thành khối lỗi); `tools/list-agents/list-agents.renderer.tsx:213`, `tools/create-agent/create-agent.renderer.tsx:93`, `tools/delete-agent/delete-agent.renderer.tsx:55`, `tools/run-command/run-command.renderer.tsx:102`, `tools/send-message/send-message.renderer.tsx:64` (output.includes("Error -") / "rejected by user" dù toolOutputs đã có isError chính xác)
- Vấn đề: Tên agent/model do LLM đặt — agent tên «Error - Handler» hoặc nội dung chứa các chuỗi đó bị coi là lỗi.
- Cách sửa: Chỉ dựa `outputEntry.isError`; chuẩn hoá executor trả mã lỗi có cấu trúc. · Cỡ: S · Phá vỡ tương thích: không

### F-034 · S3 · BUG-07 · grep_formatter không escape attribute XML + GrepBlock regex `[^"]*` → search term chứa `"` vỡ parse

- Vị trí: `utils/grep_formatter.util.ts:24,29` (nội suy searchTerm thẳng vào attribute) ↔ `tools/grep/GrepBlock.tsx:51-56` (parse lại); dòng khớp chứa `</file>`/`<file ` cũng vỡ
- Hậu quả: Grep pattern chứa quote hiển thị «không có gì» khi mở rộng.
- Cách sửa: Escape attribute khi format, hoặc (tốt hơn) đi cùng F-031 lưu structured output. · Cỡ: M · Phá vỡ tương thích: không

### F-035 · S3 · BUG-05 · JSON→XML round-trip: object lồng thành «[object Object]», không escape XML

- Vị trí: `processing/parsers/response/formats/json-format.parser.ts:25-32`; `processing/transformers/deepseek-dsml.transformer.ts:128-143` — `` return `<${key}>${String(val)}</${key}>` ``
- Vấn đề: Tham số JSON từ LLM được nối thành XML nội bộ rồi cho parser XML bóc: params lồng → "[object Object]", array → "a,b", giá trị chứa `</write_to_file>` hoặc `<`/`&` sinh XML lệch → bóc param sai/thêm tool giả.
- Cách sửa: Truyền thẳng object params vào ToolAction, hoặc escape XML khi nối chuỗi. · Cỡ: M · Phá vỡ tương thích: không

### F-036 · S3 · CCY-03/INT-01 · run_command pipeline webview không timeout/abort — promise treo vĩnh viễn

- Vị trí: `tools/run-command/run-command.executor.ts:45-72`
- Vấn đề: Promise chỉ được resolve bởi event `commandExecuted` hoặc nút Finish; definition khai báo `timeout: 60000` nhưng executor không đăng ký timeout. Host không gửi event (crash, webview reload) → promise treo → executionState kẹt RUNNING, vòng agent đứng. Đường MCP có watchdog riêng (mcp_bridge.ts:112-121) — cùng executor, hai hành vi.
- Cách sửa: Thêm watchdog dài (10-15 phút) resolve kèm ghi chú «output partial», đồng bộ với cơ chế MCP. · Cỡ: M · Phá vỡ tương thích: không

### F-037 · S3 · INF-08 · list_files lỗi/thư mục rỗng không bao giờ tới UI — hiện «thành công» rỗng

- Vị trí: `tools/list-files/list-files.executor.ts:80-98` (return sớm khi lỗi) + `hooks/tools/useToolExecution.ts:284-287` (loại trừ list_files khỏi setToolOutputs generic)
- Vấn đề: Executor chỉ setToolOutputs ở nhánh thành-công; lỗi và «folder is empty» chỉ nằm trong chuỗi trả LLM; renderer không có toolOutputs → tone success, không render gì.
- Cách sửa: Executor lưu cả kết quả lỗi/chuỗi rỗng vào toolOutputs (isError tương ứng) hoặc bỏ danh sách loại trừ và chuẩn hoá kiểu. · Cỡ: S · Phá vỡ tương thích: không

### F-038 · S3 · BUG-08 · TerminalBlock bấm expand không resize xterm

- Vị trí: `tools/run-command/TerminalBlock.tsx:253-265`
- Vấn đề: `effectiveMaxRows` đổi theo isExpanded nhưng isExpanded không nằm trong deps của effect resize → số rows giữ 15 tới khi có output mới.
- Cách sửa: Đưa isExpanded vào deps hoặc tách hàm resize gọi trong toggleExpand. · Cỡ: S · Phá vỡ tương thích: không

### F-039 · S3 · BUG-08 · Memo so sánh theo `.size`/bỏ sót prop — chip path stale, UI stale

- Vị trí: `tools/markdown/MarkdownBlock.tsx:304,316-323` (comparator chỉ so knownFilePaths.size — map set-ghi-đè theo basename giữ size → không re-render; không so style); `components/chatbody/aimessagebox/AIMessageBox.tsx:488-567` (comparator thiếu rejectedActions/failedActions/isRestored/nextUserMessage/hideMessageBar — markActionRejected chỉ đổi state đó → skip render)
- Cách sửa: So bản chất map (version/identity) hoặc bỏ comparator tự viết dùng default memo. · Cỡ: S · Phá vỡ tương thích: không

### F-040 · S3 · ERR-01 · `<question>` có `<q>` malformed bị drop hoàn toàn → UI không hiển thị gì, agent chờ vô hạn

- Vị trí: `tools/question/question.parser.ts:125-131,144-152` (mọi <q> có <2 option bị loại, trả rỗng) + `question.renderer.tsx:69` (options rỗng → return null, không ErrorRenderer)
- Cách sửa: Khi có <q> nhưng không question nào hợp lệ, trả cờ lỗi để renderer hiển thị ErrorBlock/fallback legacy. · Cỡ: M · Phá vỡ tương thích: không

### F-041 · S3 · CCY-01 · sensitive_file.store ask(): promise không resolve khi bị overwrite/UI biến mất; chờ user dùng chung timeout request

- Vị trí: `stores/sensitive_file.store.ts:60-87` (pending ghi đè không resolve promise cũ, không timeout/huỷ); `tools/shared/run-file-request.ts:61-100` (hết timeout request trong lúc chờ user → fail dù sau đó user đồng ý, registration cũ không huỷ)
- Cách sửa: ask trùng actionId thì resolve promise cũ (false) trước; tách pha chờ user khỏi pha I/O (không timeout hoặc timeout riêng); thêm cancel. · Cỡ: S · Phá vỡ tương thích: không

### F-042 · S3 · SEC-08/LOG-03 · Log toàn bộ raw content response (chứa nội dung file user) lên console mỗi lượt deepseek

- Vị trí: `hooks/llm/pipeline/response_content.service.ts:69-71` — `console.warn('[DEBUG][DeepseekRaw] raw content:\n' + content)` (comment chính nó ghi «có thể xóa»)
- Hậu quả: Đổ dữ liệu workspace ra devtools/console production.
- Cách sửa: Xoá hoặc bọc theo flag debug. · Cỡ: S · Phá vỡ tương thích: không

### F-043 · S3 · CLN-04/CLN-05 · Mock response nối vào luồng production

- Vị trí: `hooks/llm/pipeline/streaming.service.ts:17,71-73,191-198`; `hooks/llm/useChatLLM.ts:360-371`; `__mock__/mock-response.txt` (0 byte)
- Vấn đề: Nhánh mock nằm ngay trong streamChat production + MAX_MOCK_REQUESTS guard trong hook chính; ai điền file (kể cả vô tình) là toàn bộ chat thành giả lập.
- Cách sửa: Tách createMockResponse ra test util, vào luồng qua env flag/injection. · Cỡ: S · Phá vỡ tương thích: không

### F-044 · S3 · DES-06/CLN-20 · streaming.service đọc localStorage trực tiếp cho thinking/search (comment 🐛 DEBUG)

- Vị trí: `hooks/llm/pipeline/streaming.service.ts:160-163,177-178`
- Vấn đề: Service thuần đụng browser global, bypass SettingsContext → 2 nguồn sự thật cho setting; không unit test được.
- Cách sửa: Đưa 2 flag vào StreamConfig từ hook đọc settings. · Cỡ: S · Phá vỡ tương thích: không

### F-045 · S3 · BUG-02 · useAccountUsageRefresh fetch `?limit=1&page=1` rồi find theo id — gần như luôn miss

- Vị trí: `hooks/account/useAccountUsageRefresh.ts:30-34,40-48`
- Cách sửa: Gọi endpoint có account_id (như endpoint stats bên cạnh) hoặc filter server-side. CẦN XÁC NHẬN hành vi `/v1/accounts` thật. · Cỡ: S · Phá vỡ tương thích: không

### F-046 · S3 · CCY-05/BUG-10 · handleToolClick nhánh single-action thiếu guard double-click (nhánh array có)

- Vị trí: `hooks/tools/useToolActions.ts:159-207` (nhánh array có dispatchedActionIds guard tại 181; nhánh single 195-207 không)
- Hậu quả: Double-click trong cửa sổ executor chạy → tool chạy 2 lần (run_command đặc biệt nguy hiểm).
- Cách sửa: Thêm dedup/lock theo actionId đang running cho cả nhánh single. · Cỡ: S · Phá vỡ tương thích: không

### F-047 · S3 · SOL-08/SEC-07 · executeSingleAction hardcode bypassIgnore=true — cơ chế ignore của host luôn bị vượt

- Vị trí: `hooks/tools/useToolExecution.ts:267-270`; `types/tool/executor.types.ts:73-76`; consumers: read-file:32,49, write-to-file:28,47, list-files:54,74, replace-in-file:28,62 (forward cờ); delete-file bỏ cờ (khác hợp đồng)
- Vấn đề: Option mặc định false nhưng lời gọi duy nhất hardcode true → mọi read/write/list đều bypass danh sách ignore của host.
- Cách sửa: Truyền theo ngữ cảnh (auto=false, manual=true) hoặc bỏ option; đồng bộ delete-file. CẦN XÁC NHẬN ngữ nghĩa host (mục 5). · Cỡ: S · Phá vỡ tương thích: có thể

### F-048 · S3 · BUG-09 · parseDebugInfo.rawContent capture sau khi content đã bị ghi đè bằng thông điệp lỗi

- Vị trí: `hooks/llm/pipeline/assistant_parse.service.ts:32,41`
- Cách sửa: Lưu content gốc vào biến cục bộ trước khi ghi đè. · Cỡ: S · Phá vỡ tương thích: không

### F-049 · S3 · BUG-08 · ChatHeader memo subAgents/rows thiếu orchestratorConversationId → hiển thị agent conversation cũ

- Vị trí: `components/ChatHeader.tsx:532-541`; `components/chatbody/OtherAgentsActivity.tsx:153-170`
- Cách sửa: Subscribe `orchestratorConversationId` và thêm vào deps 2 memo. CẦN XÁC NHẬN bằng test UI. · Cỡ: S · Phá vỡ tương thích: không

### F-050 · S3 · ERR-01 · mcp_bridge: JSON.parse trong event listener không try-catch

- Vị trí: `mcp/mcp_bridge.ts:210-212`
- Vấn đề: Dữ liệu ngoài (không tin cậy) JSON hỏng → listener ném, call mất hoàn toàn, bridge im lặng với caller.
- Cách sửa: Bọc try-catch, post `{call_id, error}` về 'bridge/results'. · Cỡ: S · Phá vỡ tương thích: không

### F-051 · S3 · BUG-01 · getNextUserMessage: messageId không tìm thấy → trả user message ĐẦU thay vì undefined

- Vị trí: `utils/renderer.util.ts:100-102` — findIndex -1 → slice(0) trả cả mảng → find trả user đầu tiên; 11 tool renderer đang gọi.
- Cách sửa: `const idx = ...; if (idx === -1) return undefined;` · Cỡ: S · Phá vỡ tương thích: không

### F-052 · S3 · FUN/INF-06 · Vi phạm rules-of-hooks tiềm ẩn: TagRouter gọi hook sau early-return; UserMessageBox return null trước useEffect

- Vị trí: `components/chatbody/aimessagebox/TagRouter.tsx:119-232` (useToolGroupState chỉ gọi khi group.type === 'tools'); `components/chatbody/UserMessageBox.tsx:150-197` (return null tại 155-157 trước useEffect tại 186)
- Vấn đề: Hiện không crash nhờ key group có prefix type, nhưng refactor nhỏ (đổi key/thứ tự group; content user message mất marker khi edit/revert) làm React ném «Rendered fewer hooks» → message thành ERROR UI.
- Cách sửa: Đẩy hook lên component cha hoặc tách phần có điều kiện thành component con. · Cỡ: S · Phá vỡ tương thích: không

### F-053 · S3 · CCY-01/BUG-10 · Revert-then-resend với delay 500ms cứng, host không ack

- Vị trí: `hooks/messages/useMessageActions.ts:78-92,115-136,165-178` (TODO tại :80 có ghi «Request host to add 'conversationReverted' event»); deleteConversation cũng fire-and-forget (conversation.service.ts:218-224)
- Vấn đề: Host xử lý revert >500ms → tin mới gửi trước khi revert xong → message bị revert xoá mất hoặc trùng; timeout không dọn khi unmount.
- Cách sửa: Yêu cầu host event như TODO đã nêu và await; tối thiểu lưu timer để cleanup. Phần host ngoài module — CẦN XÁC NHẬN. · Cỡ: M · Phá vỡ tương thích: không

### F-054 · S3 · BUG-04 · Regenerate/Edit/Retry chỉ truyền uploadedFiles — mất attachedItems (snippet/external)

- Vị trí: `hooks/messages/useMessageActions.ts:63,87,122,149,176,231`
- Vấn đề: Tin gốc gửi kèm snippet/external file (buildPrompt nhúng attachedContext); lần gửi lại, regex chỉ lấy inner `<user-message>` (bỏ context phía trước) và files chỉ có ảnh/file_id.
- Cách sửa: Gửi kèm `userMsg.attachedItems` hoặc trích cả attachedContext từ rawRequest. · Cỡ: S · Phá vỡ tương thích: không

### F-055 · S3 · CCY-01 · useMessageActionEvents cập nhật messages từ closure thay vì functional updater

- Vị trí: `hooks/events/useMessageActionEvents.ts:69-101` (3 command lặp cùng mẫu)
- Vấn đề: 2 event sát nhau trước re-render → event sau ghi đè mảng tính từ `messages` cũ, mất cập nhật của event trước; saveConversation lưu bản thiếu → logic auto-execute (dispatchedActionIds) có thể chạy lại.
- Cách sửa: `setMessages(prev => ...)`; gom 3 khối trùng thành 1 hàm. · Cỡ: S · Phá vỡ tương thích: không

### F-056 · S3 · CCY-03 · OPEN_AGENT_PANEL_EVENT không có listener trong module

- Vị trí: `tools/create-agent/create-agent.executor.ts:24,29-44` (dispatch + timeout 8s)
- Vấn đề: Grep toàn module: 1 nơi định nghĩa + 1 nơi dispatch, 0 listener (FOCUS/CLOSE có listener ở ChatHeader:608-609). Nếu app ngoài cũng không lắng nghe → mọi create_agent fail sau 8s rồi rollback.
- Cách sửa: CẦN XÁC NHẬN app ngoài; nếu không có → thay event-callback bằng gọi store/API trực tiếp. · Cỡ: M · Phá vỡ tương thích: có thể

### F-057 · S3 · API-01 · create_agent qua MCP bypass validation của parser

- Vị trí: `tools/create-agent/create-agent.executor.ts:52-75`; `mcp/mcp_bridge.ts:154-158` (đẩy `params: args ?? {}` thẳng vào executor, executor cast `as AgentType`)
- Vấn đề: Parser validate agent_id snake_case + agent_type ∈ 4 loại, nhưng MCP tạo được agent type 'admin' / id chứa khoảng trắng → agent rác lọt store.
- Cách sửa: Executor tự validate đầy đủ (đây là biên thật). · Cỡ: S · Phá vỡ tương thích: không

### F-058 · S3 · SEC-07 · run_command nằm trong READ_ONLY_AGENT_TOOLS của planner/reviewer

- Vị trí: `tools/run-command/run-command.definition.ts:25` (`isReadOnlyAgent: true`) → PLANNER_TOOLS/REVIEWER_TOOLS
- Vấn đề: «Read-only» nhưng chứa shell đầy đủ; ràng buộc INSPECTION ONLY chỉ nằm ở prompt (prompt injection từ nội dung repo có thể ép chạy lệnh phá huỷ).
- Cách sửa: Đưa run_command ra khỏi isReadOnlyAgent hoặc đổi tên cờ phản ánh đúng ngữ nghĩa. CẦN XÁC NHẬN chủ đích (mục 5). · Cỡ: M · Phá vỡ tương thích: có thể với hành vi agent

### F-059 · S3 · BUG-03 · Chuỗi nháy kép chứa `${TOOL_REGISTRY.sendMessage.id}` không được nội suy → prompt orchestrator hiện nguyên mã JS

- Vị trí: `agents/orchestrator/prompt/tool-validation.ts:43`
- Vấn đề: Chuỗi nháy kép nên `${...}` là literal — LLM đọc «No ${TOOL_REGISTRY.sendMessage.id} shares a turn...» thay vì «No send_message shares a turn with the create_agent...»; các dòng khác trong file dùng backtick đúng.
- Cách sửa: Đổi sang template literal. · Cỡ: S · Phá vỡ tương thích: không

### F-060 · S3 · BUG-04/DES-01 · MCP section đặt sai chỗ → prompt tự mâu thuẫn

- Vị trí: `agents/planner/index.ts:62-70` (constraints trước mcp); `prompts/shared/mcp.ts:17` (ghi chú «rule BELOW ... does not apply» — chỉ phủ phía sau); `agents/code/prompt/prompt-modes.ts:95` (MCP_EXCLUDED_SECTIONS chỉ ['validation','logging'], constraints vẫn ghép khi MCP — «Do NOT print tool calls as text» mâu thuẫn FORMAT_RULES «Emit only XML tags»)
- Cách sửa: Đưa mcp lên trước constraints (như executor/orchestrator) hoặc thêm 'constraints' vào MCP_EXCLUDED_SECTIONS. · Cỡ: M · Phá vỡ tương thích: không

### F-061 · S3 · BUG-04/DES-01 · Runner tái dùng system-context của executor → tham chiếu rule không tồn tại trong prompt runner

- Vị trí: `agents/runner/index.ts:7,34`; `agents/executor/prompt/system-context.ts` (nhắc WRITE-BATCH-LIMIT, READ-LINE-BUDGET dạng metadata của executor) — runner/prompt/constraints.ts không có các rule này → 2 biến thể READ-LINE-BUDGET cùng prompt runner.
- Cách sửa: Viết system-context riêng cho runner hoặc tham số hoá theo role. · Cỡ: M · Phá vỡ tương thích: không

### F-062 · S3 · API-01 · Format-reminder JSON đưa ví dụ KHÔNG nằm trong json fence, trái chính header của nó

- Vị trí: `prompts/shared/tool-format-reminder.ts:30-42`; `agents/code/prompt/tool-format-reminder.ts:24-31` (header ghi «one object per json code fence» nhưng `callText` in JSON thẳng, không fence — mọi tài liệu khác đều fence JSON)
- Hậu quả: LLM sai format nhận «mẫu sửa lỗi» lại vi phạm luật fence mà reminder tuyên bố → lặp lại lỗi.
- Cách sửa: Dùng fenceCall cho nhánh JSON. · Cỡ: S · Phá vỡ tương thích: không

### F-063 · S3 · DEP-03/DES-05 · Tầng shared import ngược từ tầng role

- Vị trí: `prompts/shared/mcp.ts:2` (import buildMcpToolList từ `../../agents/code/prompt/tools-reference`); dây: agents/code/prompt/tools-reference lại import prompts/shared → phụ thuộc chéo tầng; `mcp/mcp-tool-sets.ts:19-23` và `hooks/llm/pipeline/prompt_builder.service.ts:1` cũng import sâu vào file prompt role
- Cách sửa: Chuyển TOOL_DOCS/buildMcpToolList sang shared (hoặc tools/), truyền dữ liệu qua tham số. · Cỡ: M · Phá vỡ tương thích: không

### F-064 · S3 · PER-01 · thinking.parser quét O(n × số tool) — substring + toLowerCase mỗi ký tự mỗi tag

- Vị trí: `tools/thinking/thinking.parser.ts:73-104` — chạy lại theo từng chunk stream
- Cách sửa: Dựng 1 regex alternation `<(read_file|write_to_file|...)` và quét bằng indexOf/regex. · Cỡ: M · Phá vỡ tương thích: không

### F-065 · S3 · TYP-02/DES-05 · Hai type khác nhau cùng tên `ToolName`

- Vị trí: `tools/tool.registry.ts:46` (gồm receiveMessage) vs `prompts/shared/tool-names.ts:8` (`ToolName = DocToolName` — loại receiveMessage); re-export tiếp ở tool-docs.ts:28-29
- Hậu quả: Import nhầm chỗ là chấp nhận tool UI-only trong danh sách prompt mà không hay.
- Cách sửa: Đổi tên alias ở prompts (PromptToolName) hoặc xoá alias dùng thẳng DocToolName. · Cỡ: S · Phá vỡ tương thích: có (đổi tên export)

### F-066 · S3 · TYP-01/DES-05 · 3 định nghĩa SystemInfo độc lập + union 'full' không được hỗ trợ → crash tiềm ẩn khi build prompt

- Vị trí: `prompts/shared/types.ts:10` (SystemInfo #1), `agents/code/prompt/system-context.ts:10` (#2 thêm branchTasks), `agents/executor/prompt/system-context.ts:5` (#3); union `"full"` (shared types:31) nhưng `LENGTH_PLANS: Record<Exclude<PromptLengthMode,'none'>,...>` (prompt-modes.ts:17) không có 'full' → `LENGTH_PLANS['full']` = undefined → TypeError khi caller truyền 'full' (chưa có producer)
- Cách sửa: 1 SystemInfo ở shared (code extend branchTasks); bỏ 'full' khỏi union hoặc thêm plan + guard. · Cỡ: S · Phá vỡ tương thích: không

### F-067 · S3 · COH-03/DEP-04/INF-02 · Hằng event UI nằm trong file executor, bị deep-import; ChatHeader trực tiếp mutate store

- Vị trí: `tools/create-agent/create-agent.executor.ts:24-25`, `tools/delete-agent/delete-agent.executor.ts:22` (định nghĩa OPEN/FOCUS/CLOSE_AGENT_PANEL_EVENT); 5 nơi UI import sâu (ChatHeader.tsx:40-41, list-agents.renderer:38, create-agent.renderer:36, OtherAgentsActivity.tsx:8) — kéo module executor vào chunk chính, phá code-split; `components/ChatHeader.tsx:628-631` gọi `useWorkflowStore.getState().removeAgent(id)` trực tiếp
- Cách sửa: Chuyển 3 hằng sang constants/agents.constants.ts; đóng gói removeAgent qua hook/service. · Cỡ: S · Phá vỡ tương thích: không

### F-068 · S3 · SOL-04/SOL-03 · God hooks: useChatLLM 1.146 dòng / useToolExecution 582 / useChatSession 431

- Vị trí: `hooks/llm/useChatLLM.ts:88-1145` (message list + streaming + id + MCP bridge + mock counter + retry + save ×3/turn + handleSelectOption); `hooks/tools/useToolExecution.ts:55-581` (2 flush + dangerous + MCP shortcut + executor index); `hooks/llm/useChatSession.ts:58-429` (22 hook con)
- Vấn đề: Mọi callback phải miễn dịch stale bằng ref thủ công (đã lộ F-011); không unit test được từng bước; chuỗi re-render dài.
- Cách sửa: Tách theo bước: flush tool results thành service thuần; move Qwen fid/mock guard/save-orchestration ra khỏi useChatLLM; tiếp tục hướng pipeline đã có. · Cỡ: L · Phá vỡ tương thích: không

### F-069 · S3 · CLN-01/SOL-02 · useChatSession gọi useWorkspaceData() rồi vứt kết quả

- Vị trí: `hooks/llm/useChatSession.ts:246` — hook giữ 2 state nội bộ gây re-render toàn cây ChatPanel mỗi khi host đẩy workspace updates, không consumer nào trong cây dùng
- Cách sửa: Xoá lời gọi (component nào cần đã tự dùng hook này). · Cỡ: S · Phá vỡ tương thích: không

### F-070 · S3 · ERR-01 · processSseDataLine nuốt lặng lẽ SSE line hỏng JSON

- Vị trí: `hooks/llm/pipeline/streaming.service.ts:94-151` — `catch (e) { if (...isServerError) throw e; }` — JSON.parse lỗi bị bỏ không log
- Cách sửa: console.warn dataStr.slice(0,100) trước khi bỏ qua. · Cỡ: S · Phá vỡ tương thích: không

### F-071 · S3 · CLN-02/CLN-21 · Tính năng dở: hasMalformedError tính rồi bỏ; log nói «sending auto-retry» nhưng code return complete

- Vị trí: `hooks/llm/pipeline/prompt_builder.service.ts:94-106` (xmlSyntaxReminder luôn ''); `hooks/llm/pipeline/response_finalizer.service.ts:40-45`
- Cách sửa: Hoàn thiện hoặc xoá cụm; sửa log theo hành vi thật. · Cỡ: S · Phá vỡ tương thích: không

### F-072 · S3 · SOL-02/SOL-03 · ChatHeader 1.235 dòng trộn 5 trách nhiệm; kèm danh sách file >300 dòng có tác hại cụ thể

- Vị trí: `components/ChatHeader.tsx` (layout + business xoá agent + event bus + 8 khối SVG inline + StatsBadge 6 prop chết); các file lớn khác: `UserMessageBox.tsx` 830 (3 parser + protocol revert + edit UI), `RevertConfirmDrawer.tsx` 686 (fetch + nhóm + row UI), `xml-format.parser.ts` 684 (4 parser 1 file), `MessageBar.tsx` 486 (builder log debug ~120 dòng), `SearchBar.tsx` 467 (DOM ngoài React), `ChatFooter.tsx` 446 (45 prop drilled), `AIMessageBox.tsx` 569, `QuestionBlock.tsx` 482, `GrepBlock.tsx` 479, `useChatLLM.ts` 1.146, `useToolExecution.ts` 582 (F-068)
- Cách sửa: Tách ChatHeader thành Header/HeaderMenu/SubAgentTabs/HeaderStats; SVG ra icon module; parser tách file trong xml-format. · Cỡ: L · Phá vỡ tương thích: không

### F-073 · S3 · TYP-04 · ~44 chỗ `as any`/`: any` ở ranh giới dữ liệu quan trọng

- Vị trí: tập trung: `ChatBody.tsx` (~15), `MessageBox.tsx:248,251` (`(props as any).onEditRequest` — hợp đồng props ẩn bơm bằng as-any ở `ChatBody.tsx:520`), `useConversationOverrides.ts`/`useConversationRestore.ts`/`ChatFooter.tsx` (`(currentChat as any).conversationId` lặp 6 chỗ vì ChatSession thiếu field), `useToolExecution.ts:298` (ToolOutput thiếu version), `run-command.renderer.tsx:139,142,174` (ToolOutput thiếu done), `conversation.service.ts:77` (`(window as any).storage`), `mcp_bridge.ts:155`, `response.validator.ts:57-79`, `tool_parser.util.ts:170`, `useChatLLM.ts:639,688-689`, `prompt_builder.service.ts:155,174`, `streaming.service.ts:101,150`, `ChatHeader.tsx` (displayedModel/currentAccount any)…
- Cách sửa: Bổ sung type thiếu (conversationId vào ChatSession; version/done vào ToolOutput; onEditRequest vào MessageBoxProps; interface window.storage; meta SSE); bỏ ép kiểu thừa. · Cỡ: M · Phá vỡ tương thích: không

### F-074 · S3 · NAM-01/CLN-06 · DEFAULT_TOOL_FORMAT='json' mâu thuẫn 2 tầng caller mặc định 'xml'

- Vị trí: `prompts/shared/tool-format.ts:3` ('json') vs `hooks/llm/useChatLLM.ts:388` (`?? "xml"`) và `hooks/llm/pipeline/prompt_builder.service.ts:157` (`?? 'xml'`)
- Vấn đề: Đường gọi nào bỏ toolFormat sẽ sinh prompt JSON trong khi app nói XML.
- Cách sửa: Thống nhất một giá trị mặc định ở 1 nguồn. CẦN XÁC NHẬN chủ đích (mục 5). · Cỡ: S · Phá vỡ tương thích: có thể

### F-075 · S3 · CLN-01 · `getCompletedTooltip` không có chỗ gọi (4 file logic + method trong ToolLogic)

- Vị trí: `tools/write-to-file/write-to-file.logic.ts:40-43`, `tools/replace-in-file/replace-in-file.logic.ts:38-41`, `tools/read-file/read-file.logic.ts:29-30`, `tools/delete-file/delete-file.logic.ts:21`, `tools/grep/grep.logic.ts` (grep có dùng — chỉ 4 bản trên chết)
- Cách sửa: Xoá method hoặc nối vào UI tooltip nếu là ý định bỏ dở. · Cỡ: S · Phá vỡ tương thích: không

### F-076 · S3 · BUG-04 · Round-trip mất kiểu boolean của câu confirm (Yes/No)

- Vị trí: `tools/question/question-answer.util.ts:53-59` (parse chỉ convert "true"/"false") vs `:83-85` (format ghi "Yes"/"No"); `tools/question/question-draft.util.ts:91-96`
- Vấn đề: Restore xong, value là string "No" → ConfirmQuestion không tick No mà hiển thị chữ trong ô «Other opinion...».
- Cách sửa: Parse chuyển "Yes"/"No" về boolean cho câu confirm (hoặc format ghi true/false) + test round-trip. · Cỡ: S · Phá vỡ tương thích: không

### F-077 · S3 · INT-01 · read-skill fetch marketplace không timeout phía module

- Vị trí: `tools/read-skill/read-skill.executor.ts:51` (`await fetchSkillDetail(skillId)` không timeout/race); `read-skill.definition.ts:19` (timeout: TOOL_TIMEOUT.agent 20s nhưng executor không đi qua messageDispatcher nên giá trị vô nghĩa)
- Cách sửa: Bọc Promise.race timeout hoặc xác nhận marketplace đã có timeout (ngoài module). · Cỡ: S · Phá vỡ tương thích: không

### F-078 · S4 · (gộp theo loại) · Đặt tên, comment, hình thức không nhất quán

- Vị trí (đại diện đã chứng minh): `services/conversation_cache.service.ts` (docstring ghi LRU, cài đặt là FIFO); `hooks/messages/useMessageActions.ts:80` (TODO «Request host to add 'conversationReverted' event» — chưa ngữ cảnh hoàn thành); `tools/error/ErrorBlock.tsx:104,159` (`@ts-ignore` ×2, có ghi lý do scrollbar); `hooks/llm/pipeline/streaming.service.ts:160` (marker 🐛 DEBUG); `hooks/llm/pipeline/response_content.service.ts:69` (comment «có thể xóa»); quy ước tên file: `stores/` trộn snake_case (`sensitive_file`, `queued_message`, `provider_connection_type`) với kebab-case (`workflow`); `mcp/` trộn `mcp_bridge.ts`, `mcp-action-id.ts` với `mcp-tool-sets.ts`, `project-id.ts`; `tools/question/question_continuation.service.ts` dùng gạch dưới trong thư mục kebab-case; hậu tố `.service.ts` gắn cho file hook (`hooks/tools/tool-result.service.ts`, `hooks/conversation/conversation_restore.service.ts`, `tools/question/question_continuation.service.ts`).
- Vấn đề: Audit ghi nhận 29 mục S4 (đặt tên, comment, hình thức) đếm theo cụm khi đọc 100% file; danh mục từng vị trí chi tiết không được lưu lại trong dữ liệu bàn giao của phiên audit — các vị trí trên là đại diện đã chứng minh được từ dữ liệu còn lại (PRO-22).
- Hậu quả: Hình thức; hiểu sai cơ chế (doc LRU sai), auto-import nhầm, hậu tố lừa người đọc về vai trò file.
- Cách sửa: Gom vào P4-T2 (tên file) và P5-T1 (comment/doc); các vị trí còn lại sửa theo cơ hội khi đụng file. · Cỡ: M · Phá vỡ tương thích: có (đổi tên file — qua import)

## 3. Cấu trúc thư mục đề xuất

| Từ | Tới | Lý do |
| --- | --- | --- |
| 3 hằng OPEN/FOCUS/CLOSE_AGENT_PANEL_EVENT trong `tools/create-agent/create-agent.executor.ts:24-25`, `tools/delete-agent/delete-agent.executor.ts:22` | `constants/agents.constants.ts` | F-067 COH-03: hằng UI nằm file executor, 5 nơi UI deep-import kéo executor vào chunk chính |
| `TOOL_DOCS` + `buildMcpToolList` trong `agents/code/prompt/tools-reference.ts` | `prompts/shared/` (hoặc `tools/tool-docs.ts`) | F-063 DEP-03: shared import ngược từ tầng role |
| 5 khối `<style>` inline (`tools/shared/tool-row.tsx:219`, `agent-card.tsx:94`, `reveal.tsx:50`, `sensitive-file.box.tsx:39-44`, `list-agents.renderer.tsx:55-71`) | file `.css` cạnh component | F-032 INF-11: DOM phình theo số message |
| Style của warning/error/LegacyOptionsQuestion/UserMessageBox trong `tools/run-command/TerminalBlock.css:16-355` | file css dùng chung | F-032 STR-05: CSS chỉ nạp theo chunk run_command |
| `createMockResponse` + `__mock__/mock-response.txt` | test util, vào luồng qua env flag | F-043 CLN-04: mock nối vào production |
| 13 barrel `tools/*/index.ts` | xoá (chờ D-7) | F-026 CLN-01: không ai import, phá code-split |
| `components/ChatHeader.tsx` (1.235 dòng) | tách Header/HeaderMenu/SubAgentTabs/HeaderStats + icon module | F-072 SOL-03 |
| `processing/parsers/response/formats/xml-format.parser.ts` (684 dòng) | tách parser theo file | F-072; đồng thời gộp bản question copy (F-019) |

Ghi chú: các đề xuất tách/ghép còn lại nằm gọn trong task P2/P3; không chuyển file nào trước khi xoá code chết (PLN-06).

## 4. Kết quả theo nhóm quy tắc

| Nhóm | Kết quả | Ghi chú |
| ---- | ------- | ------- |
| BUG | Có lỗi | F-001…F-010, F-018, F-038, F-039, F-045, F-048, F-049, F-051, F-054, F-055, F-059, F-076 |
| SEC | Có lỗi | F-016, F-042, F-047, F-057, F-058 |
| ERR | Có lỗi | F-001, F-002, F-017, F-040, F-050, F-070, F-071 |
| CCY | Có lỗi | F-009, F-014, F-036, F-041, F-046, F-053, F-055 |
| DAT | Có lỗi | F-002, F-013, F-017 |
| INT | Có lỗi | F-036, F-053, F-077 |
| SOL | Có lỗi | F-021, F-047, F-068, F-072 |
| DES | Có lỗi | F-019, F-029, F-031, F-060, F-061, F-063, F-066, F-067 |
| DEP | Có lỗi | F-026, F-063, F-067 |
| DOM | KHÔNG ÁP DỤNG | module không có tầng domain tách biệt; nghiệp vụ nằm trong prompt + logic tool |
| SRV | Có lỗi | F-068 (god hooks), F-044 (service đọc localStorage) |
| STA | Có lỗi | F-009 (id ở state + ref), F-027 (window globals) |
| COH | Có lỗi | F-067 (hằng event trong executor), F-075 (method chết trong logic) |
| STR | Có lỗi | F-026 (barrel không ai import), F-032 (CSS lạc chỗ) |
| API | Có lỗi | F-057 (MCP bypass validation), F-062 (ví dụ không fence) |
| INF | Có lỗi | F-007, F-008, F-013, F-020, F-032, F-037, F-038, F-039, F-049, F-052 |
| CLN | Có lỗi | F-022, F-023, F-024, F-025, F-026, F-027, F-028, F-029, F-030, F-031, F-043, F-071, F-074, F-075 |
| FUN | Có lỗi | F-051, F-075 |
| TYP | Có lỗi | F-025, F-035, F-065, F-066, F-073 |
| CON | Có lỗi | F-025 (MAX_UNPARSED_RETRY chết) |
| UTL | Có lỗi | F-030 (viết lại util có sẵn), F-034 (không escape) |
| NAM | Có lỗi | F-065, F-074, F-078 (S4 nhóm) |
| LAY | Đạt | không có lỗi riêng; formatter của app ngoài (nếu có) sẽ được ưu tiên khi tích hợp |
| PER | Có lỗi | F-021, F-064 |
| LOG | Có lỗi | F-042, F-070 |
| TST | Có lỗi | TST-01: 0 file test; mọi logic quan trọng chưa có test (module không có hạ tầng test) |
| DOC | Có lỗi | docstring LRU/FIFO (F-078), prompt ghi sai giá trị (F-059, F-062) |
| CFG | KHÔNG ÁP DỤNG | module không có cấu hình build/lint riêng (thuộc app ngoài zip) |
| OPS | KHÔNG ÁP DỤNG | không có dependency lock/script build trong phạm vi |

## 5. Cần xác nhận

| Nội dung | Cách xác nhận |
| -------- | ------------- |
| Host có từ chối ghi content rỗng không (F-001) | Thử gửi write_to_file content rỗng qua host thật; đọc code host nếu có |
| Backend Claude có bắt buộc conversationId khi upload (F-012) | Upload file đính kèm với provider Claude, quan sát lỗi 'file not found' |
| promptLengthMode 'none' cho sub-agent có chủ đích không (F-015) | Hỏi người dùng/spec; xem quyết định D-2 |
| App ngoài có import sâu exports/barrel của module không (F-022, F-023, F-026) | Grep toàn repo app ngoài tên symbol + đường dẫn 'features/chat' |
| Endpoint /v1/accounts có hỗ trợ lọc account_id (F-045) | Đọc API host hoặc gọi thử |
| Ngữ nghĩa ignoreFiles của host (F-047) | Đọc code host xử lý ignoreFiles |
| Host có phát event 'conversationReverted' (F-053) | Grep app ngoài tên event |
| OPEN_AGENT_PANEL_EVENT có listener ngoài module (F-056) | Grep app ngoài tên hằng |
| run_command isReadOnlyAgent là chủ đích (F-058) | Hỏi người dùng/spec; xem D-5 |
| Mặc định toolFormat 'json' hay 'xml' (F-074) | Hỏi người dùng + trace lịch sử; xem D-6 |
| SearchBar sót mark có gây crash React (F-020) | Thử tay: search → đóng → stream message mới |
| ChatHeader stale agent row sau khi đổi conversation (F-049) | Thử tay đổi conversation có sub-agent |

## 6. Độ phủ

Tổng số file trong phạm vi: **324** — đã đọc **324** (100%). Không file nào bị loại trừ (module bóc từ zip, không có node_modules/artifact). Trách nhiệm từng file do 6 auditor cụm ghi nhận khi đọc 100% từng file. Bảng dưới nén theo cụm thư mục cho gọn file; tổng khớp 324 file / 36.333 dòng (riêng TS/TSX: 35.624 dòng; 6 file khác là css/txt).

| Cụm thư mục | File | Dòng | Trách nhiệm cụm | Trạng thái |
| ----------- | ---- | ---- | --------------- | ---------- |
| `(gốc)` + `__mock__/` | 4 | 205 | ChatPanel ghép Header/Body/Footer, index, chat.exports, fixture mock (0 byte) | ĐÃ ĐỌC 100% |
| `agents/` (code, executor, orchestrator, planner, reviewer, runner) | 64 | 2.871 | Prompt 6 role (identity/constraints/workflow/tools-reference), config, màu | ĐÃ ĐỌC 100% |
| `components/` (gồm chatbody, aimessagebox) | 18 | 7.307 | Header/Footer/Body, message box, drawer, search, tool section | ĐÃ ĐỌC 100% |
| `constants/` | 3 | 85 | EXECUTION_STATUS, retry, agents | ĐÃ ĐỌC 100% |
| `contexts/` | 1 | 37 | agent-scope context (chết) | ĐÃ ĐỌC 100% |
| `types/` (agent, chat, tool) | 14 | 811 | Kiểu chat/message/tool/agent/workspace | ĐÃ ĐỌC 100% |
| `utils/` | 7 | 745 | Trích param tag, user-message, diff, grep format, entity decode, renderer | ĐÃ ĐỌC 100% |
| `hooks/llm/` (gồm pipeline) | 13 | 2.951 | Phiên chat: gửi, stream SSE, parse, retry, prompt builder, finalizer | ĐÃ ĐỌC 100% |
| `hooks/tools/` | 6 | 1.625 | Thực thi tool, action click, question draft, host events, group state | ĐÃ ĐỌC 100% |
| `hooks/messages/` | 7 | 977 | Parse message, stats, actions, insights, token | ĐÃ ĐỌC 100% |
| `hooks/conversation/` | 6 | 960 | Restore, overrides, menu, draft, initial message | ĐÃ ĐỌC 100% |
| `hooks/` 9 cụm còn lại (account, api, cache, events, handlers, persistence, ui, workflow, workspace) | 18 | 2.163 | Usage refresh, cấu hình API, cache, event host, composer, persist, scroll, inbox, workspace | ĐÃ ĐỌC 100% |
| `mcp/` | 4 | 315 | Bridge MCP SSE, tool-set theo role, project id, action id | ĐÃ ĐỌC 100% |
| `processing/` (normalizers, parsers, transformers, validators) | 8 | 1.573 | Parser xml/json response, syntax closing-tag, normalizer, validator, transformer DSML | ĐÃ ĐỌC 100% |
| `prompts/` (gồm shared) | 12 | 519 | Registry agent prompts, shared: tool-docs, format, logging, mcp, mode-behaviors | ĐÃ ĐỌC 100% |
| `services/` | 3 | 358 | Conversation save/delete, cache, tool action | ĐÃ ĐỌC 100% |
| `stores/` | 4 | 527 | Workflow, sensitive file, queued message, provider type | ĐÃ ĐỌC 100% |
| `tools/` gốc (registry, ids, docs, logic, schema) | 9 | 565 | TOOL_REGISTRY, TAG_REGISTRY, doc prompt, nạp logic động | ĐÃ ĐỌC 100% |
| `tools/shared/` + `tools/thinking/` | 7 | 948 | ToolRow, agent card, reveal, sensitive box, run-file-request, parser thinking | ĐÃ ĐỌC 100% |
| `tools/` file-ops (write/replace/read/delete/list/find/grep) | 44 | 3.652 | Tool thao tác file: parser/executor/renderer/logic mỗi tool | ĐÃ ĐỌC 100% |
| `tools/` agent-ops (create/delete/list-agents/send-message) | 20 | 1.565 | Tool quản trị agent + gửi tin | ĐÃ ĐỌC 100% |
| `tools/` còn lại (question, markdown, run-command, read-skill, receive-message, error, warning, conversation-title) | 52 | 5.574 | Question UI, markdown render, terminal, skill, thông báo lỗi/cảnh báo | ĐÃ ĐỌC 100% |
| **Tổng** | **324** | **36.333** | | **ĐÃ ĐỌC 100%** |

## 7. Bất biến nghiệp vụ

| Mã | Quy tắc | Nguồn | Cách kiểm tra |
| --- | ------- | ----- | ------------- |
| INV-01 | Tool action lỗi format không bao giờ tạo tác dụng phụ ghi/xoá file | Suy từ code (replace-in-file chặn đúng mẫu) — CHƯA XÁC NHẬN với người dùng | Thử tay tag hỏng format; grep guard trong mọi executor mutating |
| INV-02 | Trạng thái hội thoại (messages, conversation id) có một chủ sở hữu tại mỗi thời điểm; stop/abort không làm hội thoại «sống lại» hay mất tin | Suy từ code (F-009/F-010) | Stop lượt đầu → storage không còn conversation rỗng; gửi tiếp dùng id đúng |
| INV-03 | Không xoá agent của workflow khác; xoá agent phải có xác nhận người dùng hoặc hoàn tác | Suy từ code (DeleteAgentConfirmDrawer tồn tại cho đường thủ công) | create_agent id trùng workflow khác bị từ chối; delete_agent có gate |
| INV-04 | toolFormat người dùng chọn được tôn trọng xuyên suốt: prompt, parse, thống kê | Suy từ code (toggle toolFormat tồn tại) | Đổi format → stats khác 0, prompt đúng format |
| INV-05 | Question đã trả lời giữ trạng thái sau reload; id và giá trị boolean giữ nguyên | Suy từ code (F-008/F-076) | Trả lời id phi số + chọn No → reload vẫn tick đúng |
| INV-06 | Nội dung file của người dùng không ra console/log production | Suy từ code (comment «có thể xóa» — F-042) | Grep log raw content = 0 khi chạy production |
| INV-07 | Mỗi role agent chỉ nhận đúng tập tool của role đó trên mọi đường (UI + MCP) | Suy từ code (RUNNER_TOOLS, ROLE_TOOLS tồn tại) | Tab runner đơn lẻ → MCP tool list = RUNNER_TOOLS |
| INV-08 | Bản ghi conversation đã lưu không bị ghi đè bằng giá trị mặc định khi bản ghi cũ hỏng | Suy từ code (F-017) | Storage hỏng JSON → save bỏ qua + log, bản ghi cũ còn |

## 8. Roadmap

| Phase | Mục tiêu | Điều kiện vào | Điều kiện ra |
| ----- | -------- | ------------- | ------------ |
| P0 | Lưới an toàn thay thế (module không có build/test) | File PLAN này được duyệt | Git baseline tồn tại (hoặc ghi rõ KHÔNG THỂ + lý do); mọi lệnh nghiệm thu của P1 chạy được và cho kết quả «còn lỗi» |
| P1 | Sửa bug, dữ liệu, bảo mật (S1, S2 + bug S3 đã chứng minh) | P0-T1 DONE | Mọi task P1 không BLOCKED đạt nghiệm thu; F-001, F-002 sửa trước tiên (PLN-05) |
| P2 | Ranh giới, trách nhiệm, hướng phụ thuộc | Các task P1 đụng cùng file DONE | Không còn import ngược prompts/shared → agents/*; không còn god hook / file >1.000 dòng; UI vẫn chạy đúng |
| P3 | Xoá code chết, gộp trùng lặp | P2 xong phần đụng file (PLN-06: không tái cấu trúc thứ sắp bỏ) | Grep các symbol chết đã liệt kê = 0; các cặp trùng chỉ còn 1 nguồn |
| P4 | Di chuyển file, đổi tên | P3 DONE | Grep tên cũ = 0; type-check (hoặc thử tay) sạch |
| P5 | Comment, tài liệu, format | P4 DONE | Không còn docstring sai, marker debug, TODO mồ côi |

## 9. Tiến độ

Trạng thái: TODO, DOING, REVIEW, DONE, BLOCKED, DROPPED.

| Task | Tên | Mức | Cỡ | Phụ thuộc | Trạng thái | Kết quả |
| ---- | --- | --- | --- | --------- | ---------- | ------- |
| P0-T1 | Lưới an toàn thay thế + git baseline | – | S | – | TODO | |
| P1-T1 | Chặn tool action lỗi format (F-001, F-003) | S1 | M | P0-T1 | TODO | |
| P1-T2 | Storage hỏng không sập, không ghi đè (F-002, F-017) | S1 | M | P0-T1 | TODO | |
| P1-T3 | Thống kê file đúng mọi format (F-004, F-013) | S2 | M | P0-T1 | TODO | |
| P1-T4 | Nhận diện lỗi tool có cấu trúc (F-005, F-033, F-037) | S2 | M | P0-T1 | TODO | |
| P1-T5 | Không xoá nhầm agent (F-006, F-007) | S2 | M | P1-T2 | TODO | |
| P1-T6 | Round-trip question (F-008, F-040, F-076) | S2 | M | P0-T1 | TODO | |
| P1-T7 | Stop/abort một chủ sở hữu (F-009, F-010, F-011) | S2 | M | P0-T1 | TODO | |
| P1-T8 | Upload kèm conversationId (F-012) | S2 | S | P0-T1 | TODO | |
| P1-T9 | Chống thao tác kép (F-014, F-041, F-046) | S2 | S | P0-T1 | TODO | |
| P1-T10 | promptLengthMode nhất quán 6 role (F-015) | S2 | M | D-2 | BLOCKED | |
| P1-T11 | Cứng hoá biên MCP (F-016, F-050, F-057) | S2 | M | P0-T1 | TODO | |
| P1-T12 | Tag display + JSON round-trip (F-018, F-035) | S2 | M | P0-T1 | TODO | |
| P1-T13 | Gói bug UI nhỏ (F-020, F-038, F-039, F-049, F-051) | S2 | M | P0-T1 | TODO | |
| P1-T14 | Toàn vẹn dữ liệu message (F-048, F-054, F-055) | S3 | S | P0-T1 | TODO | |
| P1-T15 | Timeout tác vụ ngoài (F-036, F-077) | S3 | M | P0-T1 | TODO | |
| P1-T16 | Log production đúng mức (F-042, F-070) | S3 | S | P0-T1 | TODO | |
| P1-T17 | Prompt nói đúng sự thật (F-059, F-060, F-061, F-062) | S3 | M | P0-T1 | TODO | |
| P1-T18 | useAccountUsageRefresh fetch đúng (F-045) | S3 | S | D-8 | BLOCKED | |
| P1-T19 | Revert-then-resend có ack (F-053) | S3 | M | P0-T1 | TODO | |
| P1-T20 | Đường sống OPEN_AGENT_PANEL_EVENT (F-056) | S3 | M | D-4 | BLOCKED | |
| P2-T1 | Một nguồn parse question (F-019) | S2 | M | P1-T6 | TODO | |
| P2-T2 | Grouping engine ChatBody thuần (F-021) | S2 | L | P1-T6, P1-T13 | TODO | |
| P2-T3 | Tách useChatLLM/ToolExecution/Session (F-068) | S3 | L | P1-T7, P1-T14, P1-T16 | TODO | |
| P2-T4 | Tách file lớn + sửa hooks (F-072, F-052) | S3 | L | P1-T6, P1-T13 | TODO | |
| P2-T5 | TOOL_DOCS/buildMcpToolList về shared (F-063) | S3 | M | P1-T17 | TODO | |
| P2-T6 | Hằng event về constants + bỏ mutate store (F-067) | S3 | S | P1-T20 | TODO | |
| P2-T7 | SystemInfo một nguồn (F-066) | S3 | S | P1-T17 | TODO | |
| P2-T8 | Bổ sung type, giảm as any (F-073) | S3 | M | P1 xong (không BLOCKED) | TODO | |
| P2-T9 | bypassIgnore theo ngữ cảnh (F-047) | S3 | S | D-3 | BLOCKED | |
| P2-T10 | run_command khỏi READ_ONLY (F-058) | S3 | S | D-5 | BLOCKED | |
| P2-T11 | Một mặc định tool format (F-074) | S3 | S | D-6 | BLOCKED | |
| P3-T1 | Xoá export chết + file/tính năng chết (F-022, F-023) | S3 | L | D-7, P2-T5 | BLOCKED | |
| P3-T2 | Xoá plumbing/type/method chết (F-024, F-025, F-075) | S3 | M | P2-T4 | TODO | |
| P3-T3 | Barrel tools (F-026) | S3 | S | D-7 | BLOCKED | |
| P3-T4 | Xoá đếm debug + globals + biến chết (F-027, F-069) | S3 | M | P2-T2, P2-T3, P2-T4 | TODO | |
| P3-T5 | Gom prompt trùng 6 role (F-028) | S3 | M | P2-T5, P2-T7 | TODO | |
| P3-T6 | Gom revert-preview + dùng lại thứ đã có (F-029, F-030) | S3 | L | P2-T4 | TODO | |
| P3-T7 | toolOutputs lưu cấu trúc (F-031, F-034) | S3 | M | P1-T4, P1-T12 | TODO | |
| P3-T8 | CSS inline ra file (F-032) | S3 | S | P0-T1 | TODO | |
| P3-T9 | Dọn streaming/pipeline (F-043, F-044, F-071) | S3 | S | P2-T3 | TODO | |
| P3-T10 | thinking.parser một lượt quét (F-064) | S3 | S | P0-T1 | TODO | |
| P4-T1 | Alias ToolName một khái niệm (F-065) | S3 | S | P2-T8 | TODO | |
| P4-T2 | Thống nhất quy ước tên file (F-078) | S4 | M | P3-T2, P3-T3 | TODO | |
| P5-T1 | Comment/doc khớp code (F-078) | S4 | M | P4-T2 | TODO | |

## 10. Cách dùng

1. Chọn task TODO đầu tiên đã đủ phụ thuộc (task BLOCKED chờ quyết định ở mục 14).
2. Mở phiên AI mới, dán «Prompt thực thi» (mục 11) và thay `<MÃ>` bằng mã task.
3. Tự chạy phần nghiệm thu thủ công.
4. Đạt thì commit và ghi DONE; không đạt thì hoàn tác hoặc yêu cầu sửa.

## 11. Prompt thực thi

> Đọc file này, làm task <MÃ>.
>
> 1. Kiểm chứng lại vấn đề trên code hiện tại; không còn đúng thì báo NOT CONFIRMED và dừng.
> 2. Trước khi sửa, ghi trạng thái build, type-check, test (REP-05: «Ghi trạng thái build, type-check, test trước khi sửa»; module không có build → ghi rõ baseline thay thế theo P0-T1).
> 3. Chỉ sửa trong phạm vi task và giữ các INV được nêu (REP-10: «Không sửa ngoài phạm vi; phát hiện thêm thì ghi nhận»). Phát hiện thêm thì ghi nhận, không sửa.
> 4. Sửa theo đợt nhỏ, mỗi đợt một chủ đề (REP-06); không trộn đổi cấu trúc với đổi hành vi (REP-07: «Đổi cấu trúc và đổi hành vi tách thành hai đợt»).
> 5. Nếu đổi tên hay chuyển file, grep tên và đường dẫn cũ, kể cả cấu hình, tài liệu, chuỗi (REP-09).
> 6. Gặp mâu thuẫn hoặc cần quyết định nghiệp vụ thì dừng và hỏi.
> 7. Chạy nghiệm thu; báo file đã đổi, kết quả thật (gồm cả thất bại — REP-08), việc còn lại; cập nhật bảng tiến độ thành REVIEW.

## 12. Không làm

| Lỗi | Lý do |
| --- | ----- |
| S4 chi tiết (29 vị trí) ngoài nhóm đã liệt kê ở F-078 | Danh mục từng vị trí không được lưu từ phiên audit (PRO-22); đều là hình thức; sửa theo cơ hội khi đụng file qua P4-T2/P5-T1 |
| Sửa code app ngoài module (host, `@/shared`, `@/context`, `@/features/*`) | Ngoài phạm vi audit; vấn đề liên quan host ghi ở mục 5 và mục 14 |
| Tối ưu hiệu năng khác ngoài F-021, F-064 | PER-06: không tối ưu sớm làm code khó đọc |
| Chuyển file ngoài bảng mục 3 | Trước khi chuyển phải trả lời đủ: ai dùng, đổi vì sao, biết gì về nghiệp vụ, có tạo vòng phụ thuộc không |

## 13. Rủi ro và hoàn tác

| Rủi ro | Dấu hiệu | Cách xử lý |
| ------ | -------- | ---------- |
| Xoá code chết mà app ngoài đang deep-import | Build/type lỗi hoặc runtime thiếu module sau xoá | Chờ D-7 (grep app ngoài) trước P3-T1/P3-T3; hoàn tác `git checkout -- <file>` |
| Đổi format chuỗi `<question-answer>` (F-008) | Hội thoại cũ restore không ra câu trả lời | Task P1-T6 bắt buộc giữ fallback đọc bản cũ; nghiệm thu gồm tin nhắn cũ |
| Tách useChatLLM/ChatBody đổi hành vi âm thầm | UI khác trước/sau (stop, retry, stream) | Tách theo bước nhỏ, nghiệm thu thủ công mỗi bước; không trộn cấu trúc với hành vi (REP-07) |
| Sửa workflow.store persist mất dữ liệu workflow cũ | Agent/inbox biến mất sau reload | Chỉ bọc try-catch, giữ nguyên logic merge; backup localStorage trước khi thử |
| Module không có build/test riêng | Lỗi compile không phát hiện tới runtime | P0-T1 chốt cách build từ repo app ngoài; đến khi đó nghiệm thu bằng grep + thử tay |
| Không phải git repo (zip) | Không có đường lui khi sửa hỏng | P0-T1 khởi tạo git baseline trước đợt sửa đầu tiên |

## 14. Quyết định

| Câu hỏi | Đề xuất | Đã chốt | Task bị chặn |
| ------- | ------- | ------- | ------------ |
| D-1: Backend Claude có bắt buộc conversationId khi upload file? (F-012) | Truyền `effectiveChatUuid` theo doc useFileUpload | chưa | P1-T8 (chỉ phần nghiệm thu backend) |
| D-2: promptLengthMode 'none' có chủ đích áp cho sub-agent? (F-015) | Sub-agent luôn 'long' (dùng inheritSubAgentConfig đã có) | chưa | P1-T10 |
| D-3: Ngữ nghĩa `ignoreFiles` của host? (F-047) | auto=false, manual=true | chưa | P2-T9 |
| D-4: OPEN_AGENT_PANEL_EVENT có listener ở app ngoài? (F-056) | Grep app ngoài; nếu không → gọi store trực tiếp | chưa | P1-T20 |
| D-5: run_command là read-only theo chủ đích? (F-058) | Đưa ra khỏi READ_ONLY_AGENT_TOOLS | chưa | P2-T10 |
| D-6: Mặc định toolFormat: 'json' hay 'xml'? (F-074) | Một nguồn: giữ DEFAULT_TOOL_FORMAT, xoá fallback 'xml' ở 2 caller | chưa | P2-T11 |
| D-7: App ngoài có import sâu exports/barrel của module? (F-022, F-023, F-026) | Grep toàn repo app ngoài trước khi xoá | chưa | P3-T1, P3-T3 |
| D-8: Endpoint `/v1/accounts` có hỗ trợ lọc theo account? (F-045) | Gọi kèm account_id nếu host hỗ trợ | chưa | P1-T18 |

## 15. Chi tiết task

### P0-T1: Dựng lưới an toàn thay thế + git baseline

**Giá trị:** Mọi task sau có cách kiểm trước/sau nhất quán và có đường lui.
**Mức/Cỡ:** – / S · **Lỗi:** (không có — lưới an toàn) · **INV:** (tất cả)
**Quy tắc:** PLN-08: «Mỗi phase có điều kiện vào, điều kiện ra; kết thúc phase dự án vẫn chạy được»; REP-05: «Ghi trạng thái build, type-check, test trước khi sửa».
**Phụ thuộc:** không · **File:** không đổi code
**Hiện trạng:** Module không có package.json/tsconfig/test, không phải git repo → baseline build/test CHƯA CHẠY được (mục 1).
**Đích:** Git baseline tồn tại; mọi lệnh nghiệm thu trong PLAN chạy được; mỗi task có kết quả kiểm «còn lỗi» ghi lại trước khi sửa.
**Các bước:**

1. Hỏi người dùng repo app ngoài chứa module này (đường dẫn build/type-check thật); nếu không có, ghi rõ «nghiệm thu bằng grep + thử tay».
   **Không được:** sửa bất kỳ file nào của module.
   **Kiểm chứng trước khi sửa:** không áp dụng.
2. Nếu được người dùng cho phép: `git init` + commit baseline toàn bộ `upload/chat_extracted` (hoặc dùng repo app ngoài nếu module đã nằm trong đó).
3. Chạy thử lệnh nghiệm thu của P1-T1, P1-T2, P1-T7 (grep trong từng task); ghi kết quả «còn lỗi» vào bảng tiến độ.
   **Nghiệm thu:**

- [ ] Tự động: `git -C <module> log --oneline` có baseline commit (hoặc bảng tiến độ ghi rõ KHÔNG THỂ + lý do)
- [ ] Thủ công: 3 lệnh nghiệm thu mẫu chạy được và cho kết quả «còn lỗi» đúng như mô tả task
      **Hoàn tác:** xoá `.git` nếu tạo nhầm (chưa đụng code).

### P1-T1: Chặn tool action lỗi format trước khi thực thi

**Giá trị:** LLM sai format không còn ghi đè file đích thành rỗng; UI hiện được lý do lỗi.
**Mức/Cỡ:** S1+S2 / M · **Lỗi:** F-001, F-003 · **INV:** INV-01
**Quy tắc:** BUG-04: «Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về»; DES-05: «Một nguồn sự thật cho mỗi dữ liệu và quy tắc».
**Phụ thuộc:** P0-T1 · **File:** `tools/write-to-file/write-to-file.executor.ts`, `processing/parsers/tool-calls/tool-action.factory.ts`, `tools/replace-in-file/replace-in-file.executor.ts` (đồng bộ `_validationError`)
**Hiện trạng:** Parser write-to-file trả `isError/errorMessage` trong params nhưng executor không đọc, vẫn writeFile content "" (F-001); 6 nơi UI đọc `action.isError` nhưng không có producer (F-003).
**Đích:** Factory nâng cờ lỗi lên `action`; write-to-file.executor guard như replace-in-file:38-44 (trả lỗi, không gửi request); một quy ước tên trường duy nhất.
**Các bước:**

1. Grep `params.isError|params.errorMessage|_validationError` xác nhận lại hiện trạng.
   **Không được:** đổi schema ToolAction khác ngoài 2 trường lỗi; đụng executor khác ngoài write-to-file và việc đổi tên trường.
   **Kiểm chứng trước khi sửa:** đường gọi `xml-format.parser → createToolAction → useToolExecution → WriteToFileExecutor`; mọi nơi dùng `_validationError`; dữ liệu toolOutputs đã lưu không phụ thuộc trường này.
2. Thêm producer trong `createToolAction` (nâng params.isError/errorMessage lên action).
3. write-to-file.executor: chặn khi có cờ lỗi, không gửi writeFile.
4. Gộp `_validationError` về tên chung; grep mọi nơi dùng trước khi đổi.
   **Nghiệm thu:**

- [ ] Tự động: `rg "isError" tools/write-to-file/write-to-file.executor.ts` thấy guard trước khi gọi writeFile
- [ ] Tự động: `rg "_validationError"` = 0 (hoặc tất cả caller đã theo tên mới)
- [ ] Thủ công: gửi `<write_to_file><file_path>a.ts</file_path><content>x</content>` (thiếu `</content>`) → UI hiện Validation Error, file a.ts nguyên vẹn
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T2: Storage hỏng không sập app, không ghi đè bản ghi cũ

**Giá trị:** Webview không trắng màn hình khi localStorage hỏng; không mất metadata conversation khi parse lỗi.
**Mức/Cỡ:** S1+S2 / M · **Lỗi:** F-002, F-017 · **INV:** INV-08
**Quy tắc:** ERR-01: «Không nuốt lỗi; catch rỗng phải ghi lý do»; ERR-04: «Không ghi đè dữ liệu gốc trước khi lưu nó để chẩn đoán».
**Phụ thuộc:** P0-T1 · **File:** `stores/workflow.store.ts:93-116`, `services/conversation.service.ts:114-139`
**Hiện trạng:** getItem JSON.parse không try-catch → 1 giá trị hỏng crash toàn webview; saveConversation catch rỗng → ghi đè metadata cũ bằng mặc định.
**Đích:** getItem/setItem bọc try-catch (log, return null); saveConversation khi parse lỗi thì skip save + log, giữ bản ghi cũ.
**Các bước:**

1. Đọc lại 2 đoạn, xác nhận không guard phía trên.
   **Không được:** đổi logic merge/persist khác ngoài bắt lỗi; không đụng schema dữ liệu.
   **Kiểm chứng trước khi sửa:** trace zustand persist rehydrate; bản ghi storage thật (backup localStorage trước khi thử).
2. Bọc try-catch getItem/setItem trong storage wrapper của workflow.store.
3. conversation.service: catch → log lỗi + return (skip save) thay vì tiếp tục với existing* undefined.
   **Nghiệm thu:**

- [ ] Thủ công: set `localStorage['zen-agent-workflow'] = '{bad'` → mở lại webview vẫn chạy (không trắng)
- [ ] Tự động: `rg "catch (error) \{\}" services/conversation.service.ts stores/workflow.store.ts` = 0
- [ ] Thủ công: làm hỏng JSON 1 conversation trong storage → gửi tin mới → bản ghi cũ còn nguyên (title/createdAt không đổi)
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T3: Thống kê file đúng cho cả XML và JSON

**Giá trị:** Changes dropdown và số +/- đúng với mọi toolFormat người dùng chọn; không persist dữ liệu sai.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-004, F-013 · **INV:** INV-04
**Quy tắc:** BUG-03: «Điều kiện sai: đảo logic, ưu tiên toán tử, thiếu nhánh, so sánh sai kiểu»; DES-05: «Một nguồn sự thật cho mỗi dữ liệu và quy tắc».
**Phụ thuộc:** P0-T1 · **File:** `tools/replace-in-file/replace-in-file.logic.ts:25-54`, `hooks/messages/useFileStats.ts:105-112`, `hooks/llm/useChatSession.ts:361`
**Hiện trạng:** Pattern quét tag Claude cũ `<str_replace>` (F-004); useFileStats chỉ scanXmlFileChanges trong khi DEFAULT_TOOL_FORMAT='json' → stats luôn 0 (F-013); useConversationInsights tính đúng nhưng bị vứt kết quả.
**Đích:** fileStats tính từ parsed actions (getFileChange) hoặc scan cả 2 format; insights có consumer hoặc bị xoá.
**Các bước:**

1. Xác nhận toggle toolFormat (conversationToolFormat) và đường JSON tồn tại.
   **Không được:** đổi format dữ liệu đã persist (chỉ đổi cách tính).
   **Kiểm chứng trước khi sửa:** dữ liệu conversation cũ đã lưu với fileStats sai — chỉ ghi đè khi có dữ liệu đúng, không migrate ngược.
2. Sửa pattern replace-in-file về `<replace_in_file>` (hoặc quét cả 2 nếu cần dữ liệu cũ).
3. useFileStats: tính từ parsed actions; nối consumer cho insights hoặc xoá lời gọi chết.
   **Nghiệm thu:**

- [ ] Tự động: `rg "str_replace" tools/replace-in-file/replace-in-file.logic.ts` = 0 (hoặc chỉ còn nhánh legacy có chủ đích kèm comment)
- [ ] Thủ công: hội thoại json có write_to_file/replace_in_file → header hiện số file và +/- khác 0
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T4: Nhận diện lỗi tool theo dữ liệu có cấu trúc

**Giá trị:** Trạng thái lỗi/hiển thị đúng thao tác thật; không còn dương tính từ nội dung file.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-005, F-033, F-037 · **INV:** INV-04
**Quy tắc:** BUG-07: «Chuỗi: mã hoá, Unicode, hoa thường theo locale, khoảng trắng» (đại diện cho nhận lỗi bằng heuristic chuỗi); INF-08: «Đủ trạng thái: đang tải, rỗng, lỗi, thành công, vô hiệu».
**Phụ thuộc:** P0-T1 · **File:** `hooks/tools/tool-result.service.ts:20-23`, `hooks/tools/useToolExecution.ts:282-304`, `tools/list-files/list-files.executor.ts:80-98`, 6 renderer theo F-033 (GrepBlock:176-183, list-agents.renderer:213, create-agent.renderer:93, delete-agent.renderer:55, run-command.renderer:102, send-message.renderer:64)
**Hiện trạng:** `includes("Result: Error")` không anchor; 6 renderer dò `includes("Error -")`/`"rejected by user"`; list_files lỗi không lưu toolOutputs → hiển thị thành công rỗng.
**Đích:** Chỉ dựa `outputEntry.isError`; list_files lưu toolOutputs cả khi lỗi/rỗng.
**Các bước:**

1. Grep `includes("Result: Error")|includes("Error -")|includes("rejected by user")` toàn module, liệt kê đủ vị trí (PRO-13).
   **Không được:** đổi chuỗi format mà executor trả LLM (chỉ đổi cách NHẬN diện).
   **Kiểm chứng trước khi sửa:** toolOutputs đã có isError từ executor (F-033 ghi rõ); đường strip format chạy sau isError (useToolExecution:280-282).
2. Anchor detector về `^\[[^\]]*\] Result: Error` hoặc đọc isError có cấu trúc.
3. 6 renderer bỏ heuristic, chỉ đọc outputEntry.isError.
4. list-files.executor lưu toolOutputs ở cả nhánh lỗi/rỗng (isError tương ứng).
   **Nghiệm thu:**

- [ ] Tự động: `rg 'includes\("Error -"\)|includes\("rejected by user"\)'` trong 6 renderer = 0
- [ ] Thủ công: đọc file có dòng «Result: Error» bằng read_file → tone thành công; list_files vào thư mục rỗng → hiển thị rõ «empty» không phải success rỗng
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T5: Không xoá nhầm agent; xoá agent phải có xác nhận

**Giá trị:** Agent của workflow khác không biến mất; người dùng luôn kiểm soát thao tác phá huỷ.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-006, F-007 · **INV:** INV-03
**Quy tắc:** INF-09: «Thao tác phá huỷ có xác nhận hoặc hoàn tác»; BUG-10: «Luồng phụ: huỷ giữa chừng, thao tác hai lần, mở lại, mất kết nối».
**Phụ thuộc:** P1-T2 (cùng đụng workflow.store) · **File:** `tools/create-agent/create-agent.executor.ts:61-97`, `tools/delete-agent/delete-agent.executor.ts:40-43`, `hooks/tools/useToolActions.ts:212-322`, `tools/delete-agent/delete-agent.definition.ts`
**Hiện trạng:** id trùng workflow khác → removeAgent âm thầm rồi tạo mới; delete_agent auto-chạy không xác nhận (đường thủ công có ConfirmDrawer).
**Đích:** Từ chối id trùng bất kể workflow; delete_agent qua gate xác nhận (hideUntilApproved kiểu dangerous-command) hoặc undo.
**Các bước:**

1. Đọc `isAgentInCurrentWorkflow` (workflow.store:324-327), `removeAgent`, auto-trigger trong useToolActions.
   **Không được:** đổi hành tạo agent hợp lệ; không đụng store schema.
   **Kiểm chứng trước khi sửa:** doc create_agent ("not used by any agent in list_agents") là nguồn bất biến id duy nhất; inbox agent cũ sẽ mất nếu xoá (đã chứng minh F-006).
2. create-agent.executor: từ chối khi id đã tồn tại ở MỌI workflow, trả lỗi gợi ý id khác.
3. delete-agent: thêm gate xác nhận (mẫu dangerous-command/hideUntilApproved) hoặc undo window.
   **Nghiệm thu:**

- [ ] Thủ công: tạo agent id đã tồn tại ở workflow khác → nhận lỗi, agent cũ + inbox còn nguyên
- [ ] Thủ công: LLM phát `<delete_agent>` → hiện xác nhận, chưa xoá tới khi user đồng ý
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T6: Round-trip question giữ id và kiểu boolean

**Giá trị:** Question đã trả lời không mất sau reload; câu Yes/No tick đúng ô.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-008, F-040, F-076 · **INV:** INV-05
**Quy tắc:** BUG-04: «Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về»; DAT-04: «Đổi schema có migration, tương thích dữ liệu cũ, có đường lui».
**Phụ thuộc:** P0-T1 · **File:** `tools/question/question-answer.util.ts:35-85`, `tools/question/question.parser.ts:125-152`, `tools/question/question.renderer.tsx:69`, `tools/question/question-draft.util.ts:91-96`, `agents/orchestrator/prompt/tools-reference.ts:90`
**Hiện trạng:** Format ghi «N. answer» (số vị trí) nhưng restore suy questionId từ N → id phi số không khớp; confirm Yes/No không convert về boolean; `<q>` malformed bị drop hoàn toàn → UI trống.
**Đích:** Format ghi kèm id thật (`N. [id] answer`) với fallback đọc bản cũ; malformed trả cờ lỗi để renderer hiển thị ErrorBlock; Yes/No → boolean khi restore.
**Các bước:**

1. Grep mọi nơi gọi format/parse (ChatBody:415-438, useChatLLM:1074, TagRouter:137-149, question_continuation.service).
   **Không được:** bỏ fallback đọc bản «N. answer» cũ (dữ liệu đã lưu).
   **Kiểm chứng trước khi sửa:** hội thoại thật đã lưu trong storage — giữ nguyên đọc được.
2. Đổi format ghi id thật; parser hỗ trợ cả 2 dạng.
3. parseQuestionAnswerTag convert "Yes"/"No" → boolean cho câu confirm.
4. question.parser trả cờ lỗi khi mọi `<q>` malformed; question.renderer render ErrorBlock thay vì null.
   **Nghiệm thu:**

- [ ] Thủ công: trả lời câu id phi số + chọn No → reload vẫn tick đúng «No»
- [ ] Thủ công: hội thoại cũ dạng «1. answer» vẫn restore được (fallback)
- [ ] Tự động: `rg "no answer" components/chatbody/UserMessageBox.tsx` — nếu còn, đối chiếu key với bản chuẩn (việc gộp parser là P2-T1, ở đây chỉ cần key khớp question-answer.util)
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T7: Stop/abort/stale của useChatLLM có một chủ sở hữu

**Giá trị:** Stop không «sống lại» conversation đã xoá; abort không để lại tin rỗng; settings đổi có tác dụng ngay lượt sau.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-009, F-010, F-011 · **INV:** INV-02
**Quy tắc:** BUG-08: «Trạng thái cũ: closure, cache, bản sao không cập nhật»; CCY-03: «Có huỷ, timeout; kết quả cũ không đè kết quả mới»; INF-07: «Cơ chế phản ứng khai đủ phụ thuộc, không dùng giá trị cũ».
**Phụ thuộc:** P0-T1 · **File:** `hooks/handlers/useChatComposerActions.ts:215-256`, `hooks/llm/useChatLLM.ts:238-262,934-941,317-338,530-535,980-989,1091`
**Hiện trạng:** stopGeneration xoá conversation nhưng handleStopGeneration ghi lại dưới id cũ (closure + ref không reset); AbortError để lại assistant content:"" vào payload; deps thiếu 5 giá trị.
**Đích:** stopGeneration là owner duy nhất việc dọn state; handleStopGeneration dùng functional setMessages, bỏ set/save khi đã clear; catch AbortError xoá/đánh dấu placeholder; payload lọc isCancelled + content rỗng; bổ sung deps hoặc ref pattern như onTurnCompleteRef.
**Các bước:**

1. Đọc lại 2 hàm + effect sync ref (chỉ cho phép ref←state khi ref rỗng).
   **Không được:** đổi hành vi gửi tin thường; không tách file (việc tách là P2-T3).
   **Kiểm chứng trước khi sửa:** ChatFooter:313,408 — nút Stop duy nhất đi qua handleStopGeneration; conversation.service:181-195 upsert lại key vừa xoá.
2. Dồn dọn state vào stopGeneration; reset currentConversationIdRef khi xoá id.
3. handleStopGeneration: functional setMessages; bỏ nhánh set/save khi đã clear.
4. Catch AbortError: xoá placeholder (hoặc đánh isCancelled) bằng functional setMessages; payload lọc `!m.isCancelled && m.content !== ""`.
5. Bổ sung 5 deps thiếu hoặc chuyển sang ref pattern.
   **Nghiệm thu:**

- [ ] Thủ công: gửi 1 tin rồi Stop ngay → storage không còn conversation rỗng; gửi tiếp → id conversation mới
- [ ] Thủ công: Stop giữa stream → không còn bubble rỗng; lượt gửi sau không kèm assistant content rỗng (xem Raw drawer)
- [ ] Tự động: `rg "systemPromptMode|promptLengthMode|useSkillEnabled|onToolRequest|onConversationTitleChange" hooks/llm/useChatLLM.ts` — 5 giá trị có trong deps hoặc qua ref
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T8: Upload file đính kèm kèm conversationId cho Claude

**Giá trị:** Gửi file đính kèm với provider Claude không còn lỗi 'file not found'.
**Mức/Cỡ:** S2 / S · **Lỗi:** F-012 · **INV:** INV-02
**Quy tắc:** BUG-04: «Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về».
**Phụ thuộc:** P0-T1 · **File:** `hooks/workspace/useFileUpload.ts:31-37,109-111`, `hooks/llm/pipeline/chat_request.service.ts:98,113`, `hooks/llm/useChatLLM.ts:523`
**Hiện trạng:** Tham số thứ 3 của uploadFiles bị khoá `undefined`; caller truyền cứng undefined dù `effectiveChatUuid` có sẵn (useChatLLM:340); doc useFileUpload ghi rõ Claude cần conversationId.
**Đích:** Chữ ký `conversationId?: string`; truyền `effectiveChatUuid` tại nơi gọi.
**Các bước:**

1. Grep mọi caller của uploadFiles/uploadLocalFiles (chỉ 1 đường).
   **Không được:** đổi response format; không đụng provider khác.
   **Kiểm chứng trước khi sửa:** effectiveChatUuid đã có giá trị trước thời điểm upload (useChatLLM:340).
2. Đổi chữ ký + truyền giá trị.
   **Nghiệm thu:**

- [ ] Tự động: `rg "uploadLocalFiles\(" hooks/` — lời gọi truyền conversationId
- [ ] Thủ công: với provider Claude, đính kèm file rồi gửi → không còn lỗi 'file not found' (nghiệm thu backend chờ D-1)
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T9: Chống thao tác kép (skip, tool click, sensitive ask)

**Giá trị:** Không còn answer/tool chạy 2 lần; promise sensitive không rơi tự do.
**Mức/Cỡ:** S2 / S · **Lỗi:** F-014, F-041, F-046 · **INV:** INV-03
**Quy tắc:** CCY-05: «Thao tác lặp lại không gây tác dụng nhân đôi»; CCY-01: «Không race condition trên trạng thái chia sẻ».
**Phụ thuộc:** P0-T1 · **File:** `hooks/tools/useQuestionDraft.ts:243-250`, `tools/question/QuestionBlock.tsx:324-325`, `hooks/tools/useToolActions.ts:159-207`, `stores/sensitive_file.store.ts:60-87`, `tools/shared/run-file-request.ts:61-100`
**Hiện trạng:** skip() cuối không guard + nút Skip không disabled; nhánh single-action của handleToolClick không guard double-click; ask() ghi đè pending không resolve promise cũ; timeout request fail dù user sau đó đồng ý.
**Đích:** hasSubmittedRef + disabled cho Skip; lock theo actionId đang chạy cho nhánh single; ask trùng actionId resolve(false) promise cũ; tách pha chờ user khỏi pha I/O.
**Các bước:**

1. Đọc guard có sẵn của advance()/handleTextSubmit (mẫu để theo).
   **Không được:** đổi hành vi gửi answer bình thường.
   **Kiểm chứng trước khi sửa:** cửa sổ 100ms của sendAnswer (useChatLLM:1061-1088); nhánh array đã có dispatchedActionIds (useToolActions:181).
2. Thêm guard + disabled cho skip() và nút Skip.
3. handleToolClick: thêm lock/dedup cho nhánh single.
4. sensitive_file.store: resolve promise cũ khi bị ghi đè; run-file-request: timeout tách pha chờ user.
   **Nghiệm thu:**

- [ ] Thủ công: double-click Skip/Send ở câu cuối → chỉ 1 chuỗi sendAnswer
- [ ] Thủ công: double-click tool card khi executor đang chạy → executor chạy 1 lần
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T10: Chuẩn hoá promptLengthMode cho 6 role

**Giá trị:** User chọn 'none' không làm sub-agent mất toàn bộ role prompt.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-015 · **INV:** INV-04
**Quy tắc:** CLN-06: «Cùng một quy tắc nghiệp vụ viết ở từ 2 nơi»; SOL-05: «Thêm một biến thể không phải sửa nhiều if/switch rải rác».
**Phụ thuộc:** D-2 (BLOCKED) · **File:** `hooks/llm/pipeline/prompt_builder.service.ts:153-156`, `agents/{orchestrator,planner,reviewer,executor,runner}/index.ts`, `prompts/shared/types.ts:38`
**Hiện trạng:** Thiết đặt toàn cục truyền cho mọi role; 'none' làm orchestrator/planner/reviewer mất toàn bộ role prompt; executor/runner không đọc; inheritSubAgentConfig chết.
**Đích (theo đề xuất D-2):** Xử lý tập trung 1 lần tại prompt_builder — sub-agent luôn 'long'; xoá nhánh per-role.
**Các bước:**

1. Chờ người dùng chốt D-2.
   **Không được:** đổi hành vi khi user chọn 'none' cho orchestrator chính (nếu D-2 chốt 'none' chỉ áp role chính).
   **Kiểm chứng trước khi sửa:** caller duy nhất prompt_builder:153; nguồn giá trị useSettings() (useChatLLM:157,409).
2. Áp inheritSubAgentConfig (hoặc ép 'long') tại prompt_builder; xoá code chết kèm theo.
   **Nghiệm thu:**

- [ ] Tự động: `rg "promptLengthMode" agents/` = 0 (xử lý tập trung)
- [ ] Thủ công: user để 'none' → prompt sub-agent vẫn có đầy đủ role prompt
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T11: Cứng hoá biên MCP

**Giá trị:** Runner không nhận toàn bộ tool qua MCP; bridge không sập/cắm rác khi dữ liệu hỏng.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-016, F-050, F-057 · **INV:** INV-07
**Quy tắc:** SEC-05: «Xác thực và phân quyền kiểm tra tại phía tin cậy, cho từng tài nguyên»; API-01: «Đầu vào được kiểm tra tại biên»; ERR-01: «Không nuốt lỗi; catch rỗng phải ghi lý do».
**Phụ thuộc:** P0-T1 · **File:** `mcp/mcp-tool-sets.ts:26-44`, `agents/runner/index.ts` (RUNNER_TOOLS), `mcp/mcp_bridge.ts:154-158,210-212`, `tools/create-agent/create-agent.executor.ts:52-75`
**Hiện trạng:** ROLE_TOOLS thiếu runner → fallback toàn bộ tool; bridge đẩy params thẳng executor không validate (cast as AgentType); JSON.parse trong listener không try-catch.
**Đích:** Thêm `runner: RUNNER_TOOLS`; create-agent.executor tự validate đầy đủ (biên thật); try-catch parse + post `{call_id, error}` về 'bridge/results'.
**Các bước:**

1. Đọc ROLE_TOOLS, vòng lọc, RUNNER_TOOLS.
   **Không được:** đổi tập tool của các role khác.
   **Kiểm chứng trước khi sửa:** logic validate của create-agent.parser (chuẩn để chép sang executor).
2. Thêm runner vào ROLE_TOOLS (xét cả agent mặc định PRIMARY).
3. Executor create-agent validate agent_id/agent_type như parser.
4. Bridge: try-catch JSON.parse, trả lỗi có call_id.
   **Nghiệm thu:**

- [ ] Tự động: `rg "runner" mcp/mcp-tool-sets.ts` thấy ánh xạ RUNNER_TOOLS
- [ ] Thủ công: tab runner là tab agent duy nhất đang mở → MCP tool list chỉ chứa RUNNER_TOOLS (không có write/replace/delete)
- [ ] Thủ công: gửi JSON hỏng qua bridge → nhận {call_id, error}, bridge không chết
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T12: Parser xử lý tag display và JSON round-trip

**Giá trị:** Không còn action rỗng giả từ tag hiển thị; tham số JSON lồng không vỡ.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-018, F-035
**Quy tắc:** BUG-03: «Điều kiện sai: đảo logic, ưu tiên toán tử, thiếu nhánh, so sánh sai kiểu»; BUG-04: «Nơi gọi và nơi được gọi hiểu khác nhau về kiểu, đơn vị, thứ tự tham số, giá trị trả về».
**Phụ thuộc:** P0-T1 · **File:** `processing/parsers/response/formats/xml-format.parser.ts:75,561-571`, `utils/tool_parser.util.ts:162-174`, `processing/parsers/response/formats/json-format.parser.ts:25-32`, `processing/transformers/deepseek-dsml.transformer.ts:128-143`
**Hiện trạng:** Tag `file` rơi vào nhánh tool → action rỗng giả; JSON params lồng → "[object Object]", không escape XML.
**Đích:** Nhánh riêng cho display tag `file`; parseToolAction trả null khi không parse được; JSON params truyền thẳng object vào ToolAction (hoặc escape + serialize đúng).
**Các bước:**

1. Xác nhận tool.registry không có 'file'; parseToolAction luôn trả object.
   **Không được:** đổi hành vi các tag display đã có nhánh (markdown/code/question/conversation_title).
   **Kiểm chứng trước khi sửa:** đường parse json-format/deepseek → xml parser; mọi consumer của ToolAction.params.
2. Thêm nhánh bỏ qua/hiển thị cho `file` (hoặc cho parseToolAction trả null + caller bỏ action).
3. JSON: truyền object thẳng vào action.params (ưu tiên) hoặc escape XML khi nối.
   **Nghiệm thu:**

- [ ] Tự động: echo `<file path="x">` trong response không còn tạo action type 'file' (kiểm parser test thủ công/bản in debug)
- [ ] Thủ công: JSON tool call params lồng object → renderer hiển thị đúng giá trị, không "[object Object]"
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T13: Gói bug UI nhỏ đã chứng minh (5 lỗi, mỗi lỗi một file)

**Giá trị:** Hết mark sót/v crash tiềm ẩn; UI không stale sau khi đổi dữ liệu.
**Mức/Cỡ:** S2 / M · **Lỗi:** F-020, F-038, F-039, F-049, F-051
**Quy tắc:** INF-06: «Sự kiện, timer, subscription đều được huỷ»; BUG-08: «Trạng thái cũ: closure, cache, bản sao không cập nhật».
**Phụ thuộc:** P0-T1 · **File:** `components/chatbody/SearchBar.tsx:88-155`, `tools/run-command/TerminalBlock.tsx:253-265`, `tools/markdown/MarkdownBlock.tsx:304-323`, `components/chatbody/aimessagebox/AIMessageBox.tsx:488-567`, `components/ChatHeader.tsx:532-541`, `components/chatbody/OtherAgentsActivity.tsx:153-170`, `utils/renderer.util.ts:100-102`
**Hiện trạng:** SearchBar không cleanup mark khi unmount; TerminalBlock expand không resize (deps thiếu); 2 memo comparator so `.size`/thiếu props; ChatHeader memo thiếu orchestratorConversationId; getNextUserMessage trả user đầu khi không tìm thấy.
**Đích:** Mỗi lỗi sửa đúng vị trí đã ghi; comparator so bản chất dữ liệu (identity/version) hoặc bỏ comparator tự viết.
**Các bước:**

1. Đọc từng vị trí; sửa độc lập từng lỗi (mỗi lỗi một đợt nhỏ).
   **Không được:** refactor ngoài 5 lỗi; không đổi hành vi khác.
   **Kiểm chứng trước khi sửa:** 11 tool renderer đang gọi getNextUserMessage (đổi trả undefined khi miss — kiểm tra từng caller xử lý được undefined).
2. SearchBar: cleanup function dỡ mark (tách 91-98 thành hàm).
3. TerminalBlock: isExpanded vào deps resize (hoặc tách hàm resize gọi trong toggleExpand).
4. MarkdownBlock/AIMessageBox: sửa comparator.
5. ChatHeader/OtherAgentsActivity: subscribe + thêm orchestratorConversationId vào deps.
6. renderer.util: guard `idx === -1` → undefined.
   **Nghiệm thu:**

- [ ] Thủ công: search → đóng search → stream tin mới → không còn mark vàng, không crash
- [ ] Thủ công: expand terminal → số rows đổi ngay; đổi conversation có sub-agent → row agent đúng
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T14: Toàn vẹn dữ liệu message

**Giá trị:** Raw debug giữ nội dung gốc; gửi lại không mất snippet/attached; 2 event sát nhau không mất cập nhật.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-048, F-054, F-055 · **INV:** INV-02
**Quy tắc:** BUG-08: «Trạng thái cũ: closure, cache, bản sao không cập nhật»; CCY-01: «Không race condition trên trạng thái chia sẻ».
**Phụ thuộc:** P0-T1 · **File:** `hooks/llm/pipeline/assistant_parse.service.ts:32-41`, `hooks/messages/useMessageActions.ts:63-231`, `hooks/events/useMessageActionEvents.ts:69-101`
**Hiện trạng:** rawContent capture sau khi content bị ghi đè; regenerate/edit/retry chỉ truyền uploadedFiles (mất attachedItems); 3 command cập nhật messages từ closure.
**Đích:** Lưu content gốc trước ghi đè; gửi kèm attachedItems; functional updater.
**Các bước:**

1. Đọc 3 vị trí; xác nhận regex chỉ lấy inner `<user-message>`.
   **Không được:** đổi định dạng rawRequest đã lưu.
   **Kiểm chứng trước khi sửa:** buildPrompt nhúng attachedContext từ đâu; msg.selectedOption/attachedItems còn trong message gốc.
2. assistant_parse: copy content vào biến cục bộ trước khi ghi đè.
3. useMessageActions: truyền `userMsg.attachedItems` (hoặc trích attachedContext từ rawRequest).
4. useMessageActionEvents: `setMessages(prev => ...)`; gom 3 khối trùng thành 1 hàm.
   **Nghiệm thu:**

- [ ] Thủ công: regenerate tin nhắn có snippet đính kèm → prompt mới vẫn chứa snippet
- [ ] Tự động: `rg "setMessages\(messages" hooks/events/useMessageActionEvents.ts` = 0 (đã dùng functional updater)
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T15: Timeout cho tác vụ ngoài (run_command, read-skill)

**Giá trị:** ExecutionState không kẹt RUNNING vĩnh viễn khi host im lặng.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-036, F-077
**Quy tắc:** INT-01: «Mọi lời gọi ngoài có timeout»; CCY-03: «Có huỷ, timeout; kết quả cũ không đè kết quả mới».
**Phụ thuộc:** P0-T1 · **File:** `tools/run-command/run-command.executor.ts:45-72`, `tools/read-skill/read-skill.executor.ts:51`
**Hiện trạng:** Promise chỉ resolve bởi event `commandExecuted`/nút Finish; read-skill fetch không timeout; đường MCP có watchdog (mcp_bridge:112-121) nhưng webview thì không.
**Đích:** Watchdog dài 10-15 phút resolve «output partial»; fetch read-skill bọc Promise.race.
**Các bước:**

1. Đọc watchdog MCP làm mẫu.
   **Không được:** đặt timeout ngắn làm lệnh dài hợp lệ bị cắt (chọn ngưỡng dài).
   **Kiểm chứng trước khi sửa:** definition khai báo timeout 60000 nhưng không qua messageDispatcher — xác nhận executor tự quản.
2. run-command: thêm watchdog dài, resolve kèm ghi chú «output partial».
3. read-skill: Promise.race timeout (hoặc xác nhận marketplace đã có — ghi rõ nếu vậy).
   **Nghiệm thu:**

- [ ] Thủ công: mô phỏng host không trả event → sau watchdog, action thoát RUNNING (không treo vòng agent)
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T16: Log production đúng mức

**Giá trị:** Nội dung file user không đổ ra console; lỗi SSE hỏng JSON được thấy.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-042, F-070 · **INV:** INV-06
**Quy tắc:** SEC-08: «Gửi dữ liệu cho bên thứ ba phải là chủ đích và được liệt kê»; LOG-04: «Xoá log debug tạm».
**Phụ thuộc:** P0-T1 · **File:** `hooks/llm/pipeline/response_content.service.ts:69-71`, `hooks/llm/pipeline/streaming.service.ts:94-151`
**Hiện trạng:** console.warn toàn bộ raw content mỗi lượt deepseek (comment «có thể xóa»); SSE line hỏng JSON bị bỏ không log.
**Đích:** Xoá log raw (hoặc gate debug); log 1 dòng slice(0,100) cho line hỏng.
**Các bước:**

1. Xác nhận 2 vị trí.
   **Không được:** thêm log chứa nội dung response đầy đủ.
   **Kiểm chứng trước khi sửa:** không ai tiêu thụ log này (console-only).
2. Xoá/console.warn rút gọn theo 2 vị trí.
   **Nghiệm thu:**

- [ ] Tự động: `rg "\[DEBUG\]\[DeepseekRaw\]"` = 0
- [ ] Thủ công: gửi lượt deepseek có đọc file → console không hiện raw content
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T17: Prompt nói đúng sự thật (4 lỗi nội dung prompt)

**Giá trị:** Prompt không hiện nguyên mã JS, không tự mâu thuẫn, không dạy LLM sai format.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-059, F-060, F-061, F-062
**Quy tắc:** BUG-03: «Điều kiện sai: đảo logic, ưu tiên toán tử, thiếu nhánh, so sánh sai kiểu»; DES-05: «Một nguồn sự thật cho mỗi dữ liệu và quy tắc».
**Phụ thuộc:** P0-T1 · **File:** `agents/orchestrator/prompt/tool-validation.ts:43`, `agents/planner/index.ts:62-70`, `prompts/shared/mcp.ts:17`, `agents/code/prompt/prompt-modes.ts:95`, `agents/runner/index.ts:7,34`, `prompts/shared/tool-format-reminder.ts:30-42`, `agents/code/prompt/tool-format-reminder.ts:24-31`
**Hiện trạng:** Chuỗi nháy kép giữ `${TOOL_REGISTRY.sendMessage.id}` nguyên văn; MCP section planner đặt sau constraints tự mâu thuẫn; runner tái dùng system-context executor (nhắc rule không tồn tại); ví dụ JSON không nằm trong fence.
**Đích:** 4 vị trí sửa đúng bản chất đã ghi trong từng F.
**Các bước:**

1. Đọc 4 vị trí + các dòng lân cận (chỉ sửa đúng lỗi, giữ cấu trúc).
   **Không được:** viết lại toàn bộ prompt (việc gom trùng là P3-T5).
   **Kiểm chứng trước khi sửa:** in prompt planner/runner build ra để đối chiếu trước/sau.
2. Đổi chuỗi sang template literal (F-059).
3. planner: mcp lên trước constraints HOẶC thêm 'constraints' vào MCP_EXCLUDED_SECTIONS (F-060).
4. runner: system-context riêng/tham số hoá (F-061) — chỉ phần tối giản: bỏ tham chiếu rule không tồn tại.
5. format-reminder: dùng fenceCall cho nhánh JSON (F-062).
   **Nghiệm thu:**

- [ ] Tự động: `rg '\$\{TOOL_REGISTRY' agents/orchestrator/prompt/tool-validation.ts` = 0
- [ ] Thủ công: in prompt planner (MCP bật) → không còn cặp chỉ dẫn mâu thuẫn; prompt runner không nhắc WRITE-BATCH-LIMIT/READ-LINE-BUDGET của executor
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T18: useAccountUsageRefresh fetch đúng account

**Giá trị:** Số liệu usage làm mới đúng account đang dùng.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-045
**Quy tắc:** BUG-02: «Biên và chỉ số: off-by-one, phân trang, khoảng bao gồm hay loại trừ».
**Phụ thuộc:** D-8 (BLOCKED) · **File:** `hooks/account/useAccountUsageRefresh.ts:30-48`
**Hiện trạng:** Fetch `?limit=1&page=1` rồi find theo id → gần như luôn miss.
**Đích:** Theo D-8: endpoint có account_id hoặc filter server-side.
**Các bước:**

1. Chờ D-8 (hành vi /v1/accounts thật).
2. Đổi fetch theo kết quả D-8.
   **Kiểm chứng trước khi sửa:** endpoint stats bên cạnh gọi thế nào (mẫu có account_id).
   **Nghiệm thu:**

- [ ] Thủ công: đổi account → usage của account đó cập nhật đúng
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T19: Revert-then-resend an toàn trong module

**Giá trị:** Không còn timer rác khi unmount; hành vi revert/resend ổn định (phần host ack chờ D-7).
**Mức/Cỡ:** S3 / M · **Lỗi:** F-053
**Quy tắc:** CCY-03: «Có huỷ, timeout; kết quả cũ không đè kết quả mới»; BUG-10: «Luồng phụ: huỷ giữa chừng, thao tác hai lần, mở lại, mất kết nối».
**Phụ thuộc:** P0-T1 · **File:** `hooks/messages/useMessageActions.ts:78-92,115-136,165-178`, `services/conversation.service.ts:218-224`
**Hiện trạng:** Delay 500ms cứng không cleanup khi unmount; host xử lý revert >500ms → tin mới gửi trước khi revert xong; TODO ở :80 đã ghi rõ hướng sửa.
**Đích (phần trong module):** Lưu timer + dọn khi unmount; phần «await host conversationReverted» chờ D-7 — ghi rõ trong code TODO cập nhật.
**Các bước:**

1. Đọc 3 khối revert/regenerate/retry + deleteConversation fire-and-forget.
   **Không được:** đổi API host (ngoài module).
   **Kiểm chứng trước khi sửa:** TODO :80 là nguồn ý định chính thức.
2. Gom timer vào ref; cleanup trong unmount effect.
3. Cập nhật TODO ngữ cảnh (nếu D-7 chưa chốt).
   **Nghiệm thu:**

- [ ] Tự động: `rg "setTimeout" hooks/messages/useMessageActions.ts` — timer được lưu và dọn
- [ ] Thủ công: unmount giữa lúc chờ revert → không còn timer chạy (không có send tự nhiên sau khi đóng)
      **Hoàn tác:** `git checkout -- <file>`.

### P1-T20: Kiểm tra đường sống OPEN_AGENT_PANEL_EVENT

**Giá trị:** create_agent không fail 8s rồi rollback nếu event thực sự không ai nghe.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-056
**Quy tắc:** CCY-03: «Có huỷ, timeout; kết quả cũ không đè kết quả mới».
**Phụ thuộc:** D-4 (BLOCKED) · **File:** `tools/create-agent/create-agent.executor.ts:24-44`
**Hiện trạng:** 1 nơi định nghĩa + 1 dispatch, 0 listener trong module (FOCUS/CLOSE có listener ở ChatHeader:608-609).
**Đích (theo D-4):** Nếu app ngoài có listener → giữ, ghi nhận; nếu không → thay event-callback bằng gọi store/API trực tiếp.
**Các bước:**

1. Chờ D-4 (grep app ngoài).
2. Theo kết quả: giữ nguyên + ghi nhận, hoặc đổi sang gọi trực tiếp.
   **Kiểm chứng trước khi sửa:** luồng rollback khi mở tab fail (executor 92-97).
   **Nghiệm thu:**

- [ ] Thủ công: tạo agent → tab agent mở, không rollback sau 8s
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T1: Một nguồn parse `<question>`

**Giá trị:** Sửa schema question một nơi có tác dụng cả 3 đường (XML, JSON, restore).
**Mức/Cỡ:** S2 / M · **Lỗi:** F-019 · **INV:** INV-05
**Quy tắc:** CLN-06: «Cùng một quy tắc nghiệp vụ viết ở từ 2 nơi»; DES-05: «Một nguồn sự thật cho mỗi dữ liệu và quy tắc».
**Phụ thuộc:** P1-T6 · **File:** `tools/question/question.parser.ts`, `processing/parsers/response/formats/xml-format.parser.ts:351-539`, `processing/parsers/response/formats/json-format.parser.ts:202-237`, `components/chatbody/UserMessageBox.tsx:50-75`
**Hiện trạng:** 4 bản parser đã lệch nhau (XML inline không validate qType, có biến chết qTagCount/processedCount; UserMessageBox dùng key `q${n}` khác `n`; không convert true/false).
**Đích:** question.parser.ts + question-answer.util.ts là nguồn duy nhất; xml/json-format và UserMessageBox gọi lại; giữ hành vi theo bản chuẩn.
**Các bước:**

1. Đối chiếu 4 bản, ghi khác biệt (đã có ở F-019).
   **Không được:** đổi hành vi chuẩn hoá (bản chính question.parser); không trộn với việc tách file xml-parser (P2-T4).
   **Kiểm chứng trước khi sửa:** mọi caller của 4 bản; dữ liệu `<question-answer>` đã lưu (khớp P1-T6).
2. xml-format.parser thay bản copy ~150 dòng bằng lời gọi question.parser.
3. json-format.parser dùng chung logic validate.
4. UserMessageBox dùng question-answer.util (bỏ key `q${n}` riêng).
   **Nghiệm thu:**

- [ ] Tự động: `rg "qTagCount|processedCount" processing/` = 0
- [ ] Thủ công: response có `<question>` qType sai/không hợp lệ ở cả xml và json → QuestionBlock không nhận type rác
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T2: Grouping engine ChatBody thành module thuần

**Giá trị:** Chat dài không giật khi stream; logic gom section test được.
**Mức/Cỡ:** S2 / L · **Lỗi:** F-021
**Quy tắc:** SOL-02: «Không trộn nghiệp vụ, I/O, định dạng hiển thị và điều phối trong một chỗ»; FUN-08: «Logic thuần tách khỏi side effect».
**Phụ thuộc:** P1-T6, P1-T13 · **File:** `components/chatbody/ChatBody.tsx:399-1095,340-348`
**Hiện trạng:** IIFE ~700 dòng chạy mỗi render, mutate Map trong render, parseAgentMessage (regex) mỗi render.
**Đích:** Module thuần `buildSections(messages, toolOutputs)` + useMemo; cache parse theo message id; giữ đúng output (pure refactor).
**Các bước:**

1. Chốt hành vi: chụp output hiện tại cho 1 hội thoại mẫu (số section, thứ tự).
   **Không được:** đổi hành vi gom section — đây là重构 thuần (không trộn hành vi).
   **Kiểm chứng trước khi sửa:** Map `leadingDoneByMessage` dùng ở đâu ngoài IIFE.
2. Tách IIFE thành hàm thuần (không React import).
3. Bọc useMemo; cache parseAgentMessage theo message id.
4. Đối chiếu output với bản chụp.
   **Nghiệm thu:**

- [ ] Tự động: module mới import được không cần React (không side effect)
- [ ] Thủ công: hội thoại mẫu render giống hệt trước; stream chat dài mượt hơn
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T3: Tách god hooks theo trách nhiệm

**Giá trị:** Hook ≤500 dòng, từng bước unit test được; hết ref-miễn-dịch-stale thủ công.
**Mức/Cỡ:** S3 / L · **Lỗi:** F-068
**Quy tắc:** SOL-03: «File quá 300 dòng, hàm quá 40 dòng phải được xem xét»; SOL-04: «God object, manager, helper, common chứa đủ thứ phải tách theo nghiệp vụ».
**Phụ thuộc:** P1-T7, P1-T14, P1-T16 · **File:** `hooks/llm/useChatLLM.ts` (1.146), `hooks/tools/useToolExecution.ts` (582), `hooks/llm/useChatSession.ts` (431)
**Hiện trạng:** Mọi callback phải miễn dịch stale bằng ref thủ công; 2 khối flush gần copy-paste trong useToolExecution.
**Đích:** Flush tool results thành service thuần; mock guard + save-orchestration ra khỏi useChatLLM; từng bước pipeline rõ ràng.
**Các bước:**

1. Bước 0 (PLN-06): xoá trước phần code chết F-027 nằm trong 3 file này (đối chiếu danh sách P3-T4).
   **Không được:** đổi hành vi — chỉ cấu trúc; mỗi đợt tách xong chạy thử tay send/stop/retry.
   **Kiểm chứng trước khi sửa:** các ref (onTurnCompleteRef:122-125...) và ai đọc; MAX_MOCK_REQUESTS.
2. Tách 2 khối flush (useToolExecution:353-436 vs 442-512) thành 1 service tham số hoá (xoá luôn lệch flag).
3. Move mock guard + save orchestration ra pipeline service.
4. Giảm useChatSession: bỏ useWorkspaceData chết (F-069 — nếu P3-T4 chưa làm).
   **Nghiệm thu:**

- [ ] Tự động: `wc -l hooks/llm/useChatLLM.ts hooks/tools/useToolExecution.ts` — mỗi file < 500
- [ ] Thủ công: send → tool → flush → send tiếp; stop giữa stream; retry — hành vi như cũ
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T4: Tách file lớn + sửa vi phạm rules-of-hooks

**Giá trị:** Component ≤800 dòng đọc được; hết nguy cơ «Rendered fewer hooks».
**Mức/Cỡ:** S3 / L · **Lỗi:** F-072, F-052
**Quy tắc:** SOL-03: «File quá 300 dòng, hàm quá 40 dòng phải được xem xét»; INF-03: «Đơn vị giao diện lớn được tách theo trách nhiệm».
**Phụ thuộc:** P1-T6, P1-T13 · **File:** `components/ChatHeader.tsx` (1.235), `components/chatbody/UserMessageBox.tsx` (830), `processing/parsers/response/formats/xml-format.parser.ts` (684), `components/chatbody/aimessagebox/TagRouter.tsx:119-232`, các file 400-700 dòng theo F-072
**Hiện trạng:** ChatHeader trộn 5 trách nhiệm; TagRouter gọi hook sau early-return; UserMessageBox return null trước useEffect.
**Đích:** ChatHeader tách Header/HeaderMenu/SubAgentTabs/HeaderStats + icon module; xml-format tách parser theo file; hook lên trước early-return hoặc tách component con.
**Các bước:**

1. Ưu tiên 2 vi phạm hooks (F-052) trước — nhỏ và độc lập.
   **Không được:** đổi hành vi; không tách những phần P3 sẽ xoá (đối chiếu F-024, F-027).
   **Kiểm chứng trước khi sửa:** props ChatFooter 45 prop drilled — chỉ tách phần đụng, không mở rộng phạm vi.
2. Tách ChatHeader theo 4 cụm; SVG inline ra module icon.
3. Tách xml-format.parser theo parser (đã gộp question ở P2-T1 nên còn markdown/code).
4. UserMessageBox: hook lên trước early-return; tách parser revert-preview (chuẩn bị cho P3-T6).
   **Nghiệm thu:**

- [ ] Tự động: `wc -l components/ChatHeader.tsx` < 500; `wc -l components/chatbody/UserMessageBox.tsx` < 600
- [ ] Thủ công: React StrictMode (dev) không cảnh báo hooks; UI header/menu/tab hoạt động như cũ
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T5: Đưa TOOL_DOCS/buildMcpToolList về shared

**Giá trị:** Hết phụ thuộc chéo tầng shared↔role; đổi doc tool một nơi.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-063
**Quy tắc:** DEP-03: «Tầng chung (shared, utils) không import từ module nghiệp vụ».
**Phụ thuộc:** P1-T17 · **File:** `prompts/shared/mcp.ts:2`, `agents/code/prompt/tools-reference.ts`, `mcp/mcp-tool-sets.ts:19-23`, `hooks/llm/pipeline/prompt_builder.service.ts:1`
**Hiện trạng:** prompts/shared/mcp.ts import buildMcpToolList từ agents/code; mcp-tool-sets + prompt_builder import sâu file prompt role.
**Đích:** TOOL_DOCS/buildMcpToolList sang shared (hoặc tools/); không còn dây import ngược.
**Các bước:**

1. Vẽ dây import hiện tại (4 file).
   **Không được:** tạo phụ thuộc vòng mới (shared → tools → shared).
   **Kiểm chứng trước khi sửa:** ai dùng TOOL_DOCS/buildMcpToolList (grep caller).
2. Chuyển định nghĩa; cập nhật import 4 file.
3. Grep xác nhận không còn import sâu.
   **Nghiệm thu:**

- [ ] Tự động: `rg "from '.*agents/" prompts/` = 0
- [ ] Thủ công: prompt agent code/orchestrator build đúng như trước (đối chiếu bản in)
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T6: Hằng event về constants + bỏ mutate store trong UI

**Giá trị:** UI không kéo module executor vào chunk chính; store không bị mutate trực tiếp từ component.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-067
**Quy tắc:** COH-03: «Hàm, hằng, type không liên quan trách nhiệm của file thì chuyển đi»; DEP-04: «Module không import nội bộ module khác; đi qua API công khai».
**Phụ thuộc:** P1-T20 · **File:** `tools/create-agent/create-agent.executor.ts:24-25`, `tools/delete-agent/delete-agent.executor.ts:22`, `constants/agents.constants.ts`, 5 nơi UI deep-import (ChatHeader:40-41, list-agents.renderer:38, create-agent.renderer:36, OtherAgentsActivity:8), `components/ChatHeader.tsx:628-631`
**Hiện trạng:** 3 hằng event nằm trong file executor; ChatHeader gọi `useWorkflowStore.getState().removeAgent(id)` trực tiếp.
**Đích:** Hằng sang constants/agents.constants.ts; removeAgent qua hook/service.
**Các bước:**

1. Grep 5 nơi deep-import.
   **Không được:** đổi giá trị hằng (host đang nghe theo giá trị này).
   **Kiểm chứng trước khi sửa:** tên hằng phải giữ nguyên giá trị chuỗi.
2. Chuyển hằng; cập nhật import (kể cả executor).
3. ChatHeader đổi sang action có sẵn của store qua hook.
   **Nghiệm thu:**

- [ ] Tự động: `rg "create-agent.executor" components/` = 0
- [ ] Tự động: `rg "getState\(\).removeAgent" components/` = 0
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T7: SystemInfo một nguồn

**Giá trị:** Hết 3 định nghĩa trùng; không crash khi mode 'full'.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-066
**Quy tắc:** TYP-02: «Không định nghĩa trùng; suy ra từ một nguồn».
**Phụ thuộc:** P1-T17 · **File:** `prompts/shared/types.ts:10,31`, `agents/code/prompt/system-context.ts:10`, `agents/executor/prompt/system-context.ts:5`, `agents/code/prompt/prompt-modes.ts:17`
**Hiện trạng:** 3 SystemInfo độc lập; union có 'full' nhưng LENGTH_PLANS không có → TypeError tiềm ẩn.
**Đích:** 1 SystemInfo ở shared (code extend branchTasks); bỏ 'full' khỏi union hoặc thêm plan + guard.
**Các bước:**

1. Đọc 3 bản + mọi chỗ build LENGTH_PLANS.
   **Không được:** đổi chuỗi prompt phát hành.
   **Kiểm chứng trước khi sửa:** chưa có producer nào truyền 'full' — ghi nhận trong báo cáo.
2. Gộp về 1 định nghĩa; xử lý 'full'.
   **Nghiệm thu:**

- [ ] Tự động: `rg "interface SystemInfo|type SystemInfo"` = 1 định nghĩa
- [ ] Tự động: `LENGTH_PLANS` không thể index 'full' mà không guard
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T8: Bổ sung type thiếu, giảm as any

**Giá trị:** Hợp đồng props/type thật thay ép kiểu; refactor sau này an toàn hơn.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-073
**Quy tắc:** TYP-04: «Không ép kiểu hoặc bỏ qua null để tắt trình kiểm tra».
**Phụ thuộc:** các task P1 (không BLOCKED) DONE · **File:** theo F-073 — `types/chat/chat.types.ts` (conversationId), `types/tool/tool_outputs.types.ts` (version/done), `components/chatbody/MessageBox.tsx` (onEditRequest), `services/conversation.service.ts` (window.storage), `hooks/llm/useChatLLM.ts`, `hooks/llm/pipeline/*`, `components/ChatBody.tsx`
**Hiện trạng:** ~44 chỗ `as any`/`: any` ở ranh giới dữ liệu quan trọng, mỗi chỗ vì thiếu type cụ thể.
**Đích:** Thêm type còn thiếu; xoá ép kiểu tương ứng (danh sách vị trí trong F-073).
**Các bước:**

1. Làm theo từng cụm type (ChatSession.conversationId → 6 chỗ cast biến mất; ToolOutput.version/done → 3 chỗ...).
   **Không được:** dùng type rộng hơn (any/unknown) để "giải quyết".
   **Kiểm chứng trước khi sửa:** từng cast che field thật nào (đọc nơi gán).
2. Sau mỗi cụm: grep số `as any` giảm đúng dự kiến.
   **Nghiệm thu:**

- [ ] Tự động: `rg "as any" --count-matches` giảm còn < 10 (từ ~44, phần còn lại ghi lý do)
- [ ] Tự động: `rg "conversationId as any|\(currentChat as any\)"` = 0
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T9: bypassIgnore theo ngữ cảnh

**Giá trị:** Danh sách ignore của host được tôn trọng trên đường auto; hành vi chủ đích rõ ràng.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-047
**Quy tắc:** SEC-07: «Mặc định an toàn; lỗi thì từ chối»; SOL-08: «Implementation không ném "not supported" cho phương thức của hợp đồng».
**Phụ thuộc:** D-3 (BLOCKED) · **File:** `hooks/tools/useToolExecution.ts:267-270`, `types/tool/executor.types.ts:73-76`, 5 executor forward cờ (read-file:32,49, write-to-file:28,47, list-files:54,74, replace-in-file:28,62), `tools/delete-file/delete-file.executor.ts`
**Hiện trạng:** executeSingleAction hardcode bypassIgnore=true; delete-file bỏ cờ (khác hợp đồng).
**Đích (theo D-3):** auto=false, manual=true (hoặc bỏ option); đồng bộ delete-file.
**Các bước:**

1. Chờ D-3 (ngữ nghĩa host).
2. Truyền theo ngữ cảnh; đồng bộ delete-file theo hợp đồng.
   **Kiểm chứng trước khi sửa:** host xử lý ignoreFiles thế nào (xem D-3).
   **Nghiệm thu:**

- [ ] Tự động: `rg "bypassIgnore: true" hooks/tools/useToolExecution.ts` = 0 (hoặc giá trị theo ngữ cảnh)
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T10: run_command ra khỏi READ_ONLY_AGENT_TOOLS

**Giá trị:** Ranh giới read-only phản ánh đúng ngữ nghĩa; giảm mặt tấn công prompt injection.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-058 · **INV:** INV-07
**Quy tắc:** SEC-07: «Mặc định an toàn; lỗi thì từ chối».
**Phụ thuộc:** D-5 (BLOCKED) · **File:** `tools/run-command/run-command.definition.ts:25`, `agents/{planner,reviewer}/prompt/tools-reference.ts`
**Hiện trạng:** run_command có `isReadOnlyAgent: true` → vào PLANNER_TOOLS/REVIEWER_TOOLS dù là shell đầy đủ.
**Đích (theo D-5):** Bỏ khỏi isReadOnlyAgent hoặc đổi tên cờ phản ánh đúng ngữ nghĩa.
**Các bước:**

1. Chờ D-5.
2. Đổi cờ/flag; kiểm tra prompt planner/reviewer mô tả tool khớp.
   **Kiểm chứng trước khi sửa:** ràng buộc INSPECTION ONLY trong prompt constraints planner/reviewer.
   **Nghiệm thu:**

- [ ] Tự động: PLANNER_TOOLS/REVIEWER_TOOLS không chứa run_command (hoặc cờ đổi tên đúng nghĩa)
      **Hoàn tác:** `git checkout -- <file>`.

### P2-T11: Một mặc định tool format

**Giá trị:** Bỏ toolFormat ở bất kỳ đường gọi nào cũng ra cùng một định dạng.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-074 · **INV:** INV-04
**Quy tắc:** CLN-06: «Cùng một quy tắc nghiệp vụ viết ở từ 2 nơi».
**Phụ thuộc:** D-6 (BLOCKED) · **File:** `prompts/shared/tool-format.ts:3`, `hooks/llm/useChatLLM.ts:388`, `hooks/llm/pipeline/prompt_builder.service.ts:157`
**Hiện trạng:** DEFAULT_TOOL_FORMAT='json' vs 2 caller fallback 'xml'.
**Đích (theo D-6):** Một nguồn mặc định; caller không còn `?? 'xml'`.
**Các bước:**

1. Chờ D-6.
2. Xoá fallback trùng; mọi đường qua DEFAULT_TOOL_FORMAT.
   **Nghiệm thu:**

- [ ] Tự động: `rg '\?\? "xml"|\?\? '"'"'xml'"'"'' hooks/ prompts/` = 0
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T1: Xoá export chết + file/tính năng chết

**Giá trị:** Bỏ ~hàng trăm dòng ballast; người đọc không tưởng tính năng đang chạy.
**Mức/Cỡ:** S3 / L · **Lỗi:** F-022, F-023
**Quy tắc:** CLN-01: «Export, hàm, class, type, constant không ai dùng».
**Phụ thuộc:** D-7, P2-T5 (BLOCKED tới khi có D-7) · **File:** danh sách đầy đủ trong F-022 (6 builder reminder, SUB_AGENT_IDS, fenceMarkdown, 5 FORMAT, getAgentCapabilities + 6 CAPABILITIES, inheritSubAgentConfig) và F-023 (agent-scope.context, ContinueTaskButton, useExternalMessages no-op, useMessagePagination, nửa dưới useToolGroupState, ConversationTitleExecutor)
**Hiện trạng:** Đã grep toàn module từng symbol — chỉ định nghĩa + re-export, không lời gọi.
**Đích:** Xoá từng cụm sau khi D-7 xác nhận app ngoài không dùng.
**Các bước:**

1. Grep app ngoài từng symbol (theo D-7) — symbol nào bị dùng thì giữ và ghi nhận.
   **Không được:** xoá khi chưa có kết quả D-7.
   **Kiểm chứng trước khi sửa:** PRO-10 — kiểm tra dùng gián tiếp (đăng ký động, reflection, chuỗi tên, cấu hình).
2. Xoá theo cụm nhỏ, mỗi cụm một đợt (reminder builders → FORMAT constants → files chết).
3. conversation-title: chọn 1 cơ chế tiêu đề (đường useChatLLM:870-874 đang chạy).
   **Nghiệm thu:**

- [ ] Tự động: `rg "buildToolFormatReminder|inheritSubAgentConfig|SUB_AGENT_IDS|fenceMarkdown"` = 0
- [ ] Thủ công: các flow chính (chat, tool, question, agent) vẫn chạy
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T2: Xoá plumbing chết, props chết, type chết, method chết

**Giá trị:** Bỏ API lừa người gọi (prop truyền không tác dụng); bớt nhiễu kiến trúc.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-024, F-025, F-075
**Quy tắc:** CLN-01: «Export, hàm, class, type, constant không ai dùng»; CLN-02: «Biến, tham số, field, import, dependency thừa».
**Phụ thuộc:** P2-T4 · **File:** theo F-024 (conversationToolOverrides, onMalformedTool, handleClearConfirmed, xmlSyntaxReminder, 9 props chết), F-025 (type chết + trùng tên), F-075 (getCompletedTooltip ×4)
**Hiện trạng:** State luôn {}, handler không gọi, props truyền xuống không tác dụng.
**Đích:** Xoá từng mục (state + param + wiring + prop + nơi truyền).
**Các bước:**

1. Với mỗi tên: grep nơi định nghĩa + nơi truyền + nơi đọc (F-024 đã liệt kê).
   **Không được:** xoá prop vẫn được app ngoài truyền (chat-body.types — kiểm tra D-7).
   **Kiểm chứng trước khi sửa:** onContinue/footerPaddingBottom đang được truyền — xoá cả nơi truyền.
2. Xoá theo cụm: plumbing → props → types → methods.
3. Grep lại từng tên sau mỗi cụm.
   **Nghiệm thu:**

- [ ] Tự động: `rg "onMalformedTool|handleClearConfirmed|xmlSyntaxReminder|isPulsing|collapseOnMount"` = 0
- [ ] Tự động: `rg "MAX_UNPARSED_RETRY|MarkdownBlockProps" types/` chỉ còn bản sống
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T3: Xử lý 13 barrel tools

**Giá trị:** Bớt file rác; hết phá code-split bằng re-export tĩnh.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-026
**Quy tắc:** CLN-01; DEP-05: «Barrel/index re-export chỉ khi phục vụ API công khai; không gây vòng».
**Phụ thuộc:** D-7 (BLOCKED) · **File:** 13 `tools/*/index.ts` theo F-026
**Hiện trạng:** Không ai import trong module; delete-file thiếu export; 2 barrel khác chuẩn.
**Đích:** Xoá 13 barrel (hoặc thống nhất 1 quy ước có chủ đích nếu D-7 phát hiện dùng ngoài).
**Các bước:**

1. Chờ D-7.
2. Grep `tools/[a-z-]+/index'` toàn module + app ngoài lần cuối.
3. Xoá theo lô; build/thử tay sau mỗi lô.
   **Nghiệm thu:**

- [ ] Tự động: `rg "from '.*tools/[a-z-]+/index'"` = 0
- [ ] Thủ công: lazy renderer (tool.registry load*) vẫn hoạt động
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T4: Xoá đếm debug, window globals, biến chết

**Giá trị:** Hết re-render/IPC vô ích; code đọc được.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-027, F-069
**Quy tắc:** CLN-02: «Biến, tham số, field, import, dependency thừa»; DES-06: «Không trạng thái toàn cục khả biến khi không cần thiết».
**Phụ thuộc:** P2-T2, P2-T3, P2-T4 · **File:** ~20 vị trí theo F-027 (useChatLLM, useConversationRefs, streaming.service, useToolExecution, useFileStats, useContextUsage, useConversationPersistence, useConversationCache, useDraftManagement, useScrollBehavior, useCollapseSections, useTextareaHandlers, AIMessageBox, ChatFooter, xml-format.parser, ChatBody, TagRouter, replace-in-file.renderer, write-to-file.renderer, read-file.renderer, TerminalBlock, run-command.parser) + `hooks/llm/useChatSession.ts:246`
**Hiện trạng:** Chỉ ghi không đọc; 4 biến `window.__zen*`; IIFE return null chết; useWorkspaceData gọi rồi vứt.
**Đích:** Xoá toàn bộ (lưu ý phần trong 3 god hook đã xoá ở bước 0 của P2-T3 — chỉ xoá phần còn lại).
**Các bước:**

1. Grep từng tên biến theo danh sách F-027; xác nhận "chỉ ghi không đọc" còn đúng.
   **Không được:** thay bằng logger mới nếu không có nhu cầu thật.
   **Kiểm chứng trước khi sửa:** re-verify từng symbol (code có thể đã đổi sau P1/P2).
2. Xoá theo file; mỗi file một đợt.
   **Nghiệm thu:**

- [ ] Tự động: `rg "__zen" components/` = 0
- [ ] Tự động: `rg "useWorkspaceData\(\)" hooks/llm/useChatSession.ts` = 0
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T5: Gom prompt trùng giữa 6 role

**Giá trị:** Đổi 1 quy tắc prompt không phải đụng 3-6 nơi; hết lệch giá trị giữa role.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-028
**Quy tắc:** CLN-06: «Cùng một quy tắc nghiệp vụ viết ở từ 2 nơi».
**Phụ thuộc:** P2-T5, P2-T7 · **File:** theo F-028 (jsonNote ×3, LINE_BUDGET_NOTE ×2, wrapper ×3, system-context executor/runner, logging-override ×3, 2 bảng SAMPLE lệch, tick ×2)
**Hiện trạng:** Các khối văn bản lặp đã có bản lệch giá trị (SAMPLE folder_path vs file_path).
**Đích:** Gom vào prompts/shared; 1 system-context builder nhận tuỳ chọn (readOnly?, writeLimits?, branchTasks?); giữ đúng chuỗi phát hành sau khi gộp.
**Các bước:**

1. Với mỗi khối: chụp chuỗi phát hành hiện tại của 6 role (baseline so sánh).
   **Không được:** đổi nội dung quy tắc (chỉ gom chỗ) — nếu 2 bản đã lệch, chọn bản đúng theo F-028 và ghi rõ lựa chọn.
   **Kiểm chứng trước khi sửa:** SAMPLE nào đúng (folder_path vs file_path) — đối chiếu tool doc thật.
2. Gom từng khối; diff chuỗi phát hành với baseline.
   **Nghiệm thu:**

- [ ] Tự động: `rg "LINE_BUDGET_NOTE" agents/` = 0 (chỉ còn shared)
- [ ] Thủ công: prompt 6 role trước/sau chỉ khác phần role riêng
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T6: Gom giao thức revert-preview + dùng lại thứ đã có

**Giá trị:** 1 service revert-preview cho 4 nơi; hết 6 cặp copy-paste đã lệch.
**Mức/Cỡ:** S3 / L · **Lỗi:** F-029, F-030
**Quy tắc:** CLN-07: «Viết lại thứ đã có trong dự án, thư viện chuẩn, nền tảng, dependency đã cài».
**Phụ thuộc:** P2-T4 · **File:** theo F-029 (RevertConfirmDrawer:386-389, UserMessageBox:271-276,324-328, MessageBar:373-377) và F-030 (6 cặp)
**Hiện trạng:** 4 bản tự cài addMessageListener + postMessage; 6 cặp trùng (regex user-message, DOM entity-decode, receive-render, detectMissingClosingTag, 2 khối flush [đã xử P2-T3], ErrorBlock JSX, 2 drawer, divider 500).
**Đích:** Service `requestRevertPreview(conversationId, messageId): Promise<FileEntry[]>` + trạng thái lỗi tách bạch timeout/empty; các cặp dùng lại util có sẵn.
**Các bước:**

1. Làm service revert-preview trước (4 caller đổi sang).
   **Không được:** đổi postMessage protocol (host đang nghe) — chỉ gom phần webview.
   **Kiểm chứng trước khi sửa:** timeout 4s vs 3s — chọn 1 giá trị, ghi rõ (hành vi nhỏ thay đổi cùng cấu trúc: chấp nhận, ghi trong kết quả).
2. Mỗi cặp trong F-030 gom về 1 nguồn (bỏ cặp flush nếu P2-T3 đã xử).
3. Parser entity-decode dùng html_entities_decoder.util (hết phụ thuộc DOM ở tầng thuần).
   **Nghiệm thu:**

- [ ] Tự động: `rg "getRevertPreview"` gom về 1 file service
- [ ] Tự động: `rg "'-'\.repeat\(500\)"` = 0
- [ ] Thủ công: revert message có thay đổi file → preview đúng, timeout hiển thị «đang chờ» không phải «không có gì»
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T7: toolOutputs lưu dữ liệu cấu trúc thay vì chuỗi parse lại

**Giá trị:** Hiển thị tool không còn vỡ khi nội dung chứa ký tự đặc biệt; hết regex bóc chuỗi.
**Mức/Cỡ:** S3 / M · **Lỗi:** F-031, F-034
**Quy tắc:** DES-05: «Một nguồn sự thật cho mỗi dữ liệu và quy tắc».
**Phụ thuộc:** P1-T4, P1-T12 · **File:** `utils/grep_formatter.util.ts:24-29`, `tools/grep/GrepBlock.tsx:48-100`, `tools/create-agent/create-agent.executor.ts:100-104`, `tools/create-agent/create-agent.renderer.tsx:107-118`, `tools/run-command/run-command.renderer.tsx:127-136`
**Hiện trạng:** Executor format chuỗi cho LLM; UI parse lại chuỗi bằng regex; không escape attribute XML.
**Đích:** toolOutputs thêm field JSON cấu trúc; chuỗi format chỉ là view cho LLM; escape XML nếu còn nối chuỗi.
**Các bước:**

1. Với từng tool: thêm field cấu trúc vào toolOutputs (không bỏ chuỗi — LLM vẫn cần).
   **Không được:** bỏ chuỗi format (hợp đồng với LLM); đổi dữ liệu đã persist (field mới additive).
   **Kiểm chứng trước khi sửa:** consumers toolOutputs hiện tại đọc field nào.
2. Renderer đọc field cấu trúc; bỏ regex.
3. grep_formatter escape attribute khi build chuỗi.
   **Nghiệm thu:**

- [ ] Thủ công: grep search term chứa `"` → mở rộng vẫn thấy kết quả
- [ ] Tự động: `rg "JSON.parse|match\(" tools/grep/GrepBlock.tsx tools/create-agent/create-agent.renderer.tsx` giảm về 0 (phần parse chuỗi)
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T8: CSS inline ra file riêng

**Giá trị:** DOM không phình theo số message; style luôn có mặt.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-032
**Quy tắc:** INF-11: «Màu, khoảng cách, chữ lấy từ token; không lặp khối giao diện»; STR-05: «File khác mục đích thì chia nhóm».
**Phụ thuộc:** P0-T1 · **File:** `tools/shared/tool-row.tsx:219`, `tools/shared/agent-card.tsx:94`, `tools/shared/reveal.tsx:50`, `tools/shared/sensitive-file.box.tsx:39-44`, `tools/list-agents/list-agents.renderer.tsx:55-71,252`, `tools/run-command/TerminalBlock.css:16-355`
**Hiện trạng:** 5 renderer inject `<style>` mỗi instance; TerminalBlock.css chứa style của warning/error/LegacyOptionsQuestion/UserMessageBox.
**Đích:** CSS ra file .css cạnh component; class dùng chung ra file riêng import một lần.
**Các bước:**

1. Với mỗi khối: tách CSS sang file, giữ đúng selector (đối chiếu render trước/sau).
   **Không được:** đổi class name (rủi ro sót nơi dùng).
   **Kiểm chứng trước khi sửa:** `.terminal-name`, `.user-message-container`… được ai dùng (grep từng class).
2. Tách phần dùng chung khỏi TerminalBlock.css.
   **Nghiệm thu:**

- [ ] Tự động: `rg "<style>" tools/` = 0
- [ ] Thủ công: conversation có question/warning/error nhưng chưa từng chạy run_command → style đúng
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T9: Dọn streaming/pipeline — mock, settings, tính năng dở

**Giá trị:** Không ai vô tình bật toàn bộ chat thành giả lập; 1 nguồn sự thật cho settings stream.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-043, F-044, F-071
**Quy tắc:** CLN-04: «Code bị comment, file backup, file nén, bản sao cũ»; CLN-21: «Comment, header khớp code hiện tại».
**Phụ thuộc:** P2-T3 · **File:** `hooks/llm/pipeline/streaming.service.ts:17,71-73,160-178,191-198`, `hooks/llm/useChatLLM.ts:360-371`, `__mock__/mock-response.txt`, `hooks/llm/pipeline/prompt_builder.service.ts:94-106`, `hooks/llm/pipeline/response_finalizer.service.ts:40-45`
**Hiện trạng:** createMockResponse trong luồng production; MAX_MOCK_REQUESTS trong hook chính; service đọc localStorage trực tiếp cho thinking/search; hasMalformedError tính rồi bỏ; log «sending auto-retry» sai hành vi.
**Đích:** Mock ra test util (vào luồng qua env flag/injection); 2 flag vào StreamConfig từ hook đọc settings; hoàn thiện hoặc xoá cụm malformed; log đúng hành vi.
**Các bước:**

1. Đọc luồng mock + 2 cờ + cụm malformed.
   **Không được:** bỏ năng lực mock nếu đội dev đang dùng (hỏi nếu cần — mặc định chuyển sang env flag).
   **Kiểm chứng trước khi sửa:** ai đọc MAX_MOCK_REQUESTS; comment «có thể xóa» là bằng chứng.
2. Tách mock ra util + env flag.
3. 2 cỏ vào StreamConfig; xoá đọc localStorage.
4. hasMalformedError: hoàn thiện (nối response.validator) hoặc xoá; sửa log finalizer.
   **Nghiệm thu:**

- [ ] Tự động: `rg "mock-response|createMockResponse" hooks/llm/pipeline/streaming.service.ts` = 0
- [ ] Tự động: `rg "localStorage" hooks/llm/pipeline/streaming.service.ts` = 0
      **Hoàn tác:** `git checkout -- <file>`.

### P3-T10: thinking.parser quét một lượt

**Giá trị:** Parse thinking không còn O(n × số tool) mỗi chunk.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-064
**Quy tắc:** PER-01: «Độ phức tạp phù hợp quy mô».
**Phụ thuộc:** P0-T1 · **File:** `tools/thinking/thinking.parser.ts:73-104`
**Hiện trạng:** substring + toLowerCase từng ký tự mỗi tag, chạy mỗi chunk stream.
**Đích:** 1 regex alternation `<(read_file|write_to_file|...)` quét bằng indexOf/regex.
**Các bước:**

1. Chốt danh sách tag từ TOOL_REGISTRY (không hardcode danh sách mới — suy từ registry).
   **Không được:** đổi hành vi tách khối thinking (chỉ đổi cách quét).
   **Kiểm chứng trước khi sửa:** viết 1 bản so sánh output cũ/mới trên prompt mẫu trước khi thay.
2. Đổi sang quét 1 lượt; đối chiếu output.
   **Nghiệm thu:**

- [ ] Tự động: đối chiếu output parser cũ/mới trên prompt mẫu (script nhỏ) = giống hệt
- [ ] Thủ công: stream hội thoại dài có thinking + tool → mượt hơn
      **Hoàn tác:** `git checkout -- <file>`.

### P4-T1: Alias ToolName một khái niệm một định nghĩa

**Giá trị:** Hết 2 type cùng tên khác nghĩa; import nhầm không lọt tool UI-only vào prompt.
**Mức/Cỡ:** S3 / S · **Lỗi:** F-065
**Quy tắc:** TYP-02: «Không định nghĩa trùng; suy ra từ một nguồn»; NAM-11: «Một khái niệm một từ; một từ không chỉ hai khái niệm».
**Phụ thuộc:** P2-T8 · **File:** `prompts/shared/tool-names.ts:8`, `tools/tool.registry.ts:46`, `tools/tool-docs.ts:28-29`
**Hiện trạng:** 2 `ToolName` khác tập giá trị (một có receiveMessage — UI-only).
**Đích:** Alias ở prompts đổi tên (PromptToolName) hoặc bỏ alias dùng thẳng DocToolName.
**Các bước:**

1. Grep mọi import ToolName (cả 2 nguồn).
   **Không được:** đổi tên export của tool.registry (nhiều caller).
   **Kiểm chứng trước khi sửa:** sau P3-T2 các type chết đã xoá — danh sách caller sạch hơn.
2. Đổi alias + cập nhật import; grep tên cũ (REP-09).
   **Nghiệm thu:**

- [ ] Tự động: `rg "ToolName" prompts/ tools/ | grep -v PromptToolName | grep -v "DocToolName"` — mỗi định nghĩa một nguồn
      **Hoàn tác:** `git checkout -- <file>`.

### P4-T2: Thống nhất quy ước tên file

**Giá trị:** Một thư mục một quy ước; hậu tố phản ánh đúng vai trò.
**Mức/Cỡ:** S4 / M · **Lỗi:** F-078 (nhóm đặt tên)
**Quy tắc:** NAM-04: «Một quy ước chữ hoa/thường và hậu tố cho mỗi loại file»; NAM-07: «Hậu tố vai trò (service, util, repository, handler) đúng vai trò thật».
**Phụ thuộc:** P3-T2, P3-T3 · **File:** `stores/` (3 file snake_case → kebab), `mcp/` (mcp_bridge.ts, mcp-action-id.ts → kebab), `tools/question/question_continuation.service.ts`, `hooks/tools/tool-result.service.ts`, `hooks/conversation/conversation_restore.service.ts`
**Hiện trạng:** stores/mcp trộn snake_case với kebab-case; hậu tố `.service.ts` gắn cho file hook.
**Đích:** Trong 1 thư mục chỉ 1 quy ước dấu gạch; hậu tố đúng vai trò.
**Các bước:**

1. Đổi tên từng file + cập nhật mọi import (grep đường dẫn cũ — REP-09).
   **Không được:** đổi tên file thuộc contract import từ app ngoài (kiểm tra D-7 trước khi đổi).
   **Kiểm chứng trước khi sửa:** mỗi file rename: grep import cũ toàn module + app ngoài.
2. Sau mỗi đợt rename: type-check/thử tay.
   **Nghiệm thu:**

- [ ] Tự động: `ls stores/ mcp/ tools/question/` — một quy ước dấu gạch
- [ ] Tự động: `rg "sensitive_file|queued_message|provider_connection_type|mcp_bridge"` = 0 (đường dẫn import)
      **Hoàn tác:** `git checkout -- <file>` (hoặc `git mv` ngược).

### P5-T1: Comment/doc khớp code, dọn marker

**Giá trị:** Người đọc hết bị lừa bởi doc sai; hết marker debug mồ côi.
**Mức/Cỡ:** S4 / M · **Lỗi:** F-078 (nhóm comment/doc)
**Quy tắc:** CLN-21: «Comment, header khớp code hiện tại»; CLN-22: «TODO/FIXME có ngữ cảnh»; CLN-23: «Tắt cảnh báo lint/type phải có lý do».
**Phụ thuộc:** P4-T2 · **File:** `services/conversation_cache.service.ts` (LRU→FIFO), `hooks/llm/pipeline/response_content.service.ts:69`, `hooks/llm/pipeline/streaming.service.ts:160`, `tools/error/ErrorBlock.tsx:104,159`, `hooks/messages/useMessageActions.ts:80` + các vị trí S4 còn lại phát hiện khi đụng file
**Hiện trạng:** Docstring ghi LRU nhưng cài FIFO; marker 🐛 DEBUG; comment «có thể xóa»; TODO mồ côi.
**Đích:** Docstring đúng FIFO; marker debug xoá (nếu P3-T9 chưa xoá); @ts-ignore đủ lý do; TODO có ngữ cảnh hoặc xoá.
**Các bước:**

1. Rà từng vị trí trong F-078; sửa/xoá.
   **Không được:** viết comment diễn lại code (CLN-20).
   **Kiểm chứng trước khi sửa:** doc LRU sai — đối chiếu cài đặt FIFO thực tế.
2. Các vị trí S4 còn lại: sửa theo cơ hội khi đụng file (ghi nhận vào kết quả task).
   **Nghiệm thu:**

- [ ] Tự động: `rg "LRU" services/conversation_cache.service.ts` = 0 (hoặc doc đã đúng FIFO)
- [ ] Tự động: `rg "🐛" --glob '*.ts' --glob '*.tsx'` = 0
- [ ] Tự động: `rg "TODO|FIXME"` — mỗi mục còn lại có ngữ cảnh + người theo dõi
      **Hoàn tác:** `git checkout -- <file>`.
