/**
 * ------------------------------------------------------------------
 * Custom Skill
 * ------------------------------------------------------------------
 * Danh sách skill tùy chỉnh + searchbar, dropdown Create / Import.
 * Create: tạo skill mới (xuất được ra file SKILL.md).
 * Import: chọn folder chứa SKILL.md để load.
 * ------------------------------------------------------------------
 */

import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { listItem } from '@/shared/motion/motion.presets';
import {
  Download,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  installSkill,
  uninstallSkill,
  type InstalledSkill,
} from '../services/skill_install.service';
import {
  CustomDrawer,
  CustomEmpty,
  Field,
  iconBtn,
  inputStyle,
  softButton,
} from './shared/CustomUi';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from '@/shared/components/ui/Dropdown';

export const CUSTOM_SKILL_PREFIX = 'custom-';

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function buildSkillMd(name: string, description: string, body: string): string {
  const desc = description.replace(/\s*\n\s*/g, ' ').trim();
  return `---\nname: ${name.trim()}\ndescription: ${desc}\n---\n\n${body.trim()}\n`;
}

function parseFrontmatter(md: string): { name?: string; description?: string } {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const pick = (key: string) =>
    m[1].match(new RegExp(`^${key}:\\s*(.+)$`, 'mi'))?.[1]?.trim().replace(/^["']|["']$/g, '');
  return { name: pick('name'), description: pick('description') };
}

function exportSkill(s: InstalledSkill) {
  const content =
    'content' in s && s.content
      ? s.content
      : buildSkillMd(s.name, s.description ?? '', '');
  const blob = new Blob([content], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slugify(s.name) || 'skill'}.SKILL.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function CreateSkillForm({ onDone }: { onDone: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = name.trim() !== '' && body.trim() !== '';

  const handleCreate = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      // ASSUMED: content lưu nguyên SKILL.md (gồm frontmatter) để export/import round-trip
      await installSkill({
        slug: `${CUSTOM_SKILL_PREFIX}${slugify(name) || 'skill'}-${Date.now().toString(36)}`,
        name: name.trim(),
        author: 'custom',
        description: description.trim(),
        content: buildSkillMd(name, description, body),
      });
      await onDone();
    } catch (err: any) {
      setError(err.message || 'Create failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <Field label='Name'>
        <input style={inputStyle} value={name} placeholder='my-skill' onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label='Description'>
        <input style={inputStyle} value={description} placeholder='When should this skill be used?' onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <Field label='Instructions'>
        <textarea
          value={body}
          placeholder='Write the skill instructions in Markdown...'
          onChange={(e) => setBody(e.target.value)}
          style={{
            ...inputStyle,
            height: '200px',
            padding: '10px 12px',
            resize: 'vertical',
            lineHeight: 1.5,
            fontFamily: 'var(--vscode-editor-font-family, monospace)',
          }}
        />
      </Field>
      {error && <div style={{ fontSize: '12px', color: 'var(--error-color)' }}>{error}</div>}
      <div>
        <button
          type='button'
          disabled={!valid || busy}
          onClick={handleCreate}
          style={{
            ...softButton(true),
            opacity: !valid || busy ? 0.45 : 1,
            cursor: !valid || busy ? 'not-allowed' : 'pointer',
          }}
        >
          <Plus size={13} />
          Create
        </button>
      </div>
    </div>
  );
}

function ImportSkillForm({ onDone }: { onDone: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const folderRef = useRef<HTMLInputElement>(null);

  const handleFolder = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      const skillFile = files
        .filter((f) => f.name === 'SKILL.md')
        .sort(
          (a, b) =>
            a.webkitRelativePath.split('/').length -
            b.webkitRelativePath.split('/').length,
        )[0];
      if (!skillFile) throw new Error('No SKILL.md found in the selected folder');
      const content = await skillFile.text();
      const folderName = skillFile.webkitRelativePath.split('/').slice(-2, -1)[0] || 'skill';
      const meta = parseFrontmatter(content);
      const name = meta.name || folderName;
      // ASSUMED: chỉ SKILL.md được import (installSkill chỉ nhận content)
      await installSkill({
        slug: `${CUSTOM_SKILL_PREFIX}${slugify(name) || 'skill'}-${Date.now().toString(36)}`,
        name,
        author: 'custom',
        description: meta.description ?? '',
        content,
      });
      await onDone();
    } catch (err: any) {
      setError(err.message || 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <span style={{ fontSize: '12px', color: 'var(--secondary-text)' }}>
        Select a skill folder that contains a SKILL.md file.
      </span>
      <div>
        <button type='button' disabled={busy} style={softButton(true)} onClick={() => folderRef.current?.click()}>
          <FolderOpen size={13} />
          Choose folder
        </button>
        <input
          ref={folderRef}
          type='file'
          hidden
          onChange={handleFolder}
          {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        />
      </div>
      {error && <div style={{ fontSize: '12px', color: 'var(--error-color)' }}>{error}</div>}
    </div>
  );
}

export function CustomSkill({
  items,
  onChanged,
}: {
  items: InstalledSkill[];
  onChanged: () => Promise<void>;
}) {
  const [view, setView] = useState<'list' | 'create' | 'import'>('list');

  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visible = items.filter(
    (s) =>
      !q ||
      s.name.toLowerCase().includes(q) ||
      (s.description ?? '').toLowerCase().includes(q),
  );

  const done = async () => {
    await onChanged();
    setView('list');
  };

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px 16px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', position: 'relative' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            type='text'
            placeholder='Search custom skills...'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ ...inputStyle, padding: '8px 12px 8px 32px' }}
          />
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--secondary-text)',
              pointerEvents: 'none',
            }}
          />
        </div>
        <Dropdown align='end' side='bottom' minWidth='200px'>
          <DropdownTrigger asChild>
            <button
              type='button'
              title='Add custom skill'
              style={{ ...softButton(false), width: '34px', height: '34px', padding: 0, flexShrink: 0 }}
            >
              <Plus size={16} />
            </button>
          </DropdownTrigger>
          <DropdownContent>
            <DropdownItem icon={<Plus size={13} />} onClick={() => setView('create')}>
              Create skill
            </DropdownItem>
            <DropdownItem icon={<Upload size={13} />} onClick={() => setView('import')}>
              Import skill folder
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>

      {view === 'create' && (
        <CustomDrawer title='Create skill' description='Write a new custom skill' onClose={() => setView('list')}>
          <CreateSkillForm onDone={done} />
        </CustomDrawer>
      )}
      {view === 'import' && (
        <CustomDrawer title='Import skill folder' description='Import a skill from a local folder' onClose={() => setView('list')}>
          <ImportSkillForm onDone={done} />
        </CustomDrawer>
      )}

      {visible.length === 0 && (
        <CustomEmpty
          title={items.length === 0 ? 'No custom skills yet' : 'No results'}
          hint={items.length === 0 ? 'Create a skill or import a skill folder.' : undefined}
        />
      )}
      {visible.map((s, i) => (
        <motion.div
          key={s.slug ?? s.name}
          {...listItem(i)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: 'var(--tertiary-bg)',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: 'var(--input-bg)',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              color: 'var(--secondary-text)',
            }}
          >
            {(s.name[0] ?? '?').toUpperCase()}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--primary-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {s.name}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--secondary-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {s.description}
            </div>
          </div>
          <button type='button' style={iconBtn} title='Export' onClick={() => exportSkill(s)}>
            <Download size={14} />
          </button>
          <button
            type='button'
            style={iconBtn}
            title='Delete'
            onClick={async () => {
              if (!s.slug) return;
              await uninstallSkill(s.slug);
              await onChanged();
            }}
          >
            <Trash2 size={14} />
          </button>
        </motion.div>
      ))}
    </div>
  );
}