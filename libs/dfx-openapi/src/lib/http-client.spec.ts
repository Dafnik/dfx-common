/* eslint-disable @typescript-eslint/no-unused-vars */
// noinspection JSUnusedLocalSymbols
import { HttpClient, HttpContext, HttpContextToken, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Observable } from 'rxjs';

import { OpenAPIHttpClient, createOpenAPIHttpClient } from './http-client';
import { AgreementCloseReason, paths } from './test-api-path.spec';

describe('OpenAPIHttpClient type tests', () => {
  let api: OpenAPIHttpClient<paths>;
  let httpTesting: HttpTestingController;
  beforeEach(() => {
    void TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    api = createOpenAPIHttpClient<paths>(TestBed.inject(HttpClient), {
      baseUrl: 'http://localhost',
    });
    httpTesting = TestBed.inject(HttpTestingController);
  });

  it('check get type with query params', () => {
    api
      .request('get', '/v1/team', {
        params: {
          query: {
            page: 1,
            size: 1,
            sort: ['name', 'desc'],
          },
        },
      })
      .subscribe((response) => {
        const numberOfItems = response.numberOfItems;
        const numberOfPages = response.numberOfPages;
      });
    api
      .get('/v1/team', {
        params: {
          query: {
            page: 1,
            size: 1,
            sort: ['name', 'desc'],
          },
        },
      })
      .subscribe((response) => {
        const numberOfItems = response.numberOfItems;
        const numberOfPages = response.numberOfPages;
      });

    expect(true).toBeTruthy();
  });

  it('check get single type with path param', () => {
    api
      .get('/v1/team/{id}', {
        params: {
          path: {
            id: 'test',
          },
        },
      })
      .subscribe((response) => {
        const id = response.id;
        const name = response.name;
      });

    expect(true).toBeTruthy();
  });

  it('check post', () => {
    api
      .post('/v1/team', {
        body: {
          name: 'test',
        },
      })
      .subscribe((response) => {
        const id = response.id;
        const name = response.name;
      });

    const request = httpTesting.expectOne('http://localhost/v1/team');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'test' });
    request.flush({ id: 'team-id', name: 'test' });
  });

  it('does not widen object bodies to strings', () => {
    api.post('/v1/team', {
      // @ts-expect-error Object-only request bodies must remain structured.
      body: JSON.stringify({ name: 'test' }),
    });

    expect(true).toBeTruthy();
  });

  it('check put', () => {
    api
      .put('/v1/team', {
        body: {
          id: '1234',
          name: 'test',
        },
      })
      .subscribe((response) => {
        const id = response.id;
        const name = response.name;
      });

    const request = httpTesting.expectOne('http://localhost/v1/team');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ id: '1234', name: 'test' });
    request.flush({ id: '1234', name: 'test' });
  });

  it('check delete', () => {
    api
      .delete('/v1/team/{id}', {
        params: {
          path: {
            id: 'test',
          },
        },
      })
      .subscribe();

    const request = httpTesting.expectOne('http://localhost/v1/team/test');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toBeNull();
    request.flush(null);
  });

  it('check optional multipart/form-data post body', () => {
    const formData = new FormData();
    formData.append('file', new Blob(), 'document.pdf');

    api.post('/v1/session/{sessionId}/document', {
      params: {
        path: {
          sessionId: 'test',
        },
      },
      body: formData,
    });

    expect(true).toBeTruthy();
  });

  it('serializes a JSON enum body and sets its content type', () => {
    api
      .post('/v1/task/{taskId}/agreement/{agreementId}/close', {
        headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
        params: {
          path: {
            taskId: 'task-id',
            agreementId: 'agreement-id',
          },
        },
        body: JSON.stringify(AgreementCloseReason.UserRequest),
      })
      .subscribe();

    const request = httpTesting.expectOne('http://localhost/v1/task/task-id/agreement/agreement-id/close');
    expect(request.request.body).toBe(JSON.stringify(AgreementCloseReason.UserRequest));
    expect(request.request.headers.get('Content-Type')).toBe('application/json');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('serializes a JSON string-literal union body and sets its content type', () => {
    api
      .post('/v1/task/{taskId}/agreement/{agreementId}/close-with-string-reason', {
        headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
        params: {
          path: {
            taskId: 'task-id',
            agreementId: 'agreement-id',
          },
        },
        body: JSON.stringify('USER_REQUEST'),
      })
      .subscribe();

    const request = httpTesting.expectOne('http://localhost/v1/task/task-id/agreement/agreement-id/close-with-string-reason');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBe(JSON.stringify('USER_REQUEST'));
    expect(request.request.headers.get('Content-Type')).toBe('application/json');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('preserves a text/plain string body and its content type', () => {
    api
      .post('/v1/message', {
        headers: new HttpHeaders({ 'Content-Type': 'text/plain' }),
        body: 'plain text message',
      })
      .subscribe();

    const request = httpTesting.expectOne('http://localhost/v1/message');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBe('plain text message');
    expect(request.request.headers.get('Content-Type')).toBe('text/plain');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('forwards the http context', () => {
    const token = new HttpContextToken(() => false);

    api
      .get('/v1/team/{id}', {
        params: { path: { id: 'test' } },
        context: new HttpContext().set(token, true),
      })
      .subscribe();

    const request = httpTesting.expectOne('http://localhost/v1/team/test');
    expect(request.request.context.get(token)).toBe(true);
    request.flush(null);
  });

  it('forwards transport options', () => {
    api.get('/v1/team', { cache: 'no-store', timeout: 5000, withCredentials: true }).subscribe();

    const { request } = httpTesting.expectOne('http://localhost/v1/team');
    expect(request.cache).toBe('no-store');
    expect(request.timeout).toBe(5000);
    expect(request.withCredentials).toBe(true);
  });

  it('defaults to json responses typed by the schema', () => {
    const response: Observable<{ id: string; name: string }> = api.get('/v1/team/{id}', { params: { path: { id: 'test' } } });
    const explicit: Observable<{ id: string; name: string }> = api.get('/v1/team/{id}', {
      params: { path: { id: 'test' } },
      responseType: 'json',
    });
    response.subscribe();

    expect(httpTesting.expectOne('http://localhost/v1/team/test').request.responseType).toBe('json');
  });

  it('downloads files as blob', () => {
    const file = new Blob(['content'], { type: 'application/pdf' });
    let received: Blob | undefined;

    const response: Observable<Blob> = api.get('/v1/file/{id}', { params: { path: { id: 'test' } }, responseType: 'blob' });
    response.subscribe((blob) => (received = blob));

    const request = httpTesting.expectOne('http://localhost/v1/file/test');
    expect(request.request.responseType).toBe('blob');
    request.flush(file);
    expect(received).toBe(file);
  });

  it('supports blob responses with request()', () => {
    const response: Observable<Blob> = api.request('get', '/v1/file/{id}', { params: { path: { id: 'test' } }, responseType: 'blob' });
    response.subscribe();

    expect(httpTesting.expectOne('http://localhost/v1/file/test').request.responseType).toBe('blob');
  });

  it('supports text and arraybuffer responses', () => {
    const text: Observable<string> = api.get('/v1/team', { responseType: 'text' });
    const buffer: Observable<ArrayBuffer> = api.get('/v1/file/{id}', { params: { path: { id: 'test' } }, responseType: 'arraybuffer' });
    text.subscribe();
    buffer.subscribe();

    expect(httpTesting.expectOne('http://localhost/v1/team').request.responseType).toBe('text');
    expect(httpTesting.expectOne('http://localhost/v1/file/test').request.responseType).toBe('arraybuffer');
  });

  it('sends header params', () => {
    api
      .get('/v1/file/{id}', {
        params: {
          header: { Accept: 'application/pdf', 'Accept-Language': undefined, 'X-Tags': ['a', 'b'] },
          path: { id: 'test' },
        },
        responseType: 'blob',
      })
      .subscribe();

    const { headers } = httpTesting.expectOne('http://localhost/v1/file/test').request;
    expect(headers.get('Accept')).toBe('application/pdf');
    expect(headers.has('Accept-Language')).toBe(false);
    expect(headers.get('X-Tags')).toBe('a,b');
  });

  it('accepts plain header objects which win over header params', () => {
    api
      .get('/v1/file/{id}', {
        headers: { accept: '', 'X-Multi': ['1', '2'] },
        params: { header: { Accept: 'application/pdf', 'Accept-Language': 'de' }, path: { id: 'test' } },
      })
      .subscribe();

    const { headers } = httpTesting.expectOne('http://localhost/v1/file/test').request;
    expect(headers.getAll('Accept')).toEqual(['']);
    expect(headers.get('Accept-Language')).toBe('de');
    expect(headers.getAll('X-Multi')).toEqual(['1', '2']);
  });

  it('sends delete bodies', () => {
    api.delete('/v1/file', { body: { ids: ['1', '2'] } }).subscribe();

    const request = httpTesting.expectOne('http://localhost/v1/file');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toEqual({ ids: ['1', '2'] });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('rejects unknown options and invalid header params', () => {
    // @ts-expect-error Unknown options would silently be dropped.
    api.get('/v1/team', { unknown: true });
    // @ts-expect-error Unknown options are also rejected next to required ones.
    api.get('/v1/team/{id}', { params: { path: { id: 'test' } }, observe: 'response' });
    // @ts-expect-error Header params must match the schema.
    api.get('/v1/file/{id}', { params: { header: { Accept: 'text/plain' }, path: { id: 'test' } } });
    // @ts-expect-error A blob is not the JSON response described by the schema.
    const response: Observable<{ id: string }> = api.get('/v1/team/{id}', { params: { path: { id: 'test' } }, responseType: 'blob' });

    expect(true).toBeTruthy();
  });
});
