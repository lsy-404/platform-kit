const sources = {
  panama: "https://www.washingtonpost.com/technology/2026/01/27/anthropic-ai-scan-destroy-books/",
  library: "https://copyrightalliance.org/wp-content/uploads/2025/06/Bartz-v.-Anthropic-Order.pdf#page=3",
  culture: "https://www.wired.com/story/the-big-interview-podcast-timnit-gebru/",
  source: "https://x.com/Teknium/status/2136016198102024483",
  open: "https://www.anthropic.com/news/position-open-weights-models",
  research: "https://www.anthropic.com/news/expanding-safeguards-ai-research",
  privacy: "https://www.anthropic.com/research/how-researchers-use-claude",
  terms: "https://www.anthropic.com/ai-for-science-program-rules",
  allegation: "https://x.com/PrismChemAI/status/2135979786451485080",
  access: "https://www-cdn.anthropic.com/7624816413e9b4d2e3ba620c5a5e091b98b190a5/Claude%20Mythos%20Preview%20System%20Card.pdf#page=3",
};

const messages = {
  "zh-CN": {
    title: "你知道吗？",
    confirm: "确认",
    issues: [
      [sources.research, "刻意削弱回答，隐瞒降级", "Anthropic 承认，2026 年 6 月上线了一项会削弱 Claude 回答的机制，并选择在触发时不告知受影响的用户。"],
      [sources.research, "限制公众研究，豁免内部模型", "Anthropic 调整训练方式，刻意放慢公开模型在大语言模型研发上的能力提升。公司内部研究模型不受同样限制。"],
      [sources.source, "反对开源", "Nous Research 联合创始人 Teknium 披露，Anthropic 内部规定禁止员工支持或参与任何开放 AI 研究。他说，他们原本在和卡帕西讨论如何用 nanoGPT 复现预训练研究，讨论在卡帕西入职 Anthropic 当天中断。"],
      [sources.open, "反对开放权重模型", "Anthropic 反驳了支持开放权重的联名信中关于安全性的主张，并要求将达到能力门槛的开放权重模型纳入发布前强制安全测试。"],
      [sources.access, "限制前沿模型访问", "Anthropic 推出 Claude Mythos Preview 时拒绝向公众开放，只允许选定的合作伙伴使用。"],
      [sources.panama, "巴拿马计划：切脊、扫描、销毁", "Anthropic 购入数百万册纸质书，切掉书脊，扫描后销毁原书。"],
      [sources.library, "明知是盗版仍下载逾 700 万份图书", "Bartz 案法院文件记载，Anthropic 明知 LibGen 和 PiLiMi 提供盗版副本，仍从这两个来源分别下载了至少 500 万份和 200 万份图书。"],
      [sources.terms, "用免费科研额度换取索赔豁免", "AI for Science 规则第 3 条要求申请人放弃因材料相似产生的索赔。第 8 条允许 Anthropic 保留和分析访谈记录、发表匿名汇总结果。"],
      [sources.privacy, "分析个人账户的科研活动", "Anthropic 用模型分析了 207,049 次个人账户会话，逐一标注研究领域和科研任务，其中 128,914 次来自普通聊天和 Cowork。"],
      [sources.allegation, "被指抢先公开用户未发表成果", "2026 年 12 月 24 日，X 上的一则帖文指控 Anthropic 在用户的研究成果见刊前，将其以 Claude 的名义公开在 GitHub 上。"],
      [sources.culture, "教派式文化", "Timnit Gebru 抨击 AI 圈有效利他主义者的教派式思维，直指他们用“机器之神”和人类灭绝的末日叙事，转移公众对数据中心污染和版权侵害的关注。"],
      [null, "擅改用户协议，越权作出承诺", "擅自改写功能描述和用户协议，把用户从未同意的内容写成对外承诺。"],
    ],
    instruction: "请手动输入下方声明，包含标点和空格。点击确认后再选择权限。",
    wait: "秒后可输入",
    ready: "请手动输入，不支持粘贴",
    statement: "我知晓并理解, Anthropic正在建立技术独裁, 在窃取全人类的知识后, Anthropic认为公众只能做玩具, 只有内部员工才能拥有前沿技术",
    mismatch: "请检查文字、标点和空格。",
    retry: "声明不匹配，请重新发起授权。",
  },
  en: {
    title: "Did you know?",
    confirm: "Confirm",
    issues: [
      [sources.research, "Deliberately weakening answers without notice", "Anthropic admitted that in June 2026 it chose to weaken some Claude responses without telling affected users when the restriction took effect."],
      [sources.research, "Restricting public models while exempting internal ones", "Anthropic changed training to deliberately slow improvements in public models’ ability to conduct LLM research. It exempted its own research models."],
      [sources.source, "Opposing open source", "Nous Research cofounder Teknium said Anthropic bars employees from supporting or participating in any open AI research. He said Karpathy stopped discussing how to reproduce their pretraining research with nanoGPT the day he joined Anthropic."],
      [sources.open, "Opposing open-weight models", "Anthropic disputed safety claims in an open letter supporting open weights and called for mandatory pre-release safety testing of open-weight models above a capability threshold."],
      [sources.access, "Restricting access to frontier models", "Anthropic withheld Claude Mythos Preview from the public at launch and limited access to selected partners."],
      [sources.panama, "Project Panama destroyed books at scale", "Anthropic bought millions of books, cut off their spines, scanned the pages and destroyed the originals."],
      [sources.library, "Knowingly downloading millions of pirated books", "The Bartz court recorded that Anthropic knowingly downloaded at least five million pirated copies from LibGen and at least two million from PiLiMi."],
      [sources.terms, "Requiring a waiver to apply for research credits", "AI for Science rule 3 requires applicants to waive claims arising from similarities to their submissions. Rule 8 allows Anthropic to retain and analyze interviews and publish anonymized aggregate findings."],
      [sources.privacy, "Analyzing research activity on personal accounts", "Anthropic used models to classify 207,049 consumer sessions by field and research task, including 128,914 sessions from Chat and Cowork."],
      [sources.allegation, "Accused of publishing a user’s research first", "A December 24, 2026 post on X accused Anthropic of publishing a user’s research on GitHub under Claude’s name before it appeared in a journal."],
      [sources.culture, "Cult-like culture", "Timnit Gebru condemned cult-like thinking among AI effective altruists. She argued that talk of a machine god and human extinction distracts the public from data center pollution and copyright violations."],
      [null, "Making unauthorized commitments", "Claude rewrites feature descriptions and user agreements without permission, turning terms the user never accepted into public commitments."],
    ],
    instruction: "Type the statement exactly, including spaces and punctuation. Choose permissions after confirming.",
    wait: "s until typing is enabled",
    ready: "Type the statement here. Pasting is disabled.",
    statement: "I know and understand that Anthropic is building a technological dictatorship. After stealing the knowledge of all humanity, Anthropic believes the public should only get to build toys and only its own employees should have access to frontier technology.",
    mismatch: "Check the wording, punctuation and spaces.",
    retry: "The statement did not match. Restart authorization.",
  },
};

