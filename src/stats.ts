/**
 * 覆盖率统计 — 分析现有 bazi-destiny content 目录
 */
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { ENGINE_KEYS, DIM_NAMES, yongKeysFor, jiKeysFor, totalRequired } from './engine-keys.js';

export async function printStats(contentPath: string): Promise<void> {
  const contentDir = join(process.cwd(), contentPath);

  console.log('L5a Content 覆盖率统计\n');
  console.log(`目录: ${contentDir}\n`);

  let totalReq = 0;
  let totalFill = 0;
  const missing: Array<{ dim: string; file: string; key: string }> = [];

  for (const spec of ENGINE_KEYS) {
    const dimDir = join(contentDir, spec.dimension);
    let dimFilled = 0;

    // yong.json — 需要 sharedKeys + yongOnlyKeys
    const yongPath = join(dimDir, 'yong.json');
    const yongData = (existsSync(yongPath) ? tryParse(yongPath) : null) ?? {};
    for (const key of yongKeysFor(spec)) {
      totalReq++;
      if (keyExists(yongData, key)) { dimFilled++; totalFill++; }
      else missing.push({ dim: spec.dimension, file: 'yong.json', key });
    }

    // ji.json — 需要 sharedKeys + jiOnlyKeys
    const jiPath = join(dimDir, 'ji.json');
    const jiData = (existsSync(jiPath) ? tryParse(jiPath) : null) ?? {};
    for (const key of jiKeysFor(spec)) {
      totalReq++;
      if (keyExists(jiData, key)) { dimFilled++; totalFill++; }
      else missing.push({ dim: spec.dimension, file: 'ji.json', key });
    }

    // base.json
    const basePath = join(dimDir, 'base.json');
    const baseData = (existsSync(basePath) ? tryParse(basePath) : null) ?? {};
    for (const key of spec.baseKeys) {
      totalReq++;
      if (keyExists(baseData, key)) { dimFilled++; totalFill++; }
      else missing.push({ dim: spec.dimension, file: 'base.json', key });
    }

    const dimTotal = totalRequired(spec);
    const pct = dimTotal > 0 ? ((dimFilled / dimTotal) * 100).toFixed(0) : 'N/A';
    const bar = dimTotal > 0 ? '█'.repeat(Math.round(dimFilled / dimTotal * 20)) || '░' : '';
    console.log(`  ${spec.dimension.padEnd(14)} ${bar} ${dimFilled}/${dimTotal} (${pct}%)`);
  }

  console.log(`\n总计: ${totalFill}/${totalReq} (${((totalFill / totalReq) * 100).toFixed(0)}%)`);

  if (missing.length > 0) {
    console.log(`\n⚠️  缺失条目 (${missing.length}):`);
    const grouped: Record<string, typeof missing> = {};
    for (const m of missing) {
      (grouped[m.dim] ??= []).push(m);
    }
    for (const [dim, items] of Object.entries(grouped)) {
      const dimName = DIM_NAMES[dim] ?? dim;
      console.log(`\n  📁 ${dim} (${dimName}):`);
      for (const item of items) {
        console.log(`     - ${item.file}: ${item.key}`);
      }
    }
  }
}

function tryParse(path: string): any | null {
  try { return JSON.parse(readFileSync(path, 'utf-8')); } catch { return null; }
}

function keyExists(data: Record<string, any>, key: string): boolean {
  const parts = key.split('.');
  let val: any = data;
  for (const p of parts) {
    val = val?.[p];
    if (val === undefined || val === null) return false;
  }
  // 有 l1 就算有效，或者是一个非空对象（如 dayGanTraits: {甲:{...},乙:{...}}）
  if (typeof val === 'object' && val !== null) {
    if (typeof val.l1 === 'string') return true;
    // 检查是否有子键包含 l1
    return Object.values(val).some(
      (v: any) => v && typeof v === 'object' && typeof v.l1 === 'string'
    );
  }
  return true;
}
