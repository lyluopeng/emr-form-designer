export type PaperSize = 'A4' | 'A5' | 'B5' | 'Letter' | 'custom';
export type Orientation = 'portrait' | 'landscape';
export type Align = 'left' | 'center' | 'right' | 'justify';
export type BlockType =
  | 'heading'
  | 'paragraph'
  | 'text'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'fieldLine'
  | 'table'
  | 'section'
  | 'pageBreak';
export type EditorMode = 'design' | 'fill' | 'preview';

export interface PaperConfig {
  size: PaperSize;
  widthMm: number;
  heightMm: number;
  orientation: Orientation;
  margins: { top: number; right: number; bottom: number; left: number };
  showPageNumber?: boolean;
  pageNumberAlign?: Align;
  headerText?: string;
  footerText?: string;
}

export interface BlockStyle {
  fontFamily: string;
  fontSize: number; // pt
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
  align: Align;
  lineHeight: number;
  spaceBefore: number; // mm
  spaceAfter: number; // mm
  indentMm: number; // mm
}

export interface LineItemBase {
  id: string;
  label?: string;
  labelHtml?: string;
}
export interface LineTextItem extends LineItemBase {
  type: 'text';
  text: string;
  textHtml?: string;
}
export interface LineFieldItem extends LineItemBase {
  type: 'field';
  binding?: string;
  minWidthMm: number;
  underline: boolean;
  boxed?: boolean;
  placeholder?: string;
  required?: boolean;
}
export interface LineChoiceItem extends LineItemBase {
  type: 'choice';
  binding?: string;
  options: string[];
  multi: boolean;
  required?: boolean;
}
export type LineItem = LineTextItem | LineFieldItem | LineChoiceItem;

export interface BaseBlock {
  id: string;
  style: BlockStyle;
}
export interface HeadingBlock extends BaseBlock {
  type: 'heading';
  html: string;
}
export interface ParagraphBlock extends BaseBlock {
  type: 'paragraph';
  html: string;
}
export interface TextBlock extends BaseBlock {
  type: 'text';
  label: string;
  labelHtml?: string;
  binding?: string;
  placeholder?: string;
  required?: boolean;
}
export interface SelectBlock extends BaseBlock {
  type: 'select';
  label: string;
  labelHtml?: string;
  binding?: string;
  options: string[];
  placeholder?: string;
  required?: boolean;
}
export interface RadioBlock extends BaseBlock {
  type: 'radio';
  label: string;
  labelHtml?: string;
  binding?: string;
  options: string[];
  required?: boolean;
  inline?: boolean;
}
export interface CheckboxBlock extends BaseBlock {
  type: 'checkbox';
  label: string;
  labelHtml?: string;
  binding?: string;
  options: string[];
  required?: boolean;
  inline?: boolean;
}
export interface FieldLineBlock extends BaseBlock {
  type: 'fieldLine';
  items: LineItem[];
  gapMm: number;
}
export interface TextareaBlock extends BaseBlock {
  type: 'textarea';
  label: string;
  labelHtml?: string;
  binding?: string;
  placeholder?: string;
  minHeightMm: number;
  autoGrow: boolean;
  required?: boolean;
}
export interface TableCell {
  id: string;
  text: string;
  binding?: string;
  colspan?: number;
  required?: boolean;
}
export interface TableRow {
  id: string;
  header?: boolean;
  cells: TableCell[];
}
export interface TableBlock extends BaseBlock {
  type: 'table';
  columns: number[]; // percentage, sum = 100
  repeatHeader: boolean;
  rows: TableRow[];
}
export interface SectionBlock extends BaseBlock {
  type: 'section';
  title: string;
  blocks: Block[];
}
export interface PageBreakBlock extends BaseBlock {
  type: 'pageBreak';
}

export type Block =
  | HeadingBlock
  | ParagraphBlock
  | TextBlock
  | TextareaBlock
  | SelectBlock
  | RadioBlock
  | CheckboxBlock
  | FieldLineBlock
  | TableBlock
  | SectionBlock
  | PageBreakBlock;

export interface TemplateDoc {
  schemaVersion: 1;
  id: string;
  name: string;
  paper: PaperConfig;
  blocks: Block[];
}

export type FieldValues = Record<string, string | string[]>;

export const PAPER_PRESETS: Record<Exclude<PaperSize, 'custom'>, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  B5: { width: 176, height: 250 },
  Letter: { width: 215.9, height: 279.4 },
};

export const FONT_FAMILIES = ['宋体', '仿宋', '黑体', '楷体', '微软雅黑'];

export const uid = (prefix = 'b'): string =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

