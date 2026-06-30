/** 十神类型 — 与 bazi-destiny content-loader 对齐 */
export type StarType = 'officials' | 'seals' | 'wealthStars' | 'outputStars' | 'peers';

/** 五行 */
export type Element5 = '木' | '火' | '土' | '金' | '水';

/** 十干 */
export type DayGan = '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸';

/** 十一维专项维度 — 对应 L5a 各引擎 */
export type Dimension =
  | 'personality' | 'career' | 'wealth' | 'marriage' | 'health'
  | 'children' | 'parents' | 'benefactors' | 'siblings' | 'property' | 'later-life';

/** 喜忌 */
export type Favour = 'yong' | 'ji';

/** 强弱 — 某十神的力量 */
export type Strength = 'strong' | 'weak';

// ── 知识条目 ────────────────────────────────────────

export interface KnowledgeEntry {
  /** 维度 — 对应 L5a 引擎 */
  dimension: Dimension;
  /** 在 yong/ji 文件中的 key，如 "officials_strong"、"财星_weak" */
  contentKey: string;
  /** 喜忌 — 该条目属于 yong.json 还是 ji.json */
  favour: Favour;
  /** 标题句 */
  l1: string;
  /** 详细解读（2-3句） */
  l2: string;
  /** 行动建议（1-2句） */
  l3: string;
  /** 来源标注 */
  source?: string;
  /** 置信度 0-1 */
  confidence?: number;
}

/** base.json 的条目 — 不区分喜忌 */
export interface BaseEntry {
  dimension: Dimension;
  /** 在 base.json 中的 key，如 "dayGanTraits.甲"、"elementOrgans.木" */
  contentKey: string;
  l1: string;
  l2: string;
  l3: string;
  source?: string;
  confidence?: number;
}

// ── 适配器接口 ──────────────────────────────────────

export interface IKnowledgeAdapter {
  readonly name: string;
  readonly description: string;
  /** 采集知识条目 */
  collect(): Promise<KnowledgeEntry[]>;
  /** 采集 base 条目 */
  collectBase?(): Promise<BaseEntry[]>;
}

// ── Pipeline 类型 ───────────────────────────────────

export interface PipelineConfig {
  /** 要运行的适配器名称，undefined=全部 */
  adapters?: string[];
  /** 输出路径 */
  outputPath?: string;
  /** 最低置信度 */
  minConfidence?: number;
  /** 是否去重 */
  deduplicate?: boolean;
  /** 目标维度过滤 */
  dimensions?: Dimension[];
  /** 目标喜忌过滤 */
  favour?: Favour;
}

export interface PipelineResult {
  metadata: {
    generatedAt: string;
    sourceAdapters: string[];
    totalEntries: number;
    totalBaseEntries: number;
    dimensionsCovered: number;
  };
  entries: KnowledgeEntry[];
  baseEntries: BaseEntry[];
  coverage: CoverageReport;
}

export interface CoverageReport {
  total: number;
  filled: number;
  missing: Array<{ dimension: Dimension; contentKey: string; favour: Favour }>;
  byDimension: Record<string, { total: number; filled: number }>;
}
