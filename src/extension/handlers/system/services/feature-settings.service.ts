/**
 * ------------------------------------------------------------------
 * Feature Settings Service
 * ------------------------------------------------------------------
 * Giữ trạng thái các cờ tính năng (checkpoint...) được
 * webview đồng bộ sang qua message "syncFeatureSettings". Vì
 * CheckpointManager là singleton độc lập
 * không có quyền truy cập storage của webview, service này đóng vai
 * trò nguồn chân lý dùng chung trong phiên làm việc hiện tại của
 * extension host. Mặc định bật (true) cho tới khi webview gửi giá
 * trị thật.
 *
 * Main functions:
 * - getInstance() : Lấy singleton instance
 * - sync()        : Cập nhật các cờ từ message webview gửi lên
 * ------------------------------------------------------------------
 */

export class FeatureSettingsService {
  private static instance: FeatureSettingsService;

  private _checkpointEnabled = true;

  public static getInstance(): FeatureSettingsService {
    if (!FeatureSettingsService.instance) {
      FeatureSettingsService.instance = new FeatureSettingsService();
    }
    return FeatureSettingsService.instance;
  }

  public get checkpointEnabled(): boolean {
    return this._checkpointEnabled;
  }

  /** Cập nhật cờ từ message "syncFeatureSettings" do webview gửi. */
  public sync(settings: { checkpointEnabled?: boolean }) {
    if (typeof settings.checkpointEnabled === "boolean") {
      this._checkpointEnabled = settings.checkpointEnabled;
    }
  }
}