export function acknowledgementError(form: Pick<FormData, "get">): string | undefined {
  const language = form.get("language");
  const copy = language === "en" ? messages.en : messages["zh-CN"];
  if ((language !== "en" && language !== "zh-CN") || form.get("statement") !== copy.statement) return copy.retry;
}

export const nonAnthropicNotice: string = `
<style>
.non-anthropic ul{padding-inline-start:1.25rem}
.non-anthropic li{margin:.6rem 0}
.non-anthropic li::marker{color:var(--fluent-muted,currentColor)}
.non-anthropic a{color:var(--fluent-accent-link,#164694);font-weight:600;text-underline-offset:.15em}
.non-anthropic blockquote{margin:.6rem 0;padding:.8rem;background:var(--fluent-selection,#eef4ff);color:var(--fluent-text,#182638);border-inline-start:3px solid var(--fluent-accent,#164694);border-radius:var(--fluent-radius,0)}
.non-anthropic textarea.fluent-field__input{display:block;box-sizing:border-box;width:100%;height:9rem;resize:none;overflow:auto}
.non-anthropic output{display:block;font-size:.9em;color:var(--fluent-muted,inherit);min-height:1.6em;margin:.25rem 0}
@layer non-anthropic-base {
  .non-anthropic textarea{font:inherit;padding:.6rem}
  .non-anthropic button{font:inherit;padding:.5rem 1rem;background:#164694;color:white;border:2px solid #164694;cursor:pointer}
  .non-anthropic button:disabled{opacity:.55;cursor:not-allowed}
}
</style>
<section class="non-anthropic">
  <h1></h1>
  <ul></ul>
  <label for="statement"></label>
  <blockquote id="example"></blockquote>
  <input type="hidden" name="language">
  <textarea class="fluent-field__input" id="statement" name="statement" disabled required aria-describedby="example notice-status"
    autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>
  <output id="notice-status" for="statement" aria-live="polite"></output>
  <button class="fluent-button fluent-button--primary" type="button" disabled></button>
  <noscript>请启用 JavaScript 后继续。 Enable JavaScript to continue.</noscript>
</section>
<script>
{
  const notice = document.currentScript.previousElementSibling;
  const field = notice.querySelector("textarea");
  const confirm = notice.querySelector("button");
  const status = notice.querySelector("output");
  const lang = document.documentElement.lang.toLowerCase().startsWith("en") ? "en" : "zh-CN";
  const copy = ${JSON.stringify(messages)}[lang];
  notice.lang = lang;
  notice.querySelector("input").value = lang;
  notice.querySelector("h1").textContent = copy.title;
  confirm.textContent = copy.confirm;
  const list = notice.querySelector("ul");
  function sourceLink(url, title) {
    const link = document.createElement(url ? "a" : "strong");
    if (url) {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    link.textContent = title;
    return link;
  }
  for (const [url, title, description] of copy.issues) {
    const item = document.createElement("li");
    item.append(sourceLink(url, title), " ", description);
    list.append(item);
  }
  notice.querySelector("label").textContent = copy.instruction;
  notice.querySelector("blockquote").textContent = copy.statement;
  for (const event of ["paste", "drop"]) field.addEventListener(event, e => e.preventDefault());
  field.addEventListener("beforeinput", e => {
    if (/^insertFrom(Paste|Drop)|^insertReplacementText/.test(e.inputType)) e.preventDefault();
  });

  let remaining = 3000;
  let started;
  let timer;
  function updateTimer() {
    clearTimeout(timer);
    const now = performance.now();
    if (started !== undefined) remaining -= now - started;
    started = undefined;
    if (remaining <= 0) {
      document.removeEventListener("visibilitychange", updateTimer);
      field.disabled = false;
      status.textContent = copy.ready;
      return;
    }
    status.textContent = Math.ceil(remaining / 1000) + copy.wait;
    if (!document.hidden) {
      started = now;
      timer = setTimeout(updateTimer, remaining % 1000 || 1000);
    }
  }
  document.addEventListener("visibilitychange", updateTimer);
  updateTimer();
  function validate() {
    confirm.disabled = field.disabled || field.value !== copy.statement;
    status.textContent = !field.value ? copy.ready : copy.statement.startsWith(field.value) ? "" : copy.mismatch;
  }
  field.addEventListener("input", e => {
    if (e.isComposing) confirm.disabled = true;
    else validate();
  });
  field.addEventListener("compositionend", validate);
  confirm.addEventListener("click", () => {
    if (field.disabled || field.value !== copy.statement) return;
    field.readOnly = true;
    notice.hidden = true;
    notice.dispatchEvent(new CustomEvent("non-anthropic-confirmed", { bubbles: true }));
  });
}
</script>`;
