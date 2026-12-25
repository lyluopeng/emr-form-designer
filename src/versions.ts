import { TemplateDoc, uid } from './model';

export interface VersionRecord {
  id: string;
  label: string;
  note: string;
  savedAt: string;
  doc: TemplateDoc;
  published?: boolean;
}

const KEY = 'emr_designer_versions_v1';

export function loadVersions(): VersionRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

export function saveVersions(list: VersionRecord[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* quota */ }
}

export function makeVersion(doc: TemplateDoc, label: string, note = '', published = false): VersionRecord {
  return {
    id: uid('v'),
    label: label.trim() || `版本 ${new Date().toLocaleString('zh-CN')}`,
    note: note.trim(),
    savedAt: new Date().toLocaleString('zh-CN'),
    published,
    doc: JSON.parse(JSON.stringify(doc)) as TemplateDoc,
  };
}

export function countBlocks(doc: TemplateDoc): number {
  const walk = (list: TemplateDoc['blocks']): number =>
    list.reduce((s, b) => s + 1 + (b.type === 'section' ? walk(b.blocks) : 0), 0);
  return walk(doc.blocks);
}
