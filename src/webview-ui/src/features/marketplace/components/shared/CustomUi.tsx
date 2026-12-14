/**
 * ------------------------------------------------------------------
 * CustomUi — các UI primitive dùng chung cho tab Custom (Skill / MCP).
 * ------------------------------------------------------------------
 */

import React, { useEffect } from 'react';
import { ArrowLeft, PackageOpen } from 'lucide-react';
import { Drawer } from '@/shared/components/ui/Drawer';

const ACCENT = 'var(--zs-accent, #34d399)';
const ACCENT_SOFT =
  'color-mix(in srgb, var(--zs-accent, #34d399) 16%, transparent)';

export const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  height: '34px',
  padding: '0 12px',
  fontSize: '13px',
  color: 'var(--primary-text)',
  backgroundColor: 'var(--input-bg)',
  border: 'none',
  borderRadius: '8px',
  outline: 'none',
};

export const softButton = (active: boolean): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  padding: '6px 12px',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  fontSize: '12px',
  fontWeight: 600,
  backgroundColor: active ? ACCENT_SOFT : 'var(--input-bg)',
  color: active ? ACCENT : 'var(--secondary-text)',
});

export const iconBtn: React.CSSProperties = {
  width: '28px',
  height: '28px',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  backgroundColor: 'var(--input-bg)',
  color: 'var(--secondary-text)',
};

export function Field({
  label,
  optional,
  children,
}: {
  label: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label
        style={{
          fontSize: '12px',
          fontWeight: 500,
          color: 'var(--secondary-text)',
        }}
      >
        {label}
        {optional && <span style={{ opacity: 0.6 }}> (optional)</span>}
      </label>
      {children}
    </div>
  );
}

export function SubView({
  title,
  backLabel,
  onBack,
  children,
}: {
  title: string;
  backLabel: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '10px 16px 0', flexShrink: 0 }}>
        <button
          type='button'
          onClick={onBack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 8px',
            marginLeft: '-8px',
            border: 'none',
            borderRadius: '6px',
            background: 'transparent',
            color: 'var(--secondary-text)',
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          <ArrowLeft size={14} />
          {backLabel}
        </button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 20px 24px' }}>
        <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--primary-text)', marginBottom: '14px' }}>
          {title}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Drawer trượt từ dưới lên (cùng phong cách SkillGroupDrawer). */
export function CustomDrawer({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <Drawer
      portal
      open
      onClose={onClose}
      title={title}
      description={description}
      height='75%'
      zIndex={10000}
    >
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px 24px' }}>
        {children}
      </div>
    </Drawer>
  );
}

/** Empty state căn giữa cả chiều ngang và dọc, chiếm hết phần còn lại. */
export function CustomEmpty({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) {
  return (
    <div
      style={{
        flex: 1,
        minHeight: '200px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        textAlign: 'center',
        color: 'var(--secondary-text)',
        fontSize: '13px',
      }}
    >
      <PackageOpen size={32} style={{ opacity: 0.3 }} />
      <span>{title}</span>
      {hint && <span style={{ fontSize: '11px', opacity: 0.6 }}>{hint}</span>}
    </div>
  );
}