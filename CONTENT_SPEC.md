# L5a Content Spec — 知识采集器输出规范

> 每个维度输出3个JSON: `yong.json` / `ji.json` / `base.json`
> 每条知识: `{ "l1": "标题", "l2": "解读(2-3句)", "l3": "建议(1-2句)" }`

---

## 1. personality (性格)

### yong.json / ji.json (14 keys each)

**基础** (无强度区分):
- `officials` — 官杀为用/忌时的人格特征
- `output` — 食伤为用/忌
- `seals` — 印星为用/忌
- `peers` — 比劫为用/忌

**强** (元素分 > 总10%):
- `officials_strong` — 官杀有力
- `output_strong`
- `seals_strong`
- `peers_strong`

**弱** (元素分 ≤ 总10%):
- `officials_weak`
- `output_weak`
- `seals_weak`
- `peers_weak`

**身强/身弱**:
- `strong` — 身强时的表现
- `weak` — 身弱时的表现

### base.json (2 keys)

- `dayGanTraits`: 10天干的性格底色 `{ "甲": {l1,l2,l3}, ... }`
- `missingElements`: 5行缺失的性格影响 `{ "木": {l1,l2,l3}, ... }`

---

## 2. career (事业)

### yong.json / ji.json

- `官杀有力` — 官杀为事业星时的表现
- `食伤生财` — 食伤转化为财的路径
- `官印相生` — 官印配合的事业格局
- `印星_strong` — **⚠️ ji.json 当前为空，需补充！** 印为忌时事业影响
- `印星_weak` — **⚠️ ji.json 当前为空，需补充！**

### base.json

- `industryDirections`: 5行对应的行业方向 `{ "木": "教育/出版/医疗/环保", ... }`

---

## 3. wealth (财运)

### yong.json / ji.json

- `财星_strong` — 财星有力
- `财星_weak` — 财星力弱
- `食伤生财` — 才华变现路径
- `比劫夺财` — **仅在 ji.json**，比劫分财的警示

---

## 4. marriage (婚姻)

### yong.json / ji.json

- `spouseStar` — 配偶星(男财女官)为用/忌
- `childrenHour` — 时柱为用/忌对子女缘分的影响
- `spousePalace` — 对象结构 `{ "用神": {l1,l2,l3}, "忌神": {l1,l2,l3} }` **⚠️ 当前为空！**

### base.json

- `spousePalaceChong` — 夫妻宫逢冲
- `mixedOfficials` — 官杀混杂

---

## 5. health (健康)

### ji.json

- `excess` — 五行过旺为忌时的健康风险（模板中用 `{el}` `{organ}` 占位）

### base.json

- `elementOrgans` — 五行对应脏腑 `{ "木": "肝胆/筋骨", ... }`
- `deficient` — 五行不足的健康提醒（模板中用 `{el}` `{organ}` 占位）

---

## 6. children (子女)

### yong.json / ji.json (各2 keys)

- `output` — 食伤(子女星)为用/忌
- `hour` — 时柱(子女宫)为用/忌

---

## 7. parents (父母)

### yong.json / ji.json (各3 keys)

- `year` — 年柱(父母宫)为用/忌
- `seal` — 印星(母亲)为用/忌
- `wealth` — 财星(父亲)为用/忌

---

## 8. benefactors (人际)

### yong.json / ji.json (各2 keys)

- `peers_strong` — 比劫有力时的人际
- `peers_weak` — 比劫力弱时的人际

---

## 9. siblings (兄弟)

### yong.json / ji.json (各1 key)

- `peers` — 比劫为用/忌时的手足关系

---

## 10. property (田宅)

### yong.json / ji.json (各2 keys)

- `yong_strong` / `ji_strong` — 印星有力时的置业运
- `yong_weak` / `ji_weak` — 印星力弱时的置业运

---

## 11. later-life (晚年)

### yong.json / ji.json (各1 key)

- `laterLife` — 时柱为用/忌时的晚年运势

---

## 优先级

### P0 — 当前为空，报告缺内容

| 文件 | Key |
|------|-----|
| career/ji.json | `印星_strong`, `印星_weak` |
| marriage/yong.json | `spousePalace.用神` |
| marriage/ji.json | `spousePalace.忌神` |

### P1 — 当前内容简单，可丰富

| 维度 | 说明 |
|------|------|
| health | 只有3条模板，缺具体十神×五行组合 |
| property | 只有印星4条，缺财星对田宅的影响 |
| benefactors | 只有比劫2条，缺官杀/印星对人际的影响 |
| siblings | 只有1条，无强弱区分 |

### P2 — 现有内容可优化

| 维度 | 说明 |
|------|------|
| personality | 内容完整但可更精准 |
| career | 缺印为忌的描述 |
| wealth | 可增加正财/偏财区分 |

---

## 输出格式

```json
{
  "<key>": {
    "l1": "标题句（10-15字）",
    "l2": "详细解读（2-3句，含特征+影响）",
    "l3": "行动建议（1-2句，实用导向）"
  }
}
```

输出路径: `output/content/<dimension>/{yong,ji,base}.json`
