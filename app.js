const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  form = $("form");
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function read(k) {
  try {
    return JSON.parse(localStorage.getItem("reclaim." + k)) || [];
  } catch {
    return [];
  }
}
let shops = read("shops"),
  listings = read("listings"),
  bids = read("bids"),
  bookings = read("bookings"),
  here,
  map,
  layer,
  timer;
const price = (v) =>
  "₹" + Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const match = (arr, id) => arr.find((x) => String(x.id) === String(id));
function say(text) {
  clearTimeout(timer);
  $("output").textContent = text;
  timer = setTimeout(() => ($("output").textContent = ""), 4200);
}
function store(k, rows) {
  try {
    localStorage.setItem("reclaim." + k, JSON.stringify(rows));
    return true;
  } catch {
    const msg =
      "Storage full or unavailable. Remove a photo or free browser space.";
    if (dialog.open) $("#error").textContent = msg;
    else say(msg);
    return false;
  }
}
const button = (act, id, str) =>
  `<button data-do="${act}" data-id="${esc(id)}">${str}</button>`;
const field = (label, key, attrs = "required") =>
  `<label>${label}<input name="${key}" ${attrs}></label>`;
function open(title, html, save, label = "Save") {
  form.innerHTML = `<h2>${title}</h2>${html}<p role="alert" id="error"></p><button type="submit">${label} ↗</button>`;
  dialog.showModal();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = form.querySelector("[type=submit]");
    submit.disabled = true;
    try {
      if (await save(Object.fromEntries(new FormData(form)))) {
        dialog.close();
        render();
      }
    } catch (e) {
      $("#error").textContent = e.message;
    } finally {
      submit.disabled = false;
    }
  };
}
$(".close").onclick = () => dialog.close();
function distance(s) {
  if (!here || s.lat == null || s.lng == null) return null;
  const d = Math.PI / 180,
    a =
      Math.sin(((s.lat - here.latitude) * d) / 2) ** 2 +
      Math.cos(here.latitude * d) *
        Math.cos(s.lat * d) *
        Math.sin(((s.lng - here.longitude) * d) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
}
function geo(done) {
  if (!navigator.geolocation)
    return say("Location is unavailable. Enter coordinates or search by area.");
  navigator.geolocation.getCurrentPosition(
    (p) => done(p.coords),
    () => {
      const msg = "Location unavailable. Enter coordinates or search by area.";
      if (dialog.open) $("#error").textContent = msg;
      else say(msg);
    },
    { timeout: 9000 },
  );
}
const empty = (title, msg) =>
  `<div class="empty"><h3>${title}</h3><p>${msg}</p></div>`;
function home() {
  const completed = bookings.filter((b) => b.status === "completed");
  return `<section class="hero"><div><small>Household recycling &nbsp; / &nbsp; India</small><h1>Less clutter.<br>More <em>cash.</em></h1><p>Find a scrap shop for your everyday recycling, or compare offers on an old appliance.</p>
 <div class="row"><a class="btn" href="#/map">Find a shop ↗</a><a class="line" href="#/bid">Get bids →</a></div></div>
 <div class="art"><img src="stack.svg" alt="Illustrated washing machine, cans and cardboard ready for recycling"></div></section>
 <section class="numbers">${[
   [shops.length, "Shops saved"],
   [listings.filter((l) => !l.accepted).length, "Open listings"],
   [completed.length, "Completed pickups"],
   [
     price(completed.reduce((a, b) => a + Number(b.amount), 0)),
     "Payments logged",
   ],
 ]
   .map(([n, l]) => `<div><strong>${n}</strong>${l}</div>`)
   .join("")}</section>
 <section class="split"><div><small>Price check</small><h2>What’s it <em>worth?</em></h2><p>Estimate the value of iron using rates you’ve recorded. Agree on the final weight and price with the shop.</p></div>
 <article><label>Iron weight in kg<input id="kg" min="0" type="number" step=".1" value="10"></label><div id="rates"></div><button data-do="shop">Add a shop rate ＋</button></article></section>`;
}
function rates() {
  if (!$("#kg")) return;
  $("#rates").innerHTML =
    shops
      .filter((s) => s.ironRate)
      .map(
        (s) =>
          `<div class="row between"><span>${esc(s.name)} · ${price(s.ironRate)}/kg</span><strong>${price(s.ironRate * Math.max(0, +$("#kg").value))}</strong></div>`,
      )
      .join("") || "<p>No iron rates recorded yet.</p>";
}
function directory() {
  if (!$("#shops")) return;
  const query = $("#find").value.toLowerCase().trim();
  const matches = shops
    .filter((s) => (s.name + " " + s.area).toLowerCase().includes(query))
    .sort((a, b) => (distance(a) ?? Infinity) - (distance(b) ?? Infinity));
  layer.clearLayers();
  const pts = [];
  if (here) {
    pts.push([here.latitude, here.longitude]);
    L.circleMarker(pts[0], { color: "#4644c9" })
      .bindTooltip("You")
      .addTo(layer);
  }
  $("#shops").innerHTML =
    matches
      .map((s) => {
        const km = distance(s);
        if (s.lat != null && s.lng != null) {
          pts.push([s.lat, s.lng]);
          L.circleMarker(pts.at(-1), {
            radius: 10,
            color: "#17261e",
            fillColor: "#cdff60",
            fillOpacity: 1,
          })
            .bindPopup(esc(s.name))
            .addTo(layer);
        }
        return `<article><small>${esc(s.area)} ${km == null ? "" : " · " + km.toFixed(1) + " km"}</small><h3>${esc(s.name)}</h3><p>${esc(s.owner)} ${s.ironRate ? " · Iron " + price(s.ironRate) + "/kg" : ""}</p><div class="row"><a class="line" href="tel:${String(s.phone).replace(/[^+0-9]/g, "")}">Call ↗</a>${button("book", s.id, "Plan pickup")}${button("edit", s.id, "Edit")}</div></article>`;
      })
      .join("") ||
    empty(
      "No shops here yet",
      "Add a local shop with its coordinates, or try another area.",
    );
  if (pts.length) map.fitBounds(pts, { padding: [35, 35], maxZoom: 14 });
  else map.setView([20.59, 78.96], 4);
}
function market() {
  return (
    listings
      .map((l) => {
        const offers = bids
          .filter((b) => b.listingId == l.id)
          .sort((a, b) => b.amount - a.amount);
        return `<article>${/^data:image\/jpeg;base64,/.test(l.photo) ? `<img class="photo" alt="" src="${esc(l.photo)}">` : ""}
 <small>${esc(l.category)} · ${l.accepted ? "Offer selected" : "Open"}</small><h3>${esc(l.title)}</h3><p>${esc(l.area)} · ${esc(l.weight)} kg · ${esc(l.notes)}</p>
 ${offers.map((b) => `<div class="row between"><span>${esc(b.shopName)} · ${price(b.amount)}</span>${l.accepted ? (l.accepted == b.id ? "Selected" : "") : button("accept", b.id, "Select")}</div>`).join("") || "<p>No offers recorded yet.</p>"}
 ${l.accepted ? '<a class="line" href="#/call">View pickups →</a>' : '<div class="row">' + button("offer", l.id, "Record offer ＋") + button("share", l.id, "Share item ↗") + "</div>"}</article>`;
      })
      .join("") ||
    empty(
      "Start with an item",
      "Add a photo and compare the offers you receive from shops.",
    )
  );
}
function pickupList() {
  return (
    bookings
      .map(
        (
          b,
        ) => `<article><small>${esc(b.status)} · ${esc(b.slot)}</small><h3>${esc(b.shopName)}</h3><p>${esc(b.title || "Household scrap")} ${b.offer ? "· Offer " + price(b.offer) : ""}</p>
 ${b.status === "completed" ? `<p>${esc(b.weight)} kg · ${price(b.amount)}</p>${button("bill", b.id, "Download receipt ↓")}` : `<p>Pickup code · ${esc(b.otp)}</p><div class="row">${button("complete", b.id, "Log payment")}${button("plan", b.id, "Share plan ↗") + button("cancel", b.id, "Cancel")}</div>`}</article>`,
      )
      .join("") ||
    empty("No pickups planned", "Choose a shop or select an offer first.")
  );
}
function render() {
  map?.remove();
  map = null;
  const route = location.hash.slice(2) || "home";
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("on", a.hash === "#/" + route));
  const heads = {
    map: [
      "Shop",
      "directory",
      "Search saved shops. Use your location to sort mapped shops by straight-line distance.",
    ],
    bid: [
      "Offer",
      "board",
      "Record offers here after contacting shops. This workspace stays on your device.",
    ],
    call: [
      "My",
      "pickups",
      "Call the shop to confirm your plan. Recording a pickup here does not contact the shop.",
    ],
  };
  main.innerHTML = heads[route]
    ? `<div class="intro"><small>Reclaim / On this device</small><h1>${heads[route][0]} <em>${heads[route][1]}.</em></h1><p>${heads[route][2]}</p></div>` +
      {
        map: '<div class="row"><input id="find" type="search" placeholder="Search by shop or area" aria-label="Search shops"><button data-do="locate">Use my location ↗</button></div><div class="split"><div id="map"></div><div id="shops"></div></div>',
        bid:
          '<button data-do="list">List an item ＋</button><div class="cards">' +
          market() +
          "</div>",
        call:
          '<a class="btn" href="#/map">Choose a shop ↗</a><div class="cards">' +
          pickupList() +
          "</div>",
      }[route]
    : home();
  if ($("#map")) {
    map = L.map("map", { scrollWheelZoom: false });
    layer = L.layerGroup().addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    $("#find").oninput = directory;
    directory();
  }
  if ($("#kg")) {
    $("#kg").oninput = rates;
    rates();
  }
}

