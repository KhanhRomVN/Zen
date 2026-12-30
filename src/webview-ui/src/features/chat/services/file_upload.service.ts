/**
 * ------------------------------------------------------------------
 * File Upload Service
 * ------------------------------------------------------------------
 * Upload file cục bộ lên backend và trả về danh sách file tham chiếu
 * để đưa vào request chat.
 *
 * Main functions:
 * - createFileUploader() : Tạo hàm upload gắn với apiUrl
 * ------------------------------------------------------------------
 */

interface UploadedFileRef {
  file_id: string;
  conversation_id?: string;
  url: string;
  type?: string;
  name?: string;
  file_type?: string;
}

const NON_UPLOAD_ID_PREFIXES = ["attached-", "skill-", "terminal-", "snippet-", "external-"];

const toBlob = (file: any): Blob => {
  if (!file.content.startsWith("data:")) {
    return new Blob([file.content], { type: file.type || "text/plain" });
  }
  const arr = file.content.split(",");
  const mime = arr[0].match(/:(.*?);/)?.[1] || file.type || "application/octet-stream";
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
};

// conversationId bắt buộc với Claude: file phải gắn đúng conversation dùng khi gửi message
export const createFileUploader =
  (apiUrl: string) =>
  async (
    files: any[],
    accountId: string,
    conversationId?: string,
  ): Promise<UploadedFileRef[]> => {
    const refs: UploadedFileRef[] = [];

    let activeConversationId = conversationId;

    const localFiles = files.filter(
      (f: any) => !NON_UPLOAD_ID_PREFIXES.some((prefix) => f.id?.startsWith(prefix)),
    );

    for (const file of localFiles) {
      if (file.file_id) {
        refs.push({
          file_id: file.file_id,
          conversation_id: file.conversation_id,
          url: file.url || "",
          type: file.type?.startsWith("image/") ? "image" : "file",
          name: file.name,
          file_type: file.type,
        });
        continue;
      }

      try {
        const formData = new FormData();
        formData.append("file", toBlob(file), file.name);
        if (activeConversationId) {
          formData.append("conversationId", activeConversationId);
        }

        const uploadRes = await fetch(`${apiUrl}/v1/uploads/accounts/${accountId}/uploads`, {
          method: "POST",
          body: formData,
        });

        if (!uploadRes.ok) {
          const errorText = await uploadRes.text();
          throw new Error(`Upload API returned status ${uploadRes.status}: ${errorText}`);
        }

        const uploadData = await uploadRes.json();
        if (!uploadData.success || !uploadData.data?.file_id) {
          throw new Error(uploadData.error || "Upload response missing file_id");
        }

        // provider gắn file theo conversation sẽ trả id, các file sau phải dùng chung id đó
        activeConversationId ||= uploadData.data.conversation_id;

        refs.push({
          file_id: uploadData.data.file_id,
          conversation_id: uploadData.data.conversation_id,
          url: uploadData.data.url || "",
          type: file.type?.startsWith("image/") ? "image" : "file",
          name: uploadData.data.filename || file.name,
          file_type: file.type,
        });
      } catch (err) {
        console.error(`[Zen Upload] Upload exception | name=${file.name}`, err);
        throw new Error(
          `Failed to upload ${file.name}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return refs;
  };