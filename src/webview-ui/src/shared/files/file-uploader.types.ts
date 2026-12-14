export interface AttachedItem {
  id: string;
  path: string;
  type: 'file' | 'external' | 'text-snippet' | 'skill';
  content?: string;
  lineCount?: number;
  skillSlug?: string;
}

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  content: string;
  file_id?: string;
  url?: string;
  isUploading?: boolean;
  error?: string;
}

export interface ExternalFile {
  id: string;
  name: string;
  path: string;
  content: string;
  size: number;
}
