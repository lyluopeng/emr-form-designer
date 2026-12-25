import React from 'react';
import { BlockType } from '../model';

const ITEMS: { type: BlockType; name: string; icon: string; desc: string }[] = [
  { type: 'heading', name: '标题', icon: 'H', desc: '大标题文字，可直接就地编辑' },
  { type: 'paragraph', name: '富文本', icon: 'T', desc: '富文本段落，拖入字段行可变文字项' },
  { type: 'text', name: '文本框', icon: '▭', desc: '单行文本输入框' },
  { type: 'textarea', name: '多行文本框', icon: '▤', desc: '自动增高，内容下推' },
  { type: 'select', name: '下拉框', icon: '▾', desc: '下拉选择控件' },
  { type: 'radio', name: '单选框', icon: '◉', desc: '单选选项组' },
  { type: 'checkbox', name: '复选框', icon: '☑', desc: '多选选项组' },
  { type: 'fieldLine', name: '字段行', icon: '≡', desc: '标签 + 输入 + 选项' },
  { type: 'table', name: '表格', icon: '▦', desc: '可增删行列，跨页重复表头' },
  { type: 'section', name: '分区框', icon: '▢', desc: '带标题的嵌套区块' },
  { type: 'pageBreak', name: '分页符', icon: '⤓', desc: '强制换页' },
];

export const Palette: React.FC<{
  onInsert: (type: BlockType) => void;
}> = ({ onInsert }) => (
  <aside className="palette no-print">
    <h3 className="panel-head">控件库 <span>拖入画布</span></h3>
    <div className="palette-grid">
      {ITEMS.map((item) => (
        <button
          key={item.type}
          className="palette-item"
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-emr-new', item.type);
            e.dataTransfer.effectAllowed = 'copy';
          }}
          onClick={() => onInsert(item.type)}
          title={item.desc}
        >
          <span className="palette-icon">{item.icon}</span>
          <span>{item.name}</span>
        </button>
      ))}
    </div>
    <p className="palette-hint">
      拖拽控件到文档任意位置，蓝色插入线表示落点；点击控件则插入到当前选中块之后。
      标题、文本框、下拉框、单选/复选框等都支持设计态就地改字、拖动调整位置。
    </p>
  </aside>
);
