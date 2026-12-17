# 为什么把导出和签字拆开

音箱的配置表和手册都承诺“适配器随箱附送”。两份资料看起来互相印证，实际共享同一个错误。顾客开箱时，团队才会知道一句话究竟意味着什么。这个虚构案例用来检验一个产品判断。判断能否送签时，需要独立原句和本批次的人工复核。

## 三个影响体验的选择

1. **允许导出有争议的送审稿。** 编辑需要拿着问题稿去找资料负责人。文件标记待审，单独锁定送签摘要。代价是系统无法阻止人把送审稿转发给错误对象。
2. **让 AI 有权限留空。** 缺资料、承诺过多或原句夹有指令时，起草技能可以不写。编辑需要自行补证据。把“写满所有字段”当指标会诱导模型补全无依据的承诺。
3. **优先保护关键承诺。** 样例要求供电和使用环境必须出现。删除它们有助于消除红色告警，却让用户少了一项作购买决定的信息。通用表缺少业务必留清单，因此先让人复核每条保留声明。

## 这次测试改变了什么

首版规则漏掉了“支持 AAC”和“AAC is not supported”之间的矛盾。表格、草稿与模拟人工同意全都一致。新增特定措辞的拦截后，该例进入暂缓。将它留在回归集中，可以看出这项规则是否退化。换一种否定方式仍可能漏掉。合成测试无法证明产品减少了真实客诉或节省了工时。

## 下一次验证

给文档编辑与产品复核人两套同等难度的虚构材料，交叉安排先看手工表格或先用本工具，不提前展示答案。记录首次判断、是否查看原句、误放的关键承诺、误拦和总用时，复核耗时要计入。若有人仍把“出稿”当成送签，优先调整文件和交互。若反复漏放同类关键项，暂停扩大试用，回到人工逐条检查，补充独立资料清单与回归样例。

真实上线前需要业务负责人明确必留清单、复核授权、独立签字与撤回责任。建议先用脱敏样本并行观察，不接真实发版系统。未经团队验证的身份与历史记录不能用于正式审计。

## Product note

The table and draft may share a single bad source. The design keeps a labeled review copy available for escalation, allows an AI draft to abstain and shows the active citation beside the decision. Approval records are local and unauthenticated.

The AAC contradiction originally slipped through a simulated approval. The targeted fix now has a regression case. Broader wording remains a risk. For a pilot, rotate matched fictional tasks between a spreadsheet and this app. Measure unsupported promises cleared, correct drafts blocked and total time including review. Stop expanding the pilot if critical errors recur. Real launch controls require a source owner, an agreed list of mandatory claims, verified authority and a recall process.
