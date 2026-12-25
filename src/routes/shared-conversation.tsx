import React from "react";
import { useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { I18nKey } from "#/i18n/declaration";
import { useSharedConversation } from "#/hooks/query/use-shared-conversation";
import { useSharedConversationEvents } from "#/hooks/query/use-shared-conversation-events";
import { useCloudOrgMember } from "#/hooks/query/use-cloud-org-member";
import { useActiveBackend } from "#/contexts/active-backend-context";
import { Messages } from "#/components/conversation-events/chat/messages";
import { shouldRenderEvent } from "#/components/conversation-events/chat/event-content-helpers/should-render-event";
import { LoadingSpinner } from "#/components/shared/loading-spinner";
import { handleEventForUI } from "#/utils/handle-event-for-ui";
import { AuroforgeEvent } from "#/types/agent-server/core";
import { isUserMessageEvent } from "#/types/agent-server/type-guards";
import { useInfiniteScroll } from "#/hooks/use-infinite-scroll";
import {
  CHAT_BODY_CLASS_NAME,
  CHAT_COMPOSER_CLASS_NAME,
  CHAT_SCROLL_BOTTOM_PADDING_CLASS_NAME,
  CHAT_SCROLL_CLASS_NAME,
  CHAT_THREAD_CLASS_NAME,
} from "#/components/features/chat/chat-layout";
import { cn } from "#/utils/utils";
import { useAuroforgeState } from "#/hooks/query/use-auroforge";
import { useSendAuroforgeMessage } from "#/hooks/mutation/use-send-auroforge-message";
import { AuroforgeAuthorsContext } from "#/components/features/auroforge/auroforge-authors-context";
import { AuroforgeViewers } from "#/components/features/auroforge/auroforge-viewers";
import { AuroforgeComposer } from "#/components/features/auroforge/auroforge-composer";
import { AuroforgeAuditPanel } from "#/components/features/auroforge/auroforge-audit-panel";
import {
  AuroforgePendingMessages,
  type AuroforgePendingMessage,
} from "#/components/features/auroforge/auroforge-pending-messages";
import type {
  AuroforgeMessage,
  AuroforgeState,
} from "#/api/cloud/auroforge-service.api";

// Events reach the cloud backend in batches, so a shorter interval shows
// nothing sooner.
const ALL_HANDS_EVENTS_REFETCH_INTERVAL_MS = 5_000;

/**
 * Resolve the creator's email through the active cloud org, following the
 * "Automation Runs As" precedent on the automation detail page. Falls back to
 * the raw user id when the member lookup cannot resolve it (for example when
 * the conversation belongs to another org the viewer is a member of).
 */
function SharedConversationCreator({ userId }: { userId: string }) {
  const { data: creator, isFetching } = useCloudOrgMember(userId);
  if (creator?.email) return <>{creator.email}</>;
  return isFetching ? null : <>{userId}</>;
}

interface SharedConversationPageProps {
  /**
   * Set for a conversation that an automation running as a service account
   * started. With All Hands Mode on, org members follow up on it from here.
   */
  auroforge?: AuroforgeState;
  /** Queues a follow-up message; given whenever `auroforge` is. */
  sendAuroforgeMessage?: (text: string) => Promise<AuroforgeMessage>;
  isSendingAuroforgeMessage?: boolean;
  /** Asks for the All Hands state again; given whenever `auroforge` is. */
  refreshAuroforge?: () => void;
}

function SharedConversationPage({
  auroforge,
  sendAuroforgeMessage,
  isSendingAuroforgeMessage = false,
  refreshAuroforge,
}: SharedConversationPageProps) {
  const { t } = useTranslation("auroforge");
  const { conversationId } = useParams<{ conversationId: string }>();
  const active = useActiveBackend();

  const auroforgeEnabled = auroforge?.enabled === true;
  const auroforgeMessages = auroforge?.messages;
  // The text of the follow-ups sent from this page, by message id: the
  // backend keeps a message's text only while it is queued.
  const [sentTexts, setSentTexts] = React.useState<Record<string, string>>({});
  const [isAuditLogOpen, setIsAuditLogOpen] = React.useState(false);

  const {
    data: conversation,
    isLoading: isLoadingConversation,
    error: conversationError,
  } = useSharedConversation(conversationId);
  const {
    data: eventsData,
    isLoading: isLoadingEvents,
    error: eventsError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useSharedConversationEvents(
    conversationId,
    auroforgeEnabled ? ALL_HANDS_EVENTS_REFETCH_INTERVAL_MS : undefined,
  );

  const isLoading = isLoadingConversation || isLoadingEvents;
  const error = conversationError || eventsError;

  // Flatten all pages of events into a single array
  const conversationEvents = React.useMemo(() => {
    if (!eventsData?.pages) return [];
    return eventsData.pages.flatMap((page) => page.items);
  }, [eventsData?.pages]);

  // Reconstruct the same UI event stream used in live conversations so
  // completed tool calls render as a single action/observation unit.
  const renderableEvents = React.useMemo(
    () =>
      conversationEvents
        .reduce<AuroforgeEvent[]>(
          (uiEvents, event) => handleEventForUI(event, uiEvents),
          [],
        )
        .filter(shouldRenderEvent),
    [conversationEvents],
  );

  // The state is asked for less often than the events, so a follow-up's event
  // can get here before the state says who sent it and that it started. Until
  // then the message would show twice, once still as queued, and under the
  // automation's name. A user message that was not here before is the sign to
  // ask for the state again.
  const knownUserMessageIds = React.useRef<Set<string> | null>(null);
  React.useEffect(() => {
    if (!eventsData) return;
    const ids = conversationEvents
      .filter(isUserMessageEvent)
      .map((event) => event.id);
    const known = knownUserMessageIds.current;
    knownUserMessageIds.current = new Set(ids);
    if (known && ids.some((id) => !known.has(id))) refreshAuroforge?.();
  }, [eventsData, conversationEvents, refreshAuroforge]);

  // Who sent each user message. Shown once members can follow up here, or
  // ever did; any other conversation renders as it always has.
  const authorOf = React.useMemo(() => {
    if (!auroforgeMessages) return null;
    if (!auroforgeEnabled && auroforgeMessages.length === 0) return null;
    const authors = new Map(
      auroforgeMessages.flatMap((message) =>
        message.event_id
          ? [[message.event_id, message.email ?? message.user_id] as const]
          : [],
      ),
    );
    const automation = t(I18nKey.WORKLOGS$AUTHOR_AUTOMATION);
    return (eventId: string) => authors.get(eventId) ?? automation;
  }, [auroforgeMessages, auroforgeEnabled, t]);

  // The follow-ups the conversation does not show yet.
  const pendingMessages = React.useMemo<AuroforgePendingMessage[]>(() => {
    const shownEventIds = new Set(conversationEvents.map((event) => event.id));
    return (auroforgeMessages ?? []).flatMap((message) => {
      // A started message is in the conversation once its event arrives.
      if (
        message.status === "started" &&
        (!message.event_id || shownEventIds.has(message.event_id))
      ) {
        return [];
      }
      const text = message.content ?? sentTexts[message.id];
      if (!text) return [];
      return [
        {
          id: message.id,
          author: message.email ?? message.user_id,
          text,
          failed: message.status === "failed",
        },
      ];
    });
  }, [auroforgeMessages, conversationEvents, sentTexts]);
  // `Messages` re-renders only when this node changes identity.
  const pendingMessagesNode = React.useMemo(
    () => <AuroforgePendingMessages messages={pendingMessages} />,
    [pendingMessages],
  );

  // Set up infinite scroll to load more events when user scrolls to bottom
  const scrollContainerRef = useInfiniteScroll({
    hasNextPage: !!hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  });

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas-base">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas-base">
        <div className="text-contrast">{t(I18nKey.CONVERSATION$NOT_FOUND)}</div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas-base text-contrast">
      {/* Same header row as the live chat. It holds the title, and with All
          Hands Mode who has the conversation open and the audit log. */}
      <div className="flex h-10 min-h-10 shrink-0 items-center gap-3 px-3">
        <h1 className="min-w-0 truncate text-base font-normal leading-5">
          {conversation.title || t(I18nKey.CONVERSATION$SHARED_CONVERSATION)}
        </h1>
        {auroforgeEnabled && auroforge ? (
          <AuroforgeViewers viewers={auroforge.viewers} />
        ) : null}
        {auroforge?.can_view_audit ? (
          <button
            type="button"
            data-testid="auroforge-audit-toggle"
            aria-expanded={isAuditLogOpen}
            onClick={() => setIsAuditLogOpen((open) => !open)}
            className="ml-auto flex-shrink-0 cursor-pointer rounded-md border border-border px-2 py-1 text-sm text-contrast hover:bg-interactive-hover"
          >
            {t(I18nKey.ALL_HANDS$AUDIT_LOG)}
          </button>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 justify-center overflow-hidden">
            <div className={CHAT_THREAD_CLASS_NAME}>
              <div className={CHAT_BODY_CLASS_NAME}>
                <div
                  ref={scrollContainerRef}
                  className={cn(
                    CHAT_SCROLL_CLASS_NAME,
                    CHAT_SCROLL_BOTTOM_PADDING_CLASS_NAME,
                  )}
                >
                  {renderableEvents.length > 0 ? (
                    <AuroforgeAuthorsContext.Provider value={authorOf}>
                      <Messages
                        messages={renderableEvents}
                        allEvents={conversationEvents}
                        pendingMessages={pendingMessagesNode}
                        readOnly
                      />
                    </AuroforgeAuthorsContext.Provider>
                  ) : (
                    <div className="py-8 text-center text-muted">
                      {t(I18nKey.CONVERSATION$NO_HISTORY_AVAILABLE)}
                    </div>
                  )}
                  {isFetchingNextPage && (
                    <div className="flex justify-center py-4">
                      <LoadingSpinner size="small" />
                    </div>
                  )}
                </div>

                {/* A viewer cannot send in the chat: a read-only notice takes
                    the place of the chat input, as it does for an archived
                    conversation. All Hands Mode adds its own composer below. */}
                <div className={CHAT_COMPOSER_CLASS_NAME}>
                  <div className="mx-1 flex flex-col gap-0.5 rounded-lg border border-border-subtle bg-surface px-4 py-3">
                    <p className="text-xs font-semibold text-foreground">
                      {t(I18nKey.CONVERSATION$SHARED_CONVERSATION)}
                    </p>
                    {conversation.selected_branch && (
                      <p className="text-xs text-muted">
                        {t(I18nKey.CONVERSATION$BRANCH)}:{" "}
                        {conversation.selected_branch}
                      </p>
                    )}
                    {conversation.selected_repository && (
                      <p className="text-xs text-muted">
                        {t(I18nKey.CONVERSATION$REPOSITORY)}:{" "}
                        {conversation.selected_repository}
                      </p>
                    )}
                    {conversation.llm_model && (
                      <p className="text-xs text-muted">
                        {t(I18nKey.LLM$MODEL)}: {conversation.llm_model}
                      </p>
                    )}
                    {conversation.created_by_user_id && (
                      <p className="text-xs text-muted">
                        {t(I18nKey.CONVERSATION$CREATED_BY)}:{" "}
                        {active.backend.kind === "cloud" ? (
                          <SharedConversationCreator
                            userId={conversation.created_by_user_id}
                          />
                        ) : (
                          conversation.created_by_user_id
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          {auroforge &&
          sendAuroforgeMessage &&
          auroforge.blocked_reason !== "disabled" ? (
            <AuroforgeComposer
              blockedReason={auroforge.blocked_reason}
              isSending={isSendingAuroforgeMessage}
              onSend={(text) =>
                sendAuroforgeMessage(text).then((message) => {
                  setSentTexts((previous) => ({
                    ...previous,
                    [message.id]: text,
                  }));
                })
              }
            />
          ) : null}
        </div>
        {isAuditLogOpen && auroforge?.can_view_audit && conversationId ? (
          <AuroforgeAuditPanel
            conversationId={conversationId}
            onClose={() => setIsAuditLogOpen(false)}
          />
        ) : null}
      </div>
    </div>
  );
}

/** All Hands Mode is a cloud backend feature: its state is fetched only there. */
function CloudSharedConversation() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { data: auroforge, refetch } = useAuroforgeState(conversationId);
  const sendAuroforgeMessage = useSendAuroforgeMessage(conversationId);

  return (
    <SharedConversationPage
      auroforge={auroforge}
      sendAuroforgeMessage={sendAuroforgeMessage.mutateAsync}
      isSendingAuroforgeMessage={sendAuroforgeMessage.isPending}
      refreshAuroforge={auroforge ? refetch : undefined}
    />
  );
}

export default function SharedConversation() {
  const active = useActiveBackend();
  return active.backend.kind === "cloud" ? (
    <CloudSharedConversation />
  ) : (
    <SharedConversationPage />
  );
}
