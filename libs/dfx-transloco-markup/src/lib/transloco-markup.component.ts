import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, inject, input } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';

import { EMPTY, Observable, combineLatest, concat, distinctUntilChanged, first, map, of, scan, shareReplay, skip, switchMap } from 'rxjs';

import {
  InlineLoader,
  TRANSLOCO_LANG,
  TRANSLOCO_MISSING_HANDLER,
  TRANSLOCO_SCOPE,
  Translation,
  TranslocoMissingHandler,
  TranslocoScope,
  TranslocoService,
} from '@jsverse/transloco';

import { createTranslationMarkupRenderer } from './create-translation-markup-renderer';
import { STRING_INTERPOLATION_TRANSPILER } from './string-interpolation-transpiler.token';
import { TranslationMarkupTranspiler } from './translation-markup-transpiler.model';
import { TRANSLATION_MARKUP_TRANSPILER } from './translation-markup-transpiler.token';
import { StringLiteralTranspiler } from './transpilers/string-literal-transpiler';
import { ScalarOrArray, asArray, asFlatArray } from './utils/array';
import { selectFirstWhere } from './utils/iterable';
import { getPipeValue } from './utils/pipe.utils';
import { notUndefined } from './utils/predicates';
import { HashMap } from './utils/type.utils';

/** Inputs that determine how a translation is parsed. */
interface TranslationSource {
  key: string | undefined;
  content: string | undefined;
  transpilers: TranslationMarkupTranspiler[];
}

/** Inputs needed to render a translation. */
interface RenderInputs {
  source: TranslationSource;
  params: HashMap | undefined;
}

/** Translation dictionary of a language. Wrapped in an object, so each (re)load can be recognized as a change. */
interface LoadedTranslation {
  dictionary: Translation;
}

/** Function that renders a parsed translation to the target element. */
type TranslationRenderFunction = ReturnType<typeof createTranslationMarkupRenderer>;

/** Rendering function together with everything it was created from. */
interface RenderState extends RenderInputs {
  translation: LoadedTranslation;
  render: TranslationRenderFunction;
}

/**
 * Component that supports rendering of translations including HTML markup.
 */
