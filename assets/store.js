"use strict";
const root = "/cove-coffee-mobile-demo/";
const assets = root + "assets/";
const publicView = document.documentElement.dataset.mode === "public";
const cartKey = "cove-demo-cart-v1";
const main = document.getElementById("main");
const money = (value) => value.toLocaleString("ko-KR") + "원";
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
const pic = (file, name) =>
  '<img src="' +
  assets +
  encodeURIComponent(file) +
  '" alt="' +
  esc(name) +
  '">';
const route = location.pathname.slice(root.length).replace(/\/$/, "");
const query = new URLSearchParams(location.search);
let catalog, products, basket;
let feedbackTimer;

function message(text) {
  const output = document.getElementById("feedback");
  output.textContent = text;
  output.hidden = false;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    output.hidden = true;
  }, 4000);
}

async function api(path, data) {
  const options = data
    ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }
    : {};
  const response = await fetch(root + "api/" + path, options);
  const value = await response.json();
  if (!response.ok) throw Error(value.error || "시안을 다시 열어 주세요.");
  return value;
}

function localBasket() {
  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem(cartKey) || "[]");
  } catch {}
  if (!Array.isArray(saved)) saved = [];
  const lines = [];
  for (const line of saved) {
    const item = products[line?.product];
    const price = item?.options?.[line.weight]?.[line.grind];
    if (
      price &&
      !price.sold &&
      Number.isInteger(line.qty) &&
      line.qty > 0 &&
      line.qty <= 99
    ) {
      lines.push({
        product: item.id,
        name: item.name,
        photo: item.photo,
        weight: line.weight,
        grind: line.grind,
        qty: line.qty,
        price: price.price,
      });
    }
  }
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const shipping = subtotal && subtotal < 40000 ? 2500 : 0;
  return { lines, subtotal, shipping, total: subtotal + shipping };
}

async function change(action, payload = {}) {
  if (!publicView)
    return api("cart", { action, revision: basket.revision, ...payload });
  const current = localBasket();
  const same = (line) =>
    line.product === payload.product &&
    line.weight === payload.weight &&
    line.grind === payload.grind;
  const match = current.lines.find(same);
  const qty = payload.qty + (action === "add" && match ? match.qty : 0);
  if (!Number.isInteger(qty) || qty < 0 || qty > 99)
    throw Error("수량은 1~99개입니다.");
  const other = current.lines.filter((line) => !same(line));
  if (qty) other.push({ ...payload, qty });
  localStorage.setItem(cartKey, JSON.stringify(other));
  return localBasket();
}

function counter() {
  const n = basket.lines.reduce((sum, line) => sum + line.qty, 0);
  Object.assign(document.getElementById("count"), {
    hidden: !n,
    textContent: n,
  });
}

function cards(items, home = false) {
  return (
    '<div class="cards' +
    (home ? " home" : "") +
    '">' +
    items
      .map(
        (item) =>
          '<a class="card" href="' +
          root +
          "product/" +
          item.id +
          '">' +
          pic(item.photo, item.name) +
          "<b>" +
          esc(item.name) +
          '</b><span class="cost">' +
          money(item.price) +
          "</span><small>" +
          esc(item.notes) +
          "</small></a>",
      )
      .join("") +
    "</div>"
  );
}

function home() {
  const banners = ["hero0.png", "hero1.png", "hero2.jpeg"];
  main.innerHTML =
    '<section class="hero"><img id="hero" src="' +
    assets +
    banners[0] +
    '" alt="커피 취향 테스트하고 원두 할인 받기"><div class="dots">' +
    banners
      .map(
        (_, i) =>
          '<button type="button" aria-label="배너 ' +
          (i + 1) +
          '" aria-pressed="' +
          (i === 0) +
          '"><i></i></button>',
      )
      .join("") +
    '</div></section><div class="signature"><h1>시그니처 블렌드</h1><a href="' +
    root +
    'beans">더보기 &gt;</a></div>' +
    cards(
      ["55085", "55086", "55087", "55088"].map((id) => products[id]),
      true,
    ) +
    '<p class="more"><a href="' +
    root +
    'beans">원두 전체 보기</a></p>';
  const dots = [...main.querySelectorAll(".dots button")];
  dots.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        const img = document.getElementById("hero");
        img.src = assets + banners[i];
        img.alt = [
          "커피 취향 테스트하고 원두 할인 받기",
          "코브 커피 배너 2",
          "코브 커피 배너 3",
        ][i];
        dots.forEach((b, index) =>
          b.setAttribute("aria-pressed", String(index === i)),
        );
      }),
  );
}

