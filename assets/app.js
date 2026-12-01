(function () {
  "use strict";

  var CAT_BY_SLUG = {};
  CATEGORIES.forEach(function (c) { CAT_BY_SLUG[c.slug] = c; });

  var ART_BY_ID = {};
  ARTICLES.forEach(function (a) { ART_BY_ID[a.id] = a; });

  var main = document.getElementById("main");
  var searchForm = document.getElementById("search-form");
  var searchInput = document.getElementById("q");
  var searchIndex = null;

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeUrl(url) {
    var value = String(url || "").trim();
    if (/^(#|\/|\.\/|\.\.\/)/.test(value) || /^assets\//i.test(value) || /^https?:\/\//i.test(value) || /^mailto:/i.test(value)) {
      return value;
    }
    return "#/";
  }

  function formatDate(iso) {
    if (!iso) return "";
    var d = new Date(iso + "T00:00:00");
    if (isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(d).replace(" г.", "");
  }

  function plural(n, one, few, many) {
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  function articlesIn(slug) {
    return ARTICLES
      .filter(function (a) { return a.category === slug; })
      .sort(function (a, b) { return (b.updated || b.date).localeCompare(a.updated || a.date); });
  }

  function catLabel(slug) {
    return CAT_BY_SLUG[slug] ? CAT_BY_SLUG[slug].title : slug;
  }

  function catChip(slug, asSpan) {
    var cat = CAT_BY_SLUG[slug];
    if (!cat) return "";
    var body = esc(cat.title);
    var cls = "chip chip--" + cat.tileColor;
    return asSpan
      ? '<span class="' + cls + '">' + body + "</span>"
      : '<a class="' + cls + '" href="#/' + cat.slug + '">' + body + "</a>";
  }

  function chatAvatar(alt) {
    return '<img class="chat-avatar" src="assets/avatar-chat.jpg" alt="' + esc(alt || "") + '" loading="lazy">';
  }

  function coordinateMap(article) {
    if (article.category !== "uchastniki") return "";

    var coordinates = article.coordinates || {};
    var point = PavilionCoordinates.position(coordinates);
    var coordinateLabel = coordinates.label || PavilionCoordinates.label(coordinates);
    var ideology = article.ideology
      ? '<p class="coordinates__ideology"><span class="chip chip--yellow">' + esc(article.ideology) + "</span></p>"
      : "";

    return '<section class="coordinates" aria-labelledby="coordinates-title">' +
      '<div class="coordinates__head">' +
        '<h3 id="coordinates-title">Политические координаты</h3>' +
        '<span>' + esc(coordinateLabel) + "</span>" +
      "</div>" +
      '<div class="coordinate-map" role="img" aria-label="Политические координаты: ' + esc(coordinateLabel) + '">' +
        '<span class="coordinate-map__label coordinate-map__label--top">долбоебизм</span>' +
        '<span class="coordinate-map__label coordinate-map__label--left">афинизм</span>' +
        '<span class="coordinate-map__label coordinate-map__label--right">гринчизм</span>' +
        '<span class="coordinate-map__label coordinate-map__label--bottom">похуизм</span>' +
        '<span class="coordinate-map__axis coordinate-map__axis--horizontal"></span>' +
        '<span class="coordinate-map__axis coordinate-map__axis--vertical"></span>' +
        '<span class="coordinate-map__dot" style="left:' + point.left + '%;top:' + point.top + '%"></span>' +
      "</div>" +
      ideology +
    "</section>";
  }

  /* ---------- markdown (small subset) ---------- */

  function inline(text) {
    var store = [];
    function keep(html) {
      store.push(html);
      return "\u0000" + (store.length - 1) + "\u0000";
    }

    text = text.replace(/`([^`]+)`/g, function (_, code) {
      return keep("<code>" + esc(code) + "</code>");
    });
    text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (_, alt, src) {
      return keep('<img src="' + esc(safeUrl(src)) + '" alt="' + esc(alt) + '" loading="lazy">');
    });
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, label, href) {
      return keep('<a href="' + esc(safeUrl(href)) + '">' + esc(label) + "</a>");
    });
    text = esc(text);
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

    return text.replace(/\u0000(\d+)\u0000/g, function (_, i) { return store[Number(i)]; });
  }

  function markdown(src) {
    var blocks = String(src || "").replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
    var out = [];

    blocks.forEach(function (block) {
      var lines = block.split("\n");
      var first = lines[0];

      if (/^###\s+/.test(first)) {
        out.push("<h3>" + inline(first.replace(/^###\s+/, "")) + "</h3>");
        return;
      }
      if (/^##\s+/.test(first)) {
        out.push("<h2>" + inline(first.replace(/^##\s+/, "")) + "</h2>");
        return;
      }
      if (/^#\s+/.test(first)) {
        out.push("<h2>" + inline(first.replace(/^#\s+/, "")) + "</h2>");
        return;
      }
      if (/^-{3,}$/.test(first.trim())) {
        out.push("<hr>");
        return;
      }
      if (/^>\s?/.test(first)) {
        var quote = lines.map(function (l) { return l.replace(/^>\s?/, ""); }).join("\n");
        out.push("<blockquote><p>" + inline(quote).replace(/\n/g, "<br>") + "</p></blockquote>");
        return;
      }
      if (/^\s*[-*]\s+/.test(first)) {
        var items = lines
          .filter(function (l) { return /^\s*[-*]\s+/.test(l); })
          .map(function (l) { return "<li>" + inline(l.replace(/^\s*[-*]\s+/, "")) + "</li>"; });
        out.push("<ul>" + items.join("") + "</ul>");
        return;
      }
      if (/^\s*\d+\.\s+/.test(first)) {
        var orderedItems = lines
          .filter(function (l) { return /^\s*\d+\.\s+/.test(l); })
          .map(function (l) { return "<li>" + inline(l.replace(/^\s*\d+\.\s+/, "")) + "</li>"; });
        out.push("<ol>" + orderedItems.join("") + "</ol>");
        return;
      }

      out.push("<p>" + inline(lines.join(" ").replace(/\s+/g, " ")) + "</p>");
    });

    return out.join("\n");
  }

  function plainText(src) {
    return String(src || "")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#>*`_]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cardExcerpt(article) {
    if (article.tagline) return article.tagline;
    var firstPara = String(article.body || "")
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map(function (b) { return b.trim(); })
      .find(function (b) { return b && !/^#/.test(b) && !/^!\[/.test(b); });
    var text = plainText(firstPara || article.body);
    return text.length > 120 ? text.slice(0, 120).replace(/\s+\S*$/, "") + "…" : text;
  }

  /* ---------- cards ---------- */

  function articleCard(article) {
    var cat = CAT_BY_SLUG[article.category] || {};
    var media = article.avatar
      ? '<div class="card__media card__media--' + esc(cat.tileColor || "blue") + '">' +
          '<img src="' + esc(safeUrl(article.avatar)) + '" alt="Аватар: ' + esc(article.title) + '" loading="lazy">' +
        "</div>"
      : article.category === "uchastniki"
        ? '<div class="card__media card__media--blue">' + chatAvatar() + "</div>"
        : '<div class="card__accent card__accent--' + esc(cat.tileColor || "blue") + '"></div>';
    return '<a class="card" href="#/s/' + esc(article.id) + '">' +
      media +
      '<div class="card__body">' +
        catChip(article.category, true) +
        '<h3 class="card__title">' + esc(article.title) + "</h3>" +
        '<p class="card__desc">' + esc(cardExcerpt(article)) + "</p>" +
        '<div class="card__meta"><span>' + esc(formatDate(article.updated || article.date)) + "</span></div>" +
      "</div></a>";
  }

  function articleRow(article) {
    return '<a class="row" href="#/s/' + esc(article.id) + '">' +
      '<span class="row__cat">' + esc(catLabel(article.category)) + "</span>" +
      '<span class="row__title">' + esc(article.title) + "</span>" +
      '<span class="row__date">' + esc(formatDate(article.updated || article.date)) + "</span>" +
      "</a>";
  }

  /* ---------- views ---------- */

  function viewHome() {
    var tiles = CATEGORIES.map(function (cat) {
      var count = articlesIn(cat.slug).length;
      return '<a class="cat-tile cat-tile--' + cat.tileColor + '" href="#/' + cat.slug + '">' +
        '<h2 class="cat-tile__name">' + esc(cat.title) + "</h2>" +
        '<p class="cat-tile__desc">' + esc(cat.desc) + "</p>" +
        '<span class="cat-tile__foot"><span>' + count + " " + plural(count, "статья", "статьи", "статей") + "</span>" +
        '<span class="cat-tile__arrow" aria-hidden="true">›</span></span>' +
        "</a>";
    }).join("");

    var latest = ARTICLES.slice()
      .sort(function (a, b) { return (b.updated || b.date).localeCompare(a.updated || a.date); })
      .slice(0, 5)
      .map(articleRow)
      .join("");

    main.innerHTML =
      '<div class="wrap">' +
        '<section class="hero">' +
          '<div class="hero__copy">' +
            '<p class="hero__kicker">' + ARTICLES.length + " " + plural(ARTICLES.length, "запись", "записи", "записей") + " в каталоге</p>" +
            '<h1 class="hero__title">Павильон<em>вики</em></h1>' +
            '<p class="hero__lead">Справочник Telegram-чата «Павильон»: кто здесь есть, из-за чего срались, что стало мемом и что уже случилось. Внутри — стёб, мат и шутки, которые снаружи не объяснить.</p>' +
            '<div class="hero__actions">' +
              '<a class="btn" href="#/uchastniki">Открыть каталог</a>' +
              '<a class="btn btn--line" href="#/search?q=">Искать в архиве</a>' +
            "</div>" +
          "</div>" +
          '<aside class="passport" aria-label="Паспорт чата">' +
            '<div class="passport__photo">' + chatAvatar("Аватарка чата «Павильон»") + "</div>" +
            '<div class="passport__body">' +
              '<p class="passport__title">Паспорт чата <span class="stamp">проверен котом</span></p>' +
              '<dl class="passport__list">' +
                '<div class="passport__row"><dt>Название</dt><dd>Павильон</dd></div>' +
                '<div class="passport__row"><dt>Формат</dt><dd>народный архив</dd></div>' +
                '<div class="passport__row"><dt>Тон</dt><dd>стёб, местами чёрный</dd></div>' +
                '<div class="passport__row"><dt>Редактор</dt><dd>Гринч69</dd></div>' +
                '<div class="passport__row"><dt>Код</dt><dd>qualbyy</dd></div>' +
                (typeof SPONSORS !== "undefined" && SPONSORS.length
                  ? '<div class="passport__row"><dt>Спонсор</dt><dd class="passport__sponsor">' +
                      esc(SPONSORS[0].name) +
                      (SPONSORS[0].badge ? ' <span class="chip chip--gold">' + esc(SPONSORS[0].badge) + "</span>" : "") +
                    "</dd></div>"
                  : "") +
              "</dl>" +
            "</div>" +
          "</aside>" +
        "</section>" +
      "</div>" +
      '<div class="band" aria-hidden="true"><div class="band__track">' +
        Array(4).join(
          "<span>все совпадения случайны</span>" +
          "<span>личные данные не публикуются</span>" +
          "<span>шутки местами чёрные</span>" +
          "<span>кот одобряет</span>"
        ) +
        "<span>все совпадения случайны</span>" +
        "<span>личные данные не публикуются</span>" +
        "<span>шутки местами чёрные</span>" +
        "<span>кот одобряет</span>" +
      "</div></div>" +
      '<div class="wrap">' +
        '<div class="notice-row">' +
          '<p class="notice"><strong>18+ и не для всех.</strong> Чат не семейный: тут шутят черновато, спорят жёстко и иногда переходят границы. Если такое не по вам — закройте вкладку, никто не обидится.</p>' +
          '<a class="chat-card" href="https://t.me/sanberss" target="_blank" rel="noopener">' +
            '<span class="chat-card__title">' +
              '<svg class="btn__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M21.4 4.3a1.2 1.2 0 0 0-1.25-.2L2.8 10.9a1.1 1.1 0 0 0 .06 2.08l4.4 1.44 1.72 5.34a1 1 0 0 0 1.66.4l2.46-2.36 4.54 3.34a1.2 1.2 0 0 0 1.88-.72L22 5.4a1.2 1.2 0 0 0-.6-1.1ZM9.4 15.1l-.4 3.2-1.1-3.5 9.8-6.4-8.3 6.7Z"/></svg>' +
              "Местность Санжарика" +
            "</span>" +
            '<span class="chat-card__desc">Вход в Telegram-чат «Павильон». Живое общение, мемы и всё, что потом попадает в архив.</span>' +
          "</a>" +
        "</div>" +
      "</div>" +
      '<div class="wrap">' +
        '<section class="section" aria-labelledby="cats-title">' +
          '<div class="section__head">' +
            '<h2 class="section__title" id="cats-title">Разделы</h2>' +
            '<p class="section__note">Четыре полки. Всё, что не влезло, влезет со временем.</p>' +
          "</div>" +
          '<div class="cats">' + tiles + "</div>" +
        "</section>" +
        '<section class="section" aria-labelledby="fresh-title">' +
          '<div class="section__head">' +
            '<h2 class="section__title" id="fresh-title">Свежее в архиве</h2>' +
            '<p class="section__note">Сверху — то, что обновили недавно.</p>' +
          "</div>" +
          '<div class="rows">' + latest + "</div>" +
        "</section>" +
      "</div>";
  }

  function viewCategory(slug) {
    var cat = CAT_BY_SLUG[slug];
    if (!cat) return viewNotFound();
    var items = articlesIn(slug);

    main.innerHTML =
      '<div class="wrap">' +
        '<header class="page-head">' +
          '<h1 class="page-head__title">' + esc(cat.title) + "</h1>" +
          '<p class="page-head__lead">' + esc(cat.desc) + "</p>" +
          '<p class="page-head__count"><span class="chip chip--' + cat.tileColor + '">' + items.length + " " +
            plural(items.length, "статья", "статьи", "статей") + "</span></p>" +
        "</header>" +
        (items.length
          ? '<div class="list-grid" style="padding-bottom:60px">' + items.map(articleCard).join("") + "</div>"
          : '<div class="empty" style="margin-bottom:60px"><h2>Пока пусто</h2><p>' + esc(cat.empty) +
            ' <a class="backlink" href="#/">Вернуться на главную</a></p></div>') +
      "</div>";
  }

  function viewArticle(id) {
    var article = ART_BY_ID[id];
    if (!article) return viewNotFound();

    var cat = CAT_BY_SLUG[article.category] || {};
    var related = (article.related || [])
      .map(function (rid) { return ART_BY_ID[rid]; })
      .filter(Boolean);

    var avatar = article.avatar
      ? '<img src="' + esc(safeUrl(article.avatar)) + '" alt="Аватар: ' + esc(article.title) + '" loading="lazy">'
      : chatAvatar();

    var participantRows = article.category === "uchastniki"
      ? [
          ["Также известен как", article.aliases],
          ["Статус", article.status],
          ["Дата рождения", article.birthDate],
          ["Место рождения", article.birthPlace],
          ["Национальность", article.nationality]
        ].filter(function (row) { return row[1]; })
          .map(function (row) {
            return '<div class="factbox__row"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + "</dd></div>";
          }).join("")
      : "";

    var memeRows = article.category === "memy"
      ? [
          ["Альтернативные названия", article.aliases],
          ["Происхождение", article.origin]
        ].filter(function (row) { return row[1]; })
          .map(function (row) {
            return '<div class="factbox__row"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + "</dd></div>";
          }).join("")
      : "";

    var facts =
      '<div class="factbox">' +
        (article.category === "uchastniki" || article.avatar ? '<div class="factbox__avatar">' + avatar + "</div>" : "") +
        '<p class="factbox__title">Данные записи</p>' +
        '<dl class="factbox__list">' +
          '<div class="factbox__row"><dt>Раздел</dt><dd><a href="#/' + esc(article.category) + '">' + esc(cat.title) + "</a></dd></div>" +
          participantRows +
          memeRows +
          '<div class="factbox__row"><dt>Опубликовано</dt><dd>' + esc(formatDate(article.date)) + "</dd></div>" +
          '<div class="factbox__row"><dt>Обновлено</dt><dd>' + esc(formatDate(article.updated || article.date)) + "</dd></div>" +
        "</dl>" +
        coordinateMap(article) +
        (article.tags && article.tags.length
          ? '<div class="factbox__tags">' + article.tags.map(function (t) {
              return '<span class="chip">' + esc(t) + "</span>";
            }).join(" ") + "</div>"
          : "") +
      "</div>";

    main.innerHTML =
      '<div class="wrap">' +
        '<article class="article">' +
          '<header class="article__head">' +
            '<div class="article__cat">' + catChip(article.category) + "</div>" +
            '<h1 class="article__title">' + esc(article.title) + "</h1>" +
            (article.tagline ? '<p class="article__tagline">' + esc(article.tagline) + "</p>" : "") +
            '<div class="article__meta">' +
              "<span>опубликовано " + esc(formatDate(article.date)) + "</span>" +
              "<span>обновлено " + esc(formatDate(article.updated || article.date)) + "</span>" +
            "</div>" +
          "</header>" +
          '<div class="article__layout">' +
            '<div class="prose">' + markdown(article.body) +
              (related.length
                ? '<div class="related"><h2>Связанные записи</h2><div class="related__links">' +
                    related.map(function (r) {
                      return '<a class="related__link" href="#/s/' + esc(r.id) + '">' + esc(r.title) + "</a>";
                    }).join("") +
                  "</div></div>"
                : "") +
              '<div class="article__nav"><a class="backlink" href="#/' + esc(article.category) + '">← Все статьи раздела «' +
                esc(cat.title) + "»</a></div>" +
            "</div>" +
            '<aside class="article__aside">' + facts + "</aside>" +
          "</div>" +
        "</article>" +
      "</div>";
  }

  function resultSnippet(article, query) {
    var text = plainText(article.body);
    var lower = text.toLowerCase();
    var pos = lower.indexOf(query);
    if (pos === -1) return text.slice(0, 150) + (text.length > 150 ? "…" : "");
    var start = Math.max(0, pos - 60);
    if (start > 0) {
      var space = text.indexOf(" ", start);
      if (space !== -1 && space < pos) start = space + 1;
    }
    var end = Math.min(text.length, pos + query.length + 110);
    if (end < text.length) {
      var lastSpace = text.lastIndexOf(" ", end);
      if (lastSpace > pos + query.length) end = lastSpace;
    }
    return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
  }

  function buildIndex() {
    return ARTICLES.map(function (a) {
      return {
        article: a,
        haystack: [
          a.title,
          a.tagline || "",
          a.aliases || "",
          a.ideology || "",
          a.origin || "",
          (a.tags || []).join(" "),
          plainText(a.body)
        ]
          .join(" ")
          .toLowerCase()
      };
    });
  }

  function viewSearch(query) {
    var q = (query || "").trim();
    var found = [];

    if (q) {
      if (!searchIndex) searchIndex = buildIndex();
      var needle = q.toLowerCase();
      found = searchIndex
        .filter(function (entry) { return entry.haystack.indexOf(needle) !== -1; })
        .map(function (entry) { return entry.article; });
    }

    var body;
    if (!q) {
      body = '<div class="empty"><h2>Что ищем?</h2><p>Введите слово или ник в поле поиска сверху. ' +
        "Ищет по заголовкам, описаниям, тегам и тексту статей.</p></div>";
    } else if (!found.length) {
      body = '<div class="empty"><h2>Ничего не нашлось</h2><p>По запросу «' + esc(q) + "» в архиве пусто. " +
        'Попробуйте короче: одно слово обычно работает лучше целой фразы. <a class="backlink" href="#/">На главную</a></p></div>';
    } else {
      body = '<div class="results">' + found.map(function (article) {
        return '<a class="result" href="#/s/' + esc(article.id) + '">' +
          '<div class="result__meta">' + catChip(article.category, true) +
            "<span>" + esc(formatDate(article.updated || article.date)) + "</span></div>" +
          '<h3 class="result__title">' + esc(article.title) + "</h3>" +
          '<p class="result__snippet">' + esc(resultSnippet(article, q.toLowerCase())) + "</p>" +
          "</a>";
      }).join("") + "</div>";
    }

    main.innerHTML =
      '<div class="wrap">' +
        '<header class="page-head">' +
          '<h1 class="page-head__title">Поиск</h1>' +
          '<p class="page-head__lead">' +
            (q
              ? "Запрос «" + esc(q) + "»: " + found.length + " " + plural(found.length, "совпадение", "совпадения", "совпадений") + "."
              : "Поиск по всем разделам архива.") +
          "</p>" +
        "</header>" +
        '<div style="padding-bottom:60px">' + body + "</div>" +
      "</div>";
  }

  function viewNotFound() {
    main.innerHTML =
      '<div class="wrap">' +
        '<header class="page-head"><h1 class="page-head__title">Нет такой страницы</h1></header>' +
        '<div class="empty" style="margin-bottom:70px"><h2>Запись не найдена</h2>' +
        "<p>Возможно, статью ещё не написали или ссылка устарела. " +
        '<a class="backlink" href="#/">Вернуться на главную</a></p></div>' +
      "</div>";
  }

  function renderTgBtn(handle) {
    if (!handle) return "";
    var clean = String(handle).replace(/^@/, "");
    return '<a class="btn btn--tg btn--tg-sm" href="' + esc(safeUrl("https://t.me/" + clean)) + '" target="_blank" rel="noopener">' +
      '<svg class="btn__icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M21.4 4.3a1.2 1.2 0 0 0-1.25-.2L2.8 10.9a1.1 1.1 0 0 0 .06 2.08l4.4 1.44 1.72 5.34a1 1 0 0 0 1.66.4l2.46-2.36 4.54 3.34a1.2 1.2 0 0 0 1.88-.72L22 5.4a1.2 1.2 0 0 0-.6-1.1ZM9.4 15.1l-.4 3.2-1.1-3.5 9.8-6.4-8.3 6.7Z"/></svg>' +
      "<span>@" + esc(clean) + "</span>" +
    "</a>";
  }

  function viewAuthors() {
    var cards = (typeof AUTHORS === "undefined" ? [] : AUTHORS).map(function (author) {
      var photo = author.avatar
        ? '<img src="' + esc(safeUrl(author.avatar)) + '" alt="' + esc(author.name) + '" loading="lazy">'
        : '<span class="author__mono" aria-hidden="true">' + esc(String(author.name).charAt(0)) + "</span>";
      return '<article class="author">' +
        '<div class="author__photo">' + photo + "</div>" +
        '<div class="author__body">' +
          '<p class="author__role">' + esc(author.role) + "</p>" +
          '<h2 class="author__name">' + esc(author.name) + "</h2>" +
          '<p class="author__note">' + esc(author.note) + "</p>" +
          renderTgBtn(author.telegram) +
        "</div>" +
      "</article>";
    }).join("");

    var sponsors = (typeof SPONSORS === "undefined" ? [] : SPONSORS);
    var sponsorsBlock = sponsors.length
      ? '<section class="sponsors" aria-labelledby="sponsors-title">' +
          '<h2 class="sponsors__title" id="sponsors-title">Спонсоры</h2>' +
          '<div class="sponsors__list">' +
            sponsors.map(function (sponsor) {
              var photo = sponsor.avatar
                ? '<div class="author__photo"><img src="' + esc(safeUrl(sponsor.avatar)) + '" alt="' + esc(sponsor.name) + '" loading="lazy"></div>'
                : "";
              var body = '<div class="sponsor__head">' +
                  '<h3 class="sponsor__name">' + esc(sponsor.name) + "</h3>" +
                  (sponsor.badge ? '<span class="chip chip--gold">' + esc(sponsor.badge) + "</span>" : "") +
                "</div>" +
                (sponsor.note ? '<p class="sponsor__note">' + esc(sponsor.note) + "</p>" : "") +
                renderTgBtn(sponsor.telegram);
              return '<article class="sponsor' + (photo ? " sponsor--with-photo" : "") + '">' +
                photo +
                (photo ? '<div class="sponsor__body">' + body + "</div>" : body) +
              "</article>";
            }).join("") +
          "</div>" +
        "</section>"
      : "";

    main.innerHTML =
      '<div class="wrap">' +
        '<header class="page-head">' +
          '<h1 class="page-head__title">Авторы вики</h1>' +
          '<p class="page-head__lead">Над вики работают разработчик и редактор архива.</p>' +
        "</header>" +
        '<div class="authors">' + cards + "</div>" +
        sponsorsBlock +
        '<div class="authors__foot">' +
          '<p>Хочешь свою статью или аватарку на сайте? Скинь материал редакции — дальше наша работа.</p>' +
          '<button class="btn" type="button" data-support>Поддержать автора</button>' +
        "</div>" +
      "</div>";
  }

  /* ---------- support ---------- */

  var supportDialog = document.getElementById("support-dialog");
  var supportCards = document.getElementById("support-cards");
  var supportTelegram = document.getElementById("support-telegram");

  var BANK_ICONS = {
    vtb: '<svg class="bank-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M5.2 4.5h11.3l-1.1 2.7H4.1l1.1-2.7Zm-1.3 4.1h11.3l-1.1 2.7H2.8l1.1-2.7Zm-1.3 4.1h11.3l-1.1 2.7H1.5l1.1-2.7Z"/></svg>',
    tbank: '<svg class="bank-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M3 2.5h14v7.6c0 3.7-2.6 6.2-7 7.9-4.4-1.7-7-4.2-7-7.9V2.5Zm2.8 3.2v2.1h3v6.2h2.4V7.8h3V5.7H5.8Z"/></svg>',
    alfa: '<svg class="bank-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10 2.5 5 14h2.5l1-2.5h3l1 2.5H15L10 2.5Zm-.8 6.8L10 7.1l.8 2.2H9.2ZM4.5 15.5h11v2h-11v-2Z"/></svg>'
  };

  function renderSupport() {
    if (typeof SUPPORT === "undefined") return;

    if (supportCards) {
      var cards = (SUPPORT.cards || []).filter(function (card) {
        return String(card.number || "").replace(/\s+/g, "");
      });
      supportCards.innerHTML = cards.length
        ? cards.map(function (card) {
            var raw = String(card.number).replace(/\s+/g, "");
            var icon = card.theme && BANK_ICONS[card.theme] ? BANK_ICONS[card.theme] : "";
            return '<li class="card-row' + (card.theme ? " card-row--" + esc(card.theme) : "") + '">' +
              '<span class="card-row__bank">' + icon + "<span>" + esc(card.bank) + "</span></span>" +
              '<button class="card-row__num" type="button" data-copy="' + esc(raw) + '">' +
                esc(card.number) + '<span class="card-row__hint">скопировать</span></button>' +
              "</li>";
          }).join("")
        : '<li class="card-row"><span class="card-row__empty">Реквизиты скоро появятся. Пока — телеграм ниже.</span></li>';
    }

    if (supportTelegram && SUPPORT.telegram) {
      supportTelegram.href = "https://t.me/" + encodeURIComponent(SUPPORT.telegram);
      var tgLabel = supportTelegram.querySelector("span");
      if (tgLabel) tgLabel.textContent = "Telegram @" + SUPPORT.telegram;
      else supportTelegram.textContent = "Telegram @" + SUPPORT.telegram;
    }
  }

  function openSupport() {
    if (!supportDialog) return;
    if (supportDialog.showModal) {
      if (!supportDialog.open) supportDialog.showModal();
    } else {
      supportDialog.setAttribute("open", "");
    }
  }

  function closeSupport() {
    if (!supportDialog) return;
    if (supportDialog.close) supportDialog.close();
    else supportDialog.removeAttribute("open");
  }

  /* ---------- routing ---------- */

  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, "");
    var queryIndex = raw.indexOf("?");
    var path = queryIndex === -1 ? raw : raw.slice(0, queryIndex);
    var params = new URLSearchParams(queryIndex === -1 ? "" : raw.slice(queryIndex + 1));
    return { path: path.replace(/\/+$/, ""), params: params };
  }

  function render() {
    var route = parseHash();
    var parts = route.path.split("/");
    var currentCat = "";

    if (!route.path) {
      viewHome();
      document.title = "Павильон Вики β";
    } else if (parts[0] === "s" && parts[1]) {
      viewArticle(parts[1]);
      var article = ART_BY_ID[parts[1]];
      currentCat = article ? article.category : "";
      document.title = article ? article.title + " — Павильон Вики β" : "Запись не найдена — Павильон Вики β";
    } else if (parts[0] === "avtory") {
      viewAuthors();
      document.title = "Авторы — Павильон Вики β";
    } else if (parts[0] === "search") {
      var q = route.params.get("q") || "";
      viewSearch(q);
      if (searchInput && document.activeElement !== searchInput) searchInput.value = q;
      document.title = q ? "Поиск: " + q + " — Павильон Вики β" : "Поиск — Павильон Вики β";
    } else if (CAT_BY_SLUG[parts[0]]) {
      viewCategory(parts[0]);
      currentCat = parts[0];
      document.title = CAT_BY_SLUG[parts[0]].title + " — Павильон Вики β";
    } else {
      viewNotFound();
      document.title = "Страница не найдена — Павильон Вики β";
    }

    document.querySelectorAll('.nav a, .topbtn[href="#/avtory"]').forEach(function (link) {
      var slug = link.getAttribute("href").replace("#/", "");
      if (slug === currentCat || (slug === "avtory" && parts[0] === "avtory")) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    window.scrollTo(0, 0);
  }

  /* ---------- events ---------- */

  searchForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var value = searchInput.value.trim();
    location.hash = "#/search?q=" + encodeURIComponent(value);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    if (target.closest("[data-support]")) {
      event.preventDefault();
      openSupport();
      return;
    }

    if (target.closest("[data-close-support]")) {
      closeSupport();
      return;
    }

    var copier = target.closest("[data-copy]");
    if (!copier) return;

    var value = copier.getAttribute("data-copy");
    var hint = copier.querySelector(".card-row__hint");
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;

    navigator.clipboard.writeText(value).then(function () {
      copier.classList.add("is-copied");
      if (hint) hint.textContent = "скопировано";
      setTimeout(function () {
        copier.classList.remove("is-copied");
        if (hint) hint.textContent = "скопировать";
      }, 1400);
    });
  });

  if (supportDialog) {
    supportDialog.addEventListener("click", function (event) {
      if (event.target === supportDialog) closeSupport();
    });
  }

  window.addEventListener("hashchange", render);

  renderSupport();
  render();
})();
