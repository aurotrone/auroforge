import { useTranslation } from "react-i18next";
import { I18nKey } from "#/i18n/declaration";
import type { AuroforgeViewer } from "#/api/cloud/auroforge-service.api";

/** Everyone who has the conversation open right now. */
export function AuroforgeViewers({ viewers }: { viewers: AuroforgeViewer[] }) {
  const { t } = useTranslation("auroforge");
  if (viewers.length === 0) return null;

  return (
    <div data-testid="auroforge-viewers" className="text-sm text-muted">
      {t(I18nKey.ALL_HANDS$VIEWING_NOW)}:{" "}
      {viewers.map((viewer) => viewer.email ?? viewer.user_id).join(", ")}
    </div>
  );
}