function listing() {
  const category = query.get("category") || "";
  const keyword = (query.get("q") || "").trim().toLowerCase();
  const sort = query.get("sort") || "new";
  const ordered = [
    ...new Set([...catalog.first, ...Object.keys(products)]),
  ].map((id) => products[id]);
  let items = ordered.filter(
    (i) =>
      (!category || i.category === category) &&
      (!keyword || (i.name + " " + i.notes).toLowerCase().includes(keyword)),
  );
  if (sort === "low" || sort === "high")
    items.sort((a, b) => (a.price - b.price) * (sort === "low" ? 1 : -1));
  const page = query.get("page") === "2" ? 2 : 1;
  main.innerHTML =
    '<h1 class="title">원두</h1><div class="tabs">' +
    ["블렌드", "싱글", "디카페인"]
      .map(
        (c) =>
          '<a class="' +
          (c === category ? "on" : "") +
          '" href="' +
          root +
          "beans" +
          (c === category ? "" : "?category=" + encodeURIComponent(c)) +
          '">' +
          c +
          "</a>",
      )
      .join("") +
    '</div><div class="sort"><select id="sort" aria-label="상품 정렬"><option value="new">신상품</option><option value="low">낮은가격</option><option value="high">높은가격</option></select></div>' +
    cards(items.slice((page - 1) * 12, page * 12)) +
    (items.length ? "" : '<p class="empty">검색 결과가 없습니다.</p>') +
    (items.length > 12
      ? '<p class="more"><a id="page" href="#">' +
        (page === 1 ? "다음 페이지" : "이전 페이지") +
        "</a></p>"
      : "");
  const select = document.getElementById("sort");
  select.value = sort;
  select.onchange = () => {
    query.set("sort", select.value);
    query.delete("page");
    location.search = query.toString();
  };
  const next = document.getElementById("page");
  if (next) {
    const params = new URLSearchParams(query);
    params.set("page", String(3 - page));
    next.href = "?" + params.toString();
  }
}

