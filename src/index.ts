#!/usr/bin/env node
/**
 * bazi-knowledge-collector CLI
 *
 * 用法:
 *   npx tsx src/index.ts --stats                           # 覆盖率统计
 *   npx tsx src/index.ts --source manual-curation           # 读取人工整理数据
 *   npx tsx src/index.ts --source web-research --dim personality,career
 *   npx tsx src/index.ts --all -o ./output
 *   npx tsx src/index.ts --interactive                     # 交互式录入
 */

import { Command } from 'commander';
import { runPipeline } from './pipeline/index.js';
import { printStats } from './stats.js';
import { runInteractive } from './interactive.js';
import { ENGINE_KEYS, DIM_NAMES } from './engine-keys.js';
import type { Dimension, Favour } from './types.js';

const program = new Command();

program
  .name('bazi-knowledge-collector')
  .description('命理知识采集工具 — 为 L5a 十一维专项分析引擎采集结构化知识')
  .version('0.1.0')
  .option('-a, --all', '运行所有适配器')
  .option('-s, --source <names>', '适配器名称（逗号分隔）: classical-texts, web-research, manual-curation')
  .option('-d, --dim <names>', '目标维度（逗号分隔），如 "personality,career"')
  .option('-f, --favour <f>', '只生成 yong 或 ji', '')
  .option('-o, --output <path>', '输出目录路径', './output')
  .option('--min-confidence <n>', '最低置信度过滤 (0-1)', parseFloat, 0)
  .option('--no-dedupe', '禁用去重')
  .option('--list-dimensions', '列出所有维度和需要的 key')
  .option('--stats', '分析现有 bazi-destiny content 的覆盖率')
  .option('--stats-path <path>', 'bazi-destiny content 目录路径',
    '../bazi-destiny/packages/knowledge-base/src/specialty/content')
  .option('-i, --interactive', '交互式录入人工知识')
  .action(async (options) => {
    // 列维度
    if (options.listDimensions) {
      console.log('L5a 十一维专项分析 — 内容 key 清单:\n');
      for (const spec of ENGINE_KEYS) {
        const dimName = DIM_NAMES[spec.dimension] ?? spec.dimension;
        console.log(`📁 ${spec.dimension} (${dimName})`);
        console.log(`   yong/ji keys: ${spec.yongJiKeys.join(', ') || '(无)'}`);
        console.log(`   base keys:    ${spec.baseKeys.join(', ') || '(无)'}`);
        console.log();
      }
      return;
    }

    // 覆盖率统计（只读，不需要运行 pipeline）
    if (options.stats) {
      await printStats(options.statsPath);
      return;
    }

    // 交互式录入
    if (options.interactive) {
      await runInteractive(options.output);
      return;
    }

    // 确定适配器
    let adapters: string[] | undefined;
    if (!options.all) {
      if (options.source) {
        adapters = options.source.split(',').map((s: string) => s.trim());
      } else {
        // 默认只运行 manual-curation（安全，不会网络请求）
        adapters = ['manual-curation'];
      }
    }

    // 确定维度过滤
    let dimensions: Dimension[] | undefined;
    if (options.dim) {
      dimensions = options.dim.split(',').map((s: string) => s.trim()) as Dimension[];
    }

    // 确定喜忌过滤
    let favour: Favour | undefined;
    if (options.favour === 'yong' || options.favour === 'ji') {
      favour = options.favour;
    }

    console.log('='.repeat(50));
    console.log('  Bazi Knowledge Collector — 命理知识采集');
    console.log('='.repeat(50));
    console.log(`  Adapters:   ${adapters ? adapters.join(', ') : 'all'}`);
    console.log(`  Dimensions: ${dimensions ? dimensions.join(', ') : 'all'}`);
    console.log(`  Favour:     ${favour ?? 'all'}`);
    console.log(`  Output:     ${options.output}`);
    console.log(`  Dedupe:     ${options.dedupe !== false}`);
    console.log('='.repeat(50));

    try {
      const result = await runPipeline({
        adapters,
        outputPath: options.output,
        minConfidence: options.minConfidence,
        deduplicate: options.dedupe !== false,
        dimensions,
        favour,
      });

      console.log(`\n✅ 完成!`);
      console.log(`   来源: ${result.metadata.sourceAdapters.join(', ')}`);
      console.log(`   知识条目: ${result.metadata.totalEntries}`);
      console.log(`   Base条目: ${result.metadata.totalBaseEntries}`);
      console.log(`   覆盖维度: ${result.metadata.dimensionsCovered}/11`);

      console.log(`\n📊 覆盖率:`);
      for (const [dim, cov] of Object.entries(result.coverage.byDimension)) {
        const pct = cov.total > 0 ? ((cov.filled / cov.total) * 100).toFixed(0) : 'N/A';
        const bar = cov.total > 0 ? '█'.repeat(Math.round(cov.filled / cov.total * 20)) : '';
        console.log(`   ${dim.padEnd(14)} ${bar} ${cov.filled}/${cov.total} (${pct}%)`);
      }

      if (result.coverage.missing.length > 0) {
        console.log(`\n⚠️  缺失条目 (${result.coverage.missing.length}):`);
        for (const m of result.coverage.missing.slice(0, 20)) {
          console.log(`   - ${m.dimension}/${m.favour}: ${m.contentKey}`);
        }
        if (result.coverage.missing.length > 20) {
          console.log(`   ... 还有 ${result.coverage.missing.length - 20} 条`);
        }
      }
    } catch (err) {
      console.error('Pipeline failed:', err);
      process.exit(1);
    }
  });

program.parse();
