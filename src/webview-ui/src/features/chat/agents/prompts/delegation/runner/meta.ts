export const RUNNER_META = {
  id: 'runner' as const,
  name: 'Runner',
  color: '#F472B6',
  skipSkills: true,
  tools: [
    "read_file",
    "write_to_file",
    "replace_in_file",
    "list_files",
    "find_files",
    "grep",
    "delete_file",
    "run_command",
    "send_message",
  ],
};
