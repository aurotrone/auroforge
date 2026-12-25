import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendAuroforgeMessage } from "#/api/cloud/auroforge-service.api";
import { auroforgeStateQueryKey } from "#/hooks/query/use-auroforge";

/**
 * Send a follow-up message to a conversation that has All Hands Mode on. The
 * backend queues it and runs it when the agent is free.
 */
export const useSendAuroforgeMessage = (conversationId?: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (text: string) => {
      if (!conversationId) throw new Error("Conversation ID is required");
      return sendAuroforgeMessage(conversationId, text);
    },
    onSuccess: () => {
      // The answer says "queued"; the state says whether it already started.
      queryClient.invalidateQueries({
        queryKey: auroforgeStateQueryKey(conversationId),
      });
    },
  });
};
