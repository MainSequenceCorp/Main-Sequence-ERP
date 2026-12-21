import { Input } from "@dev-mainsequence/command-center-sdk/controls";
import { useSdkTranslation } from "@dev-mainsequence/command-center-sdk/localization/react";
import { mountConnector } from "@dev-mainsequence/erp-connector-base";
import { FormField } from "@dev-mainsequence/erp-connector-base/fields";

function Configuration() {
  const { locale } = useSdkTranslation();
  return <section data-locale={locale}>
    <FormField label="Import name" help="Give this import a name.">
      <Input defaultValue="Monthly receipts" />
    </FormField>
  </section>;
}

mountConnector(document.getElementById("root")!, {
  Configuration, label: "Fixture", layout: "plain", development: false,
  commandCenterOrigin: "http://127.0.0.1:41019",
});
