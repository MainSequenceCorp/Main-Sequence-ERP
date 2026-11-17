import assert from "node:assert/strict";
import test from "node:test";
import { sdkEnglishMessages, type SdkMessageKey } from "@dev-mainsequence/command-center-sdk/localization";
import { applyCrmLocale, createSdkTranslator, crmI18n, sdkCatalogs, supportedCrmLocales } from "../../../../src/platform/localization/localization.ts";

const placeholders = (message: string) => [...message.matchAll(/\{\{(\w+)\}\}/g)].map(match => match[1]).sort();

test("every supported SDK catalog preserves all released keys and interpolation values", () => {
  for (const locale of supportedCrmLocales) {
    for (const [key, english] of Object.entries(sdkEnglishMessages)) {
      const message = sdkCatalogs[locale][key as SdkMessageKey];
      assert.ok(message.trim(), `${locale}.${key}`);
      assert.deepEqual(placeholders(message), placeholders(english), `${locale}.${key}`);
    }
    for (const [key, message] of Object.entries(sdkCatalogs[locale])) {
      const base = key.replace(/_(one|other|many)$/, "") as SdkMessageKey;
      assert.ok(base in sdkEnglishMessages, `${locale}.${key} must belong to the released SDK`);
      assert.deepEqual(placeholders(message), placeholders(sdkEnglishMessages[base]), `${locale}.${key}`);
    }
  }
});

test("host locale resolution uses a supported base language and English for old or unsupported hosts", () => {
  for (const [input, expected] of [["de-AT", "de"], ["es-MX", "es"], ["fr", "fr"], ["it", "it"], ["sv-SE", "en"], [undefined, "en"], ["de_DE", "en"]] as const) {
    assert.equal(applyCrmLocale(input), expected);
    assert.equal(crmI18n.resolvedLanguage, expected);
  }
});

test("SDK messages use complete translations, numeric plurals, and literal interpolation", () => {
  assert.equal(createSdkTranslator("de")("next", {}), "Weiter");
  assert.equal(createSdkTranslator("es")("selectionCount", { count: 1 }), "1 seleccionado");
  assert.equal(createSdkTranslator("es")("selectionCount", { count: 2 }), "2 seleccionados");
  assert.equal(createSdkTranslator("es")("transferAddedCount", { count: 1, itemLabel: "Contacto" }), "1 Contacto añadido.");
  assert.equal(createSdkTranslator("fr")("selectionPage", { count: 2 }), "2 sélectionnés sur cette page.");
  assert.equal(createSdkTranslator("it")("pageSummary", { page: 2, pages: 5 }), "Pagina 2 di 5");
  assert.equal(createSdkTranslator("de")("typeExactly", { word: "DELETE <record>" }), "Geben Sie genau DELETE <record> ein, um fortzufahren.");
  assert.equal(createSdkTranslator("de")("unknownFutureKey" as SdkMessageKey, {}), undefined);
});

test("rapid in-memory language changes leave the latest locale and document attributes in agreement", () => {
  const root = { lang: "", dir: "" } as HTMLElement;
  for (const locale of ["de", "es", "fr", "it", "en"]) applyCrmLocale(locale, root);
  assert.equal(root.lang, "en");
  assert.equal(root.dir, "ltr");
  assert.equal(crmI18n.resolvedLanguage, "en");
});
