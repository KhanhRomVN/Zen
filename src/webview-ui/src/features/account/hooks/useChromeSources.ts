import { useEffect, useMemo, useState } from 'react';
import { getChromeProfileDirs } from '../services/chromium-profile.service';
import type { ChromeProfileDir } from '../services/chromium-profile.service';

export interface ChromeSource {
  path: string;
  label: string;
  builtin: boolean;
}

// Cùng key với tab Chrome trong Settings (nơi thêm/xóa source tự thêm).
const STORAGE_KEY = 'zen_chromium_sources';

const baseName = (p: string) =>
  p
    .replace(/[\\/]+$/, '')
    .split(/[\\/]/)
    .pop() || p;

const normalize = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '');

export const loadCustomChromeSources = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((p) => typeof p === 'string' && p) : [];
  } catch {
    return [];
  }
};

export const isInsideChromeSource = (dir: string, sourcePath: string) => {
  const d = normalize(dir);
  const s = normalize(sourcePath);
  return d === s || d.startsWith(`${s}/`);
};

/** Source mặc định của Chrome + các source tự thêm (+ extraPath nếu chưa nằm trong danh sách). */
export const useChromeSources = (extraPath?: string): ChromeSource[] => {
  const [dirs, setDirs] = useState<ChromeProfileDir[]>([]);

  useEffect(() => {
    getChromeProfileDirs()
      .then((d) => {
        setDirs(d);
      })
      .catch((err) => {
        console.error('[DEBUG][useChromeSources] getChromeProfileDirs failed:', err);
        setDirs([]);
      });
  }, []);

  return useMemo(() => {
    const builtin: ChromeSource[] = dirs.map((d) => ({
      path: d.path,
      label: d.label,
      builtin: true,
    }));
    const known = new Set(builtin.map((s) => s.path));
    const custom = loadCustomChromeSources();
    if (extraPath && !known.has(extraPath) && !custom.includes(extraPath)) {
      custom.push(extraPath);
    }
    return [
      ...builtin,
      ...custom
        .filter((p) => !known.has(p))
        .map((p) => ({ path: p, label: baseName(p), builtin: false })),
    ];
  }, [dirs, extraPath]);
};
