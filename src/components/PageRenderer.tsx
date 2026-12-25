import React from 'react';
import { Block, SectionBlock } from '../model';
import { PageItem } from '../pagination';
import { BlockView, BlockViewProps, EditableValue, TableRange } from './BlockView';
import { useEditorActions } from '../editorContext';

type SharedProps = Omit<BlockViewProps, 'block' | 'tableRange' | 'parentId'> & {
  blocksById: Map<string, Block>;
};

export const PageRenderer: React.FC<SharedProps & { items: PageItem[] }> = ({ items, blocksById, ...rest }) => {
  const actions = useEditorActions();
  const roots: React.ReactNode[] = [];
  const stack: { children: React.ReactNode[]; blockId: string; first: boolean }[] = [
    { children: roots, blockId: '', first: true },
  ];

  for (const item of items) {
    const top = stack[stack.length - 1];
    if (item.t === 'section-start') {
      const b = blocksById.get(item.blockId) as SectionBlock | undefined;
      const title = b?.type === 'section' ? b.title : '';
      const editableTitle = rest.mode === 'design' && item.first && !rest.measureOnly;
      stack.push({
        children: [],
        blockId: item.blockId,
        first: item.first,
      });
      // stash title via a marker node handled on close
      (stack[stack.length - 1] as { title?: string }).title = item.first ? title : `${title}（续）`;
      (stack[stack.length - 1] as { editableTitle?: boolean }).editableTitle = editableTitle;
      continue;
    }
    if (item.t === 'section-end') {
      const frame = stack.pop()!;
      const f = frame as { children: React.ReactNode[]; title?: string; editableTitle?: boolean };
      const titleNode = f.editableTitle && bExists(blocksById, frame.blockId) ? (
        <EditableValue
          className="section-title"
          value={f.title ?? ''}
          onFocus={actions.beginEdit}
          onBlur={actions.endEdit}
          onChange={(v) => actions.liveUpdateBlock(frame.blockId, (x) =>
            x.type === 'section' ? { ...x, title: v } : x)}
        />
      ) : <div className="section-title">{f.title}</div>;
      stack[stack.length - 1].children.push(
        <div className="section-box" key={`${frame.blockId}:box:${item.id}`}
          data-block-id={frame.first ? frame.blockId : undefined}>
          {titleNode}
          {f.children}
        </div>,
      );
      continue;
    }
    const block = blocksById.get(item.blockId);
    if (!block) continue;
    const range: TableRange | undefined = item.t === 'table'
      ? { start: item.start, end: item.end, includeHeader: item.includeHeader }
      : undefined;
    top.children.push(
      <BlockView key={item.id} {...rest} block={block} tableRange={range}
        parentId={stack.length > 1 ? stack[stack.length - 1].blockId || null : null} />,
    );
  }
  return <>{roots}</>;
};

function bExists(map: Map<string, Block>, id: string) {
  return map.has(id);
}
