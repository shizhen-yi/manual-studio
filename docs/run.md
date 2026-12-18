## 自带资料

可选择 UTF-8 CSV 文件或粘贴逗号分隔的文本。格式校验与正式导入分开进行，只有确认后才会替换当前资料。支持撤销导入。切换界面语言会保留待审内容。关闭页面前请先下载需要的结果。

| 列名 | 含义 |
| --- | --- |
| id | 唯一行号，字母开头，最长 32 位，后面可用字母、数字、下划线或短横线 |
| label | 非空字段名 |
| value | 已确认的标准值。为空时缺依据 |
| version | 原资料版本，同一次导入只能有一个 |
| page | 标准值所在页，正整数 |
| quote | 资料原句。为空时缺依据 |
| draft | 手册中实际出现的文字 |
| draft_version | 稿件引用的版本，可空 |
| draft_page | 稿件引用的页码，可空 |

上表顺序固定。单个文件至多 256 KiB、100 条数据，单元格至多 1,000 个字符。包含英文逗号、换行或双引号时按 CSV 规则加引号。拒绝公式样式字段。请先把公式转为值。不要在同一表格中存放凭证或不需要的个人信息。

**审计记录含原始资料和备注。** 已从最终稿删除的声明仍保存在审计 JSON 里，分享前请查看内容。

## Run locally

Open `index.html` in a browser. Use the English demo for English sheet content. CSV files are UTF-8 with a fixed header. Maximum 100 rows, 256 KiB and 1,000 characters per cell. One source revision per file. Use plain text, unique letter-led IDs and positive integer pages. Blank draft citations are valid for review. The CSV importer checks the data before replacing the current sheet.

```csv
id,label,value,version,page,quote,draft,draft_version,draft_page
A1,Power adapter,Included,BOX-R3,2,The power adapter is sold separately.,Included,BOX-R3,2
```

The first six fields are the reference. The last three describe the submitted draft. The example deliberately disagrees with the source quote. Download the audit before changing the review. A source change or edited note clears release receipts.

Run the following commands from the project root with Node.js 22+ and Python 3. No separate packages are needed for these checks.

```sh
node --test tests/*.test.cjs
node tools/build.cjs --check
node eval/run.cjs
node eval/launch/run.cjs
node eval/phrases.cjs
node eval/evidence/run.cjs
node eval/evidence/transfer.cjs
python3 tools/site.py ../public
python3 tools/standalone.py ../manual-studio.html
```

For browser checks install `playwright-core` in a separate test environment and make its matching Chromium and WebKit executables available. Set `PW_CHROMIUM` and `PW_WEBKIT` to the executable paths as needed. The narrow viewports are simulations.

```sh
for BROWSER in chromium webkit
do
  export BROWSER
  node tests/web.cjs ../public
  node tests/field-ui.cjs ../public/studio.html
  node tests/batch-ui.cjs ../public/studio.html
  node tests/view-test.cjs ../public/evidence.html
  node tests/test.cjs
  node tests/import.cjs
  node tests/launch.cjs
  node tests/launch.cjs ../manual-studio.html
done
```

Use `node tools/build.cjs` to rebuild the demo and trial bundles after intentional fixture changes. The offline packer embeds local CSS, SVG and scripts with content hashes. It never reads browser imports. Keep review notes and credentials out of fixtures.

The [evidence reader](../eval/evidence/README.md) is built with the site. Import its CSV to reproduce a draft that copies the reference exactly. Each row retains its original language.
