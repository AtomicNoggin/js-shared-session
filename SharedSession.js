const REGISTRY = Symbol.for("sharedStorage");
const BUILTINS = [
  "ready",
  "close",
  "destroy",
  "length",
  "key",
  "getItem",
  "setItem",
  "removeItem",
  "clear",
];
/**
 * Creates a namespaced subset of session storage that shares inserted
 * values across windows, tabs, and/or iframes from the origin.
 *
 * On creation, it attempts to copy any namespaced values from previously open tabs.
 * and will sync all open tabs on setItem, removeItem, or clear() actions
 * Treats sharedStorage[key] = value as a setItem and delete sharedStorage[key] as removeItem
 *
 * Does not interfere with regular sessionStorage usage, but appends a semi-unguessable
 * prefix to the names of any values inserted into the main sharedStorge instance.
 *
 * @param {string}  namespace. Optional. Must be the same across all tabs to sync. Defaults to "shared"
 * @param {function} listener Optional. broacast message listener.
 *        it will be fired if any init_response, setItem or removeItem message is recieved.
 * @returns a Proxy wrapped version of Session Storage
 */
export default function SharedSession(namespace, listener) {
  return SharedSession.create(namespace, listener);
}
const getRegistry = () => {
  SharedSession[REGISTRY] = SharedSession[REGISTRY] || {};
  return SharedSession[REGISTRY];
};
const validateInputs = (namespace = "shared", listener) => {
  if (typeof namespace === "function" && listener === undefined) {
    return ["shared", namespace];
  }
  if (typeof namespace !== "string") {
    throw new TypeError("argument 'namespace' must be a string");
  }
  if (listener !== undefined && typeof listener !== "function") {
    throw new TypeError("argument 'listener' must be a function");
  }
  return [namespace, listener];
};
SharedSession.addBroadcastListener = function (namespace, listener) {
  [namespace, listener] = validateInputs(namespace, listener);
  if (typeof listener !== "function") {
    throw new TypeError("argument 'listener' must be a function");
  }
  const registry = getRegistry();
  if (registry[namespace]) {
    registry[namespace].listeners.add(listener);
    return true;
  }
  return false;
};
SharedSession.removeBroadcastListener = function (namespace, listener) {
  [namespace, listener] = validateInputs(namespace, listener);
  const registry = getRegistry();
  if (registry[namespace]) {
    return registry[namespace].listeners.delete(listener);
  }
  return false;
};
SharedSession.create = function (namespace = "shared", listener) {
  [namespace, listener] = validateInputs(namespace, listener);
  const registry = getRegistry();
  if (registry[namespace]) {
    if (listener) registry[namespace].listeners.add(listener);
    return registry[namespace].proxy;
  }
  const listeners = new Set(listener ? [listener] : []);
  const prefix = `{([${namespace}])}`;
  const channel = new BroadcastChannel(`${namespace}_sharedStorage`);
  let initialized = false;
  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  const markInitialized = () => {
    if (!initialized) {
      initialized = true;
      clearTimeout(initTimer);
      resolveReady();
    }
  };
  const initTimer = setTimeout(markInitialized, 100);
  const close = () => {
    clearTimeout(initTimer);
    listeners.clear();
    channel.close();
    delete registry[namespace];
  };
  const destroy = () => {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(prefix))
      .forEach((k) => sessionStorage.removeItem(k));
    channel.postMessage({
      name: "clear",
      key: null,
      newValue: null,
      oldValue: null,
    });
    close();
  };
  channel.addEventListener("message", (event) => {
    if (!event.data || typeof event.data !== "object") return;
    const { name, key, newValue } = event.data;
    switch (name) {
      case "init_request": {
        markInitialized();
        const retValue = {};
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith(prefix)) {
            retValue[k.slice(prefix.length)] = sessionStorage.getItem(k);
          }
        });
        channel.postMessage({
          name: "init_response",
          key: null,
          newValue: retValue,
          oldValue: null,
        });
        break;
      }
      case "init_response": {
        if (!initialized && newValue && typeof newValue === "object") {
          Object.keys(newValue).forEach((k) => {
            sessionStorage.setItem(prefix + k, newValue[k]);
          });
          markInitialized();
          listeners.forEach((fn) => fn(event));
        }
        break;
      }
      case "setItem":
        sessionStorage.setItem(prefix + key, newValue);
        listeners.forEach((fn) => fn(event));
        break;
      case "removeItem":
        sessionStorage.removeItem(prefix + key);
        listeners.forEach((fn) => fn(event));
        break;
      case "clear":
        Object.keys(sessionStorage)
          .filter((k) => k.startsWith(prefix))
          .forEach((k) => sessionStorage.removeItem(k));
        listeners.forEach((fn) => fn(event));
        break;
    }
  });
  const handler = {
    ownKeys(target) {
      return Reflect.ownKeys(target)
        .filter((k) => typeof k === "string" && k.startsWith(prefix))
        .map((k) => k.slice(prefix.length));
    },
    getOwnPropertyDescriptor(target, prop) {
      if (typeof prop === "symbol") {
        return Reflect.getOwnPropertyDescriptor(target, prop);
      }
      return Reflect.getOwnPropertyDescriptor(target, prefix + prop);
    },
    has(target, key) {
      if (typeof key === "symbol") return Reflect.has(target, key);
      return Reflect.has(target, prefix + key);
    },
    get(target, prop, receiver) {
      if (typeof prop === "symbol") {
        return Reflect.get(target, prop, receiver);
      }
      switch (prop) {
        case "ready":
          return ready;
        case "close":
          return close;
        case "destroy":
          return destroy;
        case "length":
          return Reflect.ownKeys(target).filter(
            (k) => typeof k === "string" && k.startsWith(prefix),
          ).length;
        case "key":
          return (index) => {
            const value = Reflect.ownKeys(target).filter(
              (k) => typeof k === "string" && k.startsWith(prefix),
            )[index];
            return value ? value.slice(prefix.length) : null;
          };
        case "getItem":
          return (key) => target.getItem(prefix + key);
        case "setItem":
          return (key, value) => {
            const strValue = String(value);
            channel.postMessage({
              name: "setItem",
              key,
              newValue: strValue,
              oldValue: target.getItem(prefix + key),
            });
            return target.setItem(prefix + key, strValue);
          };
        case "removeItem":
          return (key) => {
            channel.postMessage({
              name: "removeItem",
              key,
              newValue: null,
              oldValue: target.getItem(prefix + key),
            });
            return target.removeItem(prefix + key);
          };
        case "clear":
          return () => {
            Object.keys(target)
              .filter((k) => k.startsWith(prefix))
              .forEach((k) => target.removeItem(k));
            channel.postMessage({
              name: "clear",
              key: null,
              newValue: null,
              oldValue: null,
            });
          };
        default:
          return Reflect.get(target, prefix + prop, receiver);
      }
    },
    set(target, prop, value, receiver) {
      if (typeof prop === "symbol") {
        return Reflect.set(target, prop, value, receiver);
      }
      if (BUILTINS.includes(prop)) {
        return false;
      }
      const strValue = String(value);
      channel.postMessage({
        name: "setItem",
        key: prop,
        newValue: strValue,
        oldValue: target.getItem(prefix + prop),
      });
      return Reflect.set(target, prefix + prop, strValue, receiver);
    },
    deleteProperty(target, prop) {
      if (typeof prop === "symbol") {
        return Reflect.deleteProperty(target, prop);
      }
      if (BUILTINS.includes(prop)) {
        return false;
      }
      channel.postMessage({
        name: "removeItem",
        key: prop,
        newValue: null,
        oldValue: target.getItem(prefix + prop),
      });
      return Reflect.deleteProperty(target, prefix + prop);
    },
  };
  channel.postMessage({ name: "init_request" });
  registry[namespace] = {
    proxy: new Proxy(sessionStorage, handler),
    listeners,
  };
  return registry[namespace].proxy;
};
