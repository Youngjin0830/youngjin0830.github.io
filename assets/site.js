{
  const S = window.SITE, P = window.PUBLICATIONS, html = document.documentElement;
  const lang = html.lang, ko = lang === "ko";
  const T = ko ? {
    research: "연구", publications: "논문", talks: "발표", background: "이력", contact: "연락처",
    first: "주저자", all: "전체", search: "제목, 저자, 학술지 검색", none: "검색 결과가 없습니다.", invited: "초청 강연", oral: "구두 발표", poster: "포스터",
    awards: "수상", books: "저서", more: n => `${n}편 모두 보기`, prev: "이전 발표", next: "다음 발표",
  } : {
    research: "Research", publications: "Papers", talks: "Talks", background: "CV", contact: "Contact",
    first: "First author", all: "All", search: "Search title, author or journal", none: "No matching papers.", invited: "Invited talk", oral: "Oral", poster: "Poster",
    awards: "Awards", books: "Books", more: n => `View all ${n}`, prev: "Previous talks", next: "Next talks",
  };
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const t = v => esc(v && typeof v === "object" ? v[lang] : v);
  const $ = id => document.getElementById(id);

  const other = ko ? `<a class="lang" lang="en" hreflang="en" href="../">English</a>` : `<a class="lang" lang="ko" hreflang="ko" href="ko/">한국어</a>`;
  $("nav").innerHTML = `<a class="brand" href="#hero">${t(S.name)}</a><nav>${["research", "publications", "talks", "background"].map(k => `<a href="#${k}">${T[k]}</a>`).join("")}${other}</nav>`;

  const arrow = d => `<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const OUT = arrow("M7 17 17 7M8 7h9v9"), LEFT = arrow("M20 12H4m7-7-7 7 7 7"), RIGHT = arrow("M4 12h16m-7-7 7 7-7 7");
  const day = d => new Intl.DateTimeFormat(ko ? "ko-KR" : "en-US", { month: ko ? "long" : "short", day: "numeric", timeZone: "UTC" }).format(new Date(d));

  $("main").innerHTML = `
  <div class="hero" id="hero"><canvas id="phase" aria-hidden="true"></canvas><p class="hint" id="hint" hidden>${matchMedia("(pointer:coarse)").matches ? (ko ? "탭해 보세요" : "Tap the bubbles") : (ko ? "클릭해 보세요" : "Click the bubbles")}</p><div>
    <h1>${t(S.name)}</h1><p class="other" lang="${ko ? "en" : "ko"}">${t(S.otherName)}</p>
    <p class="intro">${t(S.intro)}</p><p class="role">${t(S.role)}</p></div></div>
  <section class="s" id="research"><h2>${T.research}</h2>
    <div class="themes">${S.research.map(r => `<article><h3>${t(r.title)}</h3><p>${t(r.text)}</p>${r.figure === "drop" ? `<canvas class="surface" aria-hidden="true"></canvas>` : `<canvas class="surface ${r.figure}" data-figure="${r.figure}" aria-hidden="true"></canvas>`}</article>`).join("")}</div></section>
  <section class="s" id="publications"><h2>${T.publications}</h2>
    <div class="tools"><button class="btn" data-f="first">${T.first} ${P.filter(p => p.first).length}</button><button class="btn" data-f="all">${T.all} ${P.length}</button><input id="q" type="search" placeholder="${T.search}" aria-label="${T.search}"></div>
    <div id="list" lang="en" aria-live="polite"></div><button class="btn more" id="morePapers"></button></section>
  <section class="s dark" id="talks"><div class="head"><h2>${T.talks}</h2><div><button class="round" id="prev" aria-label="${T.prev}">${LEFT}</button><button class="round" id="next" aria-label="${T.next}">${RIGHT}</button></div></div>
    <ul class="deck" id="deck" tabindex="0" aria-label="${T.talks}">${S.talks.map(x => `<li class="${x.type}"><p class="when"><b>${x.date.slice(0, 4)}</b><time datetime="${x.date}">${day(x.date)}</time></p><h3 lang="en">${esc(x.title)}</h3><p class="where">${x.award ? `<strong>${esc(x.award)}</strong>` : ""}${T[x.type]}<br><span lang="en">${esc(x.event)}</span></p></li>`).join("")}</ul></section>
  <section class="s" id="background"><h2>${T.background}</h2>
    <ol class="path">${S.background.map(x => `<li><span>${t(x.period)}</span><h3>${t(x.place)}</h3><div><p>${t(x.title)}</p>${x.note ? `<p class="meta">${t(x.note)}</p>` : ""}</div></li>`).join("")}</ol>
    <h3 class="sub">${T.awards}</h3><ul class="awards" lang="en">${S.awards.map(x => `<li><span>${esc(x.year)}</span><h4>${esc(x.title)}</h4><p>${esc(x.by)}</p></li>`).join("")}</ul>
    <h3 class="sub">${T.books}</h3><ul class="books">${S.books.map(x => `<li><div><h4>${t(x.title)}</h4>${ko || x.title.en === x.title.ko ? "" : `<small lang="ko">${esc(x.title.ko)}</small>`}</div><p>${esc(x.publisher)}<span>${esc(x.year)}</span></p></li>`).join("")}</ul></section>`;
  $("contact").innerHTML = `<a class="mail" href="mailto:${esc(S.email)}">${esc(S.email)}</a><div><span>${t(S.address)}</span>${S.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("")}<span>© ${new Date().getFullYear()} ${t(S.name)}</span></div>`;

  let filter = "first", open = false;
  const paint = () => {
    const words = $("q").value.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = P.filter(p => (filter === "all" || p.first) && words.every(w => `${p.title} ${p.authors.join(" ")} ${p.journal} ${p.year}`.toLowerCase().replace(/–/g, "-").includes(w.replace(/–/g, "-"))));
    const cut = !open && !words.length, shown = cut ? hit.slice(0, 6) : hit;
    $("morePapers").hidden = !cut || hit.length <= 6; $("morePapers").textContent = T.more(hit.length);
    $("list").innerHTML = shown.map((p, i) => `<a class="paper" ${p.doi ? `href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener"` : ""}><span class="y">${i && shown[i - 1].year === p.year ? "" : p.year}</span><div><h3>${esc(p.title)}</h3><p>${p.authors.map(a => a === "Y. Hwang" ? `<b>${a}</b>` : esc(a)).join(", ")}</p><p>${esc(p.journal)} <span>${esc(p.detail)}</span></p></div><i>${OUT}</i></a>`).join("") || `<p class="none" lang="${lang}">${T.none}</p>`;
    document.querySelectorAll("[data-f]").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === filter));
  };
  document.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { filter = b.dataset.f; open = false; paint(); });
  $("q").oninput = paint;
  $("morePapers").onclick = () => { open = true; paint(); };
  const deck = $("deck"), slide = d => deck.scrollBy({ left: d * (deck.firstElementChild.offsetWidth + 16) * Math.max(1, Math.floor(deck.clientWidth / 420) - 1), behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  const ends = () => { $("prev").disabled = deck.scrollLeft < 8; $("next").disabled = deck.scrollLeft > deck.scrollWidth - deck.clientWidth - 8; };
  $("prev").onclick = () => slide(-1); $("next").onclick = () => slide(1);
  deck.onscroll = ends; new ResizeObserver(ends).observe(deck);
  paint();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
