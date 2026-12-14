// ===== BASE PARAMS =====
export interface BaseToolParams {
  file_path?: string;
  path?: string;
  folder_path?: string;
}

export interface FindFilesResult {
  fileName: string;
  matches: string[];
}

// ===== RUN COMMAND =====
export interface RunCommandParams {
  command: string;
  terminal_id?: string;
  cwd?: string;
  folder_path?: string;
  folderPath?: string;
}


// ===== CODE =====
export interface CodeBlock {
  content: string;
  language?: string;
}

// ===== MARKDOWN =====
export interface MarkdownBlockProps {
  content: string;
}

// ===== THINKING =====
export interface ThinkingBlock {
  content: string;
}

// ===== QUESTION =====
export interface QuestionBlock {
  options: string[];
  title?: string;
  optional?: boolean;
  questions?: any[]; // Avoid circular dependency with message types
}
