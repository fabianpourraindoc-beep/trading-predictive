/* QTE V150 · service worker de avisos: muestra las alertas que llegan por Web Push aunque la página esté cerrada. */
self.addEventListener("push", function (ev) {
  var d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch (e) { d = {texto: ev.data ? ev.data.text() : ""}; }
  ev.waitUntil(self.registration.showNotification(d.titulo || "QTE · aviso", {
    body: d.texto || "", tag: d.tag || "qte150", renotify: true, data: {url: d.url || "/"}
  }));
});
self.addEventListener("notificationclick", function (ev) {
  ev.notification.close();
  var url = (ev.notification.data && ev.notification.data.url) || "/";
  ev.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(function (ws) {
    for (var i = 0; i < ws.length; i++) { if (ws[i].url.indexOf(url.split("#")[0]) >= 0 && "focus" in ws[i]) { ws[i].navigate(url); return ws[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (ev) { ev.waitUntil(self.clients.claim()); });
