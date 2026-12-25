import React from "react";
import { useTranslation } from "react-i18next";
import { I18nKey } from "#/i18n/declaration";
import { ChatSendButton } from "#/components/features/chat/chat-send-button";
import { formControlFieldClassName } from "#/utils/form-control-classes";
import { cn } from "#/utils/utils";

interface AuroforgeComposerProps {
  /**
   * Why a follow-up cannot be sent right now, with All Hands Mode on: the
   * automation run has not ended, or the conversation's sandbox is gone.
   */
  blockedReason: "run_active" | "archived" | null;
  isSending: boolean;
  /** Resolves once the message is queued; a rejection keeps the text. */
  onSend: (text: string) => Promise<unknown>;
}

/**
 * Where a member writes a follow-up to a conversation that has All Hands Mode
 * on. The message is sent to the cloud backend, never to the sandbox.
 */
export function AuroforgeComposer({
  blockedReason,
  isSending,
  onSend,
}: AuroforgeComposerProps) {
  const { t } = useTranslation("auroforge");
  const [text, setText] = React.useState("");
  const isBlocked = blockedReason !== null;
  const canSubmit = !isBlocked && !isSending && text.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSend(text.trim())
      .then(() => setText(""))
      .catch(() => {
        // The caller reports the failure; the text stays for another try.
      });
  };

  return (
    <div
      data-testid="auroforge-composer"
      className="flex flex-shrink-0 flex-col gap-2 border-t border-border-subtle p-4"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-2">
        {blockedReason ? (
          <p
            role="status"
            data-testid="auroforge-blocked"
            className="text-sm text-muted"
          >
            {t(
              blockedReason === "run_active"
                ? I18nKey.ALL_HANDS$BLOCKED_RUN_ACTIVE
                : I18nKey.ALL_HANDS$BLOCKED_ARCHIVED,
            )}
          </p>
        ) : null}
        <div className="flex items-end gap-2">
          <textarea
            data-testid="auroforge-message-input"
            aria-label={t(I18nKey.ALL_HANDS$MESSAGE_PLACEHOLDER)}
            placeholder={t(I18nKey.ALL_HANDS$MESSAGE_PLACEHOLDER)}
            rows={2}
            value={text}
            disabled={isBlocked}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                handleSubmit();
              }
            }}
            className={cn(formControlFieldClassName, "h-auto resize-none py-2")}
          />
          <ChatSendButton
            buttonClassName="shrink-0"
            handleSubmit={handleSubmit}
            disabled={!canSubmit}
            isPending={isSending}
          />
        </div>
        <p className="text-xs text-muted">
          {t(I18nKey.ALL_HANDS$RUNS_AS_NOTICE)}
        </p>
      </div>
    </div>
  );
}
