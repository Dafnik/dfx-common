import { HttpHeaders } from '@angular/common/http';

import { ParamsOption } from './params-option';
import { QuerySerializer } from './query-serializer';
import { QuerySerializerOptions } from './query-serializer-options';
import { RequestBodyOption } from './request-body-option';
import { TransportOptions } from './transport-options';

export type RequestOptions<T> = ParamsOption<T> &
  RequestBodyOption<T> &
  TransportOptions & {
    baseUrl?: string;
    /** Takes precedence over `params.header` */
    headers?: HttpHeaders | Record<string, string | string[]>;
    querySerializer?: QuerySerializer<unknown> | QuerySerializerOptions;
  };
