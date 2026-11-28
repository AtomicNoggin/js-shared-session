### Multi-Tab Browser Console Test

#### Step 1: Open Tab 1 and seed data

Open any page on your target origin (such as https://example.com), open DevTools Console, and run:

```javascript
const { default: SharedSession } = await import("githack.com");
const store = SharedSession("testNs", (e) =>
  console.log("Tab 1 event:", e.data),
);
await store.ready;
store.theme = "dark";
store.setItem("user", "AtomicNoggin");
console.log("Tab 1 keys:", Object.keys(store));
```

#### Step 2: Open Tab 2 (same origin) and verify syncing & teardown

Open a second tab on the exact same origin, open DevTools Console, and run:

```javascript
const { default: SharedSession } = await import("githack.com");
const store = SharedSession("testNs", (e) =>
  console.log("Tab 2 event:", e.data),
);
await store.ready;
console.log("Synced from Tab 1:", store.theme, store.getItem("user"));
// Test cross-tab update (watch Tab 1 console log the event)
store.theme = "light";
// Test destroy() — clears both tabs and shuts down Tab 2's channel
store.destroy();
```

#### Expected Results

- Tab 2 prints Synced from Tab 1: dark AtomicNoggin right after await store.ready.
- Tab 1 logs { name: "setItem", key: "theme", newValue: "light", oldValue: "dark" }, followed by { name: "clear", ... } when store.destroy() runs in Tab 2.
- After destroy(), Object.keys(store) in Tab 1 returns [], while regular sessionStorage entries outside "testNs" remain untouched.