function product(id) {
  const item = products[id],
    gallery = item.gallery.length ? item.gallery : [item.photo];
  main.innerHTML =
    '<div class="product-photo"><img id="primary" src="' +
    assets +
    gallery[0] +
    '" alt="' +
    esc(item.name) +
    ' 상품 사진">' +
    (gallery.length > 1
      ? '<button class="photo-btn prev" aria-label="이전 사진">‹</button><button class="photo-btn next" aria-label="다음 사진">›</button>'
      : "") +
    '</div><div class="thumbs">' +
    gallery
      .map(
        (file, i) =>
          '<button aria-label="' +
          (i + 1) +
          '번 상품 사진" aria-pressed="' +
          (i === 0) +
          '">' +
          pic(file, "") +
          "</button>",
      )
      .join("") +
    '</div><section class="info"><h1>' +
    esc(item.name) +
    '</h1><p class="leadprice">' +
    money(item.price) +
    '</p><p class="notes">' +
    esc(item.notes) +
    '</p><p class="delivery">배송비 2,500원 (40,000원 이상 구매 시 무료)</p><div class="options"><select aria-label="중량" id="weight"><option value="">- [필수] 중량 선택 -</option>' +
    Object.keys(item.options)
      .map((w) => "<option>" + esc(w) + "</option>")
      .join("") +
    '</select><select aria-label="분쇄도" id="grind" disabled><option value="">- [필수] 분쇄도 선택 -</option></select><label>수량<input id="qty" type="number" min="1" max="99" value="1" inputmode="numeric"></label></div><p class="price-row">총 제품금액 <strong id="price">옵션 선택</strong></p><div class="actions"><button id="add" disabled>CART · 담기</button><button id="buy" class="dark" disabled>BUY NOW · ' +
    (publicView ? "비활성" : "시험") +
    "</button></div></section>";
  const thumbs = [...main.querySelectorAll(".thumbs button")];
  let position = 0;
  function show(i) {
    position = (i + gallery.length) % gallery.length;
    document.getElementById("primary").src = assets + gallery[position];
    thumbs.forEach((b, j) =>
      b.setAttribute("aria-pressed", String(j === position)),
    );
  }
  thumbs.forEach((b, i) => (b.onclick = () => show(i)));
  if (thumbs.length > 1) {
    main.querySelector(".prev").onclick = () => show(position - 1);
    main.querySelector(".next").onclick = () => show(position + 1);
  }
  const weight = document.getElementById("weight"),
    grind = document.getElementById("grind"),
    qty = document.getElementById("qty"),
    add = document.getElementById("add"),
    buy = document.getElementById("buy");
  function price() {
    const variant = item.options[weight.value]?.[grind.value],
      n = Number(qty.value);
    const valid =
      variant && !variant.sold && Number.isInteger(n) && n >= 1 && n <= 99;
    document.getElementById("price").textContent = valid
      ? money(variant.price * n) + " (" + n + "개)"
      : "옵션 선택";
    add.disabled = !valid;
    buy.disabled = publicView || !valid;
  }
  weight.onchange = () => {
    grind.innerHTML =
      '<option value="">- [필수] 분쇄도 선택 -</option>' +
      Object.entries(item.options[weight.value] || {})
        .map(
          ([k, v]) =>
            '<option value="' +
            esc(k) +
            '" ' +
            (v.sold ? "disabled" : "") +
            ">" +
            esc(k) +
            (v.sold
              ? " [품절]"
              : v.price > item.price
                ? " (+" + money(v.price - item.price) + ")"
                : "") +
            "</option>",
        )
        .join("");
    grind.disabled = !weight.value;
    price();
  };
  grind.onchange = qty.oninput = price;
  add.onclick = buy.onclick = async () => {
    add.disabled = buy.disabled = true;
    try {
      await change("add", {
        product: id,
        weight: weight.value,
        grind: grind.value,
        qty: Number(qty.value),
      });
      location.assign(root + "cart");
    } catch (e) {
      message(e.message);
      price();
    }
  };
}

function summary(data) {
  return (
    '<section class="summary"><p>상품구매금액 <strong>' +
    money(data.subtotal) +
    "</strong></p><p>배송비 <strong>" +
    money(data.shipping) +
    '</strong></p><p class="total">총 시험 금액 <strong>' +
    money(data.total) +
    "</strong></p></section>"
  );
}

function cartPage() {
  const lines = basket.lines;
  const content = lines.length
    ? '<div class="cart-tools"><a href="' +
      root +
      'beans">원두 더 보기</a></div>' +
      lines
        .map(
          (line, i) =>
            '<article class="line"><div class="line-top"><a href="' +
            root +
            "product/" +
            line.product +
            '">' +
            pic(line.photo, line.name) +
            "</a><div><h3>" +
            esc(line.name) +
            "</h3><small>단가 " +
            money(line.price) +
            "</small><strong>" +
            money(line.price * line.qty) +
            '</strong><div class="qty"><button aria-label="수량 감소" data-index="' +
            i +
            '" data-delta="-1" ' +
            (line.qty === 1 ? "disabled" : "") +
            ">−</button><span>" +
            line.qty +
            '</span><button aria-label="수량 증가" data-index="' +
            i +
            '" data-delta="1" ' +
            (line.qty === 99 ? "disabled" : "") +
            '>+</button></div></div><button class="remove" aria-label="상품 삭제" data-index="' +
            i +
            '" data-remove="1">×</button></div><p class="line-opt">[옵션: ' +
            esc(line.weight) +
            " / " +
            esc(line.grind) +
            "]</p></article>",
        )
        .join("") +
      summary(basket) +
      (publicView
        ? '<p class="cart-note">공개 시연은 장바구니까지 이용할 수 있습니다.</p>'
        : '<div class="actions"><button class="dark" id="checkout">비금전 시험 주문 접수</button></div>')
    : '<div class="empty"><p>EMPTY.</p><a class="foot-link" href="' +
      root +
      'beans">원두 보러 가기</a></div>';
  main.innerHTML =
    '<h1 class="title">CART</h1><div class="cart-wrap">' + content + "</div>";
  main.querySelectorAll("[data-index]").forEach(
    (button) =>
      (button.onclick = async () => {
        const line = lines[Number(button.dataset.index)];
        button.disabled = true;
        try {
          basket = await change("update", {
            product: line.product,
            weight: line.weight,
            grind: line.grind,
            qty: button.dataset.remove
              ? 0
              : line.qty + Number(button.dataset.delta),
          });
          counter();
          cartPage();
        } catch (e) {
          message(e.message);
          button.disabled = false;
        }
      }),
  );
  const checkout = document.getElementById("checkout");
  if (checkout)
    checkout.onclick = async () => {
      checkout.disabled = true;
      try {
        const result = await change("checkout");
        location.assign(root + "order/" + result.number);
      } catch (e) {
        message(e.message);
        checkout.disabled = false;
      }
    };
}

