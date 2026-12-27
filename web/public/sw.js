// Web Push: хүргэлтийн алхам бүр. Нэг захиалгын мэдэгдэл өмнөхөө сольж шинэчлэгдэнэ (tag).
self.addEventListener("push", (event) => {
  let data = { title: "Од хүргэлт", body: "", url: "/" };
  try { data = { ...data, ...event.data.json() }; } catch (e) {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: data.tag || "order",
      renotify: true,
      silent: data.alert === false,
      ...(data.alert === false ? {} : { vibrate: [200, 100, 200] }),
      data: { url: data.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if (c.url === url && "focus" in c) return c.focus();
      return clients.openWindow(url);
    })
  );
});
