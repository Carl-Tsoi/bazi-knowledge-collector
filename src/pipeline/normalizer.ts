/**
 * 规范化 — 校验必填字段、trim、去空值
 */
import type { KnowledgeEntry, BaseEntry } from '../types.js';

/** 校验并清理 KnowledgeEntry */
export function normalizeEntries(raw: KnowledgeEntry[]): KnowledgeEntry[] {
  const valid: KnowledgeEntry[] = [];

  for (const e of raw) {
    // 必填字段检查
    if (!e.dimension) continue;
    if (!e.contentKey) continue;
    if (!e.favour) continue;
    if (!e.l1 || !e.l1.trim()) continue;

    const entry: KnowledgeEntry = {
      dimension: e.dimension,
      contentKey: e.contentKey.trim(),
      favour: e.favour,
      l1: e.l1.trim(),
      l2: (e.l2 ?? '').trim(),
      l3: (e.l3 ?? '').trim(),
      source: e.source?.trim(),
      confidence: e.confidence ?? 1,
    };

    // 至少要有 l1（标题句），l2 和 l3 可以为空
    if (entry.l1.length > 0) {
      valid.push(entry);
    }
  }

  return valid;
}

/** 校验并清理 BaseEntry */
export function normalizeBaseEntries(raw: BaseEntry[]): BaseEntry[] {
  const valid: BaseEntry[] = [];

  for (const e of raw) {
    if (!e.dimension || !e.contentKey) continue;
    if (!e.l1 && !e.l2 && !e.l3) continue;

    valid.push({
      dimension: e.dimension,
      contentKey: e.contentKey.trim(),
      l1: (e.l1 ?? '').trim(),
      l2: (e.l2 ?? '').trim(),
      l3: (e.l3 ?? '').trim(),
      source: e.source?.trim(),
      confidence: e.confidence ?? 1,
    });
  }

  return valid;
}
