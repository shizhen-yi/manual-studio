"use strict";

const controls = document.querySelectorAll(".choice button");
const zh = document.documentElement.lang.startsWith("zh");
const recordFor = (path) => zh ?
  `手册审查记录 · PACK-R1
本地草稿 · 未签发

已核对的材料
- 手册草稿与标准表均标为标配电源适配器。
- 装箱单第 2 页写着 “A power adapter is sold separately.”，即电源适配器需要另购。

送印判断
${path === "evidence" ? "先核对原文。装箱单与两份材料冲突。" : "选择了送去印刷。装箱单的原文不支持放行。"}暂缓送印。

下一步
请包装负责人确认随箱物品，更新相关资料，再次核对。

仅用于虚构的 Luma Dock 案例，范围限于上述三份材料。` :
  `MANUAL STUDIO / REVIEW RECORD · PACK-R1\nLOCAL REVIEW · NO SIGNATURE\n\nMaterial checked\n- Manual draft · Box Contents · “Power adapter included”\n- Spec sheet · Box Contents · “Power adapter included”\n- Packing list · page 2 · “A power adapter is sold separately.”\n\nClaim under review\nPower adapter included.\n\nConflict\nThe draft and spec sheet agree with each other, but the cited source contradicts both.\n\nDecision\n${path === "evidence" ? "Evidence-first review. Hold for confirmation from the packaging owner." : "Send to print selected. Stop the release and reconcile the packing list first."}\n\nLimitations\nFictional Luma Dock exercise. Only the three records above were compared.\n\nNext step\nAsk the packaging owner which items ship. Update the affected records and repeat the check.`;

let copyEpoch = 0;
let copyBusy = false;
const reviewRecord = document.getElementById("review-record");
const copyReview = document.getElementById("copy-review");
const copyStatus = document.getElementById("review-status");
const invalidateCopy = () => { copyEpoch++; copyBusy = false; };

for (const b of controls) b.addEventListener("click", () => {
  invalidateCopy();
  for (const el of controls) el.setAttribute("aria-pressed", String(el === b));
  const result = document.getElementById("answer");
  result.hidden = false;
  document.getElementById("feedback").textContent = b.dataset.response;
  const review = document.getElementById("review");
  if (review) {
    review.hidden = false;
    document.getElementById("review-record").textContent = recordFor(b.dataset.path || "direct");
  }
  if (copyStatus) copyStatus.textContent = "";
  if (result.getBoundingClientRect().bottom > innerHeight) result.scrollIntoView({ block: "start" });
});

if (copyReview && reviewRecord && copyStatus) {
  const current = () => reviewRecord.textContent;
  const stale = (epoch, text) => epoch !== copyEpoch || current() !== text;
  const selectRecord = () => {
    const range = document.createRange();
    range.selectNodeContents(reviewRecord);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };
  copyReview.addEventListener("click", async () => {
    if (copyBusy) return;
    const text = current();
    const epoch = ++copyEpoch;
    if (!text.trim()) { copyStatus.textContent = zh ? "没有可复制的记录。" : "Nothing to copy."; return; }
    copyBusy = true;
    copyStatus.textContent = zh ? "正在复制…" : "Copying…";
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") throw new Error("clipboard_unavailable");
      await navigator.clipboard.writeText(text);
      if (stale(epoch, text)) return;
      copyStatus.textContent = zh ? "已复制到本机剪贴板。" : "Copied locally.";
    } catch {
      if (stale(epoch, text)) return;
      selectRecord();
      copyStatus.textContent = zh ? "已选中记录，请手动复制。" : "Record selected. Copy it manually.";
    } finally {
      if (!stale(epoch, text)) copyBusy = false;
    }
  });
  const invalidateOnEdit = (event) => {
    if (event.target === reviewRecord || event.target.closest?.("#answer")) invalidateCopy();
  };
  document.addEventListener("input", invalidateOnEdit);
  document.addEventListener("change", invalidateOnEdit);
}

const downloadReview = document.getElementById("download-review");
if (downloadReview && reviewRecord && copyStatus)
  downloadReview.addEventListener("click", () => {
    invalidateCopy();
    const a = document.createElement("a");
    a.download = "manual-studio-review.txt";
    a.href = URL.createObjectURL(new Blob([reviewRecord.textContent], { type: "text/plain" }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    copyStatus.textContent = zh ? "已请求下载。" : "Download requested.";
  });

if (location.protocol === "file:") {
  const local = document.querySelector("a[download]");
  if (local) {
    local.removeAttribute("download");
    local.id = "offline";
    local.textContent = zh ? "打开离线版 →" : "Open offline file →";
  }
}
