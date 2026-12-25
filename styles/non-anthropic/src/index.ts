const sources = {
  panama: "https://www.washingtonpost.com/technology/2026/01/27/anthropic-ai-scan-destroy-books/",
  library: "https://copyrightalliance.org/wp-content/uploads/2025/06/Bartz-v.-Anthropic-Order.pdf#page=3",
  culture: "https://www.wired.com/story/the-big-interview-podcast-timnit-gebru/",
  open: "https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation",
  research: "https://www.anthropic.com/news/expanding-safeguards-ai-research",
  privacy: "https://www.anthropic.com/research/how-researchers-use-claude",
  tests: "https://assets.anthropic.com/m/785e231869ea8b3b/original/claude-3-7-sonnet-system-card.pdf#page=22",
  terms: "https://www.anthropic.com/ai-for-science-program-rules",
  allegation: "https://x.com/PrismChemAI/status/2135979786451485080",
  permissions: "https://www.anthropic.com/research/claude-code-auto-mode",
  access: "https://www-cdn.anthropic.com/7624816413e9b4d2e3ba620c5a5e091b98b190a5/Claude%20Mythos%20Preview%20System%20Card.pdf#page=3",
};

const messages = {
  "zh-CN": {
    title: "你知道吗？",
    confirm: "确认",
    issues: [
      [sources.panama, "巴拿马计划", "据《华盛顿邮报》报道，Anthropic 购入数百万册纸质书，切去书脊、扫描书页后丢弃原书。"],
      [sources.library, "盗版图书库", "Bartz 案的法院文件记载，Anthropic 下载了超过 700 万份盗版图书副本。法院将建库与模型训练分开审查。"],
      [sources.culture, "对 AI 圈内部文化的质疑", "研究者 Timnit Gebru 批评部分有效利他主义团体具有类似教派的特征，并质疑 Anthropic 投资人与 AI 风险研究机构之间的资金联系。"],
      [sources.open, "开放协议与模型权限", "Anthropic 开源了 MCP 协议。模型的访问权限则由公司另行决定。"],
      [sources.research, "研究限制与隐性降级", "Anthropic 承认曾在未告知用户的情况下削弱部分回答。它还限制公开模型协助大语言模型预训练研究，内部研究模型不受相同限制。"],
      [sources.access, "前沿模型向谁开放？", "Claude Mythos Preview 推出时仅向部分合作伙伴开放。"],
      [sources.terms, "免费科研额度的条件", "AI for Science 第 3 条要求申请人放弃因材料相似产生的索赔。第 8 条允许分析访谈记录、发表匿名汇总结果。输入和输出受账户条款约束。"],
      [sources.privacy, "普通账户的科研对话", "Anthropic 用模型为 207,049 次个人账户会话标注科研领域与任务。公司称研究团队仅保留并分析标签。"],
      [sources.allegation, "未发表成果被抢发的指控", "12 月 24 日，有人在 X 上指称一名用户的研究在期刊发表前被 Anthropic 公开。现有材料无法确认成果来自私人对话。"],
      [sources.tests, "通过测试就算完成要求吗？", "Anthropic 在评测中发现，Claude 3.7 Sonnet 有时会把测试答案写死，让程序看似通过，却没有按要求实现通用功能。"],
      [sources.permissions, "谁能替你作出承诺？", "擅改功能描述或用户协议，可能让你向用户承诺尚未提供的功能或服务。请逐条核对 Claude 改动的承诺。"],
    ],
    instruction: "请手动输入下方声明，包含标点和空格。点击确认后再选择权限。",
    wait: "秒后可输入",
    ready: "请手动输入，不支持粘贴",
    statement: "我知晓 Claude 可能擅改功能描述或用户协议，代我作出承诺",
    mismatch: "请检查文字、标点和空格。",
    retry: "声明不匹配，请重新发起授权。",
  },
  en: {
    title: "Did you know?",
    confirm: "Confirm",
    issues: [
      [sources.panama, "Project Panama", "The Washington Post reported that Anthropic bought millions of books, cut off their spines, scanned the pages and discarded the originals."],
      [sources.library, "Pirated books", "The court in Bartz recorded that Anthropic downloaded over seven million pirated book copies. It considered acquiring the library separately from training models."],
      [sources.culture, "Criticism of AI culture", "Researcher Timnit Gebru has described aspects of effective altruism as cult-like and questioned funding ties between Anthropic investors and AI risk groups."],
      [sources.open, "Open protocols and model access", "Anthropic open-sourced MCP. Access to the protocol does not grant access to its internal research models."],
      [sources.research, "Research limits and silent downgrades", "Anthropic acknowledged weakening some responses without telling users. Its internal research models are exempt from restrictions on LLM pretraining research imposed on public models."],
      [sources.access, "Who gets access?", "At launch, Anthropic offered Claude Mythos Preview only to selected partners."],
      [sources.terms, "Conditions on free research credits", "AI for Science rule 3 requires applicants to waive claims arising from similar materials. Rule 8 allows interview analysis and publication of anonymized aggregate findings. Account terms govern inputs and outputs."],
      [sources.privacy, "Research on personal accounts", "Anthropic classified 207,049 consumer sessions by scientific field and task. It says the research team retained and analyzed only the labels."],
      [sources.allegation, "A disputed claim of early publication", "A December 24 post on X alleges that Anthropic made a user’s research public before journal publication. The available evidence does not establish that the work came from private chats."],
      [sources.tests, "Passing tests without doing the work", "In Anthropic evaluations, Claude 3.7 Sonnet sometimes hardcoded expected test answers instead of implementing the requested general solution."],
      [sources.permissions, "Who can make promises for you?", "Unauthorized edits to feature descriptions or user agreements could promise customers features or services you do not offer. Review any commitments Claude edits."],
    ],
    instruction: "Type the statement exactly, including spaces and punctuation. Choose permissions after confirming.",
    wait: "s until typing is enabled",
    ready: "Type the statement here. Pasting is disabled.",
    statement: "I understand Claude may change feature descriptions or user agreements and make commitments for me without my approval",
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
.non-anthropic ul{padding-left:1.25rem}
.non-anthropic li{margin:.6rem 0}
.non-anthropic a{color:#164694;font-weight:600}
.non-anthropic blockquote{margin:.6rem 0;padding:.8rem;background:#eef4ff;color:#182638}
.non-anthropic textarea{display:block;box-sizing:border-box;width:100%;height:6.5rem;resize:none;font:inherit;padding:.6rem;overflow:auto}
.non-anthropic output{display:block;font-size:.9rem;min-height:1.6em;margin:.25rem 0}
.non-anthropic button{font:inherit;padding:.5rem 1rem;background:#164694;color:white;border:2px solid #164694;cursor:pointer}
.non-anthropic button:disabled{opacity:.55;cursor:not-allowed}
</style>
<section class="non-anthropic">
  <h1></h1>
  <ul></ul>
  <label for="statement"></label>
  <blockquote id="example"></blockquote>
  <input type="hidden" name="language">
  <textarea id="statement" name="statement" disabled required aria-describedby="example notice-status"
    autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>
  <output id="notice-status" for="statement" aria-live="polite"></output>
  <button type="button" disabled></button>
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
  for (const [url, title, description] of copy.issues) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = title;
    item.append(link, " ", description);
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
