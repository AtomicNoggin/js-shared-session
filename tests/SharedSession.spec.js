import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("provides namespaced Storage methods and property access", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { default: SharedSession } = await import("/SharedSession.js");
    sessionStorage.setItem("unrelated", "preserved");
    const store = SharedSession("api");
    await store.ready;

    store.setItem("theme", "dark");
    store.username = "Ada";
    const beforeRemoval = {
      keys: Object.keys(store).sort(),
      length: store.length,
      firstKey: store.key(0),
      missingKey: store.key(2),
      theme: store.theme,
      username: store.getItem("username"),
      hasTheme: "theme" in store,
    };

    delete store.username;
    store.clear();

    return {
      beforeRemoval,
      finalKeys: Object.keys(store),
      unrelated: sessionStorage.getItem("unrelated"),
      namespacedKeys: Object.keys(sessionStorage).filter((key) =>
        key.startsWith("{([api])}"),
      ),
    };
  });

  expect(result.beforeRemoval).toEqual({
    keys: ["theme", "username"],
    length: 2,
    firstKey: "theme",
    missingKey: null,
    theme: "dark",
    username: "Ada",
    hasTheme: true,
  });
  expect(result.finalKeys).toEqual([]);
  expect(result.unrelated).toBe("preserved");
  expect(result.namespacedKeys).toEqual([]);
});

test("reuses namespace instances and manages broadcast listeners", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { default: SharedSession } = await import("/SharedSession.js");
    const firstListener = () => {};
    const secondListener = () => {};
    const store = SharedSession("listeners", firstListener);
    const sameStore = SharedSession("listeners");
    const added = SharedSession.addBroadcastListener(
      "listeners",
      secondListener,
    );
    const removed = SharedSession.removeBroadcastListener(
      "listeners",
      secondListener,
    );
    const absentAfterRemoval = SharedSession.removeBroadcastListener(
      "listeners",
      secondListener,
    );
    store.close();
    return {
      sameStore: store === sameStore,
      added,
      removed,
      absentAfterRemoval,
      absentAfterClose: SharedSession.addBroadcastListener(
        "listeners",
        firstListener,
      ),
    };
  });

  expect(result).toEqual({
    sameStore: true,
    added: true,
    removed: true,
    absentAfterRemoval: false,
    absentAfterClose: false,
  });
});

test("hydrates from an existing tab and synchronizes updates and destroy", async ({
  page,
}) => {
  await page.evaluate(async () => {
    const { default: SharedSession } = await import("/SharedSession.js");
    window.sharedMessages = [];
    const store = SharedSession("sync", (event) =>
      window.sharedMessages.push(event.data),
    );
    await store.ready;
    store.setItem("theme", "dark");
    store.username = "Ada";
  });

  const secondPage = await page.context().newPage();
  await secondPage.goto("http://127.0.0.1:4173/");
  const hydrated = await secondPage.evaluate(async () => {
    const { default: SharedSession } = await import("/SharedSession.js");
    const messages = [];
    const store = SharedSession("sync", (event) => messages.push(event.data));
    await store.ready;
    window.sharedStore = store;
    window.sharedMessages = messages;
    return {
      theme: store.getItem("theme"),
      username: store.username,
      keys: Object.keys(store).sort(),
      messages,
    };
  });

  expect(hydrated.theme).toBe("dark");
  expect(hydrated.username).toBe("Ada");
  expect(hydrated.keys).toEqual(["theme", "username"]);
  expect(hydrated.messages).toContainEqual(
    expect.objectContaining({ name: "init_response" }),
  );

  await secondPage.evaluate(() => {
    window.sharedStore.setItem("theme", "light");
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { default: SharedSession } = await import("/SharedSession.js");
        return SharedSession("sync").getItem("theme");
      }),
    )
    .toBe("light");
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.sharedMessages.some(
          (message) =>
            message.name === "setItem" &&
            message.key === "theme" &&
            message.newValue === "light",
        ),
      ),
    )
    .toBe(true);

  await secondPage.evaluate(() => window.sharedStore.destroy());
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { default: SharedSession } = await import("/SharedSession.js");
        return Object.keys(SharedSession("sync")).length;
      }),
    )
    .toBe(0);
  await secondPage.close();
});
