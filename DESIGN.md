# bazi-knowledge-collector — 命理知识采集工具

> 设计文档 | 2026-06-30
> 在 `/Users/carl/Projects/Lucky/bazi-knowledge-collector/` 目录下实现
> 参考项目: `/Users/carl/Projects/Lucky/bazi-scraper/`（架构模式）

---

## 一、要解决的问题

`bazi-destiny` 的 L5a 专项分析层（11 维命理分析引擎）当前的两个核心问题：

### 问题 1：喜忌混存，调用易错

当前 `specialty/content/personality.json` 里所有内容混在一个 JSON：

```json
{
  "officialsYong": "官杀为用神，自我约束力强...",    // 喜
  "officialsJi": "官杀为忌神，压力大容易冲动...",     // 忌
  "officials_strongYong": "官杀为用神且有力...",      // 喜+强
  "officials_strongJi": "官杀为忌神且旺...",           // 忌+强
  ...
}
```

引擎通过字符串拼接 key 来查找：`pick('officials_', score, offset)`，拼错了 key 就静默失败。

### 问题 2：内容覆盖不全

现有 content JSON 人手写，health、property 等维度经常返回空数组。缺少系统化采集和整理知识的流程。

---

## 二、解决方案

新建独立工具 `bazi-knowledge-collector`，把知识采集从分析代码中分离出来。

### 目录结构

```
/Users/carl/Projects/Lucky/bazi-knowledge-collector/
├── package.json
├── tsconfig.json
├── CONTEXT.md                        # 项目上下文
├── src/
│   ├── index.ts                      # CLI 入口 (Commander)
│   ├── types.ts                      # KnowledgeEntry, Dimension, StarType 等
│   ├── adapters/
│   │   ├── classical-texts.ts        # 从古籍提取知识
│   │   ├── web-research.ts           # 网络搜索 → AI提取 → 结构化
│   │   └── manual-curation.ts        # 读取 data/curated/*.json
│   ├── pipeline/
│   │   ├── index.ts                  # runPipeline() 编排器
│   │   ├── normalizer.ts             # 统一化为 KnowledgeEntry
│   │   └── dedupe.ts                 # 去重
│   └── writers/
│       └── split-by-favour.ts        # 输出: content/<dim>/yong.json + ji.json + base.json
├── data/
│   └── curated/                      # 人工整理的命理知识
│       ├── personality.json
│       ├── career.json
│       └── ...
└── output/
    └── content/                       # 生成的知识库（复制到 bazi-destiny 可直接用）
        ├── personality/
        │   ├── yong.json              # 全部十神为喜时的性格解读
        │   ├── ji.json                # 全部十神为忌时的性格解读
        │   └── base.json              # 日干性格、身强身弱、五行缺失（与喜忌无关）
        ├── career/
        │   ├── yong.json
        │   ├── ji.json
        │   └── base.json
        ├── wealth/
        │   ├── yong.json
        │   ├── ji.json
        │   └── base.json
        ├── marriage/
        ├── health/
        ├── children/
        ├── parents/
        ├── benefactors/
        ├── siblings/
        ├── property/
        ├── laterLife/
        └── README.md                  # 文件结构说明
```

---

## 三、核心数据结构

### 知识条目 KnowledgeEntry

```typescript
type StarType = 'officials' | 'seals' | 'wealthStars' | 'outputStars' | 'peers';

type Dimension = 'personality' | 'career' | 'wealth' | 'marriage' | 'health'
  | 'children' | 'parents' | 'benefactors' | 'siblings' | 'property' | 'laterLife';

type Favour = 'yong' | 'ji';   // 为喜 | 为忌

type Strength = 'strong' | 'weak';

interface KnowledgeEntry {
  dimension: Dimension;
  star: StarType;
  favour: Favour;
  strength: Strength;
  l1: string;     // 标题句（如 "官杀为用且有力，自律是核心竞争力"）
  l2: string;     // 详细解读（2-3句，含性格/行为特征）
  l3: string;     // 行动建议（1-2句，实用导向）
  source?: string; // 来源标注
}
```

### 输出文件格式

**yong.json** / **ji.json**:
```json
{
  "officials": {
    "strong": { "l1": "...", "l2": "...", "l3": "..." },
    "weak":   { "l1": "...", "l2": "...", "l3": "..." }
  },
  "seals": { ... },
  "wealthStars": { ... },
  "outputStars": { ... },
  "peers": { ... }
}
```

**base.json**（各维度不同）：
```json
{
  "dayGanTraits": { "庚": { "l1": "...", "l2": "...", "l3": "..." }, ... },
  "strongYong": { "l1": "...", "l2": "...", "l3": "..." },
  "strongJi":   { "l1": "...", "l2": "...", "l3": "..." },
  "weakYong":   { "l1": "...", "l2": "...", "l3": "..." },
  "weakJi":     { "l1": "...", "l2": "...", "l3": "..." },
  "missingElements": { "木": { "l1": "...", ... }, ... },
  ...
}
```

