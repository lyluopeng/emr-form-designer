import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Block, BlockStyle, EditorMode, FieldValues, LineItem, HeadingBlock, ParagraphBlock,
  SectionBlock, TableBlock, TableCell, TextareaBlock, FieldLineBlock,
  TextBlock, SelectBlock, RadioBlock, CheckboxBlock,
  defaultStyle,
} from '../model';
import { useEditorActions } from '../editorContext';

export interface DropInfo {
  targetId: string;
  position: 'before' | 'after';
  parentId: string | null;
}

export interface TableRange {
  start: number;
  end: number;
  includeHeader: boolean;
}

export interface BlockViewProps {
  block: Block;
  mode: EditorMode;
  selectedId: string | null;
  parentId: string | null;
  values: FieldValues;
  dropInfo: DropInfo | null;
  measureOnly?: boolean;
  tableRange?: TableRange;
  errorKeys?: Set<string>;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onInsertAfter: (id: string, parentId: string | null) => void;
  onMoveSibling: (id: string, dir: -1 | 1, parentId: string | null) => void;
  onDragOverBlock: (e: React.DragEvent, id: string, parentId: string | null) => void;
  onDragLeaveBlock: (e: React.DragEvent) => void;
  onDropOnBlock: (e: React.DragEvent, id: string, parentId: string | null) => void;
  onSetValue: (key: string, value: string | string[]) => void;
  onReorderItem: (blockId: string, dragItemId: string, targetItemId: string, position: 'before' | 'after') => void;
}

const LABEL: Record<Block['type'], string> = {
  heading: '标题',
  paragraph: '富文本段落',
  text: '文本框',
  select: '下拉框',
  radio: '单选框',
  checkbox: '复选框',
  fieldLine: '字段行',
  textarea: '多行填写区',
  table: '表格',
  section: '分区',
  pageBreak: '分页符',
};

export const EditableValue: React.FC<{
  value: string;
  onChange?: (v: string) => void;
  className?: string;
  placeholder?: string;
  style?: React.CSSProperties;
  as?: 'span' | 'div';
  editable?: boolean;
  invalid?: boolean;
  html?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
}> = ({
  value, onChange, className, placeholder, style, as = 'span',
  editable = true, invalid, html = false, onFocus, onBlur,
}) => {
  const ref = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!editable) return;
    const el = ref.current;
    if (!el || document.activeElement === el) return;
    if (html) {
      if (el.innerHTML !== value) el.innerHTML = value;
    } else if (el.textContent !== value) {
      el.textContent = value;
    }
  }, [value, editable, html]);
  const Tag = as as 'span';
  const cls = `${className ?? ''} ${invalid ? 'input-invalid' : ''}`.trim();
  if (!editable) {
    return html
      ? <Tag className={cls} style={style} dangerouslySetInnerHTML={{ __html: value }} />
      : <Tag className={cls} style={style}>{value}</Tag>;
  }
  return (
    <Tag
      ref={ref as React.RefObject<HTMLSpanElement>}
      contentEditable
      suppressContentEditableWarning
      className={cls}
      data-placeholder={placeholder}
      style={style}
      onFocus={onFocus}
      onBlur={onBlur}
      onInput={(e) => {
        // Read synchronously: React clears e.currentTarget before deferred updaters run.
        const el = e.currentTarget;
        onChange?.(html ? el.innerHTML : el.textContent ?? '');
      }}
    />
  );
};

function blockCss(s: BlockStyle, isParagraph: boolean): React.CSSProperties {
  return {
    fontFamily: s.fontFamily,
    fontSize: `${s.fontSize}pt`,
    fontWeight: s.bold ? 700 : 400,
    fontStyle: s.italic ? 'italic' : 'normal',
    textDecoration: s.underline ? 'underline' : 'none',
    color: s.color,
    textAlign: s.align,
    lineHeight: s.lineHeight,
    marginTop: `${s.spaceBefore}mm`,
    marginBottom: `${s.spaceAfter}mm`,
    textIndent: isParagraph && s.indentMm ? `${s.indentMm}mm` : undefined,
  };
}

