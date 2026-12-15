/* AMAA — shared behavior
   - Load i18n + content JSON for the current language
   - Fill in [data-i18n] text nodes and [data-i18n-ph] placeholders
   - Render dynamic lists (stats, timeline, status, alerts, safety)
   - Mobile nav toggle
   - No-backend forms: build a mailto: link from fields (works on any static host)
   Language is read from <html lang> on each page; i18n files live in /data/.
*/

(function () {
  const lang = document.documentElement.lang || "en";

  function get(path, obj) {
    return path.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
  }

  // Text resolution: i18n wins for human copy; fall back to content.json for
  // dynamic data values (stat numbers, image sources, dates, …).
  function textFor(key, content, i18n) {
    const i = get(key, i18n);
    if (i !== undefined) return i;
    const c = get(key, content);
    if (c !== undefined) return c;
    return key;
  }

  function fillI18n(i18n, content) {
    let missing = 0;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const i = get(key, i18n);
      const c = get(key, content);
      const v = i !== undefined ? i : c !== undefined ? c : undefined;
      if (v !== undefined) {
        el.innerHTML = v;
      } else {
        // A missing key must NOT be printed as its own name.
        missing++;
        el.setAttribute("data-i18n-missing", key);
        console.warn("AMAA: i18n key not found: " + key);
      }
    });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
      const key = el.getAttribute("data-i18n-ph");
      const i = get(key, i18n);
      const c = get(key, content);
      const v = i !== undefined ? i : c !== undefined ? c : undefined;
      if (v !== undefined) el.setAttribute("placeholder", v);
    });
    document.title = (i18n.pageTitle || i18n.brand_full || "AMAA");

    if (missing) {
      // Make it unmistakable: mark missing slots so it's never confused for
      // real copy.
      document.querySelectorAll("[data-i18n-missing]").forEach((el) => {
        el.innerHTML = "⟪" + el.getAttribute("data-i18n-missing") + "⟫";
        el.style.outline = "2px solid #dc2626";
        el.style.display = "inline-block";
        el.style.background = "#fef2f2";
      });
      console.error(
        "AMAA: " + missing + " i18n key(s) missing. Re-run data generation:\n  node gen.js && node gen-inline.js\nthen hard-refresh (Cmd/Ctrl+Shift+R)."
      );
    }
  }

  /* ---- renderers: each targets a container and builds from content ---- */

  function renderStats(el, content, i18n) {
    el.innerHTML = content.stats
      .map(
        (s) => `
        <div class="card card--stat">
          <div class="label">${textFor("stats." + s.id, content, i18n)}</div>
          <div class="value">${s.value}</div>
        </div>`
      )
      .join("");
  }

  function renderTimeline(el, content, i18n) {
    el.innerHTML = content.timeline
      .map((t) => {
        const cls = t.accent ? ` tl-item--${t.accent}` : "";
        const img =
          t.imgSrc
            ? `<figure class="tl-img">
                 <img src="${t.imgSrc}" alt="${i18n.case ? i18n.case[t.img] || "" : ""}" loading="lazy"
                      onerror="this.parentElement.style.display='none'">
                 ${t.img ? `<figcaption>${textFor("case." + t.img, content, i18n)}${i18n.case && i18n.case[t.img + "_src"] ? ` · ${i18n.case[t.img + "_src"]}` : ""}</figcaption>` : ""}
               </figure>`
            : "";
        return `
        <div class="tl-item${cls}">
          <div class="tl-date">${t.date}</div>
          <h3 class="tl-title">${textFor("timeline." + t.title, content, i18n)}</h3>
          <p class="tl-body">${textFor("timeline." + t.title + "_body", content, i18n)}</p>
          ${img}
        </div>`;
      })
      .join("");
  }

  function renderStatus(el, content, i18n) {
    const cls = { red: "status-card--red", amber: "status-card--amber", slate: "status-card--slate" };
    el.innerHTML = content.suspects
      .map(
        (s) => `
        <div class="status-card ${cls[s.accent] || ""}">
          <strong>${i18n.suspect_who && i18n.suspect_who[s.name] ? i18n.suspect_who[s.name] : s.name}</strong>
          <div class="meta">${textFor("suspects." + s.role, content, i18n)}</div>
          <div class="meta muted">${textFor("suspects." + s.meta, content, i18n)}</div>
        </div>`
      )
      .join("");
  }

  function renderQuick(el, content, i18n) {
    const items = (i18n.home && i18n.home.quick) || [];
    el.innerHTML =
      `<ul class="quicklist">` +
      items.map((t) => `<li>${t}</li>`).join("") +
      `</ul>`;
  }

  function renderFocus(el, content, i18n) {
    const f = i18n.home_focus || {};
    el.innerHTML = `
      <h2>${f.title || ""}</h2>
      <ul class="focuslist">${(f.list || []).map((t) => `<li>${t}</li>`).join("")}</ul>`;
  }

  function renderHeroPhoto(el, content, i18n) {
    const p = content.heroPhoto;
    if (!p || !p.src) return;
    el.innerHTML = `
      <figure style="margin:0">
        <img src="${p.src}" alt="${p.alt || ""}" style="width:100%;border-radius:12px;box-shadow:var(--shadow);object-fit:cover;max-height:420px">
        <figcaption style="font-size:13px;color:var(--ink-mute);margin-top:8px">${textFor("case.hero_cap", content, i18n)}</figcaption>
      </figure>`;
  }

  function renderVideos(el, content, i18n) {
    el.innerHTML =
      `<div class="grid grid--3">` +
      content.videos
        .map(
          (v) => `
          <div class="video-item">
            <div class="video-frame">
              <iframe
                src="https://www.youtube-nocookie.com/embed/${v.id}"
                title="${textFor("case." + v.cap, content, i18n)}"
                loading="lazy"
                allow="accelerated; encrypted-media; picture-in-picture"
                allowfullscreen
                referrerpolicy="strict-origin-when-cross-origin"></iframe>
            </div>
            <div class="video-cap">${textFor("case." + v.cap, content, i18n)}${v.srcNote ? `<span class="src">${v.srcNote}</span>` : ""}</div>
          </div>`
        )
        .join("") +
      `</div>`;
  }

  function renderHomeVideo(el, content, i18n) {
    const v = content.homeVideo;
    if (!v || !v.id) return;
    el.innerHTML = `
      <div class="video-frame" style="max-width:560px">
        <iframe
          src="https://www.youtube-nocookie.com/embed/${v.id}"
          title="${textFor("case." + v.cap, content, i18n)}"
          loading="lazy"
          allow="accelerated; encrypted-media; picture-in-picture"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>
      <div class="video-cap" style="margin-top:8px">${textFor("case." + v.cap, content, i18n)}${v.srcNote ? `<span class="src">${v.srcNote}</span>` : ""}</div>`;
  }

  function renderGallery(el, content, i18n) {
    el.innerHTML = content.gallery
      .map(
        (g) => `
        <figure class="gallery-item">
          ${g.src
            ? `<img src="${g.src}" alt="${textFor("case." + g.cap, content, i18n)}" loading="lazy" onerror="this.parentNode.classList.add('empty')">`
            : `<div class="gallery-empty"></div>`}
          <figcaption>${textFor("case." + g.cap, content, i18n)}${g.srcNote ? `<span class="src">${g.srcNote}</span>` : ""}</figcaption>
        </figure>`
      )
      .join("");
  }

  function renderCommunity(el, content, i18n) {
    const send = (i18n.community && i18n.community.what_send || []).map(
      (t) => `<li>${t}</li>`
    );
    const happens = (i18n.community && i18n.community.what_happens || []).map(
      (t) => `<li>${t}</li>`
    );
    el.innerHTML = `
      <div class="grid grid--2" style="max-width:46rem">
        <div class="card">
          <h3>${i18n.community ? i18n.community.what_send_title : "What you can send"}</h3>
          <ul class="list-clean" style="margin-top:8px">${send.join("")}</ul>
        </div>
        <div class="card">
          <h3>${i18n.community ? i18n.community.what_happens_title : "What happens after you send it"}</h3>
          <ul class="list-clean" style="margin-top:8px">${happens.join("")}</ul>
        </div>
      </div>`;
  }

  function renderAlerts(el, content, i18n) {
    el.innerHTML = content.alerts
      .map((a) => {
        const badge =
          a.type === "alert"
            ? `<span class="badge badge--red">${textFor("community.card_alert", content, i18n)}</span>`
            : `<span class="badge badge--green">${textFor("community.card_activity", content, i18n)}</span>`;
        return `
        <div class="card">
          ${badge}
          <h3 style="margin-top:10px">${textFor("community." + a.title, content, i18n)}</h3>
          <p style="margin-top:8px">${textFor("community." + a.body, content, i18n)}</p>
        </div>`;
      })
      .join("");
  }

  function renderSafety(el, content, i18n) {
    el.innerHTML = content.safety
      .map(
        (s) => `
        <div class="card">
          <h3>${textFor("safety." + s.title, content, i18n)}</h3>
          <p>${textFor("safety." + s.body, content, i18n)}</p>
          <div class="muted" style="font-size:12px;margin-top:10px">Source: ${textFor(
            "safety." + s.src,
            content,
            i18n
          )}</div>
        </div>`
      )
      .join("");
  }

  /* ---- forms: POST to the Cloudflare Worker (form → Telegram), with a
     mailto fallback so it still works before the Worker is deployed. ---- */
  function wireForms(inbox) {
    const api = window.AMAA_API_ENDPOINT; // e.g. "https://amaa-submit.xxx.workers.dev"
    document.querySelectorAll("form[data-form]").forEach((form) => {
      const kind = form.getAttribute("data-form"); // volunteer | help | update
      const to = form.getAttribute("data-mailto") || inbox;
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = collect(form, kind);
        const status = form.querySelector(".form-status");

        if (api) {
          if (status) {
            status.textContent = "提交中…";
            status.removeAttribute("data-state");
          }
          fetch(api + "/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind, ...data }),
          })
            .then((r) => r.json())
            .then((res) => {
              if (status) {
                status.setAttribute(
                  "data-state",
                  res.ok ? "ok" : "err"
                );
                status.textContent = res.ok
                  ? res.message || "提交成功"
                  : res.error || "提交失败，请稍后再试或改用邮件。";
              }
              if (res.ok) form.reset();
            })
            .catch(() => {
              // Network/Worker down → fall back to mail so nothing is lost.
              openMailto(kind, to, data);
              if (status) {
                status.setAttribute("data-state", "ok");
                status.textContent =
                  "已通过你的邮箱客户端提交（备用）。";
              }
            });
        } else {
          // No endpoint configured yet → just use mail.
          openMailto(kind, to, data);
          if (status) {
            status.setAttribute("data-state", "ok");
            status.textContent = "请在你的邮件应用中完成发送。";
          }
        }
      });
    });
  }

  function collect(form, kind) {
    const data = {};
    new FormData(form).forEach((v, k) => {
      if (v) {
        // Collect checkbox groups into an array.
        if (k.indexOf("cat_") === 0) {
          data.categories = data.categories || [];
          data.categories.push(k.replace("cat_", ""));
        } else {
          data[k] = v;
        }
      }
    });
    data.categories = (data.categories || []).join(", ");
    return data;
  }

  function openMailto(kind, to, data) {
    const labels = {
      volunteer: "Volunteer",
      help: "I need help",
      update: "Community update",
    };
    const subject = labels[kind] || "AMAA submission";
    const lines = [];
    Object.keys(data).forEach((k) => {
      if (data[k]) lines.push(k + ": " + data[k]);
    });
    window.location.href =
      "mailto:" +
      to +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(lines.join("\n"));
  }

  /* ---- boot ---- */
  // Data is provided two ways:
  //  1. Inlined globals (window.AMAA_CONTENT / window.AMAA_I18N) loaded via
  //     <script> — works even when the folder is opened directly (file://),
  //     where fetch() is blocked by the browser.
  //  2. fetch() fallback for hosts that don't include the <script> tags.
  // i18n language is read from <html lang>; the matching global is used.
  const gI18n = window["AMAA_I18N_" + lang] || window.AMAA_I18N;

  // Root prefix so the fetch fallback resolves correctly from any page depth.
  // (app.js lives in <root>/js/, so the data dir is one level up from the page.)
  const root = document.currentScript
    ? document.currentScript.src.replace(/js\/app\.js.*$/, "")
    : "";

  const contentPromise = window.AMAA_CONTENT
      ? Promise.resolve(window.AMAA_CONTENT)
      : fetch(root + "data/content.json").then((r) => r.json()).catch(() => null);
  const i18nPromise = gI18n
      ? Promise.resolve(gI18n)
      : fetch(root + "data/i18n." + lang + ".json").then((r) => r.json()).catch(() => null);

  Promise.all([contentPromise, i18nPromise])
    .then(([content, i18n]) => {
      if (!i18n || !content) {
        console.error("AMAA: content/i18n not available — text will stay empty.");
        document.body.insertAdjacentHTML(
          "afterbegin",
          '<div style="background:#dc2626;color:#fff;padding:10px 16px;font-size:14px">' +
            "数据未加载（content/i18n）。请在项目根运行：node gen.js && node gen-inline.js，然后强制刷新。" +
            "</div>"
        );
        wireForms("care@amaa.org");
        initNav();
        return;
      }
      fillI18n(i18n, content);

      // dynamic containers
      document.querySelectorAll("[data-render]").forEach((el) => {
        const what = el.getAttribute("data-render");
        if (what === "stats") renderStats(el, content, i18n);
        if (what === "timeline") renderTimeline(el, content, i18n);
        if (what === "status") renderStatus(el, content, i18n);
        if (what === "alerts") renderAlerts(el, content, i18n);
        if (what === "safety") renderSafety(el, content, i18n);
        if (what === "heroPhoto") renderHeroPhoto(el, content, i18n);
        if (what === "gallery") renderGallery(el, content, i18n);
        if (what === "videos") renderVideos(el, content, i18n);
        if (what === "homeVideo") renderHomeVideo(el, content, i18n);
        if (what === "community") renderCommunity(el, content, i18n);
        if (what === "quick") renderQuick(el, content, i18n);
        if (what === "focus") renderFocus(el, content, i18n);
      });

      wireForms("care@amaa.org");
      initNav();

      // last-updated stamp
      document.querySelectorAll("[data-asof]").forEach((el) => {
        el.textContent =
          (i18n.misc && i18n.misc.last_updated
            ? i18n.misc.last_updated + "："
            : "Last updated: ") + content.caseAsOf;
      });
    })
    .catch((err) => {
      console.error("Failed to load content/i18n:", err);
      wireForms("care@amaa.org");
      initNav();
    });

  function initNav() {
    const toggle = document.querySelector(".nav__toggle");
    const links = document.querySelector(".nav__links");
    if (toggle && links) toggle.addEventListener("click", () => links.classList.toggle("open"));
  }
})();
