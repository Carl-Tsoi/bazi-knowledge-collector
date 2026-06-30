# bazi-knowledge-collector — 项目上下文

## 定位

为 `bazi-destiny` 的 L5a 十一维命理专项分析引擎采集、整理和输出结构化知识内容。

## 核心问题

L5a 各引擎通过 key 查找 content JSON 获取解读文案，但：
- 内容覆盖不全（health、property 等维度的 base.json 为空）
- 键名不统一（personality 用 `officials_strong`，wealth 用 `财星_strong`）
- 缺少系统化采集流程

## 架构模式

参考 `bazi-scraper/`：Adapter 接口 → Pipeline 编排 → Writer 输出
- 零外部依赖（仅 Commander + Zod）
- ESM, TypeScript, tsx 运行
- CLI 驱动

## 输出目标

`output/content/<dimension>/{yong,ji,base}.json`

**无需手动复制。** `bazi-destiny` 的 `content-loader.ts` 已配置为优先读取此目录。
collector 产出 JSON 后，bazi-destiny 下次生成报告时自动生效。

### 对接原理

```
bazi-destiny/packages/knowledge-base/src/specialty/shared/content-loader.ts
  → 优先读: bazi-knowledge-collector/output/content/<dim>/{yong,ji,base}.json
  → fallback: 本地 specialty/content/<dim>/{yong,ji,base}.json
```

### 所需知识条目

详见 `CONTENT_SPEC.md` — 列出每个维度 yong.json / ji.json / base.json 所需的所有 key。
引擎代码也可直接查看：`bazi-destiny/packages/knowledge-base/src/specialty/engine-*.ts`
（搜索 `Y()[` / `J()[` / `B()[` 即看到实际 key 查找）