@Component({
  selector: 'transloco',
  template: '',
  styles: [':host { display: inline; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  standalone: true,
})
export class TranslocoMarkupComponent {
  /** Reference to the element which serves as the host for the component instance. */
  private readonly hostElement = inject(ElementRef<HTMLElement>);
  /** `TranslocoService` instance that is to be used for loading translations and obtaining the Transloco configuration. */
  private readonly translocoService = inject(TranslocoService);
  /** Handler used for translation keys for which no translation value is defined in the active language. */
  private readonly missingHandler = inject<TranslocoMissingHandler>(TRANSLOCO_MISSING_HANDLER);
  /** Translation scope that is provided via the module/component injectors. */
  private readonly providedScope = inject<ScalarOrArray<TranslocoScope>>(TRANSLOCO_SCOPE, { optional: true });
  /** Language that is provided via the module/component injectors. */
  private readonly providedLanguage = inject(TRANSLOCO_LANG, { optional: true });
  /** Markup transpilers provided via the module/component injectors. */
  private readonly providedTranspilers = inject(TRANSLATION_MARKUP_TRANSPILER, { optional: true });
  /** Transpiler that is used for expanding string interpolation expressions. */
  private readonly stringInterpolationTranspiler = inject(STRING_INTERPOLATION_TRANSPILER);
  /** Transpiler used for rendering all unprocessed tokens in the translation values as literal text. */
  private readonly stringLiteralTranspiler = inject(StringLiteralTranspiler);

  /**
   * Key of the translation text that needs to be displayed. If no value is specified, then the value of the `content` property will be
   * used as the translation value. When that property is also unspecified, this component will render an empty element. */
  public readonly key = input<string | undefined>(undefined);

  /** Translated text to display. Note that this property will be ignored if a `translationKey` is specified. */
  public readonly content = input<string>();

  /** Optional object that contains the values to be used for parameterized translation texts. */
  public readonly params = input<HashMap | undefined>(undefined);

  /** Language in which the text is the displayed. Overrides the provided language and language set using the translation service. */
  public readonly lang = input<string | undefined>(undefined);

  /** Optional translation scope. */
  public readonly scope = input<string | undefined>(undefined);

  /** Transpilers used to parse and render translation texts with markup. Merged with the provided transpilers. */
  public readonly transpilers = input<ScalarOrArray<TranslationMarkupTranspiler> | undefined>(undefined);

  /** Whether the inline transpilers should be merged with the provided ones. If set to `false` only the inline transpilers are used. */
  public readonly mergeTranspilers = input<boolean>();

  private readonly inlineLanguage$ = toObservable(this.lang);
  private readonly inlineScope$ = toObservable(this.scope);

  /** Inputs that determine how the translation is parsed. The object only changes when one of these inputs changes. */
  private readonly source = computed<TranslationSource>(() => ({
    key: this.key(),
    content: this.content(),
    transpilers: this.resolveTranspilers(this.transpilers(), this.mergeTranspilers() !== false),
  }));

  /** Snapshot of the source and parameters, so inputs that change together are also rendered together. */
  private readonly renderInputs$ = toObservable(computed(() => ({ source: this.source(), params: this.params() })));

  /**
   * Initializes the component. Start listening for input property changes on the component and language
   * changes from the `TranslocoService`. This results in a stream containing the rendering function, which is executed for every change
   * to render the translation text including markup to the host element of the component instance.
   */
  constructor() {
    // Create the language$ stream that defines which in what language the translation text should be displayed.
    const langChanges$ = this.translocoService.langChanges$;

    const activeLanguage$ = this.translocoService.config.reRenderOnLangChange
      ? langChanges$
      : langChanges$.pipe(first(), shareReplay({ bufferSize: 1, refCount: true }));

    const language$ = resolveLanguage(this.inlineLanguage$, of(this.providedLanguage ?? undefined), activeLanguage$);

    // Create the scope$ stream that emits an array of scopes to be used for resolving the translation text.
    const scopes$ = this.inlineScope$.pipe(
      map((inlineScope) => (inlineScope ? inlineScope : this.providedScope)),
      distinctUntilChanged(),
      map((scope) => (Array.isArray(scope) ? scope : [scope ? scope : undefined])),
    );

    // Using the language$ and scope$ stream obtain the translation$ stream that emits the translation dictionary to use.
    const translation$ = combineLatest([language$, scopes$]).pipe(
      switchMap(([language, scopes]) =>
        combineLatest(
          scopes.map((scope) => {
            const scopeName = getScopeName(scope);
            const path = getLanguagePath(language, scopeName);
            const inlineLoader = getScopeInlineLoader(scope);

            // Transloco registers the loaded translations under the alias, so it needs to be known before loading.
            if (typeof scope === 'object' && scope.alias) {
              this.translocoService._setScopeAlias(scope.scope, scope.alias);
            }

            return this.translocoService._loadDependencies(path, inlineLoader);
          }),
        ).pipe(map(() => ({ dictionary: this.translocoService.getTranslation(language) }))),
      ),
    );

    // Combine the translation$ and renderInputs$ streams, so the component renders the translation whenever something changes. The
    // rendering function is reused when only the parameters have changed, which avoids parsing the same translation again.
    combineLatest([translation$, this.renderInputs$])
      .pipe(
        scan<[LoadedTranslation, RenderInputs], RenderState | undefined>((previous, [translation, { source, params }]) => {
          const canReuse = previous?.translation === translation && previous.source === source;

          return { translation, source, params, render: canReuse ? previous.render : this.createRenderer(source, translation.dictionary) };
        }, undefined),
        takeUntilDestroyed(),
      )
      .subscribe((state) => state?.render(this.hostElement.nativeElement, state.params ?? {}));
  }

  /**
   * Creates the function that renders the translation text (including markup) for the specified source.
   *
   * @param   source     Inputs that define the text to be rendered and the transpilers to use.
   * @param   dictionary Translation dictionary of the active language.
   * @returns            A function that renders the translation to a target element using the given translation parameters.
   */
  private createRenderer({ key, content, transpilers }: TranslationSource, dictionary: Translation): TranslationRenderFunction {
    if (key === undefined) {
      return createTranslationMarkupRenderer(content ?? '', transpilers, dictionary);
    }

    const { fallbackLang, missingHandler } = this.translocoService.config;
    const firstFallbackLanguage = asArray(fallbackLang ?? [])[0];
    const fallbackTranslation =
      missingHandler.useFallbackTranslation && firstFallbackLanguage ? [this.translocoService.getTranslation(firstFallbackLanguage)] : [];

    const { value, translation } = this.getTranslationValue(key, [dictionary, ...fallbackTranslation]);

    return createTranslationMarkupRenderer(value, transpilers, translation);
  }

  /**
   * Determines the ordered set of transpilers based on the inline transpilers, the provided transpilers and the merge setting.
   *
   * @param   inlineTranspilers Transpilers specified via the `transpilers` input.
   * @param   mergeTranspilers  Whether the inline transpilers should be merged with the provided ones.
   * @returns                   Transpilers to use, including the default ones for string interpolation and literal text.
   */
  private resolveTranspilers(
    inlineTranspilers: ScalarOrArray<TranslationMarkupTranspiler> | undefined,
    mergeTranspilers: boolean,
  ): TranslationMarkupTranspiler[] {
    return [
      ...(inlineTranspilers ? asArray(inlineTranspilers) : []),
      ...(this.providedTranspilers && (!inlineTranspilers || mergeTranspilers) ? asFlatArray(this.providedTranspilers) : []),
      this.stringInterpolationTranspiler,
      this.stringLiteralTranspiler,
    ];
  }

  /**
   * Determines the translation value for the specified `key` and `translations`. Will return the first value of a translation which
   * contains the specified key. If no such translation exists, the `TranslocoMissingHandler` is used to obtain a value. For translations
   * where the value is an empty string the `TranslocoMissingHandler` is also used to determine if such values are allowed. If so, the
   * function will also return an empty string as translation value. When empty values are not allowed these will be considered as a
   * missing translation value for the tested translation.
   *
   * @param   key          Key for which the translation value is to be retrieved.
   * @param   translations Set of translations which are to be checked for the translation value identified by `key` parameter.
   * @returns              An object that defines the translation value and the translation dictionary containing the value.
   */
  private getTranslationValue(key: string, translations: Translation[]): { value: string; translation: Translation } {
    const allowEmptyValues = this.translocoService.config.missingHandler.allowEmpty;

    // Find the first translation containing the specified translation key and obtain the translation value.
    const result = selectFirstWhere(
      translations,
      (translation) => {
        const value: unknown = translation[key];

        if (value === undefined || (value === '' && !allowEmptyValues)) {
          return undefined;
        }

        return { value: String(value), translation };
      },
      notUndefined,
    );

    // Return the result or invoke the missing handler if no translation value was found in the specified translations.
    return (
      result ?? {
        value: String(
          this.missingHandler.handle(key, {
            activeLang: this.translocoService.getActiveLang(),
            ...this.translocoService.config,
          }),
        ),
        translation: translations[0] ?? {},
      }
    );
  }
}

/**
 * Determines which language should be active given a sequence of streaming language specifiers. The active languages is resolved based on
 * the order of the language specifiers where the first non `undefined` language is emitted. If that language specifier does not specify a
 * static language (e.g. `'en|static'`), any changes from the downstream language specifiers will be allowed to 'override' the active
 * language.
 *
 * @param   languageSpecifiers An array of language specifier streams.
 * @returns                    An observable that emits the active language based in the language specifiers.
 */
function resolveLanguage(...languageSpecifiers: Observable<string | undefined>[]): Observable<string> {
  return languageSpecifiers
    .reduceRight<Observable<string>>(
      (downstreamLanguage$, languageSpecifier$) =>
        languageSpecifier$.pipe(
          switchMap((languageSpecifier) => {
            if (languageSpecifier === undefined) {
              return downstreamLanguage$;
            }

            const [isStatic, language] = getPipeValue(languageSpecifier, 'static');

            return concat(of(language), isStatic ? EMPTY : downstreamLanguage$.pipe(skip(1)));
          }),
        ),
      of(''),
    )
    .pipe(distinctUntilChanged());
}

/**
 * Retrieves the name of the specified Transloco scope.
 *
 * @param   scope Scope for which the name is to be returned.
 * @returns       Name of the specified scope or `undefined` if the scope itself is `undefined`.
 */
function getScopeName(scope: TranslocoScope): string | undefined {
  return typeof scope === 'object' ? scope.scope : scope;
}
/**
 * Determines the language path for the specified language and (optional) scope.
 *
 * @param  language Language identifier.
 * @param  scope    Scope name (optional).
 * @return          Language path.
 */
function getLanguagePath(language: string, scope?: string): string {
  return scope ? `${scope}/${language}` : language;
}

/**
 * Determines the `InlineLoader` for the specified scope (if it is defined). Transloco looks up loaders by their language path, while the
 * loaders of a scope are keyed by language. The keys are therefore prefixed with the scope name, unless they already are.
 *
 * @param   scope Scope for which the `InlineLoader` is to be determined.
 * @returns       Inline loader for the specified scope or `undefined` if the scope does not define one.
 */
function getScopeInlineLoader(scope: TranslocoScope): InlineLoader | undefined {
  if (typeof scope !== 'object' || !scope.loader) {
    return undefined;
  }

  const prefix = `${scope.scope}/`;

  return Object.fromEntries(
    Object.entries(scope.loader).map(([path, load]) => [path.startsWith(prefix) ? path : `${prefix}${path}`, load]),
  );
}
