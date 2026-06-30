/**
 * L5a 引擎 Key 定义 — 从 11 个引擎源码提取的实际内容查找 key
 *
 * 引擎源码位置: bazi-destiny/.../specialty/engine-<dim>.ts
 *
 * Key 分为三类:
 *   sharedKeys: 同名 key 同时存在于 yong.json 和 ji.json（不同内容）
 *               例: engine lookup = (ji ? J() : Y())['officials_strong']
 *   yongOnlyKeys / jiOnlyKeys: key 自身编码了喜忌，只存在对应文件中
 *               例: property 的 key = (ji ? 'ji' : 'yong') + '_' + strength
 *                   → 'yong_strong' 只在 yong.json，'ji_strong' 只在 ji.json
 *   baseKeys: 在 base.json 中的 key
 */

export interface EngineKeySpec {
  dimension: string;
  /** 需要同时存在于 yong.json 和 ji.json 的 key */
  sharedKeys: string[];
  /** 只存在于 yong.json 的 key */
  yongOnlyKeys: string[];
  /** 只存在于 ji.json 的 key */
  jiOnlyKeys: string[];
  /** 存在于 base.json 的 key */
  baseKeys: string[];
}

/** 11 个 L5a 引擎的完整 key 清单 */
export const ENGINE_KEYS: EngineKeySpec[] = [
  // ── 1. personality (engine-personality.ts) ──────
  // pick('officials',3): t[prefix+(s?'_strong':'_weak')] || t[prefix]
  // → officials_strong/officials_weak/officials 在 yong 和 ji 各一份
  // 另有 strong/weak（身强身弱 × 喜忌）
  {
    dimension: 'personality',
    sharedKeys: [
      'strong', 'weak',
      'officials', 'officials_strong', 'officials_weak',
      'output', 'output_strong', 'output_weak',
      'seals', 'seals_strong', 'seals_weak',
      'peers', 'peers_strong', 'peers_weak',
    ],
    yongOnlyKeys: [],
    jiOnlyKeys: [],
    baseKeys: ['dayGanTraits', 'missingElements'],
  },

  // ── 2. career (engine-career.ts) ──────
  {
    dimension: 'career',
    sharedKeys: ['官杀有力', '食伤生财', '印星_strong', '印星_weak', '官印相生'],
    yongOnlyKeys: [],
    jiOnlyKeys: [],
    baseKeys: ['industryDirections'],
  },

  // ── 3. wealth (engine-wealth.ts) ──────
  // 财星_strong/weak: engine 根据 isStarJi 选择 yong/ji，然后用 key '财星_'+strength
  // 食伤生财: 同上，key 在 yong 和 ji 各一份
  // 比劫夺财: engine 只在 J() 中查找！(engine-wealth.ts:18)
  {
    dimension: 'wealth',
    sharedKeys: ['财星_strong', '财星_weak', '食伤生财'],
    yongOnlyKeys: [],
    jiOnlyKeys: ['比劫夺财'],
    baseKeys: [],
  },

  // ── 4. marriage (engine-marriage.ts) ──────
  // spousePalace.用神 → 只在 yong.json
  // spousePalace.忌神 → 只在 ji.json
  // spouseStar → 共享（yong 和 ji 各一份）
  {
    dimension: 'marriage',
    sharedKeys: ['spouseStar'],
    yongOnlyKeys: ['spousePalace.用神'],
    jiOnlyKeys: ['spousePalace.忌神'],
    baseKeys: ['spousePalaceChong', 'mixedOfficials'],
  },

  // ── 5. health (engine-health.ts) ──────
  // excess: jiShen 包含该五行时查 J().excess (engine-health.ts:20)
  //         yong 时不查 excess，查 B().deficient
  {
    dimension: 'health',
    sharedKeys: [],
    yongOnlyKeys: [],
    jiOnlyKeys: ['excess'],
    baseKeys: ['elementOrgans', 'deficient'],
  },

  // ── 6. children (engine-children.ts) ──────
  {
    dimension: 'children',
    sharedKeys: ['output', 'hour'],
    yongOnlyKeys: [],
    jiOnlyKeys: [],
    baseKeys: [],
  },

  // ── 7. parents (engine-parents.ts) ──────
  {
    dimension: 'parents',
    sharedKeys: ['year', 'seal', 'wealth'],
    yongOnlyKeys: [],
    jiOnlyKeys: [],
    baseKeys: [],
  },

  // ── 8. benefactors (engine-benefactors.ts) ──────
  {
    dimension: 'benefactors',
    sharedKeys: ['peers_strong', 'peers_weak'],
    yongOnlyKeys: [],
    jiOnlyKeys: [],
    baseKeys: [],
  },

  // ── 9. siblings (engine-siblings.ts) ──────
  {
    dimension: 'siblings',
    sharedKeys: ['peers'],
    yongOnlyKeys: [],
    jiOnlyKeys: [],
    baseKeys: [],
  },

  // ── 10. property (engine-property.ts) ──────
  // key = (ji?'ji':'yong')+'_'+(s?'strong':'weak')
  // → yong_strong/yong_weak 只在 yong.json
  // → ji_strong/ji_weak 只在 ji.json
  {
    dimension: 'property',
    sharedKeys: [],
    yongOnlyKeys: ['yong_strong', 'yong_weak'],
    jiOnlyKeys: ['ji_strong', 'ji_weak'],
    baseKeys: [],
  },

  // ── 11. later-life (engine-later-life.ts) ──────
  {
    dimension: 'later-life',
    sharedKeys: ['laterLife'],
    yongOnlyKeys: [],
    jiOnlyKeys: [],
    baseKeys: [],
  },
];

// ── 维度中文名 ──────────────────────────────────────

export const DIM_NAMES: Record<string, string> = {
  'personality': '性格',
  'career': '事业',
  'wealth': '财运',
  'marriage': '婚姻',
  'health': '健康',
  'children': '子女',
  'parents': '父母',
  'benefactors': '人际',
  'siblings': '兄弟',
  'property': '田宅',
  'later-life': '晚年',
};

// ── 五行的十神对应 ──────────────────────────────────

export const ELEMENT_ORDER = ['木', '火', '土', '金', '水'] as const;

export const OFFSET_NAMES: Record<number, string> = {
  0: '比劫', 1: '食伤', 2: '财星', 3: '官杀', 4: '印星',
};

export const OFFSET_STAR: Record<number, string> = {
  0: 'peers', 1: 'outputStars', 2: 'wealthStars', 3: 'officials', 4: 'seals',
};

// ── 便捷方法 ────────────────────────────────────────

/** 某个维度一共需要多少条 */
export function totalRequired(spec: EngineKeySpec): number {
  return spec.sharedKeys.length * 2   // yong + ji
    + spec.yongOnlyKeys.length
    + spec.jiOnlyKeys.length
    + spec.baseKeys.length;
}

/** 所有 yong.json 需要的 key（包括 shared + yongOnly） */
export function yongKeysFor(spec: EngineKeySpec): string[] {
  return [...spec.sharedKeys, ...spec.yongOnlyKeys];
}

/** 所有 ji.json 需要的 key（包括 shared + jiOnly） */
export function jiKeysFor(spec: EngineKeySpec): string[] {
  return [...spec.sharedKeys, ...spec.jiOnlyKeys];
}
