/* 1型ラボの「戻る」帯（Dr.いわたつの1型アプリ共通・正本は t1-lab/shared/lab-return.js）。
   ラボの手帳から ?from=t1lab で開いた時だけ、画面の上に細い帯を出す。同じタブで別ページへ移っても出し続ける。
   個人情報は扱わない（sessionStorage に「ラボから来た」の印だけを置く）。 */
(function () {
  // 戻り先は決まった2つだけ（会員ホーム／手帳の道具箱）。外から好きなURLを入れさせない
  var BACK = { member: "https://t1-lab.vercel.app/member", techo: "https://t1-lab.vercel.app/member/techo#tools" };
  var KEY = "t1lab-from";
  var LAB = BACK.techo;
  try {
    var q = new URLSearchParams(location.search);
    if (q.get("from") === "t1lab") {
      sessionStorage.setItem(KEY, "1");
      sessionStorage.setItem(KEY + "-back", q.get("back") === "member" ? "member" : "techo");
    }
    if (sessionStorage.getItem(KEY) !== "1") return;
    LAB = BACK[sessionStorage.getItem(KEY + "-back")] || BACK.techo;
  } catch (e) {
    return;
  }
  function mount() {
    if (document.getElementById("t1lab-return")) return;
    var bar = document.createElement("a");
    bar.id = "t1lab-return";
    bar.href = LAB;
    bar.setAttribute("data-testid", "t1lab-return");
    bar.textContent = LAB === BACK.member ? "← 1型ラボのホームに戻る" : "← 1型ラボの手帳に戻る";
    bar.style.cssText =
      "position:fixed;top:0;left:0;right:0;z-index:2147483000;display:block;padding:8px 16px;" +
      "padding-top:calc(8px + env(safe-area-inset-top));background:#0b6b62;color:#fff;font:700 14px/1.4 system-ui,-apple-system,'Hiragino Sans',sans-serif;" +
      "text-decoration:none;text-align:left;box-shadow:0 2px 0 #1f2a37;";
    document.body.appendChild(bar);
    var h = bar.getBoundingClientRect().height;
    document.documentElement.style.scrollPaddingTop = h + "px";
    document.body.style.paddingTop = "calc(" + (getComputedStyle(document.body).paddingTop || "0px") + " + " + h + "px)";
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
