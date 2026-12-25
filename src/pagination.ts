import { Block, TableBlock } from './model';

export interface UnitMeasure {
  total: number;          // outer height including vertical margins, px
  headerHeight?: number;  // table thead total height, px
  rows?: number[];        // table tbody row heights, px
  titleHeight?: number;   // section title height, px
  padVert?: number;       // section vertical padding + border, px
}

export type MeasureMap = Record<string, UnitMeasure>;

export type PageItem =
  | { t: 'block'; id: string; blockId: string }
  | { t: 'table'; id: string; blockId: string; start: number; end: number; includeHeader: boolean }
  | { t: 'section-start'; id: string; blockId: string; first: boolean }
  | { t: 'section-end'; id: string; blockId: string };

export interface PageData {
  index: number;
  items: PageItem[];
  overflow: boolean;
}

interface LayoutCtx {
  available: number;
  pages: PageItem[][];
  current: PageItem[];
  used: number;
  overflowPages: Set<number>;
  stack: { blockId: string; pad: number; key: string }[];
}

function newPage(ctx: LayoutCtx) {
  ctx.pages.push(ctx.current);
  ctx.current = [];
  ctx.used = 0;
  for (const s of ctx.stack) {
    ctx.current.push({ t: 'section-start', id: `${s.key}:cont:${ctx.pages.length}`,
      blockId: s.blockId, first: false });
    ctx.used += s.pad;
  }
}

function place(ctx: LayoutCtx, item: PageItem, height: number, minGuard = 0) {
  if (ctx.current.length > 0 && ctx.used + Math.max(height, minGuard) > ctx.available) newPage(ctx);
  ctx.current.push(item);
  ctx.used += height;
  if (ctx.used > ctx.available + 1) ctx.overflowPages.add(ctx.pages.length);
}

function layoutTable(ctx: LayoutCtx, b: TableBlock, m: UnitMeasure | undefined) {
  const rows = m?.rows ?? [];
  const headerH = m?.headerHeight ?? 0;
  if (!rows.length) { place(ctx, { t: 'block', id: `${b.id}:empty`, blockId: b.id }, m?.total ?? 30); return; }
  let idx = 0;
  let first = true;
  while (idx < rows.length) {
    const needHeader = first || b.repeatHeader;
    const hCost = needHeader ? headerH : 0;
    if (ctx.current.length > 0 && ctx.used + hCost + rows[idx] > ctx.available) newPage(ctx);
    if (hCost > 0) ctx.used += hCost;
    let end = idx;
    let sum = rows[idx];
    while (end + 1 < rows.length && ctx.used + sum + rows[end + 1] <= ctx.available) {
      end += 1;
      sum += rows[end];
    }
    ctx.current.push({
      t: 'table', id: `${b.id}:${idx}:${end}:${ctx.pages.length}`,
      blockId: b.id, start: idx, end, includeHeader: needHeader,
    });
    ctx.used += sum;
    if (ctx.used > ctx.available + 1) ctx.overflowPages.add(ctx.pages.length);
    idx = end + 1;
    first = false;
  }
}

function layoutBlocks(ctx: LayoutCtx, blocks: Block[], measures: MeasureMap) {
  for (const b of blocks) {
    const m = measures[b.id];
    if (!m) continue;
    if (b.type === 'table') { layoutTable(ctx, b, m); continue; }
    if (b.type === 'section') {
      const pad = m.padVert ?? 12;
      const titleH = m.titleHeight ?? 18;
      const overhead = pad + titleH;
      if (ctx.current.length > 0 && ctx.used + overhead + 16 > ctx.available) newPage(ctx);
      ctx.current.push({
        t: 'section-start', id: `${b.id}:start:${ctx.pages.length}`,
        blockId: b.id, first: true,
      });
      ctx.used += overhead;
      ctx.stack.push({ blockId: b.id, pad, key: b.id });
      layoutBlocks(ctx, b.blocks, measures);
      ctx.stack.pop();
      ctx.current.push({ t: 'section-end', id: `${b.id}:end:${ctx.pages.length}`, blockId: b.id });
      ctx.used += pad;
      continue;
    }
    place(ctx, { t: 'block', id: `${b.id}:${ctx.pages.length}`, blockId: b.id }, m.total);
  }
}

export function paginate(
  blocks: Block[],
  measures: MeasureMap,
  availablePx: number,
): PageData[] {
  const ctx: LayoutCtx = {
    available: Math.max(120, availablePx),
    pages: [],
    current: [],
    used: 0,
    overflowPages: new Set(),
    stack: [],
  };
  layoutBlocks(ctx, blocks, measures);
  if (ctx.current.length > 0 || ctx.pages.length === 0) ctx.pages.push(ctx.current);
  return ctx.pages.map((items, index) => ({ index, items, overflow: ctx.overflowPages.has(index) }));
}
