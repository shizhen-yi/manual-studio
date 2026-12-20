"""Build the public demonstration from an explicit allowlist of fictional assets."""
from pathlib import Path
from html import escape
import base64,hashlib,json
import shutil,sys,subprocess
from standalone import build

root=Path(__file__).resolve().parents[1]
dest=Path(sys.argv[1]).resolve()
if dest==root or root in dest.parents:
    raise SystemExit("Use a separate output directory")
dest.mkdir(parents=True,exist_ok=True)
repo="https://github.com/shizhen-yi/manual-studio"
home="https://shizhen-yi.github.io/shizhen-yi/manual-studio/"
def put(name,text):
    (dest/name).write_bytes(text.encode('utf-8'))
for asset in ['web/case.css','web/choice.js','speaker.svg','docs/walkthrough.mp4','docs/cover.png']:
    shutil.copyfile(root/asset,dest/Path(asset).name)
put('evidence.html',subprocess.check_output(['node',str(root/'eval/evidence/build.cjs')]).decode('utf-8'))
# A self-contained exercise. Embed only the checked-in fictional rows.
sheet=(root/'examples/subject-check.csv').read_text()
note=(root/'web/subjects.html.in').read_text().replace('__SHEET__',json.dumps(sheet).replace('<',r'\u003c'))
for tag,token in [('style','__CSS__'),('script','__JS__')]:
    body=note.split('<'+tag+'>')[1].split('</'+tag+'>')[0]
    digest=base64.b64encode(hashlib.sha256(body.encode()).digest()).decode('ascii')
    note=note.replace(token,'sha256-'+digest)
put('subjects.html',note)
app=build(root)
put('studio.html',app)
put('studio-en.html',app.replace('<html lang="zh-CN">','<html lang="en">',1))
for en in (True,False):
    def t(eng,cn):return eng if en else cn
    lang=t("en","zh-CN")
    case=t('index.html','zh.html')
    other=t('zh.html','index.html')
    retro=t('retro-en.html','retro.html')
    studio='studio.html#'+t('en','zh')
    def page(title,desc,body,article=False):
        switch=t('retro.html','retro-en.html') if article else other
        doc=retro if article else case
        html=f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self' data:; media-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><link rel="icon" href="data:,">
<title>{escape(title)} · Manual Studio</title><meta name="description" content="{escape(desc)}">
<link rel="alternate" hreflang="en" href="{home}{'retro-en.html' if article else 'index.html'}"><link rel="alternate" hreflang="zh-CN" href="{home}{'retro.html' if article else 'zh.html'}">
<meta property="og:title" content="{escape(title)}"><meta property="og:description" content="{escape(desc)}">
<meta property="og:url" content="{home}{doc}"><meta property="og:type" content="{'article' if article else 'website'}">
<meta property="og:image" content="{home}cover.png"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="case.css"></head><body><div class="wrap">
<header><a class="brand" href="{case}"><i aria-hidden="true">✓</i>Manual Studio</a>
<nav><a href="{switch}" lang="{t('zh-CN','en')}">{t('中文','English')}</a><a href="{case if article else retro}">{t('Product case','产品案例') if article else t('Field notes','复盘文章')}</a><a href="{repo}">GitHub ↗</a></nav></header>
<main>{body}</main>
<footer><a href="{repo}">shizhen-yi / manual-studio ↗</a><span>{t('Fictional data · AI-assisted project and writing','虚构数据 · 项目与文章由 AI 辅助完成')}</span><a href="{repo}/issues">{t('Report a case','反馈问题')} ↗</a></footer>
</div>{'' if article else '<script src="choice.js"></script>'}</body></html>"""
        put(doc,html)
    title=t('Would you print “adapter included”?','你会把「随箱附送」印进手册吗？')
    desc=t('A hands-on AI product case. Compare a draft to a second source, then decide whether a fictional speaker manual is ready for sign-off.','一次可以亲手复核的 AI 产品案例。对比配置、草稿与原句，判断一份虚构音箱手册能否送签。')
    body=f"""
