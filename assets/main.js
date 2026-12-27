// Menu mobile, rubrique en cours de lecture, compte a rebours
(function () {
  var btn = document.querySelector(".nav-toggle");
  var nav = document.getElementById("menu");
  if (btn && nav) {
    var setMenu = function (open) {
      nav.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    };
    btn.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
    // Fermeture avec la touche Echap (le focus revient sur le bouton) ou en touchant hors du menu
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); btn.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (nav.classList.contains("is-open") && !nav.contains(e.target) && !btn.contains(e.target)) setMenu(false);
    });
  }

  // Ombre sous l'en-tete et sous la barre des epreuves des que la page defile,
  // et mise en avant de la rubrique en cours de lecture (barre des epreuves, sommaire du reglement)
  var header = document.querySelector(".site-header");
  var bar = document.querySelector(".subnav-bar");
  var spyNav = document.querySelector("[data-spy]");
  var spyLinks = [], spyTargets = [];
  if (spyNav) {
    Array.prototype.forEach.call(spyNav.querySelectorAll('a[href^="#"]'), function (a) {
      var t = document.getElementById(a.getAttribute("href").slice(1));
      if (t) { spyLinks.push(a); spyTargets.push(t); }
    });
  }
  var actif = null;
  function surDefilement() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    if (bar) bar.classList.toggle("is-stuck", bar.getBoundingClientRect().top <= header.offsetHeight + 1 && window.scrollY > 8);
    if (!spyTargets.length) return;
    var courant = null;
    spyTargets.forEach(function (t, i) { if (t.getBoundingClientRect().top <= 200) courant = spyLinks[i]; });
    if (courant === actif) return;
    if (actif) actif.removeAttribute("aria-current");
    actif = courant;
    if (actif) {
      actif.setAttribute("aria-current", "true");
      // sur mobile, la pastille active reste visible dans la ligne defilante
      if (spyNav.scrollWidth > spyNav.clientWidth) {
        spyNav.scrollTo({ left: actif.offsetLeft - spyNav.offsetLeft - 20, behavior: "smooth" });
      }
    }
  }
  window.addEventListener("scroll", surDefilement, { passive: true });
  surDefilement();

  var cd = document.querySelector(".countdown");
  if (!cd) return;
  var target = new Date(cd.getAttribute("data-target")).getTime();
  var els = {};
  ["j", "h", "m", "s"].forEach(function (k) { els[k] = cd.querySelector('[data-cd="' + k + '"]'); });
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  var msg = document.querySelector("[data-cd-msg]");
  var timer;
  function tick() {
    var diff = target - Date.now();
    if (diff <= 0) {
      // Le depart est passe : le compte a rebours laisse la place a un message
      cd.hidden = true;
      if (msg) {
        msg.textContent = diff > -16 * 3600 * 1000 ? "C'est aujourd'hui !" : "Merci à toutes et à tous !";
        msg.hidden = false;
      }
      clearInterval(timer);
      return;
    }
    var s = Math.floor(diff / 1000);
    els.j.textContent = Math.floor(s / 86400);
    els.h.textContent = pad(Math.floor((s % 86400) / 3600));
    els.m.textContent = pad(Math.floor((s % 3600) / 60));
    els.s.textContent = pad(s % 60);
  }
  timer = setInterval(tick, 1000);
  tick();
})();
