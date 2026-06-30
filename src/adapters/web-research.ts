/**
 * 网络搜索适配器 — WebSearch + WebFetch → AI 提取结构化知识
 *
 * 对每个 (Dimension, Star, Favour, Strength) 组合：
 * 1. WebSearch: "{十神}为{喜/忌} {维度}"
 * 2. WebFetch 抓取前几篇结果
 * 3. Claude 提取 → KnowledgeEntry
 *
 * 注意：此适配器需要 Claude/LLM 配合使用，CLI 模式下生成搜索提示
 * 实际运行时配合 /web-search 和上下文提取。
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { ENGINE_KEYS, DIM_NAMES, OFFSET_NAMES } from '../engine-keys.js';
import type { KnowledgeEntry, IKnowledgeAdapter, Dimension, Favour } from '../types.js';

/** 生成搜索查询词 */
export function buildSearchQueries(
  dimension: Dimension,
  starCn: string,
  favour: Favour,
): string[] {
  const dimName = DIM_NAMES[dimension] ?? dimension;
  const fc = favour === 'yong' ? '为用神' : '为忌神';

  return [
    `${starCn}${fc} ${dimName}`,
    `八字${dimName} ${starCn}${favour === 'yong' ? '喜' : '忌'}`,
    `${starCn}${fc} 命理分析`,
  ];
}

/** 为所有缺口生成搜索任务 */
export function buildSearchTasks(
  existingEntries: KnowledgeEntry[],
): Array<{ dimension: Dimension; starCn: string; favour: Favour; contentKey: string }> {
  const filled = new Set<string>();
  for (const e of existingEntries) {
    filled.add(`${e.dimension}|${e.contentKey}|${e.favour}`);
  }

  const tasks: Array<{ dimension: Dimension; starCn: string; favour: Favour; contentKey: string }> = [];

  for (const spec of ENGINE_KEYS) {
    for (const key of spec.yongJiKeys) {
      for (const f of ['yong', 'ji'] as Favour[]) {
        const sig = `${spec.dimension}|${key}|${f}`;
        if (!filled.has(sig)) {
          // 从 key 中提取十神中文名
          const starCn = inferStarName(key);
          tasks.push({
            dimension: spec.dimension as Dimension,
            starCn,
            favour: f,
            contentKey: key,
          });
        }
      }
    }
  }

  return tasks;
}

function inferStarName(key: string): string {
  if (key.includes('官杀') || key.includes('officials')) return '官杀';
  if (key.includes('印星') || key.includes('印') || key.includes('seals')) return '印星';
  if (key.includes('财星') || key.includes('财') || key.includes('wealth')) return '财星';
  if (key.includes('食伤') || key.includes('食') || key.includes('output')) return '食伤';
  if (key.includes('比劫') || key.includes('peers')) return '比劫';
  if (key.includes('spouse')) return '配偶星';
  return key;
}

/** 从搜索结果 JSON 加载已提取的知识 */
function loadSearchResults(): KnowledgeEntry[] {
  const resultsDir = join(process.cwd(), 'data', 'web-results');
  if (!existsSync(resultsDir)) return [];

  const entries: KnowledgeEntry[] = [];
  const { readdirSync: ls } = require('fs');
  for (const file of ls(resultsDir)) {
    if (!file.endsWith('.json')) continue;
    try {
      const data = JSON.parse(readFileSync(join(resultsDir, file), 'utf-8'));
      if (Array.isArray(data)) {
        for (const e of data) {
          if (e.l1 && e.dimension && e.contentKey) {
            entries.push(e as KnowledgeEntry);
          }
        }
      }
    } catch { /* skip */ }
  }
  return entries;
}

export default {
  name: 'web-research',
  description: 'WebSearch → WebFetch → AI 提取结构化知识',

  async collect(): Promise<KnowledgeEntry[]> {
    // 先尝试加载已缓存的结果
    const cached = loadSearchResults();
    if (cached.length > 0) {
      console.log(`     (加载 ${cached.length} 条缓存结果)`);
      return cached;
    }

    // 无缓存时，生成搜索任务清单
    const tasks = buildSearchTasks([]);
    const tasksDir = join(process.cwd(), 'data');
    if (!existsSync(tasksDir)) mkdirSync(tasksDir, { recursive: true });
    writeFileSync(
      join(tasksDir, 'search-tasks.json'),
      JSON.stringify(tasks, null, 2),
      'utf-8',
    );

    console.log(`     ⚠️  无缓存，已生成 ${tasks.length} 个搜索任务到 data/search-tasks.json`);
    console.log('     → 运行 /web-search 完成搜索后将结果存入 data/web-results/*.json');

    return [];
  },
} satisfies IKnowledgeAdapter;