export const defaultStyle = (overrides: Partial<BlockStyle> = {}): BlockStyle => ({
  fontFamily: '宋体',
  fontSize: 10.5,
  bold: false,
  italic: false,
  underline: false,
  color: '#000000',
  align: 'left',
  lineHeight: 1.5,
  spaceBefore: 0,
  spaceAfter: 1.5,
  indentMm: 0,
  ...overrides,
});

export const contentWidthMm = (paper: PaperConfig): number =>
  paper.widthMm - paper.margins.left - paper.margins.right;

export const contentHeightMm = (paper: PaperConfig): number =>
  paper.heightMm - paper.margins.top - paper.margins.bottom;

export function createBlock(type: BlockType): Block {
  switch (type) {
    case 'heading':
      return {
        id: uid(), type, html: '标题',
        style: defaultStyle({ fontFamily: '黑体', fontSize: 16, bold: true, spaceAfter: 3 }),
      };
    case 'paragraph':
      return { id: uid(), type, html: '在此输入文字内容', style: defaultStyle() };
    case 'text':
      return {
        id: uid(), type, label: '文本框：', placeholder: '请输入内容',
        binding: `field_${Math.random().toString(36).slice(2, 6)}`,
        style: defaultStyle(),
      };
    case 'select':
      return {
        id: uid(), type, label: '下拉框：', placeholder: '请选择',
        options: ['选项一', '选项二', '选项三'],
        binding: `field_${Math.random().toString(36).slice(2, 6)}`,
        style: defaultStyle(),
      };
    case 'radio':
      return {
        id: uid(), type, label: '单选框：', options: ['选项一', '选项二'], inline: true,
        binding: `field_${Math.random().toString(36).slice(2, 6)}`,
        style: defaultStyle(),
      };
    case 'checkbox':
      return {
        id: uid(), type, label: '复选框：', options: ['选项一', '选项二'], inline: true,
        binding: `field_${Math.random().toString(36).slice(2, 6)}`,
        style: defaultStyle(),
      };
    case 'fieldLine':
      return {
        id: uid(), type, gapMm: 3, style: defaultStyle(),
        items: [
          { id: uid('i'), type: 'text', text: '项目：' },
          { id: uid('i'), type: 'field', minWidthMm: 40, underline: true, placeholder: '请输入' },
        ],
      };
    case 'textarea':
      return {
        id: uid(), type, label: '内容：', minHeightMm: 20, autoGrow: true,
        binding: `field_${Math.random().toString(36).slice(2, 6)}`,
        style: defaultStyle(),
      };
    case 'table':
      return {
        id: uid(), type, columns: [30, 70], repeatHeader: true, style: defaultStyle(),
        rows: [
          { id: uid('r'), header: true, cells: [
            { id: uid('c'), text: '列 1' }, { id: uid('c'), text: '列 2' },
          ] },
          { id: uid('r'), cells: [
            { id: uid('c'), text: '' }, { id: uid('c'), text: '' },
          ] },
        ],
      };
    case 'section':
      return {
        id: uid(), type, title: '分区标题', style: defaultStyle(),
        blocks: [createBlock('paragraph')],
      };
    case 'pageBreak':
      return { id: uid(), type, style: defaultStyle() };
  }
}

