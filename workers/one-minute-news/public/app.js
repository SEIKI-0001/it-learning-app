// 読者の回答だけを受け持つ。記事の表示はすべてサーバー側なので、これが動かなくても読める。
{
  const KEY = "one-minute-news";
  const fresh = () => ({
    rid: crypto.randomUUID(),
    industry: "all",
    size: "",
    worry: "",
    role: "",
    source: "",
    concern: "",
    reasons: [],
    opened: [],
    answers: {},
    // 会社のタイプを自分で選んだか。人からもらったリンクで開いただけなら false のまま。
    picked: false,
  });
  const load = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return saved?.rid ? { ...fresh(), ...saved } : fresh();
    } catch {
      return fresh();
    }
  };
  let state = load();
  const store = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // 保存できない設定のブラウザでも、送信はできる。
    }
  };

  const params = new URLSearchParams(location.search);
  const byId = (id) => document.getElementById(id);
  const statusLine = document.querySelector("[data-status]");
  const say = (message) => {
    if (statusLine) statusLine.textContent = message;
  };
  const articleId = document.querySelector("[data-article]")?.dataset.article;
  const openedAt = Date.now();

  const from = params.get("from");
  if (from && /^[a-z0-9-]{1,20}$/.test(from) && !state.source) state.source = from;
  // 会社のタイプはURLを正とし、サーバーが読み取った値を控える。
  const profile = document.querySelector("[data-profile]")?.dataset;
  const inUrl = ["i", "s", "w"].some((key) => params.has(key));
  if (profile && inUrl) {
    state.industry = profile.i;
    state.size = profile.s;
    state.worry = profile.w;
  }
  if (articleId && !state.opened.includes(articleId)) state.opened.push(articleId);
  store();
  // 前に会社のタイプを選んだ人には、その見立てを開く。
  if (profile && !inUrl && (state.industry !== "all" || state.size || state.worry)) {
    params.set("i", state.industry);
    if (state.size) params.set("s", state.size);
    if (state.worry) params.set("w", state.worry);
    location.replace(`${location.pathname}?${params}${location.hash}`);
  }
  // 記事の中で選び直している間は、選択肢を開いたままにする。
  if (location.hash === "#pick") byId("pick")?.setAttribute("open", "");

  let timer = 0;
  let sending = false;
  let changed = false;
  const hasAnswer = () =>
    state.reasons.length > 0 ||
    state.concern.trim() !== "" ||
    Object.values(state.answers).some((a) => a.fit || a.wants.length || a.note.trim() || a.copied);
  const request = (method, body, keepalive = false) =>
    fetch("/api/responses", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    });

  const hasProfile = () => state.industry !== "all" || Boolean(state.size || state.worry);
  // 選んだ内容も答えもすべて取り消した場合は、届いた分も消す。
  const current = () => (hasAnswer() || (state.picked && hasProfile()) ? ["POST", state] : ["DELETE", { rid: state.rid }]);
  async function send() {
    if (sending) return;
    sending = true;
    changed = false;
    const [method, body] = current();
    try {
      const response = await request(method, body);
      if (!response.ok) throw new Error(String(response.status));
      say(method === "POST" ? "回答を受け取りました。ありがとうございます。" : "回答を取り消しました。");
    } catch {
      say("回答を送れませんでした。時間をおいて、もう一度押してください。");
    }
    sending = false;
    if (changed) send();
  }
  function save() {
    store();
    changed = true;
    say("送信しています");
    clearTimeout(timer);
    timer = setTimeout(send, 800);
  }
  // 送信を待つ間にページを離れても、回答を取りこぼさない。
  addEventListener("pagehide", () => {
    if (!changed) return;
    clearTimeout(timer);
    changed = false;
    const [method, body] = current();
    request(method, body, true).catch(() => {});
  });

  const answer = () => {
    const mine = (state.answers[articleId] ??= { fit: "", wants: [], note: "", copied: false, sec: 0 });
    mine.sec ||= Math.min(600, Math.round((Date.now() - openedAt) / 1000));
    return mine;
  };
  const toggled = (list, key) => (list.includes(key) ? list.filter((x) => x !== key) : [...list, key]);
  function paint() {
    const mine = state.answers[articleId];
    for (const button of document.querySelectorAll("[data-group]")) {
      const { group, key } = button.dataset;
      const on =
        group === "reason"
          ? state.reasons.includes(key)
          : group === "fit"
            ? mine?.fit === key
            : Boolean(mine?.wants.includes(key));
      button.setAttribute("aria-pressed", String(on));
    }
  }

  document.addEventListener("click", async (event) => {
    const choice = event.target.closest("#pick a[rel=nofollow]");
    if (choice) {
      // リンク先へ移るときに、上の pagehide がまとめて送る。
      const next = new URL(choice.href).searchParams;
      state.industry = next.get("i") ?? "all";
      state.size = next.get("s") ?? "";
      state.worry = next.get("w") ?? "";
      state.picked = true;
      store();
      clearTimeout(timer);
      changed = true;
      return;
    }
    const button = event.target.closest("button");
    if (!button) return;
    const { group, key } = button.dataset;
    if (group) {
      if (group === "reason") state.reasons = toggled(state.reasons, key);
      if (group === "fit") answer().fit = answer().fit === key ? "" : key;
      if (group === "want") answer().wants = toggled(answer().wants, key);
      paint();
      save();
    } else if (button.id === "copy") {
      try {
        await navigator.clipboard.writeText(byId("line").textContent);
        button.textContent = "コピーしました";
        answer().copied = true;
        save();
      } catch {
        say("コピーできませんでした。文字を選んでコピーしてください。");
      }
    } else if (button.id === "erase") {
      try {
        const response = await request("DELETE", { rid: state.rid });
        if (!response.ok) throw new Error(String(response.status));
        localStorage.removeItem(KEY);
        state = fresh();
        changed = false;
        say("記録を消しました。");
      } catch {
        say("消せませんでした。時間をおいて、もう一度押してください。");
      }
    } else if (button.id === "handover") {
      state = { ...fresh(), source: "interview" };
      changed = false;
      store();
      location.assign(new URL("/?i=all", location.origin));
    } else if (button.dataset.delete) {
      if (!button.dataset.sure) {
        button.dataset.sure = "1";
        button.textContent = "本当に削除";
        return;
      }
      const response = await request("DELETE", { rid: button.dataset.delete }).catch(() => null);
      if (response?.ok) location.reload();
      else say("削除できませんでした。");
    }
  });

  const bind = (id, read, write) => {
    const field = byId(id);
    if (!field) return;
    field.value = read();
    field.addEventListener("input", () => {
      write(field.value);
      // 立場だけを選んだ段階では、まだ何も送らない。
      if (hasAnswer() || field.tagName === "TEXTAREA") save();
      else store();
    });
  };
  bind("concern", () => state.concern, (v) => (state.concern = v));
  bind("role", () => state.role, (v) => (state.role = v));
  bind("note", () => state.answers[articleId]?.note ?? "", (v) => (answer().note = v));
  paint();
}
