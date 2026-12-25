import React, { useRef, useState } from 'react';
import { EditorMode, PAPER_PRESETS, PaperSize, createBlankTemplate, createDefaultTemplate, validateTemplate } from '../model';
import { useStore } from '../store';
import { VersionDialog } from './VersionDialog';

export const Toolbar: React.FC<{ onToast: (msg: string) => void }> = ({ onToast }) => {
  const { state, dispatch } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [showVersions, setShowVersions] = useState(false);

  const changePaper = (size: PaperSize) => {
    if (size === 'custom') return;
    const p = PAPER_PRESETS[size];
    dispatch({
      type: 'PATCH_PAPER',
      patch: {
        size,
        widthMm: state.doc.paper.orientation === 'portrait' ? p.width : p.height,
        heightMm: state.doc.paper.orientation === 'portrait' ? p.height : p.width,
      },
    });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state.doc, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.doc.name.replace(/[\\/:*?"<>|]/g, '_') || '病历模板'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('模板 JSON 已导出');
  };

  const importJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = validateTemplate(JSON.parse(text));
      if (!parsed.ok) { onToast(`导入失败：${parsed.error}`); return; }
      dispatch({ type: 'LOAD_DOC', doc: parsed.doc });
      onToast(`已导入模板：${parsed.doc.name}`);
    } catch {
      onToast('导入失败：不是有效的 JSON 文件');
    }
  };

  const modes: { v: EditorMode; t: string }[] = [
    { v: 'design', t: '设计' }, { v: 'fill', t: '填写' }, { v: 'preview', t: '打印预览' },
  ];

  return (
    <header className="toolbar no-print">
      <span className="brand">病历设计器</span>
      <input className="doc-name" value={state.doc.name} title="模板名称"
        onChange={(e) => dispatch({ type: 'SET_NAME', name: e.target.value })} />

      <div className="tb-group">
        <span className="tb-label">纸张</span>
        <select className="tb-select" value={state.doc.paper.size}
          onChange={(e) => changePaper(e.target.value as PaperSize)}>
          <option value="A4">A4</option><option value="A5">A5</option>
          <option value="B5">B5</option><option value="Letter">Letter</option>
          {state.doc.paper.size === 'custom' && <option value="custom">自定义</option>}
        </select>
        <span className="tb-label">缩放</span>
        <button className="tb-btn" onClick={() => dispatch({ type: 'SET_ZOOM', zoom: state.zoom - 10 })}>−</button>
        <span style={{ minWidth: 36, textAlign: 'center', fontSize: 12 }}>{state.zoom}%</span>
        <button className="tb-btn" onClick={() => dispatch({ type: 'SET_ZOOM', zoom: state.zoom + 10 })}>＋</button>
      </div>

      <div className="tb-group">
        <button className="tb-btn" disabled={!state.past.length} onClick={() => dispatch({ type: 'UNDO' })}>撤销</button>
        <button className="tb-btn" disabled={!state.future.length} onClick={() => dispatch({ type: 'REDO' })}>重做</button>
      </div>

      <div className="tb-spacer" />

      <div className="seg">
        {modes.map((m) => (
          <button key={m.v} className={state.mode === m.v ? 'active' : ''}
            onClick={() => dispatch({ type: 'SET_MODE', mode: m.v })}>{m.t}</button>
        ))}
      </div>

      <div className="tb-group">
        <button className="tb-btn" onClick={() => fileRef.current?.click()}>导入 JSON</button>
        <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ''; }} />
        <button className="tb-btn" onClick={exportJson}>导出 JSON</button>
        <button className="tb-btn" onClick={() => setShowVersions(true)}>版本</button>
        <button className="tb-btn" onClick={() => {
          dispatch({ type: 'LOAD_DOC', doc: createBlankTemplate() });
          onToast('已新建空白模板');
        }}>新建</button>
        <button className="tb-btn" onClick={() => {
          dispatch({ type: 'LOAD_DOC', doc: createDefaultTemplate() });
          onToast('已恢复示例模板');
        }}>示例模板</button>
        <button className="tb-btn" onClick={() => {
          dispatch({ type: 'RESET_VALUES' });
          onToast('已清空填写内容');
        }}>清空填写</button>
        <button className="tb-btn primary" onClick={() => window.print()}>打印</button>
      </div>
      {showVersions && <VersionDialog onClose={() => setShowVersions(false)} onToast={onToast} />}
    </header>
  );
};