export function createDefaultTemplate(): TemplateDoc {
  return {
    schemaVersion: 1,
    id: 'tpl_outpatient_demo',
    name: '门诊病历（示例）',
    paper: {
      size: 'A4', widthMm: 210, heightMm: 297, orientation: 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
    },
    blocks: [
      {
        id: 'b_title', type: 'paragraph',
        html: '门 诊 病 历',
        style: defaultStyle({ fontFamily: '黑体', fontSize: 18, bold: true, align: 'center', spaceAfter: 6 }),
      },
      {
        id: 'b_info1', type: 'fieldLine', gapMm: 4, style: defaultStyle(),
        items: [
          { id: 'i_name', type: 'field', label: '姓名：', binding: 'patient.name', minWidthMm: 32, underline: true },
          { id: 'i_sex', type: 'choice', label: '性别：', binding: 'patient.sex', options: ['男', '女'], multi: false },
          { id: 'i_age', type: 'field', label: '年龄：', binding: 'patient.age', minWidthMm: 16, underline: true },
          { id: 'i_dept', type: 'field', label: '科别：', binding: 'patient.dept', minWidthMm: 28, underline: true },
        ],
      },
      {
        id: 'b_info2', type: 'fieldLine', gapMm: 4, style: defaultStyle({ spaceAfter: 4 }),
        items: [
          { id: 'i_no', type: 'field', label: '病历号：', binding: 'patient.no', minWidthMm: 34, underline: true },
          { id: 'i_date', type: 'field', label: '就诊日期：', binding: 'patient.visitDate', minWidthMm: 36, underline: true },
        ],
      },
      {
        id: 'b_cc', type: 'textarea', label: '主诉：', binding: 'record.chiefComplaint',
        minHeightMm: 14, autoGrow: true, style: defaultStyle(),
      },
      {
        id: 'b_hpi', type: 'textarea', label: '现病史：', binding: 'record.presentIllness',
        minHeightMm: 32, autoGrow: true, style: defaultStyle(),
      },
      {
        id: 'b_pha', type: 'textarea', label: '既往史及过敏史：', binding: 'record.allergyHistory',
        minHeightMm: 20, autoGrow: true, style: defaultStyle(),
      },
      {
        id: 'b_pe', type: 'paragraph', html: '体格检查：',
        style: defaultStyle({ bold: true, spaceBefore: 2, spaceAfter: 2 }),
      },
      {
        id: 'b_diag', type: 'table', columns: [28, 72], repeatHeader: true, style: defaultStyle({ spaceAfter: 3 }),
        rows: [
          { id: 'r_diag_h', header: true, cells: [
            { id: 'c_d1', text: 'ICD-10 编码' }, { id: 'c_d2', text: '诊断名称' },
          ] },
          { id: 'r_diag_1', cells: [
            { id: 'c_d3', text: '', binding: 'dx.1.code' }, { id: 'c_d4', text: '', binding: 'dx.1.name' },
          ] },
          { id: 'r_diag_2', cells: [
            { id: 'c_d5', text: '', binding: 'dx.2.code' }, { id: 'c_d6', text: '', binding: 'dx.2.name' },
          ] },
        ],
      },
      {
        id: 'b_plan', type: 'textarea', label: '处理意见：', binding: 'record.plan',
        minHeightMm: 26, autoGrow: true, style: defaultStyle(),
      },
      {
        id: 'b_sign', type: 'fieldLine', gapMm: 6, style: defaultStyle({ align: 'right', spaceBefore: 4 }),
        items: [
          { id: 'i_doc', type: 'field', label: '医师签名：', binding: 'record.doctor', minWidthMm: 34, underline: true },
          { id: 'i_sdate', type: 'field', label: '日期：', binding: 'record.signDate', minWidthMm: 30, underline: true },
        ],
      },
    ],
  };
}

export function createBlankTemplate(): TemplateDoc {
  return {
    schemaVersion: 1,
    id: uid('tpl'),
    name: '未命名病历模板',
    paper: {
      size: 'A4', widthMm: 210, heightMm: 297, orientation: 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
    },
    blocks: [
      {
        id: uid(), type: 'paragraph', html: '病历标题',
        style: defaultStyle({ fontFamily: '黑体', fontSize: 16, bold: true, align: 'center', spaceAfter: 5 }),
      },
    ],
  };
}

export function findBlockPath(blocks: Block[], id: string): number[] | null {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.id === id) return [i];
    if (b.type === 'section') {
      const sub = findBlockPath(b.blocks, id);
      if (sub) return [i, ...sub];
    }
  }
  return null;
}

export function getBlock(blocks: Block[], id: string | null): Block | null {
  if (!id) return null;
  const path = findBlockPath(blocks, id);
  if (!path) return null;
  let list = blocks;
  let current: Block | undefined;
  for (const idx of path) {
    current = list[idx];
    if (!current) return null;
    if (current.type === 'section') list = current.blocks;
  }
  return current ?? null;
}

export function findParentId(blocks: Block[], id: string | null): string | null {
  if (!id) return null;
  for (const b of blocks) {
    if (b.type === 'section') {
      if (b.blocks.some((c) => c.id === id)) return b.id;
      const deeper = findParentId(b.blocks, id);
      if (deeper) return deeper;
    }
  }
  return null;
}

export function mapBlocks(blocks: Block[], fn: (b: Block) => Block): Block[] {
  return blocks.map((b) => {
    if (b.type === 'section') return { ...fn(b), blocks: mapBlocks(b.blocks, fn) } as SectionBlock;
    return fn(b);
  });
}

export function updateBlock(blocks: Block[], id: string, updater: (b: Block) => Block): Block[] {
  return blocks.map((b) => {
    if (b.id === id) return updater(b);
    if (b.type === 'section') return { ...b, blocks: updateBlock(b.blocks, id, updater) };
    return b;
  });
}

export function removeBlock(blocks: Block[], id: string): Block[] {
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => (b.type === 'section' ? { ...b, blocks: removeBlock(b.blocks, id) } : b));
}

