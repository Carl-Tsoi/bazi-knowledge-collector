/**
 * 去重 — 按 (dimension, contentKey, favour) 去重
 * 保留置信度最高或最新的条目
 */
import type { KnowledgeEntry } from '../types.js';

export function deduplicateEntries(entries: KnowledgeEntry[]): {
  entries: KnowledgeEntry[];
  removed: number;
} {
  const map = new Map<string, KnowledgeEntry>();

  for (const e of entries) {
    const key = `${e.dimension}|${e.contentKey}|${e.favour}`;
    const existing = map.get(key);

    if (!existing) {
      map.set(key, e);
    } else {
      // 保留置信度更高的
      const existingConf = existing.confidence ?? 1;
      const newConf = e.confidence ?? 1;
      if (newConf > existingConf) {
        map.set(key, e);
      } else if (newConf === existingConf) {
        // 置信度相同，保留 l2/l3 更完整的
        const existingLen = (existing.l2?.length ?? 0) + (existing.l3?.length ?? 0);
        const newLen = (e.l2?.length ?? 0) + (e.l3?.length ?? 0);
        if (newLen > existingLen) {
          map.set(key, e);
        }
      }
    }
  }

  const unique = Array.from(map.values());
  return { entries: unique, removed: entries.length - unique.length };
}
