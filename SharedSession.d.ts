export type SharedSessionEventName =
  | "init_request"
  | "init_response"
  | "setItem"
  | "removeItem"
  | "clear";
export interface SharedSessionMessage {
  name: SharedSessionEventName;
  key: string | null;
  newValue: string | Record<string, string> | null;
  oldValue: string | null;
}
export type SharedSessionListener = (event: MessageEvent) => void;
export interface SharedSessionInstance extends Storage {
  readonly ready: Promise;
  close(): void;
  destroy(): void;
  [key: string]: any;
}
declare function SharedSession(
  namespace?: string,
  listener?: SharedSessionListener,
): SharedSessionInstance;
declare function SharedSession(
  listener?: SharedSessionListener,
): SharedSessionInstance;
declare namespace SharedSession {
  function create(
    namespace?: string,
    listener?: SharedSessionListener,
  ): SharedSessionInstance;
  function create(listener?: SharedSessionListener): SharedSessionInstance;
  function addBroadcastListener(
    namespace: string,
    listener: SharedSessionListener,
  ): boolean;
  function addBroadcastListener(listener: SharedSessionListener): boolean;
  function removeBroadcastListener(
    namespace: string,
    listener: SharedSessionListener,
  ): boolean;
  function removeBroadcastListener(listener: SharedSessionListener): boolean;
}
export default SharedSession;
