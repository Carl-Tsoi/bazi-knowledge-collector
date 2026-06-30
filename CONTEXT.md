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
复制到 `bazi-destiny/packages/knowledge-base/src/specialty/content/` 直接可用。
