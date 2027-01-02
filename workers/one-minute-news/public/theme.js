// 画面の明るさ。表示がちらつかないよう、本文より先に読み込む。選ぶまでは端末の設定に従う。
{
  const KEY = "one-minute-news-theme";
  const root = document.documentElement;
  const device = matchMedia("(prefers-color-scheme: dark)");
  let chosen = null;
  const show = () => {
    try {
      chosen = localStorage.getItem(KEY) ?? chosen;
    } catch {
      // 保存できない設定のブラウザでも、開いている間は切り替えられる。
    }
    root.dataset.theme = chosen === "dark" || chosen === "light" ? chosen : device.matches ? "dark" : "light";
  };
  show();
  device.addEventListener("change", show);
  // 「戻る」で前のページに戻ったときや、別のタブで変えたときも揃える。
  addEventListener("pageshow", show);
  addEventListener("storage", show);
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#theme")) return;
    chosen = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, chosen);
    } catch {
      // 上と同じ。
    }
    show();
  });
}
