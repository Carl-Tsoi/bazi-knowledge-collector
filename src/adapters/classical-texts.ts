/**
 * 古籍提取适配器 — 从 bazi-destiny docs/*.md 或 data/classical/ 提取知识
 *
 * 策略：
 * 1. 如果有 data/classical/ 目录，读取其中的结构化 JSON
 * 2. 否则尝试从 bazi-destiny docs/ 目录读取 markdown 笔记（基础正则提取）
 */
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import type { KnowledgeEntry, IKnowledgeAdapter } from '../types.js';

// 查找古籍数据目录
function findClassicalDir(): string | null {
  const candidates = [
    join(process.cwd(), 'data', 'classical'),
    join(process.cwd(), '..', 'bazi-destiny', 'docs'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

/** 从 markdown 中提取十神相关引用 */
function extractFromMarkdown(content: string, file: string): KnowledgeEntry[] {
  const entries: KnowledgeEntry[] = [];

  // 匹配模式：**官杀为用**：xxx 或 "官杀为忌且旺" 等
  const patterns = [
    // 官杀
    { star: '官杀', regex: /\*?\*?官杀为(用|忌)(?:神)?\*?\*?(?:且(旺|有力|弱))?\s*[：:]\s*(.+)/g },
    // 印星
    { star: '印星', regex: /\*?\*?印(?:星)?为(用|忌)(?:神)?\*?\*?(?:且(旺|有力|弱))?\s*[：:]\s*(.+)/g },
    // 财星
    { star: '财星', regex: /\*?\*?财(?:星)?为(用|忌)(?:神)?\*?\*?(?:且(旺|有力|弱))?\s*[：:]\s*(.+)/g },
    // 食伤
    { star: '食伤', regex: /\*?\*?食伤为(用|忌)(?:神)?\*?\*?(?:且(旺|有力|弱))?\s*[：:]\s*(.+)/g },
    // 比劫
    { star: '比劫', regex: /\*?\*?比劫为(用|忌)(?:神)?\*?\*?(?:且(旺|有力|弱))?\s*[：:]\s*(.+)/g },
  ];

  for (const { star, regex } of patterns) {
    let match;
    while ((match = regex.exec(content)) !== null) {
      const [, favour, strength, text] = match;
      const suffix = strength ? `_${strength === '旺' || strength === '有力' ? 'strong' : 'weak'}` : '';
      entries.push({
        dimension: 'personality', // 古籍引用多为性格相关
        contentKey: `${star}${suffix}`,
        favour: favour === '用' ? 'yong' : 'ji',
        l1: text.trim().slice(0, 60),
        l2: text.trim(),
        l3: '',
        source: `classical/${file}`,
        confidence: 0.7,
      });
    }
  }

  return entries;
}

export default {
  name: 'classical-texts',
  description: '从古籍 markdown 笔记提取十神喜忌知识',

  async collect(): Promise<KnowledgeEntry[]> {
    const dir = findClassicalDir();
    if (!dir) {
      console.log('     (古籍目录不存在，跳过)');
      return [];
    }

    const entries: KnowledgeEntry[] = [];

    // 优先读取 data/classical/*.json（结构化）
    const classicalJsonDir = join(process.cwd(), 'data', 'classical');
    if (existsSync(classicalJsonDir)) {
      const files = readdirSync(classicalJsonDir).filter(f => f.endsWith('.json'));
      for (const file of files) {
        try {
          const data = JSON.parse(readFileSync(join(classicalJsonDir, file), 'utf-8'));
          if (Array.isArray(data)) {
            for (const e of data) {
              if (e.l1) entries.push(e as KnowledgeEntry);
            }
          }
        } catch { /* skip */ }
      }
      return entries;
    }

    // 回退：从 markdown 提取
    const files = readdirSync(dir).filter(f => f.endsWith('.md'));
    for (const file of files) {
      const content = readFileSync(join(dir, file), 'utf-8');
      entries.push(...extractFromMarkdown(content, file));
    }

    return entries;
  },
} satisfies IKnowledgeAdapter;