export function insertBlock(
  blocks: Block[],
  targetId: string | null,
  position: 'before' | 'after',
  block: Block,
  parentId: string | null = null,
): Block[] {
  if (parentId) {
    return blocks.map((b) => {
      if (b.id === parentId && b.type === 'section') {
        const list = [...b.blocks];
        const idx = targetId ? list.findIndex((x) => x.id === targetId) : -1;
        if (idx >= 0) list.splice(position === 'before' ? idx : idx + 1, 0, block);
        else list.push(block);
        return { ...b, blocks: list };
      }
      if (b.type === 'section') return { ...b, blocks: insertBlock(b.blocks, targetId, position, block, parentId) };
      return b;
    });
  }
  if (!targetId) return [...blocks, block];
  const idx = blocks.findIndex((b) => b.id === targetId);
  if (idx >= 0) {
    const next = [...blocks];
    next.splice(position === 'before' ? idx : idx + 1, 0, block);
    return next;
  }
  return [...blocks, block];
}

export function moveBlock(
  blocks: Block[], dragId: string, targetId: string, position: 'before' | 'after',
  parentId: string | null = null,
): Block[] {
  if (dragId === targetId) return blocks;
  const dragged = getBlock(blocks, dragId);
  if (!dragged) return blocks;
  const without = removeBlock(blocks, dragId);
  return insertBlock(without, targetId, position, dragged, parentId);
}

export interface RequiredField {
  key: string;
  label: string;
  blockId: string;
}

export function collectRequired(doc: TemplateDoc): RequiredField[] {
  const out: RequiredField[] = [];
  const walk = (blocks: Block[]) => {
    for (const b of blocks) {
      if (b.type === 'fieldLine') {
        for (const it of b.items) {
          if (it.type !== 'text' && it.required && (it.binding || it.label)) {
            out.push({ key: it.binding || it.id, label: `${it.label || ''}${it.type === 'choice' ? '选项' : '字段'}`.trim() || '未命名字段', blockId: b.id });
          }
        }
      } else if (b.type === 'textarea' && b.required && (b.binding || b.label)) {
        out.push({ key: b.binding || b.id, label: b.label || '填写区', blockId: b.id });
      } else if ((b.type === 'text' || b.type === 'select' || b.type === 'radio' || b.type === 'checkbox')
        && b.required && (b.binding || b.label)) {
        out.push({ key: b.binding || b.id, label: b.label || '填写项', blockId: b.id });
      } else if (b.type === 'table') {
        for (const r of b.rows) for (const c of r.cells) {
          if (c.required && c.binding) out.push({ key: c.binding, label: `表格单元格(${c.binding})`, blockId: b.id });
        }
      } else if (b.type === 'section') walk(b.blocks);
    }
  };
  walk(doc.blocks);
  return out;
}

export function validateValues(doc: TemplateDoc, values: FieldValues): RequiredField[] {
  return collectRequired(doc).filter((f) => {
    const v = values[f.key];
    if (Array.isArray(v)) return v.length === 0;
    return !v || !String(v).trim();
  });
}

export function validateTemplate(input: unknown): { ok: true; doc: TemplateDoc } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: '文件内容不是有效对象' };
  const o = input as Record<string, unknown>;
  if (o.schemaVersion !== 1) return { ok: false, error: '不支持的 schemaVersion（需要 1）' };
  if (!o.paper || typeof o.paper !== 'object') return { ok: false, error: '缺少 paper 纸张配置' };
  const paper = o.paper as Record<string, unknown>;
  if (typeof paper.widthMm !== 'number' || typeof paper.heightMm !== 'number')
    return { ok: false, error: '纸张宽高必须为数字（mm）' };
  if (!paper.margins || typeof paper.margins !== 'object') return { ok: false, error: '缺少页边距配置' };
  if (!Array.isArray(o.blocks)) return { ok: false, error: 'blocks 必须是数组' };

  const validTypes: BlockType[] = [
    'heading', 'paragraph', 'text', 'textarea', 'select', 'radio', 'checkbox',
    'fieldLine', 'table', 'section', 'pageBreak',
  ];
  const checkBlocks = (list: unknown[]): string | null => {
    for (const b of list) {
      if (!b || typeof b !== 'object') return '存在无效块';
      const item = b as Record<string, unknown>;
      if (typeof item.id !== 'string' || !validTypes.includes(item.type as BlockType))
        return `无效的块类型或 id：${String(item.type)}`;
      if (item.type === 'section' && !Array.isArray(item.blocks)) return '分区块缺少 blocks';
      if (item.type === 'section') {
        const err = checkBlocks(item.blocks as unknown[]);
        if (err) return err;
      }
      if (item.type === 'table' && (!Array.isArray(item.columns) || !Array.isArray(item.rows)))
        return '表格块缺少 columns 或 rows';
      if (item.type === 'fieldLine' && !Array.isArray(item.items)) return '字段行缺少 items';
      if ((item.type === 'select' || item.type === 'radio' || item.type === 'checkbox')
        && !Array.isArray(item.options)) return `${String(item.type)} 缺少 options`;
    }
    return null;
  };
  const err = checkBlocks(o.blocks);
  if (err) return { ok: false, error: err };
  return { ok: true, doc: input as TemplateDoc };
}
