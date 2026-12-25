import React, { createContext, useContext, useEffect, useReducer } from 'react';
import {
  Block, EditorMode, FieldValues, PaperConfig, TemplateDoc,
  createDefaultTemplate, insertBlock, moveBlock, removeBlock, updateBlock,
} from './model';

const DOC_KEY = 'emr_designer_doc_v1';
const VALUES_KEY = 'emr_designer_values_v1';

export interface AppState {
  doc: TemplateDoc;
  values: FieldValues;
  mode: EditorMode;
  selectedId: string | null;
  zoom: number; // percent
  past: TemplateDoc[];
  future: TemplateDoc[];
}

type Action =
  | { type: 'CHECKPOINT' }
  | { type: 'COMMIT_SNAPSHOT'; snapshot: TemplateDoc }
  | { type: 'PATCH_PAPER'; patch: Partial<PaperConfig>; margins?: Partial<PaperConfig['margins']> }
  | { type: 'PATCH_BLOCK'; id: string; updater: (b: Block) => Block }
  | { type: 'PATCH_BLOCK_SILENT'; id: string; updater: (b: Block) => Block }
  | { type: 'INSERT'; targetId: string | null; position: 'before' | 'after'; block: Block; parentId?: string | null }
  | { type: 'REMOVE'; id: string }
  | { type: 'MOVE'; dragId: string; targetId: string; position: 'before' | 'after'; parentId?: string | null }
  | { type: 'SET_BLOCKS'; blocks: TemplateDoc['blocks'] }
  | { type: 'SET_NAME'; name: string }
  | { type: 'LOAD_DOC'; doc: TemplateDoc }
  | { type: 'SELECT'; id: string | null }
  | { type: 'SET_MODE'; mode: EditorMode }
  | { type: 'SET_ZOOM'; zoom: number }
  | { type: 'SET_VALUE'; key: string; value: string | string[] }
  | { type: 'RESET_VALUES' }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function loadDoc(): TemplateDoc {
  try {
    const raw = localStorage.getItem(DOC_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TemplateDoc;
      if (parsed.schemaVersion === 1 && Array.isArray(parsed.blocks) && parsed.paper) return parsed;
    }
  } catch { /* fall through */ }
  return createDefaultTemplate();
}

function loadValues(): FieldValues {
  try {
    const raw = localStorage.getItem(VALUES_KEY);
    if (raw) return JSON.parse(raw) as FieldValues;
  } catch { /* fall through */ }
  return {};
}

const initialState: AppState = {
  doc: loadDoc(),
  values: loadValues(),
  mode: 'design',
  selectedId: null,
  zoom: 85,
  past: [],
  future: [],
};

function commit(state: AppState, doc: TemplateDoc): AppState {
  return { ...state, doc, past: [...state.past.slice(-49), state.doc], future: [] };
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'CHECKPOINT':
      return { ...state, past: [...state.past.slice(-49), state.doc], future: [] };
    case 'COMMIT_SNAPSHOT':
      if (action.snapshot === state.doc) return state;
      return { ...state, past: [...state.past.slice(-49), action.snapshot], future: [] };
    case 'PATCH_PAPER': {
      const paper: PaperConfig = {
        ...state.doc.paper,
        ...action.patch,
        margins: { ...state.doc.paper.margins, ...(action.margins ?? {}) },
      };
      return commit(state, { ...state.doc, paper });
    }
    case 'PATCH_BLOCK':
      return commit(state, {
        ...state.doc,
        blocks: updateBlock(state.doc.blocks, action.id, action.updater),
      });
    case 'PATCH_BLOCK_SILENT':
      return {
        ...state,
        doc: {
          ...state.doc,
          blocks: updateBlock(state.doc.blocks, action.id, action.updater),
        },
      };
    case 'INSERT':
      return commit(state, {
        ...state.doc,
        blocks: insertBlock(
          state.doc.blocks, action.targetId, action.position, action.block, action.parentId,
        ),
      });
    case 'REMOVE':
      return {
        ...commit(state, { ...state.doc, blocks: removeBlock(state.doc.blocks, action.id) }),
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      };
    case 'MOVE':
      return commit(state, {
        ...state.doc,
        blocks: moveBlock(state.doc.blocks, action.dragId, action.targetId, action.position, action.parentId),
      });
    case 'SET_BLOCKS':
      return commit(state, { ...state.doc, blocks: action.blocks });
    case 'SET_NAME':
      return commit(state, { ...state.doc, name: action.name });
    case 'LOAD_DOC':
      return { ...state, doc: action.doc, selectedId: null, past: [], future: [] };
    case 'SELECT':
      return { ...state, selectedId: action.id };
    case 'SET_MODE':
      return { ...state, mode: action.mode, selectedId: action.mode === 'design' ? state.selectedId : null };
    case 'SET_ZOOM':
      return { ...state, zoom: Math.min(160, Math.max(50, action.zoom)) };
    case 'SET_VALUE':
      return { ...state, values: { ...state.values, [action.key]: action.value } };
    case 'RESET_VALUES':
      return { ...state, values: {} };
    case 'UNDO': {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        doc: previous,
        past: state.past.slice(0, -1),
        future: [state.doc, ...state.future.slice(0, 49)],
      };
    }
    case 'REDO': {
      if (!state.future.length) return state;
      const next = state.future[0];
      return {
        ...state,
        doc: next,
        past: [...state.past.slice(-49), state.doc],
        future: state.future.slice(1),
      };
    }
    default:
      return state;
  }
}

const StoreContext = createContext<{ state: AppState; dispatch: React.Dispatch<Action> } | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  useEffect(() => {
    try { localStorage.setItem(DOC_KEY, JSON.stringify(state.doc)); } catch { /* quota */ }
  }, [state.doc]);
  useEffect(() => {
    try { localStorage.setItem(VALUES_KEY, JSON.stringify(state.values)); } catch { /* quota */ }
  }, [state.values]);
  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
