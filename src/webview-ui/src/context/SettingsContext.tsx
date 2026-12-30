import React, { createContext, useContext, useState, useEffect } from "react";
import { extensionService } from "@/shared/platform/extension.service";
import type {
  SystemPromptMode,
  PromptLengthMode,
} from "@/features/chat/agents/agent.registry";

interface SettingsContextType {
  aiLanguage: string;
  setAiLanguage: (lang: string) => void;

  apiUrl: string;
  setApiUrl: (url: string) => void;
  liveWritePreview: boolean;
  setLiveWritePreview: (value: boolean) => void;
  systemPromptMode: SystemPromptMode;
  setSystemPromptMode: (mode: SystemPromptMode) => void;
  promptLengthMode: PromptLengthMode;
  setPromptLengthMode: (mode: PromptLengthMode) => void;
  /** System path tới thư mục chứa các profile Chromium */
  chromiumProfileDir: string;
  setChromiumProfileDir: (path: string) => void;
  /** Relative path từ [profile_email]/ tới folder chứa Default/. Rỗng = cấu trúc mặc định. */
  chromiumProfileSubpath: string;
  setChromiumProfileSubpath: (subpath: string) => void;
  /** Tự động tạo checkpoint trước khi write/replace/delete file */
  checkpointEnabled: boolean;
  setCheckpointEnabled: (value: boolean) => void;
  /** Hiển thị MessageBar (token usage) dưới mỗi response */
  showMetadataBar: boolean;
  setShowMetadataBar: (value: boolean) => void;
  /** Đính kèm danh sách SKILL (tên + mô tả) vào system-prompt */
  useSkillEnabled: boolean;
  setUseSkillEnabled: (value: boolean) => void;

}

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [aiLanguage, setAiLanguageState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("zen_ai_language");
      if (saved) return saved;
    } catch (e) {}
    return "English";
  });

  const [apiUrl, setApiUrlState] = useState("http://localhost:8888");

  React.useEffect(() => {
    const onUrl = (e: Event) =>
      setApiUrlState((url) => (/\/\/(localhost|127\.0\.0\.1)[:\/]/.test(url) ? (e as CustomEvent<string>).detail : url));
    window.addEventListener("aiweb2api-url", onUrl);
    return () => window.removeEventListener("aiweb2api-url", onUrl);
  }, []);
  const [liveWritePreview, setLiveWritePreviewState] = useState<boolean>(true);
  const [systemPromptModeState, setSystemPromptModeState] =
    useState<SystemPromptMode>(() => {
      try {
        const saved = localStorage.getItem("zen_system_prompt_mode");
        if (
          saved === "fast" ||
          saved === "balanced" ||
          saved === "thorough" ||
          saved === "short" ||
          saved === "none"
        ) {
          return saved;
        }
        // Legacy: "autopilot" was removed as a mode; fall back to "balanced".
        if (saved === "autopilot") return "balanced";
      } catch (e) {}
      return "balanced";
    });
  const [promptLengthModeState, setPromptLengthModeState] =
    useState<PromptLengthMode>(() => {
      try {
        const saved = localStorage.getItem("zen_prompt_length_mode");
        if (
          saved === "short" ||
          saved === "medium" ||
          saved === "long" ||
          saved === "none"
        ) {
          return saved;
        }
      } catch (e) {}
      return "medium";
    });
  // Backend (SQLite) là nguồn chân lý duy nhất → không cache ở localStorage.
  const [chromiumProfileDir, setChromiumProfileDirState] =
    useState<string>("");
  const [chromiumProfileSubpath, setChromiumProfileSubpathState] =
    useState<string>("");
  // Timer debounce cho việc PUT chromium_profile_dir lên backend.
  const chromiumSaveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Key lưu per-workspace: dùng workspace path để phân biệt
  const workspaceKey = (base: string = "zen_active_db_manager") => {
    try {
      const wp = (window as any).__zenWorkspaceFolderPath as string | null;
      return wp ? `${base}__${wp}` : `${base}__global`;
    } catch {
      return `${base}__global`;
    }
  };

  // Đọc boolean từ localStorage; dùng fallback khi chưa có giá trị hợp lệ
  const loadBool = (key: string, fallback: boolean): boolean => {
    try {
      const saved = localStorage.getItem(key);
      if (saved === "true") return true;
      if (saved === "false") return false;
    } catch (e) {}
    return fallback;
  };

  const [checkpointEnabled, setCheckpointEnabledState] = useState<boolean>(() =>
    loadBool("zen_checkpoint_enabled", true),
  );
  const [showMetadataBar, setShowMetadataBarState] = useState<boolean>(() =>
    loadBool("zen_show_metadata_bar", true),
  );
  const [useSkillEnabled, setUseSkillEnabledState] = useState<boolean>(() =>
    loadBool(workspaceKey("zen_use_skill_enabled"), true),
  );


  useEffect(() => {
    const storage = extensionService.getStorage();

    storage.get("backend-api-url").then((res: any) => {
      if (res?.value) {
        setApiUrlState(res.value);
      }
    });


  }, []);

  // Đồng bộ cờ checkpoint sang extension host (FeatureSettingsService)
  // vì các Manager/Service đó chạy độc lập, không đọc được localStorage của webview.
  useEffect(() => {
    extensionService.postMessage({
      command: "syncFeatureSettings",
      checkpointEnabled,
    });
  }, [checkpointEnabled]);

  // Khi apiUrl đổi → fetch config từ backend để đồng bộ (backend là nguồn chân lý).
  useEffect(() => {
    if (!apiUrl) return;
    let cancelled = false;
    fetch(`${apiUrl}/v1/config`)
      .then((r) => r.json())
      .then((res) => {
        if (cancelled || !res?.success || !res.data) return;
        const { chromium_profile_dir, chromium_profile_subpath } = res.data;
        // Luôn áp giá trị từ backend; null nghĩa là chưa cấu hình → input rỗng.
        setChromiumProfileDirState(chromium_profile_dir ?? "");
        setChromiumProfileSubpathState(chromium_profile_subpath ?? "");
        // Dọn key cache cũ còn sót từ phiên bản trước.
        try {
          localStorage.removeItem("zen_chromium_profile_dir");
        } catch (e) {}
      })
      .catch(() => {
        /* backend chưa sẵn sàng — giữ giá trị hiện tại trong state */
      });
    return () => {
      cancelled = true;
    };
  }, [apiUrl]);

  const setAiLanguage = (lang: string) => {
    setAiLanguageState(lang);
    try {
      localStorage.setItem("zen_ai_language", lang);
    } catch (e) {}
    const storage = extensionService.getStorage();
    storage.set("zen_ai_language", lang);
  };


  const setApiUrl = (url: string) => {
    setApiUrlState(url);
    const storage = extensionService.getStorage();
    storage.set("backend-api-url", url);
  };

  const setLiveWritePreview = (value: boolean) => {
    setLiveWritePreviewState(value);
    try {
      localStorage.setItem("zen-live-write-preview", String(value));
    } catch (e) {}
  };

  const setSystemPromptMode = (mode: SystemPromptMode) => {
    setSystemPromptModeState(mode);
    try {
      localStorage.setItem("zen_system_prompt_mode", mode);
    } catch (e) {}
    const storage = extensionService.getStorage();
    storage.set("zen_system_prompt_mode", mode);
  };

  const setPromptLengthMode = (mode: PromptLengthMode) => {
    setPromptLengthModeState(mode);
    try {
      localStorage.setItem("zen_prompt_length_mode", mode);
    } catch (e) {}
    const storage = extensionService.getStorage();
    storage.set("zen_prompt_length_mode", mode);
  };

  const setChromiumProfileDir = (path: string) => {
    setChromiumProfileDirState(path);
    if (chromiumSaveTimer.current) clearTimeout(chromiumSaveTimer.current);
    if (!apiUrl) return;
    // Debounce 500ms: chỉ gửi giá trị cuối cùng thay vì PUT mỗi lần gõ phím.
    chromiumSaveTimer.current = setTimeout(() => {
      fetch(`${apiUrl}/v1/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chromium_profile_dir: path }),
      })
        .then((r) => {
          if (!r.ok) {
            console.warn(
              "[Settings] save chromium_profile_dir rejected",
              r.status,
            );
          }
        })
        .catch((e) =>
          console.warn("[Settings] save chromium_profile_dir failed", e),
        );
    }, 500);
  };

  const setChromiumProfileSubpath = (subpath: string) => {
    setChromiumProfileSubpathState(subpath);
    if (!apiUrl) return;
    fetch(`${apiUrl}/v1/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chromium_profile_subpath: subpath }),
    })
      .then((r) => {
        if (!r.ok) {
          console.warn(
            "[Settings] save chromium_profile_subpath rejected",
            r.status,
          );
        }
      })
      .catch((e) =>
        console.warn("[Settings] save chromium_profile_subpath failed", e),
      );
  };

  // Lưu boolean vào localStorage + extension storage (cùng pattern với setSystemPromptMode)
  const persistBool = (key: string, value: boolean) => {
    try {
      localStorage.setItem(key, String(value));
    } catch (e) {}
    const storage = extensionService.getStorage();
    storage.set(key, String(value));
  };

  const setCheckpointEnabled = (value: boolean) => {
    setCheckpointEnabledState(value);
    persistBool("zen_checkpoint_enabled", value);
  };

  const setShowMetadataBar = (value: boolean) => {
    setShowMetadataBarState(value);
    persistBool("zen_show_metadata_bar", value);
  };

  const setUseSkillEnabled = (value: boolean) => {
    setUseSkillEnabledState(value);
    persistBool(workspaceKey("zen_use_skill_enabled"), value);
  };




  return (
    <SettingsContext.Provider
      value={{
        aiLanguage,
        setAiLanguage,

        apiUrl,
        setApiUrl,
        liveWritePreview,
        setLiveWritePreview,
        systemPromptMode: systemPromptModeState,
        setSystemPromptMode,
        promptLengthMode: promptLengthModeState,
        setPromptLengthMode,
        chromiumProfileDir,
        setChromiumProfileDir,
        chromiumProfileSubpath,
        setChromiumProfileSubpath,
        checkpointEnabled,
        setCheckpointEnabled,
        showMetadataBar,
        setShowMetadataBar,
        useSkillEnabled,
        setUseSkillEnabled,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};
