import type { FlatAccount } from "@/features/account/account.exports";
import type { EffortLevel } from "../components/EffortDropdown";

export interface Provider {
  provider_id: string;
  provider_name: string;
  website: string;
  is_enabled: boolean;
  models: any[];
  /** Error message khi getModels() thất bại */
  models_error?: string;
}

export interface Account {
  id: string;
  name?: string;
  email?: string;
  provider_id: string;
  usage?: number;
  reset_usage_at?: string;
  period_requests?: number;
  period_tokens?: number;
  last_used_at?: number | null;
  used_by_windows?: number;
  used_by_projects?: string[];
  auth_method?: string | null;
  user_data_dir?: string | null;
}

export interface ProviderModelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  providers: Provider[];
  isLoadingProviders?: boolean;
  apiUrl: string;
  onRefresh?: () => void;
  /** Scope cache (theo database manager đang active) */
  cacheScope?: string;
  /** Provider/model/account đang dùng — ưu tiên lên đầu và gắn badge */
  currentProviderId?: string;
  currentModelId?: string;
  currentAccountId?: string;
  /** Effort hiện tại user đang chọn trên toolbar — dùng để giữ selection khi pick model */
  currentEffort?: EffortLevel;
  /** Hiện UI chọn effort ngay trong drawer (bước chọn account) */
  showEffortPicker?: boolean;
  onSelect: (model: {
    providerId: string;
    modelId: string;
    accountId?: string;
    email?: string;
    accountProviderId?: string;
    usage?: number | null;
    period_requests?: number | null;
    period_tokens?: number | null;
    profile_folder?: string;
  }) => void;
}

export interface AccountTooltipState {
  account: FlatAccount;
  providerConfig: any;
  x: number;
  y: number;
}