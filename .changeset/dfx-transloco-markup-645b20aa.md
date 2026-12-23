---
dfx-transloco-markup: minor
---

Migrate `TranslocoMarkupComponent` to signal inputs. Templates stay the same, but these class properties are now signals with new names:

- `translationKey` is now `key`
- `translationParameters` is now `params`
- `inlineLanguage` is now `lang`
- `inlineScope` is now `scope`
- `inlineTranspilers` is now `transpilers`

`content` and `mergeTranspilers` keep their names and are signals as well.
