import React, { useState } from 'react';
import {
  Align, Block, BlockStyle, FONT_FAMILIES, FieldLineBlock, LineItem,
  PAPER_PRESETS, PaperConfig, PaperSize, SectionBlock, TableBlock, TableCell, TextareaBlock,
  TextBlock, SelectBlock, RadioBlock, CheckboxBlock,
  uid,
} from '../model';
import { useStore } from '../store';
import { applyInlineCommand } from '../editorContext';

const ALIGNS: { v: Align; t: string }[] = [
  { v: 'left', t: '左对齐' }, { v: 'center', t: '居中' },
  { v: 'right', t: '右对齐' }, { v: 'justify', t: '两端' },
];

export const Inspector: React.FC = () => {
  const { state, dispatch } = useStore();
  const [cellSel, setCellSel] = useState({ row: 0, col: 0 });
  const { doc, selectedId, mode } = state;
  const block = doc.blocks.find((b) => b.id === selectedId) ?? findNested(doc.blocks, selectedId);

  const patchPaper = (patch: Partial<PaperConfig>, margins?: Partial<PaperConfig['margins']>) =>
    dispatch({ type: 'PATCH_PAPER', patch, margins });

  const setSize = (size: PaperSize) => {
    if (size === 'custom') { patchPaper({ size: 'custom' }); return; }
    const p = PAPER_PRESETS[size];
    const { width, height } = doc.paper.orientation === 'portrait' ? p : { width: p.height, height: p.width };
    patchPaper({ size, widthMm: width, heightMm: height });
  };

  const setOrientation = (orientation: PaperConfig['orientation']) => {
    const p = PAPER_PRESETS[doc.paper.size === 'custom' ? 'A4' : doc.paper.size];
    const width = orientation === 'portrait' ? Math.min(p.width, p.height) : Math.max(p.width, p.height);
    const height = orientation === 'portrait' ? Math.max(p.width, p.height) : Math.min(p.width, p.height);
    patchPaper({ orientation, widthMm: doc.paper.size === 'custom' ? doc.paper.heightMm : width,
      heightMm: doc.paper.size === 'custom' ? doc.paper.widthMm : height });
  };

  const patchStyle = (patch: Partial<BlockStyle>) => {
    if (!block) return;
    dispatch({ type: 'PATCH_BLOCK', id: block.id, updater: (b) => ({ ...b, style: { ...b.style, ...patch } }) });
  };

  const patchBlock = (updater: (b: Block) => Block) => {
    if (!block) return;
    dispatch({ type: 'PATCH_BLOCK', id: block.id, updater });
  };

  const inlineBtn = (cmd: string, value?: string, label?: string, key?: string) => (
    <button
      key={key ?? label}
      className="mini-btn"
      onMouseDown={(e) => { e.preventDefault(); applyInlineCommand(cmd, value); }}
    >{label}</button>
  );

  return (
    <aside className="inspector no-print">
      <div className="panel-section">
        <h3 className="panel-head">页面设置</h3>
        <div className="field-row"><label>纸张</label>
          <select value={doc.paper.size} onChange={(e) => setSize(e.target.value as PaperSize)}>
            <option value="A4">A4 (210×297mm)</option>
            <option value="A5">A5 (148×210mm)</option>
            <option value="B5">B5 (176×250mm)</option>
            <option value="Letter">Letter</option>
            <option value="custom">自定义</option>
          </select>
        </div>
        <div className="field-row"><label>方向</label>
          <select value={doc.paper.orientation} onChange={(e) => setOrientation(e.target.value as PaperConfig['orientation'])}>
            <option value="portrait">纵向</option>
            <option value="landscape">横向</option>
          </select>
        </div>
        <div className="field-row"><label>宽 × 高</label>
          <input type="number" min={50} max={500} step={1} value={doc.paper.widthMm}
            onChange={(e) => patchPaper({ size: 'custom', widthMm: Number(e.target.value) || 210 })} />
          <span className="unit">×</span>
          <input type="number" min={50} max={600} step={1} value={doc.paper.heightMm}
            onChange={(e) => patchPaper({ size: 'custom', heightMm: Number(e.target.value) || 297 })} />
          <span className="unit">mm</span>
        </div>
        {(['top', 'right', 'bottom', 'left'] as const).map((m) => (
          <div className="field-row" key={m}>
            <label>{{ top: '上边距', right: '右边距', bottom: '下边距', left: '左边距' }[m]}</label>
            <input type="number" min={0} max={60} step={1} value={doc.paper.margins[m]}
              onChange={(e) => patchPaper({}, { [m]: Number(e.target.value) || 0 })} />
            <span className="unit">mm</span>
          </div>
        ))}
        <div className="field-row"><label>页眉</label>
          <input type="text" value={doc.paper.headerText ?? ''} placeholder="每页顶部文字"
            onChange={(e) => patchPaper({ headerText: e.target.value || undefined })} />
        </div>
        <div className="field-row"><label>页脚</label>
          <input type="text" value={doc.paper.footerText ?? ''} placeholder="每页底部文字"
            onChange={(e) => patchPaper({ footerText: e.target.value || undefined })} />
        </div>
        <div className="field-row"><label>页码</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, width: 'auto' }}>
            <input type="checkbox" checked={!!doc.paper.showPageNumber}
              onChange={(e) => patchPaper({ showPageNumber: e.target.checked })} />
            <span>显示</span>
          </label>
          <select value={doc.paper.pageNumberAlign ?? 'center'}
            onChange={(e) => patchPaper({ pageNumberAlign: e.target.value as Align })}>
            <option value="left">居左</option><option value="center">居中</option><option value="right">居右</option>
          </select>
        </div>
      </div>

      <div className="panel-section">
        <h3 className="panel-head">选中块属性</h3>
        {!block || mode !== 'design' ? (
          <p className="inspector-empty">在画布中点击任意块，可设置字体、字号、对齐、行距及字段绑定。</p>
        ) : (
          <>
            <p className="inspector-empty" style={{ marginTop: 0 }}>
              当前：{blockTypeLabel(block.type)}（{block.id.slice(0, 10)}）
            </p>
            <div className="field-row"><label>字体</label>
              <select value={block.style.fontFamily} onChange={(e) => patchStyle({ fontFamily: e.target.value })}>
                {FONT_FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="field-row"><label>字号</label>
              <input type="number" min={6} max={36} step={0.5} value={block.style.fontSize}
                onChange={(e) => patchStyle({ fontSize: Number(e.target.value) || 10.5 })} />
              <span className="unit">pt</span>
            </div>
            <div className="field-row"><label>文字样式</label>
              <div className="btn-row">
                <button className={`mini-btn ${block.style.bold ? 'active' : ''}`}
                  onClick={() => patchStyle({ bold: !block.style.bold })}>B</button>
                <button className={`mini-btn ${block.style.italic ? 'active' : ''}`}
                  onClick={() => patchStyle({ italic: !block.style.italic })}>I</button>
                <button className={`mini-btn ${block.style.underline ? 'active' : ''}`}
                  onClick={() => patchStyle({ underline: !block.style.underline })}>U</button>
                <input type="color" value={block.style.color} title="文字颜色"
                  onChange={(e) => patchStyle({ color: e.target.value })} />
              </div>
            </div>
            <div className="field-row"><label>对齐</label>
              <div className="btn-row">
                {ALIGNS.map((a) => (
                  <button key={a.v} className={`mini-btn ${block.style.align === a.v ? 'active' : ''}`}
                    onClick={() => patchStyle({ align: a.v })}>{a.t}</button>
                ))}
              </div>
            </div>
            <div className="field-row"><label>行距</label>
              <input type="number" min={1} max={3} step={0.1} value={block.style.lineHeight}
                onChange={(e) => patchStyle({ lineHeight: Number(e.target.value) || 1.5 })} />
            </div>
            <div className="field-row"><label>段前/后</label>
              <input type="number" min={0} max={40} step={0.5} value={block.style.spaceBefore}
                onChange={(e) => patchStyle({ spaceBefore: Number(e.target.value) || 0 })} />
              <input type="number" min={0} max={40} step={0.5} value={block.style.spaceAfter}
                onChange={(e) => patchStyle({ spaceAfter: Number(e.target.value) || 0 })} />
              <span className="unit">mm</span>
            </div>
            {block.type === 'paragraph' && (
              <div className="field-row"><label>首行缩进</label>
                <input type="number" min={0} max={30} step={1} value={block.style.indentMm}
                  onChange={(e) => patchStyle({ indentMm: Number(e.target.value) || 0 })} />
                <span className="unit">mm</span>
              </div>
            )}

            {block.type !== 'pageBreak' && (
              <>
                <h4 className="panel-head" style={{ marginTop: 14 }}>选中文字局部格式</h4>
                <p className="inspector-empty" style={{ marginTop: -4, marginBottom: 8 }}>
                  先在画布中拖选文字，再点下面按钮：
                </p>
                <div className="btn-row">
                  {inlineBtn('bold', undefined, '加粗', 'ib')}
                  {inlineBtn('italic', undefined, '斜体', 'ii')}
                  {inlineBtn('underline', undefined, '下划线', 'iu')}
                  {inlineBtn('foreColor', '#c62828', '红字', 'ir')}
                </div>
                <div className="btn-row" style={{ marginTop: 6 }}>
                  {FONT_FAMILIES.map((f) => inlineBtn('fontName', f, f, `if_${f}`))}
                </div>
                <div className="btn-row" style={{ marginTop: 6 }}>
                  {['10.5pt', '12pt', '16pt', '18pt', '24pt'].map((sz) =>
                    inlineBtn('fontSize', sz, sz, `is_${sz}`))}
                </div>
              </>
            )}

            {block.type === 'text' && renderTextProps(block)}
            {block.type === 'select' && renderSelectProps(block)}
            {(block.type === 'radio' || block.type === 'checkbox') && renderChoiceProps(block)}
            {block.type === 'textarea' && renderTextareaProps(block)}
            {block.type === 'fieldLine' && renderFieldLineProps(block)}
            {block.type === 'table' && renderTableProps(block)}
            {block.type === 'section' && renderSectionProps(block)}
          </>
        )}
      </div>
    </aside>
  );

  function renderTextProps(b: TextBlock) {
    return (
      <div style={{ marginTop: 10 }}>
        <h4 className="panel-head">文本框设置</h4>
        <div className="field-row"><label>标签</label>
          <input type="text" value={b.label} onChange={(e) => patchBlock((x) =>
            x.type === 'text' ? { ...x, label: e.target.value, labelHtml: undefined } : x)} />
        </div>
        <div className="field-row"><label>占位提示</label>
          <input type="text" value={b.placeholder ?? ''} placeholder="请输入内容"
            onChange={(e) => patchBlock((x) =>
              x.type === 'text' ? { ...x, placeholder: e.target.value || undefined } : x)} />
        </div>
        <div className="field-row"><label>绑定字段</label>
          <input type="text" value={b.binding ?? ''} placeholder="如 patient.name"
            onChange={(e) => patchBlock((x) =>
              x.type === 'text' ? { ...x, binding: e.target.value || undefined } : x)} />
        </div>
        <div className="field-row"><label>校验</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, width: 'auto' }}>
            <input type="checkbox" checked={!!b.required}
              onChange={(e) => patchBlock((x) =>
                x.type === 'text' ? { ...x, required: e.target.checked } : x)} />
            <span>必填</span>
          </label>
        </div>
      </div>
    );
  }

  function renderSelectProps(b: SelectBlock) {
    return (
      <div style={{ marginTop: 10 }}>
        <h4 className="panel-head">下拉框设置</h4>
        <div className="field-row"><label>标签</label>
          <input type="text" value={b.label} onChange={(e) => patchBlock((x) =>
            x.type === 'select' ? { ...x, label: e.target.value, labelHtml: undefined } : x)} />
        </div>
        <div className="field-row"><label>选项</label>
          <input type="text" value={b.options.join(',')} placeholder="用逗号分隔"
            onChange={(e) => patchBlock((x) => x.type === 'select'
              ? { ...x, options: e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean) } : x)} />
        </div>
        <div className="field-row"><label>占位提示</label>
          <input type="text" value={b.placeholder ?? ''} placeholder="请选择"
            onChange={(e) => patchBlock((x) =>
              x.type === 'select' ? { ...x, placeholder: e.target.value || undefined } : x)} />
        </div>
        <div className="field-row"><label>绑定字段</label>
          <input type="text" value={b.binding ?? ''} placeholder="如 patient.sex"
            onChange={(e) => patchBlock((x) =>
              x.type === 'select' ? { ...x, binding: e.target.value || undefined } : x)} />
        </div>
        <div className="field-row"><label>校验</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, width: 'auto' }}>
            <input type="checkbox" checked={!!b.required}
              onChange={(e) => patchBlock((x) =>
                x.type === 'select' ? { ...x, required: e.target.checked } : x)} />
            <span>必填</span>
          </label>
        </div>
      </div>
    );
  }

  function renderChoiceProps(b: RadioBlock | CheckboxBlock) {
    const type = b.type;
    const patch = (fn: (x: RadioBlock | CheckboxBlock) => RadioBlock | CheckboxBlock) =>
      patchBlock((x) => (x.type === type ? fn(x as RadioBlock | CheckboxBlock) : x));
    return (
      <div style={{ marginTop: 10 }}>
        <h4 className="panel-head">{type === 'radio' ? '单选框设置' : '复选框设置'}</h4>
        <div className="field-row"><label>标签</label>
          <input type="text" value={b.label} onChange={(e) =>
            patch((x) => ({ ...x, label: e.target.value, labelHtml: undefined }) as RadioBlock | CheckboxBlock)} />
        </div>
        <div className="field-row"><label>选项</label>
          <input type="text" value={b.options.join(',')} placeholder="用逗号分隔"
            onChange={(e) => patch((x) => ({
              ...x,
              options: e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
            }) as RadioBlock | CheckboxBlock)} />
        </div>
        <div className="field-row"><label>布局</label>
          <div className="btn-row">
            <button className={`mini-btn ${b.inline !== false ? 'active' : ''}`}
              onClick={() => patch((x) => ({ ...x, inline: true }) as RadioBlock | CheckboxBlock)}>横向</button>
            <button className={`mini-btn ${b.inline === false ? 'active' : ''}`}
              onClick={() => patch((x) => ({ ...x, inline: false }) as RadioBlock | CheckboxBlock)}>纵向</button>
          </div>
        </div>
        <div className="field-row"><label>绑定字段</label>
          <input type="text" value={b.binding ?? ''} placeholder="如 record.visitType"
            onChange={(e) => patch((x) => ({
              ...x, binding: e.target.value || undefined,
            }) as RadioBlock | CheckboxBlock)} />
        </div>
        <div className="field-row"><label>校验</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, width: 'auto' }}>
            <input type="checkbox" checked={!!b.required}
              onChange={(e) => patch((x) => ({ ...x, required: e.target.checked }) as RadioBlock | CheckboxBlock)} />
            <span>必填</span>
          </label>
        </div>
        <p className="inspector-empty">
          {type === 'radio' ? '填写态点击选项为单选，再次点击可取消。' : '填写态可勾选多个选项。'}
        </p>
      </div>
    );
  }

  function renderTextareaProps(b: TextareaBlock) {
    return (
      <div style={{ marginTop: 10 }}>
        <h4 className="panel-head">填写区设置</h4>
        <div className="field-row"><label>标签</label>
          <input type="text" value={b.label} onChange={(e) => patchBlock((x) =>
            x.type === 'textarea' ? { ...x, label: e.target.value, labelHtml: undefined } : x)} />
        </div>
        <div className="field-row"><label>绑定字段</label>
          <input type="text" value={b.binding ?? ''} placeholder="如 record.chiefComplaint"
            onChange={(e) => patchBlock((x) =>
              x.type === 'textarea' ? { ...x, binding: e.target.value || undefined } : x)} />
        </div>
        <div className="field-row"><label>最小高度</label>
          <input type="number" min={5} max={200} step={1} value={b.minHeightMm}
            onChange={(e) => patchBlock((x) =>
              x.type === 'textarea' ? { ...x, minHeightMm: Number(e.target.value) || 10 } : x)} />
          <span className="unit">mm</span>
        </div>
        <div className="field-row"><label>校验</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, width: 'auto' }}>
            <input type="checkbox" checked={!!b.required}
              onChange={(e) => patchBlock((x) =>
                x.type === 'textarea' ? { ...x, required: e.target.checked } : x)} />
            <span>必填</span>
          </label>
        </div>
        <p className="inspector-empty">填写时高度只增不减，后续块自动下推。</p>
      </div>
    );
  }

  function renderFieldLineProps(b: FieldLineBlock) {
    const patchItem = (id: string, patch: Partial<LineItem>) => patchBlock((x) =>
      x.type === 'fieldLine'
        ? { ...x, items: x.items.map((it) => it.id === id ? { ...it, ...patch } as LineItem : it) }
        : x);
    const removeItem = (id: string) => patchBlock((x) =>
      x.type === 'fieldLine' ? { ...x, items: x.items.filter((it) => it.id !== id) } : x);
    const addItem = (type: LineItem['type']) => patchBlock((x) => {
      if (x.type !== 'fieldLine') return x;
      const item: LineItem = type === 'text'
        ? { id: uid('i'), type: 'text', text: '文字' }
        : type === 'field'
          ? { id: uid('i'), type: 'field', label: '项目：', minWidthMm: 30, underline: true }
          : { id: uid('i'), type: 'choice', label: '选项：', options: ['是', '否'], multi: false };
      return { ...x, items: [...x.items, item] };
    });
    return (
      <div style={{ marginTop: 10 }}>
        <h4 className="panel-head">字段行项目</h4>
        <div className="field-row"><label>项间距</label>
          <input type="number" min={0} max={20} step={1} value={b.gapMm}
            onChange={(e) => patchBlock((x) =>
              x.type === 'fieldLine' ? { ...x, gapMm: Number(e.target.value) || 0 } : x)} />
          <span className="unit">mm</span>
        </div>
        {b.items.map((it, idx) => (
          <div key={it.id} style={{ border: '1px solid var(--line)', borderRadius: 6, padding: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ fontSize: 11 }}>
                #{idx + 1} {it.type === 'text' ? '文字' : it.type === 'field' ? '输入字段' : '选项组'}
              </strong>
              <button className="mini-btn danger" onClick={() => removeItem(it.id)}>删除</button>
            </div>
            <div className="field-row"><label>标签</label>
              <input type="text" value={it.label ?? ''}
                onChange={(e) => patchItem(it.id, { label: e.target.value, labelHtml: undefined })} />
            </div>
            {it.type === 'text' && (
              <div className="field-row"><label>文字</label>
                <input type="text" value={it.text} onChange={(e) => patchItem(it.id, { text: e.target.value })} />
              </div>
            )}
            {(it.type === 'field' || it.type === 'choice') && (
              <div className="field-row"><label>校验</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, width: 'auto' }}>
                  <input type="checkbox" checked={!!it.required}
                    onChange={(e) => patchItem(it.id, { required: e.target.checked })} />
                  <span>必填</span>
                </label>
              </div>
            )}
            {it.type === 'field' && (
              <>
                <div className="field-row"><label>绑定字段</label>
                  <input type="text" value={it.binding ?? ''} onChange={(e) => patchItem(it.id, { binding: e.target.value || undefined })} />
                </div>
                <div className="field-row"><label>最小宽度</label>
                  <input type="number" min={8} max={150} value={it.minWidthMm}
                    onChange={(e) => patchItem(it.id, { minWidthMm: Number(e.target.value) || 20 })} />
                  <span className="unit">mm</span>
                </div>
                <div className="btn-row">
                  <button className={`mini-btn ${it.underline ? 'active' : ''}`}
                    onClick={() => patchItem(it.id, { underline: !it.underline, boxed: false })}>下划线</button>
                  <button className={`mini-btn ${it.boxed ? 'active' : ''}`}
                    onClick={() => patchItem(it.id, { boxed: !it.boxed, underline: false })}>方框</button>
                </div>
              </>
            )}
            {it.type === 'choice' && (
              <>
                <div className="field-row"><label>绑定字段</label>
                  <input type="text" value={it.binding ?? ''} onChange={(e) => patchItem(it.id, { binding: e.target.value || undefined })} />
                </div>
                <div className="field-row"><label>选项</label>
                  <input type="text" value={it.options.join(',')}
                    onChange={(e) => patchItem(it.id, { options: e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean) })} />
                </div>
                <button className={`mini-btn ${it.multi ? 'active' : ''}`}
                  onClick={() => patchItem(it.id, { multi: !it.multi })}>多选</button>
              </>
            )}
          </div>
        ))}
        <div className="btn-row">
          <button className="mini-btn" onClick={() => addItem('text')}>+ 文字</button>
          <button className="mini-btn" onClick={() => addItem('field')}>+ 输入框</button>
          <button className="mini-btn" onClick={() => addItem('choice')}>+ 选项组</button>
        </div>
      </div>
    );
  }

  function renderTableProps(b: TableBlock) {
    const addRow = (header = false) => patchBlock((x) => x.type === 'table'
      ? { ...x, rows: [...x.rows, { id: uid('r'), header,
          cells: x.columns.map(() => ({ id: uid('c'), text: '' })) }] } : x);
    const removeRow = (rowId: string) => patchBlock((x) => x.type === 'table'
      ? { ...x, rows: x.rows.filter((r) => r.id !== rowId) } : x);
    const toggleHeader = (rowId: string) => patchBlock((x) => x.type === 'table'
      ? { ...x, rows: x.rows.map((r) => r.id === rowId ? { ...r, header: !r.header } : r) } : x);
    const addCol = () => patchBlock((x) => {
      if (x.type !== 'table') return x;
      const cols = [...x.columns, Math.round(100 / (x.columns.length + 1))];
      const total = cols.reduce((a, c) => a + c, 0);
      const normalized = cols.map((c) => Math.round((c / total) * 100));
      normalized[normalized.length - 1] += 100 - normalized.reduce((a, c) => a + c, 0);
      return { ...x, columns: normalized, rows: x.rows.map((r) =>
        ({ ...r, cells: [...r.cells, { id: uid('c'), text: '' }] })) };
    });
    const removeCol = () => patchBlock((x) => {
      if (x.type !== 'table' || x.columns.length <= 1) return x;
      const cols = x.columns.slice(0, -1);
      const total = cols.reduce((a, c) => a + c, 0);
      const normalized = cols.map((c) => Math.round((c / total) * 100));
      normalized[normalized.length - 1] += 100 - normalized.reduce((a, c) => a + c, 0);
      return { ...x, columns: normalized, rows: x.rows.map((r) =>
        ({ ...r, cells: r.cells.slice(0, -1) })) };
    });
    return (
      <div style={{ marginTop: 10 }}>
        <h4 className="panel-head">表格设置</h4>
        <div className="field-row"><label>列宽(%)</label>
          <input type="text" value={b.columns.join(' / ')} readOnly />
        </div>
        <div className="btn-row">
          <button className="mini-btn" onClick={addCol}>+ 列</button>
          <button className="mini-btn" onClick={removeCol}>- 末列</button>
          <button className="mini-btn" onClick={() => addRow(false)}>+ 行</button>
          <button className="mini-btn" onClick={() => addRow(true)}>+ 表头行</button>
        </div>
        <button className={`mini-btn ${b.repeatHeader ? 'active' : ''}`} style={{ marginTop: 8 }}
          onClick={() => patchBlock((x) => x.type === 'table' ? { ...x, repeatHeader: !x.repeatHeader } : x)}>
          跨页重复表头
        </button>
        <div style={{ marginTop: 8 }}>
          {b.rows.map((r, i) => (
            <div key={r.id} style={{ display: 'flex', gap: 4, marginBottom: 4, alignItems: 'center' }}>
              <span style={{ fontSize: 11, width: 34 }}>行 {i + 1}</span>
              <button className={`mini-btn ${r.header ? 'active' : ''}`} onClick={() => toggleHeader(r.id)}>表头</button>
              <button className="mini-btn danger" onClick={() => removeRow(r.id)}>删</button>
            </div>
          ))}
        </div>
        <h4 className="panel-head" style={{ marginTop: 14 }}>单元格字段绑定</h4>
        {(() => {
          const bodyRows = b.rows.map((r, idx) => ({ r, idx })).filter(({ r }) => !r.header);
          if (!bodyRows.length) return <p className="inspector-empty">请先添加数据行。</p>;
          const safeRow = Math.min(cellSel.row, bodyRows.length - 1);
          const safeCol = Math.min(cellSel.col, b.columns.length - 1);
          const rowObj = bodyRows[safeRow];
          const cell: TableCell | undefined = rowObj.r.cells[safeCol];
          const patchCell = (patch: Partial<TableCell>) => patchBlock((x) => x.type === 'table'
            ? { ...x, rows: x.rows.map((r, ri) => ri === rowObj.idx
                ? { ...r, cells: r.cells.map((c, ci) => ci === safeCol ? { ...c, ...patch } : c) } : r) }
            : x);
          const boundCount = b.rows.reduce((s, r) => s + r.cells.filter((c) => c.binding).length, 0);
          return (
            <>
              <div className="field-row"><label>行 / 列</label>
                <select value={safeRow} onChange={(e) => setCellSel({ row: Number(e.target.value), col: safeCol })}>
                  {bodyRows.map(({ idx }, i) => <option key={idx} value={i}>数据行 {i + 1}</option>)}
                </select>
                <select value={safeCol} onChange={(e) => setCellSel({ row: safeRow, col: Number(e.target.value) })}>
                  {b.columns.map((_, i) => <option key={i} value={i}>第 {i + 1} 列</option>)}
                </select>
              </div>
              {cell && (
                <>
                  <div className="field-row"><label>绑定字段</label>
                    <input type="text" value={cell.binding ?? ''} placeholder="如 dx.1.name"
                      onChange={(e) => patchCell({ binding: e.target.value || undefined })} />
                  </div>
                  <div className="btn-row">
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                      <input type="checkbox" checked={!!cell.required}
                        onChange={(e) => patchCell({ required: e.target.checked })} />必填
                    </label>
                    <button className="mini-btn" onClick={() => patchCell({ binding: undefined, required: false })}>清除绑定</button>
                  </div>
                </>
              )}
              <p className="inspector-empty">已绑定 {boundCount} 个单元格；填写态绑定单元格变为可输入，打印态显示填写值。</p>
            </>
          );
        })()}
        <p className="inspector-empty">提示：表头行跨页打印时自动重复；数据行过多时自动拆到下一页。</p>
      </div>
    );
  }

  function renderSectionProps(b: SectionBlock) {
    return (
      <div style={{ marginTop: 10 }}>
        <h4 className="panel-head">分区设置</h4>
        <div className="field-row"><label>标题</label>
          <input type="text" value={b.title} onChange={(e) => patchBlock((x) =>
            x.type === 'section' ? { ...x, title: e.target.value } : x)} />
        </div>
      </div>
    );
  }
};

function findNested(blocks: Block[], id: string | null): Block | null {
  if (!id) return null;
  for (const b of blocks) {
    if (b.type === 'section') {
      if (b.id === id) return b;
      const found = findNested(b.blocks, id);
      if (found) return found;
    }
  }
  return null;
}

export const blockTypeLabel = (t: Block['type']): string => ({
  heading: '标题', paragraph: '富文本段落', text: '文本框', textarea: '多行文本框',
  select: '下拉框', radio: '单选框', checkbox: '复选框',
  fieldLine: '字段行', table: '表格', section: '分区框', pageBreak: '分页符',
}[t]);
