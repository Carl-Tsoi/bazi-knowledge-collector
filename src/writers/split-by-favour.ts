/**
 * Writer: 按 dimension 分目录、按 favour 分文件输出
 *
 * 输出结构:
 * output/content/
 *   personality/
 *     yong.json    → { "officials": {"l1":"...",...}, "officials_strong": {...}, ... }
 *     ji.json      → 同上
 *     base.json    → { "dayGanTraits": {"甲":{...}}, "missingElements": {...}, ... }
 *   career/
 *     ...
 */
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import type { KnowledgeEntry, BaseEntry } from '../types.js';

export function writeOutput(
  outputPath: string,
  entries: KnowledgeEntry[],
  baseEntries: BaseEntry[],
): void {
  const contentDir = join(outputPath, 'content');
  if (!existsSync(contentDir)) mkdirSync(contentDir, { recursive: true });

  // ── 按维度分组 ──────────────────────────────────
  const dims = new Set<string>();
  for (const e of entries) dims.add(e.dimension);
  for (const e of baseEntries) dims.add(e.dimension);

  for (const dim of dims) {
    const dimDir = join(contentDir, dim);
    if (!existsSync(dimDir)) mkdirSync(dimDir, { recursive: true });

    const dimEntries = entries.filter(e => e.dimension === dim);
    const dimBase = baseEntries.filter(e => e.dimension === dim);

    // 写 yong.json
    const yongData: Record<string, any> = {};
    for (const e of dimEntries.filter(e => e.favour === 'yong')) {
      setNested(yongData, e.contentKey, { l1: e.l1, l2: e.l2, l3: e.l3 });
    }
    writeFileSync(join(dimDir, 'yong.json'), JSON.stringify(yongData, null, 2), 'utf-8');

    // 写 ji.json
    const jiData: Record<string, any> = {};
    for (const e of dimEntries.filter(e => e.favour === 'ji')) {
      setNested(jiData, e.contentKey, { l1: e.l1, l2: e.l2, l3: e.l3 });
    }
    writeFileSync(join(dimDir, 'ji.json'), JSON.stringify(jiData, null, 2), 'utf-8');

    // 写 base.json
    const baseData: Record<string, any> = {};
    for (const e of dimBase) {
      // 嵌套 key 如 "dayGanTraits.甲" 展开
      // 如果只有 l1 且无 l2/l3，写为纯字符串（兼容 engine 模板替换场景）
      const isLabel = e.l1 && !e.l2 && !e.l3 && e.l1.length < 30;
      const value: any = isLabel ? e.l1 : { l1: e.l1, ...(e.l2 ? { l2: e.l2 } : {}), ...(e.l3 ? { l3: e.l3 } : {}) };
      setNested(baseData, e.contentKey, value);
    }
    if (Object.keys(baseData).length > 0) {
      writeFileSync(join(dimDir, 'base.json'), JSON.stringify(baseData, null, 2), 'utf-8');
    }

    const yCount = Object.keys(yongData).length;
    const jCount = Object.keys(jiData).length;
    const bCount = Object.keys(baseData).length;
    console.log(`   ✅ ${dim}: yong=${yCount} ji=${jCount} base=${bCount}`);
  }

  // 写 README
  writeFileSync(join(contentDir, 'README.md'), generateReadme(dims), 'utf-8');
  console.log(`   ✅ README.md`);
}

/** 按点号分隔路径设置嵌套值 */
function setNested(obj: Record<string, any>, path: string, value: any): void {
  const parts = path.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!current[parts[i]]) current[parts[i]] = {};
    current = current[parts[i]];
  }
  current[parts[parts.length - 1]] = value;
}

function generateReadme(dims: Set<string>): string {
  const lines = [
    '# L5a 专项分析 Content',
    '',
    `> 由 bazi-knowledge-collector 自动生成`,
    `> 生成时间: ${new Date().toISOString()}`,
    '',
    '## 目录结构',
    '',
    '```',
  ];
  for (const dim of [...dims].sort()) {
    lines.push(`${dim}/`);
    lines.push(`  ├── yong.json   # 十神为喜时的解读`);
    lines.push(`  ├── ji.json     # 十神为忌时的解读`);
    lines.push(`  └── base.json   # 与喜忌无关的基础内容`);
  }
  lines.push('```');
  lines.push('');
  lines.push('## 使用方式');
  lines.push('');
  lines.push('将此目录复制到:');
  lines.push('`bazi-destiny/packages/knowledge-base/src/specialty/content/`');
  return lines.join('\n');
}
