import { createContext, useContext } from 'react';
import { Block } from './model';

export interface EditorActions {
  beginEdit: () => void;
  liveUpdateBlock: (id: string, updater: (b: Block) => Block) => void;
  endEdit: () => void;
  inlineCommand: (cmd: string, value?: string) => void;
}

export const EditorActionsContext = createContext<EditorActions | null>(null);

export function useEditorActions(): EditorActions {
  const ctx = useContext(EditorActionsContext);
  if (!ctx) throw new Error('useEditorActions must be used inside provider');
  return ctx;
}

export function applyInlineCommand(cmd: string, value?: string): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el || !el.isContentEditable || !el.closest('.paper-sheet')) return false;
  el.focus();
  document.execCommand(cmd, false, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}
