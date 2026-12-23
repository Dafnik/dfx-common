/* eslint-disable @typescript-eslint/no-unused-vars */
// noinspection JSUnusedLocalSymbols
import { HttpContext, HttpContextToken, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Injector, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OpenAPIResource, createOpenAPIResource } from './resource-client';
import { paths } from './test-api-path.spec';

describe('OpenAPIResource type tests', () => {
  let api: OpenAPIResource<paths>;
  beforeEach(() => {
    void TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    api = createOpenAPIResource<paths>(
      {
        baseUrl: 'http://localhost',
      },
      TestBed.inject(Injector),
    );
  });

  it('check get type with query params', () => {
    let response = api.request(
      'get',
      () => '/v1/team',
      () => ({
        params: {
          query: {
            page: 1,
            size: 1,
            sort: ['name', 'desc'],
          },
        },
      }),
    );
    response.hasValue();
    response.error();
    response.isLoading();
    let numberOfItems = response.value()?.numberOfItems;
    let numberOfPages = response.value()?.numberOfPages;

    const page = signal(1);

    response = api.get(
      computed(() => '/v1/team'),
      computed(() => ({
        params: {
          query: {
            page: page(),
            size: 1,
            sort: ['name', 'desc'],
          },
        },
      })),
    );

    response.hasValue();
    response.error();
    response.isLoading();
    numberOfItems = response.value()?.numberOfItems;
    numberOfPages = response.value()?.numberOfPages;

    expect(true).toBeTruthy();
  });

  it('forwards context, transport options and header params', () => {
    const token = new HttpContextToken(() => false);
    const language = signal('de');

    api.get(
      () => '/v1/file/{id}',
      () => ({
        cache: 'no-store' as const,
        context: new HttpContext().set(token, true),
        headers: { 'X-Custom': 'custom' },
        params: { header: { 'Accept-Language': language() }, path: { id: 'test' } },
      }),
    );
    TestBed.tick();

    const httpTesting = TestBed.inject(HttpTestingController);
    const { request } = httpTesting.expectOne('http://localhost/v1/file/test');
    expect(request.cache).toBe('no-store');
    expect(request.context.get(token)).toBe(true);
    expect(request.headers.get('X-Custom')).toBe('custom');
    expect(request.headers.get('Accept-Language')).toBe('de');

    language.set('fr');
    TestBed.tick();
    const refetched = httpTesting.match('http://localhost/v1/file/test').at(-1);
    expect(refetched?.request.headers.get('Accept-Language')).toBe('fr');
  });
});
