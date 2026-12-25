import { useTranslation } from "react-i18next";
import { I18nKey } from "#/i18n/declaration";
import { ChatMessage } from "#/components/features/chat/chat-message";
import { AuroforgeAuthor } from "./auroforge-author";

export interface AuroforgePendingMessage {
  id: string;
  author: string;
  text: string;
  failed: boolean;
}

/**
 * The follow-ups members sent that the conversation does not show yet: those
 * waiting for the agent to be free, and those that could not be delivered.
 */
export function AuroforgePendingMessages({
  messages,
}: {
  messages: AuroforgePendingMessage[];
}) {
  const { t } = useTranslation("auroforge");
  if (messages.length === 0) return null;

  return (
    <div data-testid="auroforge-pending-messages" className="flex flex-col">
      {messages.map((message) => (
        <div
          key={message.id}
          data-testid="auroforge-pending-message"
          className="flex flex-col"
        >
          <AuroforgeAuthor author={message.author} />
          <ChatMessage
            type="user"
            message={message.text}
            pendingStatus={message.failed ? "error" : "sending"}
            pendingLabel={t(I18nKey.ALL_HANDS$QUEUED)}
          />
        </div>
      ))}
    </div>
  );
}
