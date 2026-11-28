# SharedSession.js

A lightweight, zero-dependency Proxy wrapper around sessionStorage that automatically synchronizes namespaced entries across same-origin browser tabs, windows, and iframes using the BroadcastChannel API.

## Features

- Drop-in Storage API: Supports standard methods (getItem, setItem, removeItem, clear, key, length) as well as direct property access (store.foo = "bar", delete store.foo, Object.keys(store)).
- Namespace Isolation: Prefixes keys internally so multiple instances or regular sessionStorage entries never collide.
- Async Hydration (store.ready): Automatically requests existing state from already-open tabs upon creation and resolves when synced.
- Lifecycle Control: Includes .close() to disconnect a tab's channel and .destroy() to wipe shared state across all open tabs.
- TypeScript Ready: Includes full .d.ts type definitions.

## Quick Start

```javascript
import SharedSession from "./SharedSession.js";
// Create or retrieve a namespaced instance (defaults to "shared")
const store = SharedSession("myApp", (event) => {
  console.log("Synced from another tab:", event.data);
});
// Wait for initial state sync from any existing open tabs
await store.ready;
// Standard Storage methods or direct property assignment both sync across tabs
store.setItem("theme", "dark");
store.username = "AtomicNoggin";
console.log(store.getItem("theme")); // "dark"
console.log(Object.keys(store)); // ["theme", "username"]
```

## API Reference

### SharedSession(namespace?, listener?)

Creates (or returns an existing) Proxy-wrapped sessionStorage instance for namespace.

- namespace (string, optional): Defaults to "shared". Must match across tabs to sync.
- listener (function, optional): Callback receiving MessageEvent objects (init_response, setItem, removeItem, clear) from other tabs.

### Instance Properties & Methods

- store.ready: Promise<void> that resolves once existing tab state has hydrated (or after a 100ms timeout if no other tabs are open).
- store.close(): Clears listeners, closes the underlying BroadcastChannel, and removes the namespace from the internal registry without deleting stored data.
- store.destroy(): Deletes all keys in the namespace, broadcasts a "clear" event to other open tabs, and calls store.close().

### Static Listener Helpers

- SharedSession.addBroadcastListener(namespace?, listener): Attaches an additional listener to an active namespace. Returns true if the namespace exists.
- SharedSession.removeBroadcastListener(namespace?, listener): Detaches a previously registered listener.

## Security Notes

- Data stays strictly in sessionStorage and in-memory BroadcastChannel messages (never written to localStorage or cookies).
- Restricted by browser same-origin policy, though any script running on the same origin can read or broadcast to the channel—avoid storing high-privilege secrets if untrusted third-party scripts run on your page.