const alignToFlex = (align: BlockStyle['align']): React.CSSProperties['justifyContent'] =>
  align === 'center' ? 'center' : align === 'right' ? 'flex-end' : align === 'justify' ? 'space-between' : 'flex-start';

export const BlockView: React.FC<BlockViewProps> = (props) => {
  const { block, mode, selectedId, parentId, values, dropInfo, measureOnly, tableRange, errorKeys } = props;
  const actions = useEditorActions();
  const [itemDrop, setItemDrop] = useState<{ itemId: string; position: 'before' | 'after' } | null>(null);
  const design = mode === 'design';
  const selected = design && selectedId === block.id;
  const s = block.style ?? defaultStyle();
  const showBefore = dropInfo?.targetId === block.id && dropInfo.position === 'before' && dropInfo.parentId === parentId;
  const showAfter = dropInfo?.targetId === block.id && dropInfo.position === 'after' && dropInfo.parentId === parentId;

  const content = renderContent();

  function renderContent(): React.ReactNode {
    switch (block.type) {
      case 'heading': return renderHeading(block);
      case 'paragraph': return renderParagraph(block);
      case 'text': return renderTextBlock(block);
      case 'select': return renderSelect(block);
      case 'radio': return renderChoiceBlock(block, false);
      case 'checkbox': return renderChoiceBlock(block, true);
      case 'fieldLine': return renderFieldLine(block);
      case 'textarea': return renderTextarea(block);
      case 'table': return renderTable(block);
      case 'section': return renderSection(block);
      case 'pageBreak': return <div className="page-break">— 分页符 —</div>;
    }
  }

  function renderHeading(b: HeadingBlock) {
    return (
      <EditableValue
        as="div" value={b.html} html
        editable={design && !measureOnly}
        className="rt-content heading-content"
        onFocus={actions.beginEdit}
        onBlur={actions.endEdit}
        onChange={(v) => actions.liveUpdateBlock(b.id, (x) =>
          x.type === 'heading' ? { ...x, html: v } : x)}
      />
    );
  }

  function renderParagraph(b: ParagraphBlock) {
    return (
      <EditableValue
        as="div" value={b.html} html
        editable={design && !measureOnly}
        className="rt-content"
        onFocus={actions.beginEdit}
        onBlur={actions.endEdit}
        onChange={(v) => actions.liveUpdateBlock(b.id, (x) =>
          x.type === 'paragraph' ? { ...x, html: v } : x)}
      />
    );
  }

  function renderFieldLabel(
    b: TextBlock | SelectBlock | RadioBlock | CheckboxBlock,
    label: string, labelHtml: string | undefined, required: boolean | undefined,
  ) {
    const req = required ? <em className="req">*</em> : null;
    if (design && !measureOnly) {
      return (
        <>
          <EditableValue
            value={labelHtml ?? label}
            html
            onFocus={actions.beginEdit} onBlur={actions.endEdit}
            onChange={(v) => actions.liveUpdateBlock(b.id, (x) => {
              if (x.type === 'text' || x.type === 'select' || x.type === 'radio' || x.type === 'checkbox')
                return { ...x, labelHtml: v };
              return x;
            })}
          />
          {req}
        </>
      );
    }
    return (
      <span className="form-label">
        {labelHtml ? <span dangerouslySetInnerHTML={{ __html: labelHtml }} /> : label}
        {req}
      </span>
    );
  }

  function renderTextBlock(b: TextBlock) {
    const key = b.binding || b.id;
    const val = typeof values[key] === 'string' ? (values[key] as string) : '';
    const invalid = !!errorKeys?.has(key);
    const label = renderFieldLabel(b, b.label, b.labelHtml, b.required);
    if (design) {
      return (
        <div className="form-row">
          {label}
          <span className="design-field form-input" style={{ flex: 1, minWidth: '40mm' }}>
            {b.placeholder || '请输入内容'}
            {!measureOnly && <span className="binding-tag">{b.binding || '未绑定'}</span>}
          </span>
        </div>
      );
    }
    if (mode === 'preview' || measureOnly) {
      return (
        <div className="form-row">
          {label}
          <div className="form-input-preview" style={{ flex: 1 }}>{val || '\u00A0'}</div>
        </div>
      );
    }
    return (
      <div className="form-row">
        {label}
        <EditableValue
          as="div" value={val} onChange={(v) => props.onSetValue(key, v)}
          editable={!measureOnly} invalid={invalid}
          className="form-input grow-input"
          placeholder={b.placeholder || '请输入内容'}
          style={{ flex: 1, minWidth: '40mm' }}
        />
      </div>
    );
  }

  function renderSelect(b: SelectBlock) {
    const key = b.binding || b.id;
    const val = typeof values[key] === 'string' ? (values[key] as string) : '';
    const invalid = !!errorKeys?.has(key);
    const label = renderFieldLabel(b, b.label, b.labelHtml, b.required);
    if (design) {
      return (
        <div className="form-row">
          {label}
          <span className="design-field form-select-box" style={{ flex: 1, minWidth: '40mm' }}>
            {b.placeholder || '请选择'}
            <span className="select-caret">▾</span>
            {!measureOnly && <span className="binding-tag">{b.binding || '未绑定'}</span>}
          </span>
        </div>
      );
    }
    if (mode === 'preview' || measureOnly) {
      return (
        <div className="form-row">
          {label}
          <div className="form-input-preview" style={{ flex: 1 }}>{val || '\u00A0'}</div>
        </div>
      );
    }
    return (
      <div className="form-row">
        {label}
        <select
          className={`form-select-control ${invalid ? 'input-invalid' : ''}`}
          value={val}
          onChange={(e) => props.onSetValue(key, e.target.value)}
        >
          <option value="">{b.placeholder || '请选择'}</option>
          {b.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
    );
  }

  function renderChoiceBlock(b: RadioBlock | CheckboxBlock, multi: boolean) {
    const key = b.binding || b.id;
    const current = values[key];
    const selectedOpts: string[] = Array.isArray(current)
      ? current
      : typeof current === 'string' && current ? [current] : [];
    const invalid = !!errorKeys?.has(key);
    const label = renderFieldLabel(b, b.label, b.labelHtml, b.required);
    const groupCls = `choice-group ${b.inline === false ? 'vertical' : ''}`;
    const boxCls = `choice-box ${multi ? 'square' : 'round'}`;
    if (design) {
      return (
        <div className="form-row">
          {label}
          <span className={groupCls}>
            {b.options.map((o) => (
              <span key={o} className="choice-opt">
                <span className={boxCls} />{o}
              </span>
            ))}
          </span>
          {!measureOnly && <span className="binding-tag">{b.binding || '未绑定'}</span>}
        </div>
      );
    }
    if (mode === 'preview' || measureOnly) {
      return (
        <div className="form-row">
          {label}
          <span className={groupCls}>
            {b.options.map((o) => (
              <span key={o} className="choice-opt">
                <span className={`${boxCls} ${selectedOpts.includes(o) ? 'checked' : ''}`} />{o}
              </span>
            ))}
          </span>
        </div>
      );
    }
    return (
      <div className={`form-row ${invalid ? 'input-invalid' : ''}`}>
        {label}
        <span className={groupCls}>
          {b.options.map((o) => (
            <span key={o} className="choice-opt" style={{ cursor: 'pointer' }} onClick={() => {
              if (multi) {
                const next = selectedOpts.includes(o)
                  ? selectedOpts.filter((x) => x !== o)
                  : [...selectedOpts, o];
                props.onSetValue(key, next);
              } else {
                props.onSetValue(key, selectedOpts.includes(o) ? '' : o);
              }
            }}>
              <span className={`${boxCls} ${selectedOpts.includes(o) ? 'checked' : ''}`} />{o}
            </span>
          ))}
        </span>
      </div>
    );
  }

  function patchLineItem(b: FieldLineBlock, itemId: string, patch: Partial<LineItem>) {
    actions.liveUpdateBlock(b.id, (x) => x.type === 'fieldLine'
      ? { ...x, items: x.items.map((it) => it.id === itemId ? { ...it, ...patch } as LineItem : it) }
      : x);
  }

  function renderLabel(b: FieldLineBlock, item: LineItem) {
    const req = item.type !== 'text' && item.required ? <em className="req">*</em> : null;
    if (!item.label && !item.labelHtml) return req;
    if (design && !measureOnly) {
      return (
        <>
          <EditableValue
            value={item.labelHtml ?? item.label ?? ''}
            html
            onFocus={actions.beginEdit} onBlur={actions.endEdit}
            onChange={(v) => patchLineItem(b, item.id, { labelHtml: v })}
          />
          {req}
        </>
      );
    }
    return (
      <span>
        {item.labelHtml
          ? <span dangerouslySetInnerHTML={{ __html: item.labelHtml }} />
          : item.label}
        {req}
      </span>
    );
  }

  function itemDropProps(b: FieldLineBlock, item: LineItem) {
    if (!design || measureOnly) return {};
    const drop = itemDrop?.itemId === item.id
      ? (itemDrop.position === 'before' ? ' drop-before' : ' drop-after') : '';
    return {
      className: `field-line-item${drop}`,
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes('application/x-emr-item')) return;
        e.preventDefault(); e.stopPropagation();
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        setItemDrop({ itemId: item.id, position: e.clientX < rect.left + rect.width / 2 ? 'before' : 'after' });
      },
      onDrop: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes('application/x-emr-item')) return;
        e.preventDefault(); e.stopPropagation();
        setItemDrop(null);
        const raw = e.dataTransfer.getData('application/x-emr-item');
        if (!raw) return;
        try {
          const payload = JSON.parse(raw) as { blockId: string; itemId: string };
          if (payload.blockId !== b.id || payload.itemId === item.id) return;
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          props.onReorderItem(b.id, payload.itemId, item.id,
            e.clientX < rect.left + rect.width / 2 ? 'before' : 'after');
        } catch { /* ignore malformed drag payload */ }
      },
    };
  }

  function renderItemHandle(b: FieldLineBlock, item: LineItem) {
    if (!design || measureOnly) return null;
    return (
      <span
        className="item-drag"
        draggable
        title="按住拖动调整项顺序"
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData('application/x-emr-item', JSON.stringify({ blockId: b.id, itemId: item.id }));
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => setItemDrop(null)}
      >⋮⋮</span>
    );
  }

  function renderFieldLine(b: FieldLineBlock) {
    return (
      <div
        className="field-line"
        style={{ gap: `${b.gapMm}mm`, justifyContent: alignToFlex(s.align) }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setItemDrop(null);
        }}
      >
        {b.items.map((item) => renderLineItem(b, item))}
      </div>
    );
  }

  function renderLineItem(b: FieldLineBlock, item: LineItem) {
    const label = renderLabel(b, item);
    if (item.type === 'text') {
      if (design && !measureOnly) {
        return (
          <span key={item.id} data-line-item-id={item.id} {...itemDropProps(b, item)}>
            {renderItemHandle(b, item)}
            <EditableValue
              value={item.textHtml ?? item.text}
              html
              onFocus={actions.beginEdit} onBlur={actions.endEdit}
              onChange={(v) => patchLineItem(b, item.id, { textHtml: v })}
            />
          </span>
        );
      }
      return (
        <span key={item.id} className="field-line-item" data-line-item-id={item.id}>
          {item.textHtml ? <span dangerouslySetInnerHTML={{ __html: item.textHtml }} /> : item.text}
        </span>
      );
    }
    if (item.type === 'field') {
      const w = `${item.minWidthMm}mm`;
      const cls = item.boxed ? 'field-boxed' : item.underline ? 'field-underline' : '';
      const key = item.binding || item.id;
      const invalid = !!errorKeys?.has(key);
      if (design) {
        return (
          <span key={item.id} data-line-item-id={item.id} {...itemDropProps(b, item)}>
            {renderItemHandle(b, item)}
            {label}
            <span className="design-field" style={{ minWidth: w }}>
              {item.placeholder || '填写内容'}
              <span className="binding-tag">{item.binding || '未绑定'}</span>
            </span>
          </span>
        );
      }
      const val = typeof values[key] === 'string' ? (values[key] as string) : '';
      if (mode === 'preview' || measureOnly) {
        return (
          <span key={item.id} className="field-line-item" data-line-item-id={item.id}>
            {label}
            <span className={cls} style={{ display: 'inline-block', minWidth: w, minHeight: '1.2em' }}>
              {val || '\u00A0\u00A0\u00A0\u00A0'}
            </span>
          </span>
        );
      }
      return (
        <span key={item.id} className="field-line-item" data-line-item-id={item.id}>
          {label}
          <EditableValue
            value={val}
            onChange={(v) => props.onSetValue(key, v)}
            editable={!measureOnly}
            invalid={invalid}
            className={`inline-field ${cls}`}
            placeholder=" "
            style={{ minWidth: w, display: 'inline-block' }}
          />
        </span>
      );
    }
    const key = item.binding || item.id;
    const current = values[key];
    const selectedOpts: string[] = Array.isArray(current)
      ? current
      : typeof current === 'string' && current ? [current] : [];
    const invalid = !!errorKeys?.has(key);
    if (design) {
      return (
        <span key={item.id} data-line-item-id={item.id} {...itemDropProps(b, item)}>
          {renderItemHandle(b, item)}
          {label}
          <span className="choice-group">
            {item.options.map((o) => <span key={o} className="choice-opt"><span className="choice-box" />{o}</span>)}
          </span>
          <span className="binding-tag">{item.binding || '未绑定'}</span>
        </span>
      );
    }
    if (mode === 'preview' || measureOnly) {
      return (
        <span key={item.id} className="field-line-item" data-line-item-id={item.id}>
          {label}
          <span className="choice-group">
            {item.options.map((o) => (
              <span key={o} className="choice-opt">
                <span className={`choice-box ${selectedOpts.includes(o) ? 'checked' : ''}`} />{o}
              </span>
            ))}
          </span>
        </span>
      );
    }
    return (
      <span key={item.id} className={`field-line-item ${invalid ? 'input-invalid' : ''}`}>
        {label}
        <span className="choice-group">
          {item.options.map((o) => (
            <span key={o} className="choice-opt" style={{ cursor: 'pointer' }} onClick={() => {
              if (item.multi) {
                const next = selectedOpts.includes(o)
                  ? selectedOpts.filter((x) => x !== o)
                  : [...selectedOpts, o];
                props.onSetValue(key, next);
              } else {
                props.onSetValue(key, selectedOpts.includes(o) ? '' : o);
              }
            }}>
              <span className={`choice-box ${selectedOpts.includes(o) ? 'checked' : ''}`} />{o}
            </span>
          ))}
        </span>
      </span>
    );
  }

  function renderTextarea(b: TextareaBlock) {
    const labelNode = (
      <span>
        {b.labelHtml ? <span dangerouslySetInnerHTML={{ __html: b.labelHtml }} /> : b.label}
        {b.required ? <em className="req">*</em> : null}
      </span>
    );
    if (design) {
      return (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1mm' }}>
          {measureOnly ? labelNode : (
            <EditableValue
              value={b.labelHtml ?? b.label}
              html
              onFocus={actions.beginEdit} onBlur={actions.endEdit}
              onChange={(v) => actions.liveUpdateBlock(b.id, (x) =>
                x.type === 'textarea' ? { ...x, labelHtml: v } : x)}
              style={{ outline: 'none', whiteSpace: 'nowrap' }}
            />
          )}
          <div
            className="grow-input"
            style={{ minHeight: `${b.minHeightMm}mm`, flex: 1, border: '1px dashed #cbd5e1' }}
            contentEditable={!measureOnly}
            suppressContentEditableWarning
            data-placeholder="填写区（内容过多时自动向下撑开）"
          />
          {!measureOnly && <span className="binding-tag">{b.binding || '未绑定'}</span>}
        </div>
      );
    }
    const key = b.binding || b.id;
    const val = typeof values[key] === 'string' ? (values[key] as string) : '';
    const boxStyle: React.CSSProperties = {
      minHeight: `${b.minHeightMm}mm`, flex: 1, padding: '1mm 0', borderBottom: '1px solid #000',
    };
    if (mode === 'preview' || measureOnly) {
      return (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1mm' }}>
          <span style={{ whiteSpace: 'nowrap' }}>{labelNode}</span>
          <div style={boxStyle}>{val}</div>
        </div>
      );
    }
    return (
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1mm' }}>
        <span style={{ whiteSpace: 'nowrap' }}>{labelNode}</span>
        <EditableValue
          as="div" value={val} onChange={(v) => props.onSetValue(key, v)}
          editable={!measureOnly} invalid={!!errorKeys?.has(key)}
          className="grow-input"
          placeholder="在此填写，内容多时自动增高并下推后续内容"
          style={boxStyle}
        />
      </div>
    );
  }

  function renderTable(b: TableBlock) {
    const allHeader = b.rows.filter((r) => r.header);
    const allBody = b.rows.filter((r) => !r.header);
    const headerRows = tableRange && !tableRange.includeHeader ? [] : allHeader;
    const bodyRows = tableRange ? allBody.slice(tableRange.start, tableRange.end + 1) : allBody;
    const renderCell = (cell: TableCell, head: boolean, rowIdx: number, colIdx: number) => {
      const style: React.CSSProperties = { textAlign: head ? 'center' : s.align };
      const key = cell.binding || `${b.id}:${rowIdx}:${colIdx}:${cell.id}`;
      if (design) {
        return (
          <EditableValue
            as="div" value={cell.text}
            editable={!measureOnly}
            className="cell-edit" style={style}
            onFocus={actions.beginEdit} onBlur={actions.endEdit}
            onChange={(v) => actions.liveUpdateBlock(b.id, (x) => {
              if (x.type !== 'table') return x;
              return {
                ...x,
                rows: x.rows.map((r) => ({
                  ...r,
                  cells: r.cells.map((c) => c.id === cell.id ? { ...c, text: v } : c),
                })),
              };
            })}
          />
        );
      }
      const val = cell.binding
        ? (typeof values[key] === 'string' ? (values[key] as string) : '')
        : cell.text;
      if (mode === 'preview' || measureOnly || !cell.binding) return <div style={style}>{val}</div>;
      return (
        <EditableValue as="div" value={val} onChange={(v) => props.onSetValue(key, v)}
          editable={!measureOnly} invalid={!!errorKeys?.has(key)}
          className="cell-edit" style={style} />
      );
    };
    return (
      <table className="emr-table">
        <colgroup>{b.columns.map((p, i) => <col key={i} style={{ width: `${p}%` }} />)}</colgroup>
        {headerRows.length > 0 && (
          <thead>{headerRows.map((r) => (
            <tr key={r.id} data-measure-header="true">
              {r.cells.map((c, ci) => <th key={c.id} colSpan={c.colspan}>{renderCell(c, true, -1, ci)}</th>)}
            </tr>
          ))}</thead>
        )}
        <tbody>{bodyRows.map((r, ri) => (
          <tr key={r.id} data-measure-row={tableRange ? tableRange.start + ri : ri}>
            {r.cells.map((c, ci) => (
              <td key={c.id} colSpan={c.colspan}>
                {c.required && !measureOnly && design ? <em className="req">*</em> : null}
                {renderCell(c, false, tableRange ? tableRange.start + ri : ri, ci)}
              </td>
            ))}
          </tr>
        ))}</tbody>
      </table>
    );
  }

  function renderSection(b: SectionBlock) {
    return (
      <div className="section-box" data-measure-section="true">
        {design && !measureOnly ? (
          <EditableValue
            className="section-title"
            value={b.title}
            onFocus={actions.beginEdit} onBlur={actions.endEdit}
            onChange={(v) => actions.liveUpdateBlock(b.id, (x) =>
              x.type === 'section' ? { ...x, title: v } : x)}
          />
        ) : <div className="section-title" data-measure-title="true">{b.title}</div>}
        {b.blocks.map((child) => (
          <BlockView key={child.id} {...props} block={child} parentId={b.id} tableRange={undefined} />
        ))}
        {design && !measureOnly && <TailDropZone parentId={b.id} />}
      </div>
    );
  }

  function TailDropZone({ parentId: pid }: { parentId: string | null }) {
    return (
      <div className="drop-zone-tail"
        onDragOver={(e) => props.onDragOverBlock(e, '__tail__', pid)}
        onDrop={(e) => props.onDropOnBlock(e, '__tail__', pid)}
      />
    );
  }

  if (measureOnly || !design) {
    return <div className="block-wrap" style={blockCss(s, block.type === 'paragraph')} data-measure-block={block.id}>{content}</div>;
  }

  return (
    <div
      className={`block-wrap design ${selected ? 'selected' : ''}`}
      data-block-id={block.id}
      data-block-label={LABEL[block.type]}
      style={blockCss(s, block.type === 'paragraph')}
      onClick={(e) => { e.stopPropagation(); props.onSelect(block.id); }}
      onDragOver={(e) => props.onDragOverBlock(e, block.id, parentId)}
      onDragLeave={(e) => props.onDragLeaveBlock(e)}
      onDrop={(e) => props.onDropOnBlock(e, block.id, parentId)}
    >
      {showBefore && <div className="drop-indicator before" />}
      {showAfter && <div className="drop-indicator after" />}
      <div className="block-drag" draggable title="按住拖动调整块顺序"
        onDragStart={(e) => {
          e.stopPropagation();
          const box = (e.currentTarget as HTMLElement).closest('.block-wrap') as HTMLElement | null;
          if (box) {
            try { e.dataTransfer.setDragImage(box, 12, 12); } catch { /* ignore */ }
          }
          e.dataTransfer.setData('application/x-emr-move', block.id);
          e.dataTransfer.effectAllowed = 'move';
        }}>⋮⋮</div>
      <div className="block-tools" onClick={(e) => e.stopPropagation()}>
        <button title="上移" onClick={() => props.onMoveSibling(block.id, -1, parentId)}>↑</button>
        <button title="下移" onClick={() => props.onMoveSibling(block.id, 1, parentId)}>↓</button>
        <button title="在下方插入空段落" onClick={() => props.onInsertAfter(block.id, parentId)}>＋</button>
        <button title="删除块" onClick={() => props.onRemove(block.id)}>×</button>
      </div>
      {content}
    </div>
  );
};

export function findSiblingList(blocks: Block[], parentId: string | null): Block[] {
  if (!parentId) return blocks;
  const find = (list: Block[]): Block[] | null => {
    for (const b of list) {
      if (b.id === parentId && b.type === 'section') return b.blocks;
      if (b.type === 'section') {
        const sub = find(b.blocks);
        if (sub) return sub;
      }
    }
    return null;
  };
  return find(blocks) ?? blocks;
}
