import React, { useState } from 'react';
import { useStore } from '../store';
import { VersionRecord, countBlocks, loadVersions, makeVersion, saveVersions } from '../versions';

export const VersionDialog: React.FC<{ onClose: () => void; onToast: (msg: string) => void }> = ({ onClose, onToast }) => {
  const { state, dispatch } = useStore();
  const [versions, setVersions] = useState<VersionRecord[]>(() => loadVersions());
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');

  const persist = (list: VersionRecord[]) => { setVersions(list); saveVersions(list); };

  const addVersion = (published = false) => {
    const rec = makeVersion(state.doc, label || `v${versions.length + 1}.0`, note, published);
    persist([rec, ...versions]);
    setLabel(''); setNote('');
    onToast(published ? `已保存并发布版本：${rec.label}` : `已保存版本：${rec.label}`);
  };

  const exportVersion = (rec: VersionRecord) => {
    const blob = new Blob([JSON.stringify(rec.doc, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rec.doc.name.replace(/[\\/:*?"<>|]/g, '_')}_${rec.label.replace(/[\\/:*?"<>|]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-mask no-print" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>模板版本管理（本地）</h3>
          <button className="mini-btn" onClick={onClose}>关闭</button>
        </div>
        <div className="modal-body">
          <div className="save-row">
            <input type="text" value={label} placeholder="版本号，如 v1.0 / 2026-12 修订"
              onChange={(e) => setLabel(e.target.value)} />
            <input type="text" value={note} placeholder="变更说明（可选）"
              onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="btn-row" style={{ marginBottom: 14 }}>
            <button className="mini-btn active" onClick={() => addVersion(false)}>保存当前快照</button>
            <button className="mini-btn" onClick={() => addVersion(true)}>保存并标记发布</button>
            <span style={{ fontSize: 11, color: 'var(--muted)', alignSelf: 'center' }}>
              当前：{state.doc.name} · {countBlocks(state.doc)} 块 · {state.doc.paper.size}
            </span>
          </div>

          {versions.length === 0 ? (
            <p className="inspector-empty">还没有保存过版本。建议在大幅改版前先保存一个快照。</p>
          ) : versions.map((v) => (
            <div className="version-card" key={v.id}>
              <div className="v-meta">
                <div className="v-name">{v.label}{v.published ? <span className="badge">已发布</span> : null}</div>
                <div className="v-sub">{v.savedAt}</div>
                <div className="v-sub">{v.doc.name} · {v.doc.paper.size} · {countBlocks(v.doc)} 块{v.note ? ` · ${v.note}` : ''}</div>
              </div>
              <div className="v-actions">
                <button className="mini-btn" title="恢复此版本（可撤销）" onClick={() => {
                  dispatch({ type: 'LOAD_DOC', doc: JSON.parse(JSON.stringify(v.doc)) });
                  onToast(`已恢复版本：${v.label}`);
                  onClose();
                }}>恢复</button>
                <button className="mini-btn" onClick={() => exportVersion(v)}>导出</button>
                <button className="mini-btn danger" onClick={() => persist(versions.filter((x) => x.id !== v.id))}>删除</button>
              </div>
            </div>
          ))}
          <p className="inspector-empty">版本快照保存在本机浏览器 localStorage 中；恢复后仍可用「撤销」回到恢复前状态。</p>
        </div>
      </div>
    </div>
  );
};
