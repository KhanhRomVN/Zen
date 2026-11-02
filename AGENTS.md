# AGENTS.md

## Dev environment tips
- Webview UI nằm ở `src/webview-ui` (React + webpack): build bằng `npm run build`, watch bằng `npm run watch`.
- Kiểm tra type: `cd src/webview-ui && npx tsc --noEmit -p .`.
- CSP của webview (`src/providers/ChatViewProvider.ts`) đã cho phép `https:` / `wss:` trong `connect-src`.

## Presence (số người online)
- Chatroom và `worker/trtc` đã bị xóa; chỉ còn đếm tổng số người online: `src/webview-ui/src/components/OnlineUserBadge/OnlineUserBadge.tsx` (một file chứa badge UI, hook `useOnlineCount` và config).
- Số người online dùng Cloudflare Durable Object riêng ở `worker/presence/` (`worker.js` + `wrangler.toml`, deploy bằng `npx wrangler deploy` trong thư mục đó): client mở WebSocket tới worker kèm `?uid=<id>`, server đếm theo uid duy nhất (nhiều cửa sổ Zen cùng máy chỉ tính 1) và đẩy `{ online: number }`; GET thường trả `{ online }`.
- `uid` lưu qua `extensionService.getStorage()` với key `zen_presence_id`.
- Key-value storage (`GlobalStorageManager`) lưu ở `~/.khanhromvn-zen/storage/` (không còn `globalStorageUri` của VS Code) để Zen chạy ngoài VS Code (website, Electron) vẫn dùng chung data; dữ liệu cũ ở `globalStorageUri/storage` được copy sang khi `initialize()` (không ghi đè).