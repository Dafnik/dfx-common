import { HttpClient } from '@angular/common/http';

/** Angular request options which are not described by an OpenAPI schema and are forwarded to Angular unchanged. */
export type TransportOptions = Pick<
  NonNullable<Parameters<HttpClient['request']>[2]>,
  | 'cache'
  | 'context'
  | 'credentials'
  | 'integrity'
  | 'keepalive'
  | 'mode'
  | 'priority'
  | 'redirect'
  | 'referrer'
  | 'referrerPolicy'
  | 'timeout'
  | 'transferCache'
  | 'withCredentials'
>;
