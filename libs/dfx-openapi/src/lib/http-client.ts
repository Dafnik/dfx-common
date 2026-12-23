/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpClient } from '@angular/common/http';

import { Observable } from 'rxjs';

import { FilterKeys, HttpMethod, MediaType, PathsWithMethod, RequiredKeysOf } from 'openapi-typescript-helpers';

import { createFinalURL } from './shared/create-final-url';
import { createHeaders } from './shared/create-headers';
import { createQuerySerializer } from './shared/create-query-serializer';
import { HttpClientResponse } from './shared/http-client-response';
import { QuerySerializer } from './shared/query-serializer';
import { QuerySerializerOptions } from './shared/query-serializer-options';
import { removeTrailingSlash } from './shared/remove-trailing-slash';
import { RequestOptions } from './shared/request-options';

/** Options of a single request, `responseType` works like on Angular's HttpClient and defaults to `json` */
type ClientRequestOptions<T> = RequestOptions<T> & {
  responseType?: 'arraybuffer' | 'blob' | 'json' | 'text';
};

/** This type helper makes the 2nd function param required if params/requestBody are required; otherwise, optional */
type MaybeOptionalInit<Params, Location extends keyof Params> =
  RequiredKeysOf<ClientRequestOptions<FilterKeys<Params, Location>>> extends never
    ? ClientRequestOptions<FilterKeys<Params, Location>> | undefined
    : ClientRequestOptions<FilterKeys<Params, Location>>;

// The final init param to accept.
// - Determines if the param is optional or not.
// - Rejects unknown options, they would never reach the request.
// Note: the rejection MUST happen after all the inference happens (otherwise TS can’t infer if init is required or not).
type InitParam<Init> = RequiredKeysOf<Init> extends never ? [StrictInit<Init>?] : [StrictInit<Init>];

type StrictInit<Init> = Init & Record<Exclude<keyof Init, 'body' | 'params' | keyof ClientRequestOptions<unknown>>, never>;

/** The response is only parsed as described by the schema for `json`, otherwise Angular returns the raw representation */
type ClientResponse<Operation extends Record<string | number, any>, Media extends MediaType, Init> = Init extends {
  responseType: infer ResponseType;
}
  ? RawResponse<ResponseType, HttpClientResponse<Operation, Media>>
  : HttpClientResponse<Operation, Media>;

type RawResponse<ResponseType, Json> = ResponseType extends 'blob'
  ? Blob
  : ResponseType extends 'text'
    ? string
    : ResponseType extends 'arraybuffer'
      ? ArrayBuffer
      : Json;

type ClientMethod<Paths extends Record<string, Record<HttpMethod, any>>, Method extends HttpMethod, Media extends MediaType> = <
  Path extends PathsWithMethod<Paths, Method>,
  Init extends MaybeOptionalInit<Paths[Path], Method>,
>(
  url: Path,
  ...init: InitParam<Init>
) => Observable<ClientResponse<Paths[Path][Method], Media, Init>>;

export type ClientRequestMethod<Paths extends Record<string, Record<HttpMethod, any>>, Media extends MediaType> = <
  Method extends HttpMethod,
  Path extends PathsWithMethod<Paths, Method>,
  Init extends MaybeOptionalInit<Paths[Path], Method>,
>(
  method: Method,
  url: Path,
  ...init: InitParam<Init>
) => Observable<ClientResponse<Paths[Path][Method], Media, Init>>;

export interface OpenAPIHttpClientOptions {
  baseUrl: string;
  querySerializer?: QuerySerializer<unknown> | QuerySerializerOptions;
}

export function createOpenAPIHttpClient<Paths extends Record<string, any>>(httpClient: HttpClient, options: OpenAPIHttpClientOptions) {
  return new OpenAPIHttpClient<Paths>(httpClient, options);
}

export class OpenAPIHttpClient<Paths extends Record<string, any>, Media extends MediaType = MediaType> {
  private readonly baseUrl: string;
  private readonly querySerializer?: QuerySerializer<unknown> | QuerySerializerOptions;

  constructor(
    private http: HttpClient,
    { baseUrl, querySerializer }: OpenAPIHttpClientOptions,
  ) {
    this.baseUrl = removeTrailingSlash(baseUrl);
    this.querySerializer = querySerializer;
  }

  core<Path extends PathsWithMethod<Paths, Method>, Init extends MaybeOptionalInit<Paths[Path], Method>, Method extends HttpMethod>(
    method: Method,
    path: Path,
    options: InitParam<Init>,
  ): Observable<ClientResponse<Paths[Path][Method], Media, Init>> {
    if (method === 'trace') {
      throw 'Unknown method';
    }

    const {
      baseUrl: requestBaseUrl,
      headers,
      params = {},
      querySerializer: requestQuerySerializer,
      body,
      responseType = 'json',
      ...transportOptions
    } = (options[0] ?? {}) as ClientRequestOptions<any>;

    const baseUrl = requestBaseUrl ? removeTrailingSlash(requestBaseUrl) : this.baseUrl;

    let querySerializer = typeof this.querySerializer === 'function' ? this.querySerializer : createQuerySerializer(this.querySerializer);

    if (requestQuerySerializer) {
      querySerializer =
        typeof requestQuerySerializer === 'function'
          ? requestQuerySerializer
          : createQuerySerializer({
              ...(typeof this.querySerializer === 'object' ? this.querySerializer : {}),
              ...requestQuerySerializer,
            });
    }

    const finalUrl = createFinalURL(path as string, {
      params,
      querySerializer,
      baseUrl,
    });

    return this.http.request(method.toUpperCase(), finalUrl, {
      ...transportOptions,
      body,
      headers: createHeaders(params.header, headers),
      responseType,
    }) as Observable<ClientResponse<Paths[Path][Method], Media, Init>>;
  }

  request: ClientRequestMethod<Paths, Media> = (method, path, ...options) => {
    return this.core(method, path, options);
  };

  get: ClientMethod<Paths, 'get', Media> = (path, ...options) => {
    return this.core('get', path, options);
  };

  put: ClientMethod<Paths, 'put', Media> = (path, ...options) => {
    return this.core('put', path, options);
  };

  post: ClientMethod<Paths, 'post', Media> = (path, ...options) => {
    return this.core('post', path, options);
  };

  delete: ClientMethod<Paths, 'delete', Media> = (path, ...options) => {
    return this.core('delete', path, options);
  };

  options: ClientMethod<Paths, 'options', Media> = (path, ...options) => {
    return this.core('options', path, options);
  };

  head: ClientMethod<Paths, 'head', Media> = (path, ...options) => {
    return this.core('head', path, options);
  };

  patch: ClientMethod<Paths, 'patch', Media> = (path, ...options) => {
    return this.core('patch', path, options);
  };
}
