import React from 'react';
import { BlockType } from '../model';

const ITEMS: { type: BlockType; name: string; icon: string; desc: string }[] = [
  { type: 'paragraph', name: '文字 / 标题', icon: 'T', desc: '富文本段落' },
  { type: 'fieldLine', name: '字段行', icon: '≡', desc: '标签 + 输入 + 选项' },
  { type: 'textarea', name: '多行填写区', icon: '▤', desc: '自动增高，内容下推' },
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
      填写区与表格行高为最小高度，内容增多时自动向下撑开。
    </p>
  </aside>
);