---

## 四、知识采集策略

需要覆盖：11维度 × 5十神 × 2喜忌 × 2强弱 = **220 条**知识条目

| 来源 | 方法 | 质量 | 覆盖率 |
|------|------|------|--------|
| **古籍** | 《穷通宝鉴》《滴天髓》《子平真诠》等 docs/*.md 已有笔记 | 高 | 约 30% |
| **命理网站** | WebSearch → 提取关键段落 → Claude 结构化 | 中 | 约 60% |
| **人工整理** | 手动编写 `data/curated/*.json` | 最高 | 填充剩余 |

### 网络搜索策略（Adapter: web-research）

对每个 (Dimension, Star, Favour) 组合：
1. WebSearch: `"{十神}为{喜/忌} {维度}" site:zhihu.com OR site:sohu.com`
2. WebFetch 抓取前 3 篇结果
3. Claude 提取结构化知识 → KnowledgeEntry
4. 标注 source URL，confidence score
5. 人工审核后合并

---

## 五、命令行接口

```bash
# 列出知识领域
npx tsx src/index.ts --list-dimensions    # 11个维度
npx tsx src/index.ts --list-stars        # 5个十神 + 喜忌

# 运行采集
npx tsx src/index.ts --all                         # 全部来源
npx tsx src/index.ts --source classical-texts     # 只古籍
npx tsx src/index.ts --source web-research --dim personality,career  # 指定维度

# 输出控制
npx tsx src/index.ts --output ./output/content    # 输出路径
npx tsx src/index.ts --favour yong                # 只生成喜用神文件

# 交互式录入
npx tsx src/index.ts --interactive                # 逐条录入人工知识

# 统计
npx tsx src/index.ts --stats                      # 知识库覆盖率统计
```

---

## 六、Pipeline 流程

```
CLI (Commander)
    │
    ▼
runPipeline(config)
    │
    ├─[Adapter: classical-texts]  → 从古籍 docs/*.md 提取引用 → KnowledgeEntry[]
    ├─[Adapter: web-research]     → WebSearch → WebFetch → AI提取 → KnowledgeEntry[]
    └─[Adapter: manual-curation]  → 读取 data/curated/*.json → KnowledgeEntry[]
    │
    ▼
Normalizer     → 去空值、trim、校验必填字段、统一化
    │
    ▼
Deduplicator   → 按 (dimension, star, favour, strength) 去重
    │
    ▼
Writer         → 按 dimension 分目录、按 favour 分文件
    │              输出 content/<dim>/{yong,ji,base}.json
    ▼
output/content/
```

---

## 七、与 bazi-destiny 的对接

### 引擎改造（目标状态）

```typescript
// 旧: 加载混合 JSON
const content = JSON.parse(readFileSync('content/personality.json'));
// 查找: content['officials_strongYong']  ← 字符串拼接，易出错

// 新: 按喜忌分文件
function loadYong(dim: string) {
  return JSON.parse(readFileSync(`content/${dim}/yong.json`));
}
function loadJi(dim: string) {
  return JSON.parse(readFileSync(`content/${dim}/ji.json`));
}
// 查找: yongContent.officials.strong  ← 结构化属性，编译时可检查
```

引擎核心逻辑（SharedContext 提取、强弱判断、喜忌判断）不变，只改 content 加载和查找方式。每个引擎改动量估计 5-10 行。

### 部署方式

将 `output/content/` 目录复制到 `bazi-destiny/packages/knowledge-base/src/specialty/content/`，替换现有 JSON 文件。

---

## 八、参考架构（bazi-scraper）

```
bazi-scraper/
├── package.json          # ESM, "type": "module", commander + zod
├── tsconfig.json         # ES2022, bundler, resolveJsonModule
├── vitest.config.ts
├── CONTEXT.md            # 项目文档
├── src/
│   ├── index.ts          # CLI, Commander
│   ├── types.ts          # 核心类型
│   ├── adapters/         # 数据源适配器（每个实现 IScraperAdapter）
│   ├── pipeline/         # 编排器 + normalizer + dedupe
│   └── writers/          # 输出格式化
├── data/                 # 人工整理的数据源
├── output/               # 生成结果
└── tests/
```

关键模式：
- **Adapter 接口**: 统一的 `scrape(): Promise<T[]>` 签名
- **Pipeline 编排**: 顺序执行 stages，数据形状逐级变换
- **零外部依赖**: 只用 Node built-ins + Commander + zod
- **输出格式兼容**: 同时支持完整格式和下游工具精简格式