<section class="intro">
<div><div class="kicker">{t('AI product case  /  Documentation','AI 产品案例　/　技术文档')}</div>
<h1>{t('Would you print <em>“adapter included”?</em>','你会把<em>「随箱附送」</em>印进手册吗？')}</h1>
<p>{t('The draft matches the spec sheet. Both promise a power adapter. You’re the reviewer for a new speaker. What would you check before signing?', '草稿和配置表都说音箱附送电源适配器。今天轮到你复核，签字前还要看什么？')}</p>
<div class="buttons"><a class="btn" href="{studio}-case">{t('Try the review →','亲自复核 →')}</a><a href="{studio}">{t('Open full editor','打开完整工作台')}</a><a href="evidence.html{t('','?lang=zh')}#T11">{t('Try 40 cases →','试做 40 题 →')}</a></div>
<div class="quiet">{t('Four steps · No sign-in · Files stay in your browser','四步体验 · 无需登录 · 文件仅在浏览器中处理')}</div></div>
<div class="panel"><div class="stamp"><span>PACK-R1</span> B5　/　{t('BOX CONTENTS','装箱清单')}</div>
<div class="device"><div><small>{t('FICTIONAL SPEAKER','虚构音箱')}</small><strong>Luma Dock</strong></div><img src="speaker.svg" alt=""></div>
<div class="sheet">
<div class="line"><span>{t('Spec sheet','标准表')}</span><b>{t('Power adapter included','标配电源适配器')}</b></div>
<div class="line"><span>{t('Manual draft','手册草稿')}</span><b>{t('Power adapter included','标配电源适配器')}</b></div>
<div class="row"><span class="badge">{t('Exact match','逐字一致')}</span><span>{t('Citation · p. 2','引用 · 第 2 页')}</span></div></div>
<div class="choice"><button type="button" class="btn" data-path="direct" data-response="{t('Hold the print run. The draft and the sheet share the same mistake.','先别送印。草稿和标准表把同一处错误抄了两遍。')}">{t('Send to print','送去印刷')}</button><button type="button" class="btn" data-path="evidence" data-response="{t('The source contradicts both copies. Request a corrected sheet before signing.','原句和两份材料都对不上，先请负责人修订标准表。')}">{t('Read page 2','翻到第 2 页')}</button></div>
<div class="answer" id="answer" hidden><q lang="en">A power adapter is sold separately.</q><span id="feedback" role="status"></span><br><a href="{studio}-case">{t('Resolve this in the editor →','进入评审，处理这次冲突 →')}</a>
<section class="review" id="review" hidden>
 <div class="review-head"><b>{t('REVIEW RECORD','审查记录')}</b><small>{t('DRAFT · NO SIGNATURE','草稿 · 未签发')}</small></div>
 <pre tabindex="0" id="review-record"></pre>
 <div class="review-actions"><button type="button" id="copy-review">{t('Copy record','复制记录')}</button><button type="button" id="download-review">{t('Download .txt','下载 .txt')}</button></div>
 <small id="review-status" role="status"></small>
