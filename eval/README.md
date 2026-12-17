# P04 + P05 synthetic CSV challenge

这是独立的第三版虚构桌面音箱评测集，不读取旧工程，也不声称对通用文档审校有效。`challenge.csv` 是供页面导入的待审稿数据，`labels.json` 由独立的 AI 会话依据字段规则预设，未经过人工标注或真实业务验证。

数据共 20 行，覆盖干净事实、易混否定、逗号和转义引号、空证据、多错项、错页、错版本、带外围空白的值。CSV 头固定为 `id,label,value,version,page,quote,draft,draft_version,draft_page`。页码以字符串保存，且每个事实只属于 `SPK-3.0`。

判据是结构化逐字比较，并对值和引用做 `trim`。`missing_evidence` 表示 value 或 quote 为空，`wrong_version` 比较版本字段，`wrong_page` 比较页码字段，`wrong_value` 只在 value 非空且 draft 不同才成立。语义不足的情况已在真值中披露为缺证据或错值，不假设引擎具备开放式事实推理能力。

`run.cjs` 只调用约定接口 `require('../engine.js').parse(text)` 和 `inspect(row)`，输出每行标签以及全局 TP、FP、FN、precision、recall 和行级准确率。任何误报、漏报或行级不一致都会以非零状态退出。

以下 SHA-256 用于检查文件是否变化。

- `challenge.csv`：`0dfbc69c5769fe789edff5b855130f16142704741f7ffbca37ee5239d33a83a8`
- `labels.json`：`6d06d1be79dfb8dee5ca5f10445d59f98e159bdd26ed528cce0c2574bf97b8f9`

`run.cjs` 每次运行都会先校验这两个指纹，并严格检查挑战行 ID 集合与真值 ID 集合一致、ID 不重复、真值标签不重复且属于四个允许标签。这样数据漂移、漏标或意外新增干净行都会直接失败。

示例运行：

```sh
node eval/run.cjs
```

如果 `../engine.js` 尚不存在，运行会明确失败，这是接口依赖缺失，不代表评测通过或失败。
