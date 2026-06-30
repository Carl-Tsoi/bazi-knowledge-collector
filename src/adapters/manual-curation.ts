/**
 * 人工整理适配器 — 读取 data/curated/*.json 并转为 KnowledgeEntry[]
 *
 * curated JSON 格式:
 * {
 *   "yong": { "officials_strong": { "l1":"...", "l2":"...", "l3":"..." }, ... },
 *   "ji": { "officials_strong": { ... }, ... },
 *   "base": { "dayGanTraits": { "甲": { "l1":"...", ... }, ... }, ... }
 * }
 */
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import type { KnowledgeEntry, BaseEntry, IKnowledgeAdapter } from '../types.js';
import type { Dimension, Favour } from '../types.js';

// 尝试多个可能的 curated 目录
function findCuratedDir(): string | null {
  const candidates = [
    join(process.cwd(), 'data', 'curated'),
    join(process.cwd(), '..', 'bazi-knowledge-collector', 'data', 'curated'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

/** 递归提取 yong/ji 条目，支持嵌套（如 spousePalace: { 用神: {l1:"..."} }） */
function extractYongJiEntries(
  dim: Dimension,
  favour: Favour,
  data: Record<string, any>,
  prefix: string,
  source: string,
): KnowledgeEntry[] {
  const entries: KnowledgeEntry[] = [];
  for (const [key, value] of Object.entries(data)) {
    const v = value as any;
    if (!v || typeof v !== 'object') continue;
    if (typeof v.l1 === 'string' && v.l1.trim()) {
      // 叶子节点：有 l1 → 生成条目
      entries.push({
        dimension: dim,
        contentKey: prefix + key,
        favour,
        l1: v.l1.trim(),
        l2: (v.l2 ?? '').trim(),
        l3: (v.l3 ?? '').trim(),
        source,
        confidence: 1,
      });
    } else {
      // 嵌套对象 → 递归
      entries.push(...extractYongJiEntries(dim, favour, v, prefix + key + '.', source));
    }
  }
  return entries;
}

export default {
  name: 'manual-curation',
  description: '从 data/curated/*.json 读取人工整理的知识条目',

  async collect(): Promise<KnowledgeEntry[]> {
    const curatedDir = findCuratedDir();
    if (!curatedDir) {
      console.log('     (curated 目录不存在，跳过)');
      return [];
    }

    const entries: KnowledgeEntry[] = [];
    const files = readdirSync(curatedDir).filter(f => f.endsWith('.json'));

    for (const file of files) {
      const dim = file.replace('.json', '') as Dimension;
      const filePath = join(curatedDir, file);

      try {
        const data = JSON.parse(readFileSync(filePath, 'utf-8'));

        // 处理 yong 和 ji 条目（支持嵌套，如 spousePalace: { 用神: {l1:"..."} }）
        for (const favour of ['yong', 'ji'] as Favour[]) {
          const favourData = data[favour];
          if (!favourData || typeof favourData !== 'object') continue;
          entries.push(...extractYongJiEntries(dim, favour, favourData, '', `curated/${file}`));
        }
      } catch (err) {
        console.warn(`     ⚠️ 解析 ${file} 失败: ${(err as Error).message}`);
      }
    }

    return entries;
  },

  async collectBase(): Promise<BaseEntry[]> {
    const curatedDir = findCuratedDir();
    if (!curatedDir) return [];

    const entries: BaseEntry[] = [];
    const files = readdirSync(curatedDir).filter(f => f.endsWith('.json'));

    for (const file of files) {
      const dim = file.replace('.json', '') as Dimension;
      const filePath = join(curatedDir, file);

      try {
        const data = JSON.parse(readFileSync(filePath, 'utf-8'));
        const baseData = data['base'];
        if (!baseData || typeof baseData !== 'object') continue;

        // base 条目可能有嵌套结构，如 dayGanTraits.甲, missingElements.木
        for (const [topKey, topValue] of Object.entries(baseData)) {
          const tv = topValue as any;

          // 如果值是一个包含 l1/l2/l3 的叶子节点
          if (tv && typeof tv.l1 === 'string') {
            entries.push({
              dimension: dim,
              contentKey: topKey,
              l1: tv.l1 ?? '',
              l2: tv.l2 ?? '',
              l3: tv.l3 ?? '',
              source: `curated/${file}`,
              confidence: 1,
            });
          }
          // 如果值是嵌套对象（如 dayGanTraits: { 甲: {l1,...}, 乙: {...} }）
          // 也处理纯字符串值（如 elementOrgans: { 木: "肝胆/筋骨" }）
          else if (tv && typeof tv === 'object') {
            for (const [subKey, subValue] of Object.entries(tv)) {
              const sv = subValue as any;
              if (typeof sv === 'string' && sv.trim()) {
                // 纯字符串值 → 作为 l1
                entries.push({
                  dimension: dim,
                  contentKey: `${topKey}.${subKey}`,
                  l1: sv.trim(),
                  l2: '',
                  l3: '',
                  source: `curated/${file}`,
                  confidence: 1,
                });
              } else if (sv && (sv.l1 || sv.l2 || sv.l3)) {
                // 有 l1/l2/l3 的对象
                entries.push({
                  dimension: dim,
                  contentKey: `${topKey}.${subKey}`,
                  l1: sv.l1 ?? '',
                  l2: sv.l2 ?? '',
                  l3: sv.l3 ?? '',
                  source: `curated/${file}`,
                  confidence: 1,
                });
              }
            }
          }
        }
      } catch { /* skip */ }
    }

    return entries;
  },
} satisfies IKnowledgeAdapter;
