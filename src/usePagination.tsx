import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Block, EditorMode, FieldValues, TemplateDoc, contentHeightMm, contentWidthMm } from './model';
import { PageData, UnitMeasure, MeasureMap, paginate } from './pagination';
import { BlockView, BlockViewProps } from './components/BlockView';

const MM = 3.7795275591;
const noop = () => {};

export function usePagination(
  doc: TemplateDoc, values: FieldValues, mode: EditorMode, errorKeys: Set<string>, enabled: boolean,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<PageData[]>([]);
  const [measures, setMeasures] = useState<MeasureMap>({});
  const raf = useRef<number | null>(null);

  const measureNode = (
    <div ref={hostRef} className="measure-host" style={{ width: `${contentWidthMm(doc.paper)}mm` }}>
      {doc.blocks.map((b: Block) => {
        const props: BlockViewProps = {
          block: b, mode, selectedId: null, parentId: null, values, dropInfo: null,
          measureOnly: true, errorKeys,
          onSelect: noop, onRemove: noop, onInsertAfter: noop, onMoveSibling: noop,
          onDragOverBlock: noop, onDragLeaveBlock: noop, onDropOnBlock: noop, onSetValue: noop,
          onReorderItem: noop,
        };
        return <BlockView key={b.id} {...props} />;
      })}
    </div>
  );

  const recompute = useCallback(() => {
    const host = hostRef.current;
    if (!host) return;
    const map: MeasureMap = {};
    host.querySelectorAll<HTMLElement>('[data-measure-block]').forEach((el) => {
      const id = el.dataset.measureBlock;
      if (!id) return;
      const cs = getComputedStyle(el);
      const total = el.getBoundingClientRect().height
        + parseFloat(cs.marginTop || '0') + parseFloat(cs.marginBottom || '0');
      const entry: UnitMeasure = { total };
      const bodyRows = el.querySelectorAll<HTMLTableRowElement>('tr[data-measure-row]');
      if (bodyRows.length) entry.rows = Array.from(bodyRows).map((tr) => tr.getBoundingClientRect().height);
      const headRows = el.querySelectorAll<HTMLTableRowElement>('tr[data-measure-header]');
      if (headRows.length) entry.headerHeight = Array.from(headRows).reduce((s, tr) => s + tr.getBoundingClientRect().height, 0);
      const title = el.querySelector<HTMLElement>('[data-measure-title]');
      const section = el.querySelector<HTMLElement>('[data-measure-section]');
      if (title && section) {
        entry.titleHeight = title.getBoundingClientRect().height;
        const children = Array.from(el.querySelectorAll<HTMLElement>('[data-measure-block]'))
          .filter((child) => child.parentElement === section);
        const childrenTotal = children.reduce((sum, child) => {
          const ccs = getComputedStyle(child);
          return sum + child.getBoundingClientRect().height
            + parseFloat(ccs.marginTop || '0') + parseFloat(ccs.marginBottom || '0');
        }, 0);
        entry.padVert = Math.max(4, section.getBoundingClientRect().height - entry.titleHeight - childrenTotal);
      }
      map[id] = entry;
    });
    const available = (contentHeightMm(doc.paper) - 2) * MM;
    setMeasures(map);
    setPages(paginate(doc.blocks, map, available));
  }, [doc]);

  useLayoutEffect(() => {
    if (!enabled) return;
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(recompute);
    return () => { if (raf.current !== null) cancelAnimationFrame(raf.current); };
  }, [doc, values, mode, enabled, errorKeys, recompute]);

  return { pages, measures, measureNode };
}
