/**
 * 交互式录入 — 逐条录入人工知识
 */
import { createInterface } from 'readline';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { ENGINE_KEYS, DIM_NAMES } from './engine-keys.js';
import type { Dimension, Favour } from './types.js';

export async function runInteractive(outputDir: string): Promise<void> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  const ask = (q: string): Promise<string> =>
    new Promise(resolve => rl.question(q, resolve));

  console.log('交互式知识录入\n');
  console.log('维度列表:');
  for (const spec of ENGINE_KEYS) {
    console.log(`  ${spec.dimension.padEnd(14)} ${DIM_NAMES[spec.dimension] ?? ''}`);
  }

  const dim = await ask('\n输入维度名称: ') as Dimension;
  const spec = ENGINE_KEYS.find(k => k.dimension === dim);
  if (!spec) {
    console.log(`未知维度: ${dim}`);
    rl.close();
    return;
  }

  console.log(`\n${dim} 需要的 key:`);
  console.log(`  yong.json: ${spec.yongJiKeys.join(', ') || '(无)'}`);
  console.log(`  ji.json:   ${spec.yongJiKeys.join(', ') || '(无)'}`);
  console.log(`  base.json: ${spec.baseKeys.join(', ') || '(无)'}`);

  const targetFile = await ask('\nyong / ji / base? ');
  if (!['yong', 'ji', 'base'].includes(targetFile)) {
    console.log('无效选项');
    rl.close();
    return;
  }

  const contentKey = await ask('key 名称: ');

  const l1 = await ask('l1 (标题句): ');
  const l2 = await ask('l2 (详细解读): ');
  const l3 = await ask('l3 (行动建议): ');

  // 写入到 curated 目录
  const curatedDir = join(outputDir, 'curated');
  if (!existsSync(curatedDir)) mkdirSync(curatedDir, { recursive: true });

  const dimFile = join(curatedDir, `${dim}.json`);
  let data: Record<string, any> = {};
  if (existsSync(dimFile)) {
    try { data = JSON.parse(readFileSync(dimFile, 'utf-8')); } catch { /* ignore */ }
  }

  if (!data[targetFile]) data[targetFile] = {};
  data[targetFile][contentKey] = { l1, l2, l3 };

  writeFileSync(dimFile, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`\n✅ 已写入 ${dimFile} → ${targetFile}.${contentKey}`);

  const more = await ask('\n继续录入? (y/n): ');
  rl.close();
  if (more.toLowerCase() === 'y') {
    await runInteractive(outputDir);
  }
}
