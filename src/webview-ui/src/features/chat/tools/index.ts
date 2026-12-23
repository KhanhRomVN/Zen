/**
 * ------------------------------------------------------------------
 * Tools Index
 * ------------------------------------------------------------------
 * Điểm vào của thư mục tools: tra definition, parser, renderer và executor của từng tool.
 *
 * Main features:
 * - getToolDefinition() : Tra definition theo tên tool
 * - getToolParser()     : Lấy parser của tool
 * - getToolRenderer()   : Lấy renderer lazy-load của tool
 * - getToolExecutor()   : Tạo executor của tool
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { createElement, lazy, Suspense, type ComponentType } from "react";
import type { ToolExecutor } from "../types/tool/executor.types";
import {
  getToolDef,
  type ExecutorDeps,
  type ToolDefinition,
} from "./tool.registry";

export * from "./tool.registry";
export * from "./tool-logic";

export const getToolDefinition = (name: string): ToolDefinition | undefined =>
  getToolDef(name);

export const getToolParser = (name: string) => getToolDefinition(name)?.parse;

export const loadToolRenderer = async (name: string) =>
  (await getToolDefinition(name)?.loadRenderer?.()) ?? null;

const lazyToolRenderer = (toolName: string): ComponentType<any> => {
  const Lazy = lazy(async () => {
    try {
      const Component = await loadToolRenderer(toolName);
      if (!Component) throw new Error(`No renderer for tool "${toolName}"`);
      return { default: Component };
    } catch (err) {
      console.error("[DEBUG][lazyToolRenderer] failed:", toolName, err);
      throw err;
    }
  });
  const Renderer = (props: any) =>
    createElement(Suspense, { fallback: null }, createElement(Lazy, props));
  Renderer.displayName = `Lazy(${toolName})`;
  return Renderer;
};

const rendererCache = new Map<string, ComponentType<any>>();

export const getToolRenderer = (toolName: string): ComponentType<any> => {
  let Renderer = rendererCache.get(toolName);
  if (!Renderer) {
    Renderer = lazyToolRenderer(toolName);
    rendererCache.set(toolName, Renderer);
  }
  return Renderer;
};

export const getToolExecutor = async (
  name: string,
  deps: ExecutorDeps = {},
): Promise<ToolExecutor | null> => {
  const def = getToolDefinition(name);
  if (!def?.loadExecutor) {
    console.warn(`[Zen][tool] No executor found for action type: "${name}"`);
    return null;
  }
  return def.loadExecutor(deps);
};