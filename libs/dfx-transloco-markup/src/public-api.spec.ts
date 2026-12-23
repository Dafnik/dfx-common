import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import {
  ContextualLinkSubstitutionTranspilerOptions,
  ContextualLinkTranspilerFactory,
  ResolveLinkSpecification,
  TRANSLATION_MARKUP_TRANSPILER,
  TranslationMarkupTranspiler,
  UnboundProvider,
  provideTranslationMarkupTranspiler,
} from './public-api';

describe('public API', () => {
  it('exports the types needed to configure transpilers', () => {
    const link: ResolveLinkSpecification = { static: 'https://example.com/' };
    const options: ContextualLinkSubstitutionTranspilerOptions = { label: { static: 'Example' }, link };
    const provider: UnboundProvider<TranslationMarkupTranspiler> = {
      useFactory: (factory: ContextualLinkTranspilerFactory) => factory.createSubstitutionTranspiler('[example]', options),
      deps: [ContextualLinkTranspilerFactory],
    };

    TestBed.configureTestingModule({ providers: [provideTranslationMarkupTranspiler(provider)] });

    expect(TestBed.inject(TRANSLATION_MARKUP_TRANSPILER)).toHaveLength(1);
  });
});
