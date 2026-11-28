export type SharedStorageEventName =
  | "init_request"
  | "init_response"
  | "setItem"
  | "removeItem"
  | "clear";
export interface SharedStorageMessage {
  name: SharedStorageEventName;
  key: string | null;
  newValue: string | Record<string, string> | null;
  oldValue: string | null;
}
export type SharedStorageListener = (event: MessageEvent) => void;
export interface SharedStorageInstance extends Storage {
  readonly ready: Promise;
  close(): void;
  destroy(): void;
  [key: string]: any;
}
declare function SharedStorage(
  namespace?: string,
  listener?: SharedStorageListener,
): SharedStorageInstance;
declare function SharedStorage(
  listener?: SharedStorageListener,
): SharedStorageInstance;
declare namespace SharedStorage {
  function create(
    namespace?: string,
    listener?: SharedStorageListener,
  ): SharedStorageInstance;
  function create(listener?: SharedStorageListener): SharedStorageInstance;
  function addBroadcastListener(
    namespace: string,
    listener: SharedStorageListener,
  ): boolean;
  function addBroadcastListener(listener: SharedStorageListener): boolean;
  function removeBroadcastListener(
    namespace: string,
    listener: SharedStorageListener,
  ): boolean;
  function removeBroadcastListener(listener: SharedStorageListener): boolean;
}
export default SharedStorage;
