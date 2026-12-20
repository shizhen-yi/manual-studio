# Manual Studio · 手册审校

**草稿和标准表都说电源适配器随箱附送，可以送印吗？**　[English](README.md)

先做判断，再翻到装箱单第 2 页。两种选择都会生成一份可下载的审查记录，保留你的决定、冲突原文和下一步。案例使用虚构音箱，记录只供复核。

**[试做一次送印判断 →](https://shizhen-yi.github.io/shizhen-yi/manual-studio/zh.html)**

[![草稿和标准表写着适配器随箱附送，装箱单第二页写着需要另购。](docs/three-sources-zh.svg)](https://shizhen-yi.github.io/shizhen-yi/manual-studio/zh.html)

[中文复盘](https://shizhen-yi.github.io/shizhen-yi/manual-studio/retro.html) · [历史发布包](https://github.com/shizhen-yi/manual-studio/releases/latest) · [36 秒双语演示](docs/walkthrough.mp4) · [产品决策与验证](docs/decisions.md) · [起草技能](skills/manual-draft/SKILL.md) · [英文审查练习](https://shizhen-yi.github.io/shizhen-yi/manual-studio/)

## 音箱和适配器，谁是 24 瓦？

[先审两句话](https://shizhen-yi.github.io/shizhen-yi/manual-studio/subjects.html?lang=zh)。一条该退回，一条可以保留。下载[四行英文样表](examples/subject-check.csv)，导入[工作台](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#zh)，看看两处错误和改对后的结果。[查看两批测试和仍会漏掉的例子](eval/subjects/README.md)。

## 自己判断 40 条手册声明

从 24 W 开始。这是设备额定功率，还是适配器标签上的数值？先下判断，再展开三份 AI 原答和两位评审的理由。[充电时长题](https://shizhen-yi.github.io/shizhen-yi/manual-studio/evidence.html?lang=zh#U05)还保留了规则修订后遇到的漏放。每道题都能下载单行 CSV，导入[当前工作台](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#zh)复核。

Manual Studio 用一台虚构音箱演示两个决定。**起草与审校** 让编辑从配置和引文中整理可追溯的手册。**上市评审** 让复核人判断这份稿子能否交给负责人签字。两者共用一份审校记录。应用只在浏览器里工作，可以完全离线使用。

![手册起草与上市评审](docs/start.png)

## 试一次“零差异”

下载源码，双击 `index.html`。也可用下方命令生成单文件版。页面无需登录，关闭后不保留工作。

1. 选 **试试「零差异」反例**。看完出稿校验结果，读一下第 2 页。
2. 选 **进入上市评审**。适配器承诺和原句冲突。可以下载 [No-Go 决策记录](examples/hold.json)，送签摘要仍然锁定。
3. 选 **模拟收到修订表 R2**，采用修订后的原文，再进入上市评审。试一次旧批次回复，看前一批的同意能否改变本批结论。
4. 选 **复核原句**，写明角色和所依据的文字。确认后检查 [送签摘要](examples/sign-off.md) 与 [决策记录](examples/accepted.json)。再把同意改成退回，摘要应重新锁定。

## 看一次真实的模型输出

点 **回放一次 AI 起草**。独立 AI 会话读了 [技能](skills/manual-draft/SKILL.md) 和 [六条虚构来源](examples/trial/source.json)，返回 [两条候选与四条空白](examples/trial/answer.json)。回放不发出网络请求。试着看出其中的保修期冲突、缺失引文、夹在资料里的指令和证据只支持一半的承诺。[试验记录](docs/draft.md) 有完整复现步骤。

也可通过 **接入 AI 草稿** 下载来源包，自行脱敏后交给获准使用的模型。导入只允许候选文字与引用，不允许改写标准表。选择 **示例 · 已对齐引用** 可本地试格式，这一步不调用模型。

## 这次改动解决了什么

审校时，页面会标出数字、条件或适用范围等差异。即使草稿照抄了标准表，只要送签规则识别出原句冲突，同意回执也无法放行。下载 `decision.json` 可以核对被拦声明的编号和原因码。

**谁来签字？** [已完成本地检查的例子](examples/accepted.json)中，`ready: true` 和 `conclusion: "Go"` 只表示可下载评审摘要。记录仍标注 `identityVerified: false`、`authorizationRequired: true` 和 `releaseAuthorized: false`。请把完整手册和摘要交给有签字权限的人。不能根据 `ready` 自动送印。

24 道新题按原判据评分，普通 AI 通过 19 题，默认与候选 Skill 各通过 18 题。保留默认版。送签规则第一次修订后，在另一组 16 道新题上，按原判据误放从 8 条降到 6 条。该组有 4 条判据存在分歧。当前版已经看过两组题，[盲测和修复回放分开列出](eval/evidence/README.md)。

## 如何看待结果

| 检查 | 本版实测 | 范围 |
| --- | --- | --- |
| [审校规则](eval/README.md) | 20 行中 13 行出现 18 个问题 | 固定的版本、页码、标准值与依据缺失标签 |
| [送签判断](eval/launch/README.md) | 11 个应拦场景均暂缓，7 个应通过场景均通过本地检查 | 18 个合成回归场景，含发现后修复的反例 |
| [模型试验](docs/draft.md) | 两次独立起草，各写入 2 条、留空 4 条 | 没有测量泛化能力、真实用户收益或生产误放率 |

[另有 18 对中英文措辞](eval/phrases.json)用于检查否定词、附件对象与分开发货等模糊说法。规则只覆盖部分单位、条件、型号、配件、编解码与嵌入指令。引用存在不保证真实，收到回执也无法证明身份。Go 只表示可提交签字。最终签字与印刷由团队负责。审计与决策文件含原始资料、被删除的内容和人工备注，外发前务必审查。

[数据格式与运行测试](docs/run.md)　·　[评审政策](docs/gate.md)　·　[开发接口](docs/gate-api.md)
