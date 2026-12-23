import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { createTranslationMarkupRenderer } from '../create-translation-markup-renderer';
import { defaultTranslocoMarkupTranspilers } from '../default-transloco-markup-transpilers';
import { HashMap } from '../utils/type.utils';
import { ContextualLinkTranspilerFactory } from './contextual-link-transpiler-factory';
import { StringLiteralTranspiler } from './string-literal-transpiler';

describe('ContextualLinkTranspilerFactory', () => {
  describe('createSubstitutionTranspiler function', () => {
    function render(params: HashMap): HTMLElement {
      TestBed.configureTestingModule({ providers: [defaultTranslocoMarkupTranspilers()] });

      const transpilers = [
        TestBed.inject(ContextualLinkTranspilerFactory).createSubstitutionTranspiler('product'),
        TestBed.inject(StringLiteralTranspiler),
      ];
      const target = document.createElement('div');

      createTranslationMarkupRenderer('Added [product] to the basket.', transpilers, {})(target, params);

      return target;
    }

    it('resolves the label and link from the translation parameter', () => {
      const target = render({ product: { label: 'Banana', link: 'https://example.com/banana' } });

      expect(target.textContent).toBe('Added Banana to the basket.');
      expect(target.querySelector('a')!.href).toBe('https://example.com/banana');
    });

    it('renders the remaining translation when the translation parameter is missing', () => {
      for (const params of [{}, { product: undefined }, { product: null }, { product: {} }]) {
        TestBed.resetTestingModule();
        const target = render(params);

        expect(target.textContent).toBe('Added  to the basket.');
        expect(target.querySelector('a')!.hasAttribute('href')).toBe(false);
      }
    });
  });
});