async function thumbnail(file) {
  if (!file.size) return "";
  const img = await createImageBitmap(file),
    canvas = document.createElement("canvas"),
    scale = Math.min(1, 720 / Math.max(img.width, img.height));
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}
function save(k, arr) {
  if (!store(k, arr)) return false;
  shops = read("shops");
  listings = read("listings");
  bookings = read("bookings");
  bids = read("bids");
  return true;
}
const money = 'type="number" min=".01" step=".01" required';
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-do]");
  if (!btn) return;
  const { do: action, id } = btn.dataset,
    s = match(shops, id),
    b = match(bookings, id),
    offer = match(bids, id);
  if (action === "share" || action === "plan") {
    const item = match(listings, id);
    const text =
      action === "share"
        ? [
            item.title,
            item.category,
            item.weight + " kg (estimated)",
            item.area,
            item.notes,
            "What price would you offer?",
          ]
            .filter(Boolean)
            .join("\n")
        : [
            b.shopName,
            b.title || "Household scrap",
            "Proposed pickup: " + b.slot,
            "Please confirm availability.",
          ].join("\n");
    const payload = { text };
    if (
      action === "share" &&
      item.photo?.startsWith?.("data:image/jpeg;base64,")
    ) {
      const bytes = Uint8Array.from(atob(item.photo.split(",")[1]), (c) =>
        c.charCodeAt(0),
      );
      const files = [new File([bytes], "item.jpg", { type: "image/jpeg" })];
      if (navigator.canShare?.({ files })) payload.files = files;
    }
    const fallback = () => {
      form.innerHTML =
        '<h2>Share details</h2><textarea readonly rows="7" aria-label="Message"></textarea><button type="button">Copy text</button>';
      const field = form.querySelector("textarea");
      field.value = text;
      form.querySelector("button").onclick = async () => {
        try {
          await navigator.clipboard.writeText(text);
          dialog.close();
          say("Copied");
        } catch {
          field.select();
        }
      };
      dialog.showModal();
    };
    if (navigator.share)
      navigator.share(payload).catch((e) => {
        if (e.name !== "AbortError") fallback();
      });
    else fallback();
    return;
  }
  if (action === "locate")
    geo((p) => {
      here = p;
      directory();
    });
  if (action === "shop" || action === "edit") {
    open(
      s ? "Edit shop" : "Add a shop",
      field("Shop name", "name") +
        field("Contact name", "owner") +
        field(
          "Mobile",
          "phone",
          'required type="tel" pattern="[+]?[0-9 ]{8,17}"',
        ) +
        field("Area", "area") +
        field(
          "Iron rate · ₹/kg",
          "ironRate",
          'type="number" min="0" step=".01"',
        ) +
        '<p>Optional map pin. Only use your location if you’re at the shop.</p><button type="button" id="gps">Use current location</button><div class="pair">' +
        field(
          "Latitude",
          "lat",
          'type="number" min="-90" max="90" step="any"',
        ) +
        field(
          "Longitude",
          "lng",
          'type="number" min="-180" max="180" step="any"',
        ) +
        "</div>",
      (d) => {
        if (!!d.lat !== !!d.lng) throw Error("Enter both coordinates.");
        const item = {
          ...d,
          id: s?.id || Date.now(),
          lat: d.lat ? +d.lat : null,
          lng: d.lng ? +d.lng : null,
        };
        if (
          save(
            "shops",
            s ? shops.map((x) => (x === s ? item : x)) : [item, ...shops],
          )
        ) {
          location.hash = "/map";
          return true;
        }
      },
    );
    if (s)
      for (const input of form.querySelectorAll("input"))
        input.value = s[input.name] ?? "";
    $("#gps").onclick = () =>
      geo((p) => {
        if ($("#gps")) {
          form.elements.lat.value = p.latitude;
          form.elements.lng.value = p.longitude;
        }
      });
  }
  if (action === "list")
    open(
      "List an item",
      field("Title", "title") +
        '<label>Category<select name="category"><option>Appliance</option><option>Metal</option><option>Electronics</option><option>Other</option></select></label>' +
        field("Estimated weight · kg", "weight", money) +
        field("Area", "area") +
        field("Condition", "notes", 'maxlength="220"') +
        field("Photo", "photo", 'type="file" accept="image/*"'),
      async (d) =>
        save("listings", [
          { ...d, id: Date.now(), photo: await thumbnail(d.photo) },
          ...listings,
        ]),
    );
  if (action === "offer")
    open(
      "Record an offer",
      field("Shop name", "shopName") + field("Amount · ₹", "amount", money),
      (d) =>
        save("bids", [
          {
            id: Date.now(),
            listingId: +id,
            shopName: d.shopName,
            amount: +d.amount,
          },
          ...bids,
        ]),
    );
  if (action === "book" || action === "accept") {
    const item = offer && match(listings, offer.listingId);
    open(
      "Plan a pickup",
      "<p>" +
        esc(s?.name || offer.shopName) +
        "</p>" +
        field("Pickup slot", "slot", 'type="datetime-local" required'),
      (d) => {
        if (new Date(d.slot) <= new Date())
          throw Error("Choose a future pickup slot.");
        const booking = {
          id: Date.now(),
          shopName: s?.name || offer.shopName,
          slot: d.slot.replace("T", " "),
          title: item?.title,
          listingId: item?.id,
          offer: offer?.amount,
          otp: String(Math.floor(1000 + Math.random() * 9000)),
          status: "booked",
        };
        const old = bookings;
        if (!save("bookings", [booking, ...old])) return false;
        if (
          item &&
          !save(
            "listings",
            listings.map((x) =>
              x.id === item.id ? { ...x, accepted: offer.id } : x,
            ),
          )
        ) {
          save("bookings", old);
          return false;
        }
        location.hash = "/call";
        return true;
      },
    );
  }
  if (action === "complete")
    open(
      "Record payment",
      field("Pickup code", "code") +
        field("Scale weight · kg", "weight", money) +
        field("Paid amount · ₹", "amount", money),
      (d) => {
        if (d.code !== String(b.otp)) throw Error("Check your pickup code.");
        return save(
          "bookings",
          bookings.map((x) =>
            x === b
              ? {
                  ...x,
                  amount: +d.amount,
                  weight: +d.weight,
                  status: "completed",
                }
              : x,
          ),
        );
      },
    );
  if (action === "cancel")
    open(
      "Cancel this pickup?",
      "<p>This removes the local plan. Contact the shop separately.</p>",
      () => {
        if (
          b.listingId &&
          !save(
            "listings",
            listings.map((x) =>
              x.id === b.listingId ? { ...x, accepted: null } : x,
            ),
          )
        )
          return false;
        return save(
          "bookings",
          bookings.filter((x) => x.id !== b.id),
        );
      },
      "Cancel pickup",
    );
  if (action === "bill") {
    const a = document.createElement("a");
    a.download = "reclaim-" + b.id + ".txt";
    a.href = URL.createObjectURL(
      new Blob(
        [
          [
            "RECLAIM · Local receipt",
            b.shopName,
            b.slot,
            b.title || "Household scrap",
            b.weight + " kg",
            price(b.amount),
            "Payment recorded by user",
          ].join("\n"),
        ],
        { type: "text/plain" },
      ),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
});
addEventListener("hashchange", () => {
  dialog.close();
  render();
  scrollTo(0, 0);
});
addEventListener("storage", () => {
  shops = read("shops");
  bids = read("bids");
  bookings = read("bookings");
  listings = read("listings");
  render();
});
render();
