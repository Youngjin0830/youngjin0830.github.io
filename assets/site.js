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

  // 연구 주제 그림: 식에서 직접 계산한 선
  const line = (pts, c = "", close = "") => `<path class="${c}" d="M${pts.map(p => p.map(n => n.toFixed(1)).join(" ")).join("L")}${close}"/>`;
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const figures = {
    merge() { // 카시니 난형선: 두 방울이 합쳐지는 등위선
      const k = 82, cx = 200, cy = 110;
      return [.6, .78, .92, 1.03, 1.15, 1.28].map(b => {
        const c = b === 1.03 ? "a" : "";
        if (b > 1) return line(range(181, i => { const a = i * Math.PI / 90, r = Math.sqrt(Math.cos(2 * a) + Math.sqrt(b ** 4 - Math.sin(2 * a) ** 2)); return [cx + k * r * Math.cos(a), cy + k * r * Math.sin(a)]; }), c, "Z");
        const m = Math.asin(b * b) / 2;
        return [0, Math.PI].map(o => { const h = s => range(61, i => { const a = m * Math.sin((i / 30 - 1) * Math.PI / 2), r = Math.sqrt(Math.max(0, Math.cos(2 * a) + s * Math.sqrt(Math.max(0, b ** 4 - Math.sin(2 * a) ** 2)))); return [cx + k * r * Math.cos(a + o), cy + k * r * Math.sin(a + o)]; }); return line([...h(1), ...h(-1).reverse()], c, "Z"); }).join("");
      }).join("");
    },
    cube() { // 정육면체 표면 격자와 꼭짓점 중심의 등거리선
      const s = 100, X = [.866 * s, -.5 * s], Y = [-.866 * s, -.5 * s], Z = [0, s];
      const faces = [[X, Y], [X, Z], [Y, Z]], at = (u, v, a, b) => [200 + u[0] * a + v[0] * b, 108 + u[1] * a + v[1] * b];
      return faces.map(([u, v]) => range(9, i => line([at(u, v, i / 8, 0), at(u, v, i / 8, 1)]) + line([at(u, v, 0, i / 8), at(u, v, 1, i / 8)])).join("")
        + [.38, .72].map(r => line(range(31, i => at(u, v, r * Math.cos(i * Math.PI / 60), r * Math.sin(i * Math.PI / 60))), "a")).join("")).join("");
    },
    ring() { // 가장자리에 입자가 모이는 커피 얼룩
      return range(620, i => { const q = (i + .5) / 620, r = 98 * (q < .3 ? Math.sqrt(q / .3) * .84 : .84 + .16 * Math.pow((q - .3) / .7, .55)), a = i * 2.399963; return `<circle class="d" cx="${(200 + r * Math.cos(a)).toFixed(1)}" cy="${(110 + r * Math.sin(a)).toFixed(1)}" r="1.25"/>`; }).join("");
    },
    surface() { // 변동성 곡면 모양의 격자
      const n = 22, at = (i, j) => { const x = i / n * 2 - 1, y = j / n, z = (.95 * x * x - .22 * x) * (1.15 - .85 * y) + .12 * y; return [200 + x * 100 - (y - .5) * 78, 152 + (y - .5) * 75 + x * 22 - z * 70]; };
      return range(n + 1, i => line(range(n + 1, j => at(i, j))) + line(range(n + 1, j => at(j, i)), i === n ? "a" : "")).join("");
    },
  };

  const other = ko ? `<a class="lang" lang="en" hreflang="en" href="../">English</a>` : `<a class="lang" lang="ko" hreflang="ko" href="ko/">한국어</a>`;
  $("nav").innerHTML = `<a class="brand" href="#hero">${t(S.name)}</a><nav>${["research", "publications", "talks", "background"].map(k => `<a href="#${k}">${T[k]}</a>`).join("")}${other}</nav>`;

  const arrow = d => `<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const OUT = arrow("M7 17 17 7M8 7h9v9"), LEFT = arrow("M20 12H4m7-7-7 7 7 7"), RIGHT = arrow("M4 12h16m-7-7 7 7-7 7");
  const day = d => new Intl.DateTimeFormat(ko ? "ko-KR" : "en-US", { month: ko ? "long" : "short", day: "numeric", timeZone: "UTC" }).format(new Date(d));

  $("main").innerHTML = `
  <div class="hero" id="hero"><canvas id="phase" aria-hidden="true"></canvas><div>
    <h1>${t(S.name)}</h1><p class="other" lang="${ko ? "en" : "ko"}">${t(S.otherName)}</p>
    <p class="intro">${t(S.intro)}</p><p class="role">${t(S.role)}</p></div></div>
  <section class="s" id="research"><h2>${T.research}</h2>
    <div class="themes">${S.research.map(r => `<article><h3>${t(r.title)}</h3><p>${t(r.text)}</p><svg viewBox="60 0 280 220" aria-hidden="true">${figures[r.figure]()}</svg></article>`).join("")}</div></section>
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