</section></div>
</div></section>
<section class="band wide">
<div><div class="ref">01　/　{t('The decision','产品取舍')}</div><h2>{t('Keep the draft moving. Make sign-off wait.','送审稿可以带着问题走。签字得等一等。')}</h2>
<p>{t('An editor needs a copy to discuss with the person who owns the packing list. That same copy can be unsafe to print. I separated the review file from the sign-off brief and tied each approval to a revision, page and batch.','编辑得有一份文件，才能把问题带给装箱清单负责人。我把送审稿和签字摘要拆开，后者逐条核对版本、页码和批次。')}</p>
<div class="links"><a href="subjects.html{t('','?lang=zh')}">{t('Whose 24 watts? Try two edits','24 瓦，写给谁的？试改两句')} →</a><a href="{retro}">{t('Read the design retrospective →','阅读完整复盘 →')}</a></div></div>
<figure><video controls playsinline preload="metadata" src="walkthrough.mp4" aria-label="{t('Bilingual review walkthrough','双语操作演示')}"></video><figcaption class="quiet">00:36　·　{t('Bilingual walkthrough · Silent','中英双语操作演示 · 无声')}</figcaption></figure></section>
<section class="band paired">
<article><div class="ref">02　/　{t('AI drafting','AI 起草')}</div><h3>{t('What should a model leave blank?','模型应该把哪些行留空？')}</h3>
<p>{t('The sheet promises a 36-month warranty. The source says two years. Inspect a saved model response to six fictional inputs, including the four rows it left blank. The replay makes no live model calls.','表格承诺 36 个月保修，引文只写了两年。打开一次 AI 会话的原始回复，检查六条虚构规格里留空的四条。回放不调用在线模型。')}</p>
<div class="links"><a href="{studio}-trial">{t('Replay the AI draft →','回放 AI 起草 →')}</a><a href="{repo}/tree/main/skills/manual-draft">{t('View skill','查看技能')} ↗</a></div></article>
<article><div class="ref">03　/　{t('Release review','送签评审')}</div><h3>{t('Does yesterday’s approval count?','昨天的同意今天还算吗？')}</h3>
<p>{t('Load the corrected sheet, accept the new wording and try a late reply. The old approval stays in the log. The current batch still needs a reviewer and a reason. The exercise cannot authenticate or publish.','载入修订表、采用新稿，再模拟一条迟到回复。旧回执留在记录里，新批次仍需有人写明依据。页面不验证身份，也不会对外发布。')}</p>
<div class="links"><a href="{studio}-case">{t('Run the scenario →','走一遍评审 →')}</a><a href="{repo}/blob/main/examples/accepted.json">{t('Example log','查看回执')} ↗</a></div></article>
</section>
<section class="band wide">
<div><div class="ref">04　/　{t('Evaluation','验收')}</div><h2>{t('What did the tests measure?','测试究竟测了什么？')}</h2><p>{t('All 18 cases had exportable drafts. If export meant approval, 11 would have slipped through. These synthetic regressions include previously observed failures and cannot estimate real-world accuracy.','18 份稿件都符合出稿条件。如果能导出就算通过，11 份会被误放。合成回归集含修复过的错误，无法推算真实业务准确率。')}</p></div>
<div><div class="grid"><div class="stat"><b class="big">11</b><span>{t('Held for review','暂缓送签')}</span></div><div class="stat"><b class="big">7</b><span>{t('Passed local checks','通过本地检查')}</span></div></div>
<p>{t('A separate test checks 18 pairs of phrases, including negations. A separate 40-case exercise checks when the draft and spec agree but the source may not. Review every passage.','另一组 18 对措辞专门检查否定词等情况。还有 40 条声明可供判断。草稿和标准表完全一致，原句能支撑吗？请逐条核对。')}</p><div class="links"><a href="{repo}/tree/main/eval">{t('Inspect the test data','查看测试数据')} ↗</a></div></div>
</section><aside class="callout"><div><div class="ref">{t('Take it offline','离线使用')}</div><h2>{t('One file. Your own review sheet.','用自己的表格，离线试一次。')}</h2><div class="quiet">{t('Use redacted copies. Exported logs retain notes and omitted claims.','请先脱敏。导出的决策记录会保留备注和被删除的内容。')}</div></div><a class="btn" download="Manual-Studio-{lang}.html" href="{t('studio-en.html','studio.html')}">{t('Download HTML ↓','下载单文件版 ↓')}</a></aside>"""
    page(title,desc,body)
    story=(root/'stories'/('retrospective.'+t('en','zh')+'.md')).read_text().strip().split('\n\n')
    title=story.pop(0)[2:]
    body=f"""<article class="story"><div class="kicker">{t("FIELD NOTES　/　AI PRODUCT DESIGN","产品复盘　/　AI 产品设计")}</div><h1>{escape(title)}</h1>
    <div class="by">shizhen-yi　·　2026-12-17　·　{t('Fictional speaker study','虚构音箱实验')}</div>"""
    for block in story:
        tag,n=('h2',3) if block.startswith('## ') else ('blockquote',2) if block.startswith('> ') else ('p',0)
        body+=f'<{tag}>{escape(block[n:])}</{tag}>\n'
    body+=f"""<div class="links"><a href="{repo}/tree/main/eval">{t('Reproduce the checks','复现实验')} ↗</a><a href="{studio}-trial">{t('Inspect the AI response','查看 AI 原始回复')} →</a></div></article>
<aside class="callout"><h2>{t('Would you sign the manual?','你会同意送签吗？')}</h2><a class="btn" href="{studio}-case">{t('Try the review','亲自复核')} →</a></aside>"""
    page(title,story[0],body,True)