function lookup() {
  main.innerHTML =
    '<h1 class="title">시험 주문 조회</h1><form class="receipt" id="lookup"><label>시험 주문번호 <input name="number" required maxlength="27" placeholder="CT-…" autocapitalize="characters" autocomplete="off"></label><button>조회</button></form>';
  document.getElementById("lookup").onsubmit = (e) => {
    e.preventDefault();
    const v = e.target.elements.number.value.trim().toUpperCase();
    if (/^CT-[A-F0-9]{24}$/.test(v)) location.assign(root + "order/" + v);
    else message("시험 주문번호를 확인해 주세요.");
  };
}

async function receipt(number) {
  const data = await api("order/" + encodeURIComponent(number));
  main.innerHTML =
    '<h1 class="title">시험 주문 접수 완료</h1><section class="receipt"><p>시험 주문번호</p><code>' +
    esc(data.number) +
    "</code><h2>주문 상품</h2>" +
    data.lines
      .map(
        (l) =>
          "<p>" +
          esc(l.name) +
          " · " +
          esc(l.weight) +
          " / " +
          esc(l.grind) +
          " · " +
          l.qty +
          "개</p>",
      )
      .join("") +
    summary(data) +
    '<a class="lookup-link" href="' +
    root +
    'lookup">시험 주문 조회</a></section>';
}

async function start() {
  catalog = await (await fetch(assets + "catalog.json")).json();
  products = catalog.products;
  basket = publicView ? localBasket() : await api("cart");
  counter();
  if (!publicView) {
    document.querySelector(".notice").textContent =
      "대표 전용 시연 · 비금전 시험 주문 · 결제 및 출고 없음";
    document.getElementById("account").innerHTML =
      '<a href="' +
      root +
      'lookup" aria-label="시험 주문 조회"><i class="ph user"></i></a>';
    document
      .getElementById("drawer")
      .insertAdjacentHTML(
        "beforeend",
        '<a href="' + root + 'lookup">시험 주문 조회</a>',
      );
  }
  const drawer = document.getElementById("drawer"),
    box = document.getElementById("searchbox");
  document.getElementById("menu").onclick = (e) => {
    drawer.hidden = !drawer.hidden;
    box.hidden = true;
    e.currentTarget.setAttribute("aria-expanded", String(!drawer.hidden));
  };
  document.getElementById("closemenu").onclick = () => {
    drawer.hidden = true;
    document.getElementById("menu").setAttribute("aria-expanded", "false");
    document.getElementById("menu").focus();
  };
  document.getElementById("search").onclick = () => {
    drawer.hidden = true;
    box.hidden = !box.hidden;
    if (!box.hidden) document.getElementById("query").focus();
  };
  box.onsubmit = (e) => {
    e.preventDefault();
    location.assign(
      root +
        "beans?q=" +
        encodeURIComponent(document.getElementById("query").value),
    );
  };
  if (!route) home();
  else if (route === "beans") listing();
  else if (route === "cart") cartPage();
  else if (route.startsWith("product/")) product(route.slice(8));
  else if (!publicView && route === "lookup") lookup();
  else if (!publicView && route.startsWith("order/"))
    await receipt(route.slice(6));
}
window.addEventListener("storage", (e) => {
  if (publicView && products && e.key === cartKey) {
    basket = localBasket();
    counter();
    if (route === "cart") cartPage();
  }
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
start().catch((e) => {
  main.innerHTML = '<p class="empty"></p>';
  main.firstChild.textContent = e.message;
});
