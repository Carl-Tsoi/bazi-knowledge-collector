/**
 * Pipeline 编排器 — 顺序执行: adapters → normalizer → dedupe → writer
 */
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { KnowledgeEntry, BaseEntry, PipelineConfig, PipelineResult } from '../types.js';
import { ENGINE_KEYS, yongKeysFor, jiKeysFor, totalRequired, DIM_NAMES } from '../engine-keys.js';
import { normalizeEntries, normalizeBaseEntries } from './normalizer.js';
import { deduplicateEntries } from './dedupe.js';
import { writeOutput } from '../writers/split-by-favour.js';

// 懒加载适配器
async function loadAdapters(names?: string[]): Promise<Array<{
  name: string;
  collect(): Promise<KnowledgeEntry[]>;
  collectBase?(): Promise<BaseEntry[]>;
}>> {
  const adapters: Array<any> = [];

  const allAvailable: Array<{
    name: string;
    module: string;
  }> = [
    { name: 'manual-curation', module: '../adapters/manual-curation.js' },
    { name: 'classical-texts', module: '../adapters/classical-texts.js' },
    { name: 'web-research', module: '../adapters/web-research.js' },
  ];

  for (const a of allAvailable) {
    if (names && !names.includes(a.name)) continue;
    try {
      const mod = await import(a.module);
      adapters.push(mod.default ?? mod);
    } catch (err) {
      console.warn(`  ⚠️  跳过适配器 ${a.name}: ${(err as Error).message}`);
    }
  }

  return adapters;
}

export async function runPipeline(config: PipelineConfig): Promise<PipelineResult> {
  const {
    outputPath = '../bazi-destiny/packages/knowledge-base/src/specialty',
    minConfidence = 0,
    deduplicate = true,
    dimensions,
    favour,
  } = config;

  // 确保输出目录存在
  if (!existsSync(outputPath)) mkdirSync(outputPath, { recursive: true });

  // ── 1. 运行适配器 ──────────────────────────────
  console.log('\n📡 运行适配器...');
  const adapters = await loadAdapters(config.adapters);
  const sourceNames = adapters.map(a => a.name);

  let allEntries: KnowledgeEntry[] = [];
  let allBaseEntries: BaseEntry[] = [];

  for (const adapter of adapters) {
    console.log(`   ▶ ${adapter.name}`);
    try {
      const entries = await adapter.collect();
      console.log(`     → ${entries.length} 条知识条目`);
      allEntries.push(...entries);

      if (adapter.collectBase) {
        const base = await adapter.collectBase();
        console.log(`     → ${base.length} 条 base 条目`);
        allBaseEntries.push(...base);
      }
    } catch (err) {
      console.warn(`   ⚠️ 适配器 ${adapter.name} 出错: ${(err as Error).message}`);
    }
  }

  // ── 2. 过滤 ────────────────────────────────────
  if (minConfidence > 0) {
    const before = allEntries.length;
    allEntries = allEntries.filter(e => (e.confidence ?? 1) >= minConfidence);
    console.log(`\n🔍 置信度过滤 (≥${minConfidence}): ${allEntries.length}/${before}`);
  }

  if (dimensions && dimensions.length > 0) {
    allEntries = allEntries.filter(e => dimensions.includes(e.dimension));
    allBaseEntries = allBaseEntries.filter(e => dimensions.includes(e.dimension));
    console.log(`🔍 维度过滤: ${allEntries.length} 条`);
  }

  if (favour) {
    allEntries = allEntries.filter(e => e.favour === favour);
    console.log(`🔍 喜忌过滤 (${favour}): ${allEntries.length} 条`);
  }

  // ── 3. 规范化 ──────────────────────────────────
  const entries = normalizeEntries(allEntries);
  const baseEntries = normalizeBaseEntries(allBaseEntries);
  console.log(`\n📋 规范化: ${entries.length} 条知识条目, ${baseEntries.length} 条 base 条目`);

  // ── 4. 去重 ────────────────────────────────────
  let finalEntries = entries;
  let duped = 0;
  if (deduplicate) {
    const result = deduplicateEntries(entries);
    finalEntries = result.entries;
    duped = result.removed;
    console.log(`🔗 去重: 移除 ${duped} 条重复`);
  }

  // ── 5. 覆盖率分析 ──────────────────────────────
  const coverage = computeCoverage(finalEntries, baseEntries);

  // ── 5b. 写入 GAPS.md（destiny 的同步信道）─────────
  writeGapsReport(coverage);

  // ── 6. 写入输出 ────────────────────────────────
  console.log(`\n📝 写入输出到 ${outputPath}/content/ ...`);
  writeOutput(outputPath, finalEntries, baseEntries);

  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      sourceAdapters: sourceNames,
      totalEntries: finalEntries.length,
      totalBaseEntries: baseEntries.length,
      dimensionsCovered: Object.values(coverage.byDimension).filter(c => c.filled > 0).length,
    },
    entries: finalEntries,
    baseEntries,
    coverage,
  };
}

