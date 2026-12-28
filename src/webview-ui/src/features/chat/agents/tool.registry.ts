import { readFileTool } from "./tools/read-file/read-file.definition";
import { writeToFileTool } from "./tools/write-to-file/write-to-file.definition";
import { replaceInFileTool } from "./tools/replace-in-file/replace-in-file.definition";
import { listFilesTool } from "./tools/list-files/list-files.definition";
import { findFilesTool } from "./tools/find-files/find-files.definition";
import { grepTool } from "./tools/grep/grep.definition";
import { deleteFileTool } from "./tools/delete-file/delete-file.definition";
import { runCommandTool } from "./tools/run-command/run-command.definition";
import { readSkillTool } from "./tools/read-skill/read-skill.definition";

export const CODE_TOOL_REGISTRY = {
  readFile: readFileTool,
  writeToFile: writeToFileTool,
  replaceInFile: replaceInFileTool,
  listFiles: listFilesTool,
  findFiles: findFilesTool,
  grep: grepTool,
  deleteFile: deleteFileTool,
  runCommand: runCommandTool,
  readSkill: readSkillTool,
};
