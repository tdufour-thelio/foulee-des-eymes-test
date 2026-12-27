// Carte des parcours : Leaflet + lecture des fichiers GPX (public/gpx/)
(function () {
  var cfg = window.LFDE_PARCOURS;
  if (!cfg || !window.L) return;

  var map = L.map("map", { scrollWheelZoom: false }).setView([cfg.centre.lat, cfg.centre.lon], cfg.centre.zoom);
  var topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
    maxZoom: 17,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
  });
  var osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  });
  topo.addTo(map);
  L.control.layers({ "Topographique": topo, "Plan": osm }, null, { position: "topright" }).addTo(map);
  map.on("focus", function () { map.scrollWheelZoom.enable(); });
  map.on("blur", function () { map.scrollWheelZoom.disable(); });

  var village = L.circleMarker([cfg.centre.lat, cfg.centre.lon], {
    radius: 9, color: "#fff", weight: 3, fillColor: "#b0643a", fillOpacity: 1,
  }).addTo(map).bindPopup("<strong>Village départ / arrivée</strong><br>" + cfg.lieu);

  var couche = null;
  var cache = {};
  var overlay = document.getElementById("map-overlay");
  var profile = document.getElementById("profile");
  var dl = document.getElementById("gpx-dl");
  var nameEl = document.getElementById("race-name");
  var distEl = document.getElementById("race-dist");
  var dplusEl = document.getElementById("race-dplus");

  function haversine(a, b) {
    var R = 6371000, toR = Math.PI / 180;
    var dLat = (b[0] - a[0]) * toR, dLon = (b[1] - a[1]) * toR;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a[0] * toR) * Math.cos(b[0] * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function parseGpx(text) {
    var xml = new DOMParser().parseFromString(text, "application/xml");
    var pts = Array.prototype.slice.call(xml.getElementsByTagName("trkpt"));
    if (!pts.length) pts = Array.prototype.slice.call(xml.getElementsByTagName("rtept"));
    var out = [], dist = 0, dplus = 0, prev = null;
    pts.forEach(function (p) {
      var lat = parseFloat(p.getAttribute("lat")), lon = parseFloat(p.getAttribute("lon"));
      var eleNode = p.getElementsByTagName("ele")[0];
      var ele = eleNode ? parseFloat(eleNode.textContent) : null;
      if (prev) {
        dist += haversine(prev, [lat, lon]);
        if (ele !== null && prev[2] !== null && ele > prev[2]) dplus += ele - prev[2];
      }
      prev = [lat, lon, ele];
      out.push({ lat: lat, lon: lon, ele: ele, d: dist });
    });
    return { pts: out, dist: dist, dplus: dplus };
  }

  function drawProfile(trace) {
    var pts = trace.pts.filter(function (p) { return p.ele !== null; });
    if (pts.length < 2) { profile.hidden = true; return; }
    var W = 300, H = 120, pad = 4;
    var min = Infinity, max = -Infinity;
    pts.forEach(function (p) { min = Math.min(min, p.ele); max = Math.max(max, p.ele); });
    var span = Math.max(max - min, 20);
    var total = pts[pts.length - 1].d;
    var d = pts.map(function (p, i) {
      var x = pad + (p.d / total) * (W - 2 * pad);
      var y = H - pad - ((p.ele - min) / span) * (H - 2 * pad - 14);
      return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }).join(" ");
    profile.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Profil altimétrique">' +
      '<path d="' + d + " L" + (W - pad) + " " + (H - pad) + " L" + pad + " " + (H - pad) + ' Z" fill="#8fb07a" opacity=".35"/>' +
      '<path d="' + d + '" fill="none" stroke="#1f4d3a" stroke-width="2"/>' +
      '<text x="' + pad + '" y="12" font-size="10" fill="#66746c">' + Math.round(max) + " m</text>" +
      '<text x="' + pad + '" y="' + (H - 6) + '" font-size="10" fill="#66746c">' + Math.round(min) + " m</text>" +
      "</svg>";
    profile.hidden = false;
  }

  function show(race) {
    nameEl.textContent = race.nom;
    distEl.textContent = race.distance;
    dplusEl.textContent = race.denivele;
    if (couche) { map.removeLayer(couche); couche = null; }
    profile.hidden = true;
    dl.hidden = true;

    if (!race.gpx) {
      overlay.hidden = false;
      map.setView([cfg.centre.lat, cfg.centre.lon], cfg.centre.zoom);
      return;
    }
    overlay.hidden = true;
    var url = "gpx/" + race.gpx;
    var load = cache[url] ? Promise.resolve(cache[url]) :
      fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (t) { cache[url] = parseGpx(t); return cache[url]; });
    load.then(function (trace) {
      var color = getComputedStyle(document.querySelector('[data-race="' + race.id + '"]')).getPropertyValue("--accent") || "#1f4d3a";
      var latlngs = trace.pts.map(function (p) { return [p.lat, p.lon]; });
      couche = L.polyline(latlngs, { color: resolveColor(color), weight: 5, opacity: .9 }).addTo(map);
      map.fitBounds(couche.getBounds(), { padding: [30, 30] });
      distEl.textContent = (trace.dist / 1000).toFixed(1).replace(".", ",") + " km";
      if (trace.dplus > 0) dplusEl.textContent = Math.round(trace.dplus / 10) * 10 + " m D+";
      drawProfile(trace);
      dl.href = url;
      dl.hidden = false;
    }).catch(function () {
      overlay.hidden = false;
    });
  }

  function resolveColor(v) {
    v = v.trim();
    var m = v.match(/var\((--[^)]+)\)/);
    return m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() : v;
  }

  var tabs = document.querySelectorAll(".map-tabs button");
  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      tabs.forEach(function (t) { t.setAttribute("aria-pressed", t === b ? "true" : "false"); });
      var race = cfg.epreuves.filter(function (e) { return e.id === b.getAttribute("data-race"); })[0];
      if (race) show(race);
    });
  });

  var initial = location.hash ? location.hash.slice(1) : cfg.epreuves[0].id;
  var start = document.querySelector('[data-race="' + initial + '"]') || tabs[0];
  start.click();
})();