// ── 覆盖率 ────────────────────────────────────────

function computeCoverage(
  entries: KnowledgeEntry[],
  baseEntries: BaseEntry[],
) {
  let total = 0;
  let filled = 0;
  const missing: Array<{ dimension: any; contentKey: string; favour: any }> = [];
  const byDimension: Record<string, { total: number; filled: number }> = {};

  // 从实际条目生成覆盖
  const filledSet = new Set<string>();
  for (const e of entries) {
    filledSet.add(`${e.dimension}|${e.favour}|${e.contentKey}`);
  }
  for (const b of baseEntries) {
    filledSet.add(`${b.dimension}|base|${b.contentKey}`);
  }

  for (const spec of ENGINE_KEYS) {
    let dimTotal = 0;
    let dimFilled = 0;

    // yong.json 需要的: sharedKeys + yongOnlyKeys
    for (const key of yongKeysFor(spec)) {
      dimTotal++;
      const sig = `${spec.dimension}|yong|${key}`;
      if (filledSet.has(sig)) dimFilled++;
      else missing.push({ dimension: spec.dimension, contentKey: key, favour: 'yong' as any });
    }
    // ji.json 需要的: sharedKeys + jiOnlyKeys
    for (const key of jiKeysFor(spec)) {
      dimTotal++;
      const sig = `${spec.dimension}|ji|${key}`;
      if (filledSet.has(sig)) dimFilled++;
      else missing.push({ dimension: spec.dimension, contentKey: key, favour: 'ji' as any });
    }
    // base.json — 支持嵌套 key (如 dayGanTraits.甲)
    for (const key of spec.baseKeys) {
      dimTotal++;
      const fullSig = `${spec.dimension}|base|${key}`;
      // 检查是否有精确匹配或子键匹配
      const hasMatch = filledSet.has(fullSig) ||
        [...filledSet].some(sig => sig.startsWith(fullSig + '.'));
      if (hasMatch) dimFilled++;
      else missing.push({ dimension: spec.dimension, contentKey: key, favour: 'base' as any });
    }

    total += dimTotal;
    filled += dimFilled;
    byDimension[spec.dimension] = { total: dimTotal, filled: dimFilled };
  }

  return { total, filled, missing, byDimension };
}

// ── GAPS.md 同步信道 ─────────────────────────────

function writeGapsReport(coverage: { total: number; filled: number; missing: Array<{ dimension: string; contentKey: string; favour: string }> }): void {
  const gapsPath = join(process.cwd(), 'GAPS.md');
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const hasGaps = coverage.missing.length > 0;

  const syncData = coverage.missing.map(m => ({
    dimension: m.dimension,
    section: m.favour === 'base' ? 'base' : m.favour,
    key: m.contentKey,
    priority: 'P0' as const,
    issue: `内容缺口: ${m.favour}/${m.contentKey} 不存在或为空`,
    direction: `新增 ${m.favour}/${m.contentKey} 内容（l1/l2/l3）`,
  }));

  const lines = [
    '# Collector 缺口报告',
    '',
    `> 自动生成于 ${now}`,
    '> bazi-destiny 引擎扫描 → collector 产出对比',
    '> 用法: `npx tsx src/index.ts --sync` 自动补齐所有缺口',
    '',
    `<!-- SYNC-DATA`,
    JSON.stringify(syncData, null, 2),
    'SYNC-DATA -->',
    '',
    '---',
  ];

  if (hasGaps) {
    lines.push(`## ⚠️ ${coverage.missing.length} 个缺口`);
    lines.push('');

    // 按维度分组
    const grouped: Record<string, typeof coverage.missing> = {};
    for (const m of coverage.missing) {
      (grouped[m.dimension] ??= []).push(m);
    }

    for (const [dim, items] of Object.entries(grouped)) {
      const dimName = DIM_NAMES[dim] ?? dim;
      lines.push(`### ${dim} (${dimName})`);
      lines.push('');
      lines.push('| 文件 | Key | 优先级 |');
      lines.push('|------|-----|--------|');
      for (const item of items) {
        const file = item.favour === 'base' ? 'base.json' : `${item.favour}.json`;
        lines.push(`| ${file} | \`${item.contentKey}\` | P0 |`);
      }
      lines.push('');
    }
  } else {
    lines.push('## ✅ 全部覆盖，无缺口');
    lines.push('');
  }

  lines.push('### 状态');
  lines.push(`- **总计缺口**: ${coverage.missing.length}`);
  lines.push(`- **覆盖率**: ${coverage.filled}/${coverage.total} (${((coverage.filled/coverage.total)*100).toFixed(0)}%)`);
  lines.push(`- **最后检查**: ${now}`);
  lines.push(`- **同步状态**: ${hasGaps ? '⚠️ 待同步（运行 --sync）' : '✅ 已同步'}`);

  writeFileSync(gapsPath, lines.join('\n'), 'utf-8');
}
