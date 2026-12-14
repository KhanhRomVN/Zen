import React from 'react';
import { useEffect, useState } from 'react';
import { Paperclip, Image, Video, Search, Sparkles, GitCommitHorizontal } from 'lucide-react';
import { vscodeBridge } from '@/shared/platform/vscode-webview-bridge.service';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from '@/shared/components/ui/Dropdown';
import type { AttachedItem } from '@/shared/files/file-uploader.types';
import SkillPickerDrawer from './SkillPickerDrawer';

interface AttachmentOption {
  key: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  desc: string;
  show: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

interface ActionDropdownProps {
  onSelectAttach: () => void;
  onSelectImageGenerator?: () => void;
  onSelectVideoGenerator?: () => void;
  onSelectDeepResearch?: () => void;
  showImageGenerator?: boolean;
  showVideoGenerator?: boolean;
  showDeepResearch?: boolean;
  triggerButton: React.ReactNode;
  currentModel?: any;
  currentModelConfig?: any;
  /** Gọi khi xác nhận chọn skill — truyền toàn bộ tập skill mới (thay thế tập cũ). */
  onSelectSkills?: (items: AttachedItem[]) => void;
  /** Slug các skill đang gắn vào input — dùng để tick sẵn trong drawer. */
  selectedSkillSlugs?: string[];
}

const SKILL_COLOR = '#8b5cf6';

const ActionDropdown: React.FC<ActionDropdownProps> = ({
  onSelectAttach,
  onSelectImageGenerator,
  onSelectVideoGenerator,
  onSelectDeepResearch,
  showImageGenerator = false,
  showVideoGenerator = false,
  showDeepResearch = false,
  triggerButton,
  currentModel,
  currentModelConfig,
  onSelectSkills,
  selectedSkillSlugs,
}) => {
  const [skillDrawerOpen, setSkillDrawerOpen] = useState(false);
  const [isGitRepo, setIsGitRepo] = useState(false);

  useEffect(() => {
    vscodeBridge
      .request('checkGitRepo')
      .then((res: any) => setIsGitRepo(!!res.isGitRepo))
      .catch(() => setIsGitRepo(false));
  }, []);

  // Prefer currentModelConfig (always fresh from API), fallback to currentModel (may be cached)
  const modelCaps = currentModelConfig ?? currentModel;

  const getAttachDesc = () => {
    const types: string[] = ['text files'];
    if (modelCaps?.is_image_upload) types.push('images');
    if (modelCaps?.is_video_upload) types.push('videos');
    if (modelCaps?.is_audio_upload) types.push('audio');
    if (modelCaps?.is_file_upload) types.push('documents');
    return `Attach ${types.join(', ')}`;
  };

  const options: AttachmentOption[] = [
    {
      key: 'attach',
      label: 'Attach',
      icon: <Paperclip size={14} />,
      color: '#3b82f6',
      desc: getAttachDesc(),
      show: true, // Always show
    },
    {
      key: 'image-generator',
      label: 'Image Generator',
      icon: <Image size={14} />,
      color: '#ec4899',
      desc: 'Generate images from text descriptions',
      show: showImageGenerator,
    },
    {
      key: 'video-generator',
      label: 'Video Generator',
      icon: <Video size={14} />,
      color: '#8b5cf6',
      desc: 'Generate videos from text descriptions',
      show: showVideoGenerator,
    },
    {
      key: 'deep-research',
      label: 'Deep Research',
      icon: <Search size={14} />,
      color: '#10b981',
      desc: 'Comprehensive research and analysis',
      show: showDeepResearch,
    },
    {
      key: 'commit-prompt',
      label: 'Commit Message',
      icon: <GitCommitHorizontal size={14} />,
      color: '#f59e0b',
      desc: 'Export a .md prompt with the changed file diffs',
      show: isGitRepo,
    },
  ];

  const visibleOptions = options.filter((opt) => opt.show);

  const handleSelect = (key: string) => {
    switch (key) {
      case 'attach':
        onSelectAttach();
        break;
      case 'image-generator':
        onSelectImageGenerator?.();
        break;
      case 'video-generator':
        onSelectVideoGenerator?.();
        break;
      case 'deep-research':
        onSelectDeepResearch?.();
        break;
      case 'commit-prompt':
        vscodeBridge.send('exportCommitPrompt');
        break;
    }
  };

  const rowStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    transition: 'all 0.15s ease',
  };

  const badgeStyle = (color: string): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
    color,
    flexShrink: 0,
  });

  return (
    <>
      <Dropdown side="top" align="start" sideOffset={4}>
        <DropdownTrigger asChild>{triggerButton}</DropdownTrigger>
        <DropdownContent>
          {visibleOptions.map((option) => {
            return (
              <DropdownItem
                key={option.key}
                onClick={() => handleSelect(option.key)}
                disabled={option.disabled}
                title={option.disabled ? option.disabledReason : undefined}
                noPadding
              >
                <div style={rowStyle}>
                  <span style={badgeStyle(option.color)}>{option.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--primary-text)',
                        marginBottom: '2px',
                      }}
                    >
                      {option.label}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: 'var(--secondary-text)',
                        lineHeight: 1.4,
                      }}
                    >
                      {option.desc}
                    </div>
                  </div>
                </div>
              </DropdownItem>
            );
          })}

          {/* Skills — chỉ hiển thị nếu onSelectSkills được truyền */}
          {onSelectSkills && (
            <DropdownItem onClick={() => setSkillDrawerOpen(true)} noPadding>
              <div style={rowStyle}>
                <span style={badgeStyle(SKILL_COLOR)}>
                  <Sparkles size={14} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--primary-text)',
                      marginBottom: '2px',
                    }}
                  >
                    Skills
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      color: 'var(--secondary-text)',
                      lineHeight: 1.4,
                    }}
                  >
                    Attach installed skills for the agent to use
                  </div>
                </div>
              </div>
            </DropdownItem>
          )}
        </DropdownContent>
      </Dropdown>

      {onSelectSkills && (
        <SkillPickerDrawer
          isOpen={skillDrawerOpen}
          selectedSlugs={selectedSkillSlugs ?? []}
          onClose={() => setSkillDrawerOpen(false)}
          onConfirm={(skills) =>
            onSelectSkills(
              skills.map((s) => ({
                id: `skill-${s.slug}`,
                path: s.name,
                type: 'skill' as const,
                skillSlug: s.slug,
              })),
            )
          }
        />
      )}
    </>
  );
};

export default ActionDropdown;
