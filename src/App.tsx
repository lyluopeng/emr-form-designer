import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Block, BlockType, LineTextItem, collectRequired, createBlock,
  findParentId, insertBlock, removeBlock, uid, validateValues,
} from './model';
import { StoreProvider, useStore } from './store';
import { EditorActionsContext, EditorActions, applyInlineCommand } from './editorContext';
import { Toolbar } from './components/Toolbar';
import { Palette } from './components/Palette';
import { Inspector } from './components/Inspector';
import { DropInfo } from './components/BlockView';
import { PageRenderer } from './components/PageRenderer';
import { usePagination } from './usePagination';

const EMPTY_ERRORS = new Set<string>();

function indexBlocks(blocks: Block[], map: Map<string, Block>) {
  for (const b of blocks) {
    map.set(b.id, b);
    if (b.type === 'section') indexBlocks(b.blocks, map);
  }
}

const AppInner: React.FC = () => {
  const { state, dispatch } = useStore();
  const { doc, mode, zoom, selectedId, values } = state;
  const [dropInfo, setDropInfo] = useState<DropInfo | null>(null);
  const [toast, setToast] = useState('');
  const [validationVisible, setValidationVisible] = useState(false);
  const editSnapshot = useRef<typeof doc | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  };

  const actions: EditorActions = {
    beginEdit: () => { if (!editSnapshot.current) editSnapshot.current = doc; },
    liveUpdateBlock: (id, updater) => {
      if (editSnapshot.current) {
        dispatch({ type: 'COMMIT_SNAPSHOT', snapshot: editSnapshot.current });
        editSnapshot.current = null;
      }
      dispatch({ type: 'PATCH_BLOCK_SILENT', id, updater });
    },
    endEdit: () => { editSnapshot.current = null; },
    inlineCommand: (cmd, value) => { applyInlineCommand(cmd, value); },
  };

  const required = useMemo(() => collectRequired(doc), [doc]);
  const missing = useMemo(() => validateValues(doc, values), [doc, values]);
  const errorKeys = useMemo(
    () => (mode === 'fill' && validationVisible ? new Set(missing.map((m) => m.key)) : EMPTY_ERRORS),
    [mode, validationVisible, missing],
  );
  const blocksById = useMemo(() => {
    const map = new Map<string, Block>();
    indexBlocks(doc.blocks, map);
    return map;
  }, [doc.blocks]);

  const { pages, measureNode } = usePagination(doc, values, mode, errorKeys, true);

  const computePosition = (e: React.DragEvent): 'before' | 'after' => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
  };

  const handleDragOverBlock = (e: React.DragEvent, id: string, parentId: string | null) => {
    if (mode !== 'design') return;
    e.preventDefault(); e.stopPropagation();
    const position: 'before' | 'after' = id === '__tail__' ? 'after' : computePosition(e);
    e.dataTransfer.dropEffect = e.dataTransfer.types.includes('application/x-emr-move') ? 'move' : 'copy';
    setDropInfo({ targetId: id, position, parentId });
  };

  const handleDragLeaveBlock = (e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (e.currentTarget.contains(related)) return;
    setDropInfo(null);
  };

  const handleDropOnBlock = (e: React.DragEvent, id: string, parentId: string | null) => {
    if (mode !== 'design') return;
    e.preventDefault(); e.stopPropagation();
    const newType = e.dataTransfer.getData('application/x-emr-new') as BlockType;
    const moveId = e.dataTransfer.getData('application/x-emr-move');
    const position: 'before' | 'after' = id === '__tail__' ? 'after'
      : (dropInfo && dropInfo.targetId === id ? dropInfo.position : computePosition(e));
    setDropInfo(null);
    if (newType) {
      const target = id !== '__tail__' ? blocksById.get(id) : undefined;
      if (newType === 'paragraph' && target?.type === 'fieldLine') {
        // 拖入「文字 / 标题」时，在字段行内插入一个静态文字项
        const itemEls = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[data-line-item-id]'));
        let index = itemEls.length;
        for (let i = 0; i < itemEls.length; i++) {
          const rect = itemEls[i].getBoundingClientRect();
          if (e.clientX < rect.left + rect.width / 2) { index = i; break; }
        }
        const textItem: LineTextItem = { id: uid('i'), type: 'text', text: '文字内容' };
        dispatch({ type: 'PATCH_BLOCK', id, updater: (x) => x.type === 'fieldLine'
          ? { ...x, items: [...x.items.slice(0, index), textItem, ...x.items.slice(index)] }
          : x });
        return;
      }
      dispatch({ type: 'INSERT', targetId: id === '__tail__' ? null : id, position,
        block: createBlock(newType), parentId });
    } else if (moveId) {
      dispatch({ type: 'MOVE', dragId: moveId, targetId: id, position, parentId });
    }
  };

  const handleInsertAfter = (id: string, parentId: string | null) => {
    dispatch({ type: 'INSERT', targetId: id, position: 'after', block: createBlock('paragraph'), parentId });
  };

  const handleMoveSibling = (id: string, dir: -1 | 1, parentId: string | null) => {
    const list = parentId ? (blocksById.get(parentId) as Extract<Block, { type: 'section' }> | undefined)?.blocks ?? doc.blocks : doc.blocks;
    const idx = list.findIndex((b) => b.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    const without = removeBlock(doc.blocks, id);
    const moved = insertBlock(without, list[target].id, dir === -1 ? 'before' : 'after', list[idx], parentId);
    dispatch({ type: 'SET_BLOCKS', blocks: moved });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode !== 'design') return;
      const el = document.activeElement as HTMLElement | null;
      const editing = el?.isContentEditable || el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (editing) return;
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'REDO' : 'UNDO' });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (editing) return;
        e.preventDefault();
        dispatch({ type: 'REDO' });
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !editing && selectedId) {
        e.preventDefault();
        dispatch({ type: 'REMOVE', id: selectedId });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, selectedId, dispatch]);

  const { paper } = doc;
  const scale = zoom / 100;
  const pageNumberAlign = paper.pageNumberAlign ?? 'center';

  const shared = {
    mode, selectedId, values, dropInfo, errorKeys,
    onSelect: (id: string) => dispatch({ type: 'SELECT', id }),
    onRemove: (id: string) => dispatch({ type: 'REMOVE', id }),
    onInsertAfter: handleInsertAfter,
    onMoveSibling: handleMoveSibling,
    onDragOverBlock: handleDragOverBlock,
    onDragLeaveBlock: handleDragLeaveBlock,
    onDropOnBlock: handleDropOnBlock,
    onSetValue: (key: string, value: string | string[]) => dispatch({ type: 'SET_VALUE', key, value }),
  };

  return (
    <EditorActionsContext.Provider value={actions}>
      <div className="app">
        <style>{`@page { size: ${paper.widthMm}mm ${paper.heightMm}mm; margin: ${paper.margins.top}mm ${paper.margins.right}mm ${paper.margins.bottom}mm ${paper.margins.left}mm; }`}</style>
        <Toolbar onToast={showToast} />
        <div className="workspace">
          <Palette onInsert={(type) => {
            dispatch({ type: 'INSERT', targetId: selectedId, position: 'after',
              block: createBlock(type), parentId: findParentId(doc.blocks, selectedId) });
          }} />
          <main className="canvas-scroll" onClick={() => dispatch({ type: 'SELECT', id: null })}>
            {mode === 'fill' && required.length > 0 && (
              <div className={`validation-bar no-print ${validationVisible && missing.length === 0 ? 'ok' : ''}`}
                onClick={(e) => e.stopPropagation()}>
                {validationVisible ? (
                  missing.length === 0
                    ? `校验通过：${required.length} 项必填内容均已填写`
                    : `必填未完成（${missing.length}/${required.length}）：${missing.map((m) => m.label).slice(0, 8).join('、')}${missing.length > 8 ? '…' : ''}`
                ) : `本模板有 ${required.length} 项必填字段`}
                <button className="mini-btn" style={{ marginLeft: 10 }} onClick={() => setValidationVisible(true)}>校验必填</button>
                {validationVisible && <button className="mini-btn" style={{ marginLeft: 6 }}
                  onClick={() => setValidationVisible(false)}>收起</button>}
              </div>
            )}
            <div className="zoom-wrap">
              <div className="pages-stack">
                {pages.map((page, pageIdx) => (
                  <div className="page-frame" key={pageIdx}>
                    <div className="page-badge no-print">
                      <span>第 {pageIdx + 1} 页 / 共 {pages.length} 页</span>
                      {page.overflow && <span className="warn">该页含超高块，打印时由浏览器续页</span>}
                    </div>
                    <div className="paper-sheet" style={{
                      width: `${paper.widthMm}mm`,
                      minHeight: `${paper.heightMm}mm`,
                      padding: `${paper.margins.top}mm ${paper.margins.right}mm ${paper.margins.bottom}mm ${paper.margins.left}mm`,
                      zoom: scale,
                    } as React.CSSProperties}>
                      {paper.headerText && (
                        <div className="page-header" style={{ textAlign: pageNumberAlign }}>{paper.headerText}</div>
                      )}
                      <div className="paper-content">
                        <PageRenderer {...shared} items={page.items} blocksById={blocksById} />
                        {mode === 'design' && pageIdx === pages.length - 1 && (
                          <div className="drop-zone-tail"
                            onDragOver={(e) => handleDragOverBlock(e, '__tail__', null)}
                            onDrop={(e) => handleDropOnBlock(e, '__tail__', null)}
                          />
                        )}
                      </div>
                      {(paper.footerText || paper.showPageNumber) && (
                        <div className="page-footer" style={{ justifyContent: pageNumberAlign }}>
                          {paper.footerText && <span>{paper.footerText}</span>}
                          {paper.showPageNumber && <span>第 {pageIdx + 1} 页 / 共 {pages.length} 页</span>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {measureNode}
          </main>
          <Inspector />
        </div>
        <footer className="status-bar no-print">
          <span>{paper.size} {paper.widthMm}×{paper.heightMm}mm · {paper.orientation === 'portrait' ? '纵向' : '横向'}</span>
          <span>内容区 {paper.widthMm - paper.margins.left - paper.margins.right} × {paper.heightMm - paper.margins.top - paper.margins.bottom}mm</span>
          <span>共 {pages.length} 页</span>
          <span>必填 {required.length - missing.length}/{required.length}</span>
          <span>模式：{mode === 'design' ? '设计' : mode === 'fill' ? '填写' : '打印预览'}</span>
          <span style={{ marginLeft: 'auto' }}>精确分页 · 跨页续表 · 单元格绑定 · 本地版本</span>
        </footer>
        {toast && <div className="toast no-print">{toast}</div>}
      </div>
    </EditorActionsContext.Provider>
  );
};

export default function App() {
  return <StoreProvider><AppInner /></StoreProvider>;
}
