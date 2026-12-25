import { describe, expect, it, beforeEach, vi } from "vitest";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ModelSelector } from "#/components/shared/modals/settings/model-selector";
import type { LLMModel } from "#/api/config-service/config-service.types";
import { server } from "#/mocks/node";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { ids?: string }) =>
      key === "SETTINGS$AUROFORGE_FREE_MODELS_NOTE"
        ? `Free Auroforge models: ${values?.ids}. Other provider endpoints with similar model names may require separate billing.`
        : key,
  }),
}));

// The "Free" badge is DB-driven: the backend model list carries a `free` flag
// per item (the same channel as `verified`). These tests drive the selector
// through the model list rather than the (free-less) local /api/llm channel.
const AUROFORGE_MODELS: LLMModel[] = [
  {
    provider: "auroforge",
    name: "claude-opus-4-7",
    verified: true,
    free: false,
    default: false,
  },
  {
    provider: "auroforge",
    name: "glm-5.2",
    verified: true,
    free: true,
    default: true,
  },
  {
    provider: "auroforge",
    name: "deepseek-v4-flash",
    verified: true,
    free: true,
    default: false,
  },
  {
    provider: "auroforge",
    name: "minimax-m2.7",
    verified: true,
    free: true,
    default: false,
  },
];

vi.mock("#/hooks/query/use-provider-models", () => ({
  useProviderModels: (provider: string | null) => ({
    data: provider === "auroforge" ? AUROFORGE_MODELS : [],
    isLoading: false,
    error: null,
  }),
}));

describe("ModelSelector — Auroforge provider display", () => {
  beforeEach(() => {
    // Use "*" prefix to match both relative paths and absolute URLs (e.g.,
    // http://127.0.0.1:8000/api/...) when VITE_BACKEND_BASE_URL is configured.
    server.use(
      http.get("*/api/llm/providers", () =>
        HttpResponse.json({
          providers: ["auroforge", "anthropic", "openai"],
        }),
      ),
      http.get("*/api/llm/models/verified", () =>
        HttpResponse.json({
          models: {
            auroforge: [
              "claude-opus-4-7",
              "glm-5.2",
              "deepseek-v4-flash",
              "minimax-m2.7",
            ],
            anthropic: ["claude-opus-4-5-20251101"],
          },
        }),
      ),
      http.get("*/api/llm/models", () => HttpResponse.json({ models: [] })),
    );
  });

  function renderWithQuery(ui: React.ReactElement) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    return render(
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
    );
  }

  it("shows Auroforge immediately for current auroforge/<m> settings", async () => {
    renderWithQuery(<ModelSelector currentModel="auroforge/claude-opus-4-7" />);

    await waitFor(() => {
      expect(screen.getByLabelText("LLM$PROVIDER")).toHaveValue("Auroforge");
    });
  });

  it("makes clear which Auroforge models are free", async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <ModelSelector currentModel="auroforge/deepseek-v4-flash" />,
    );

    await waitFor(() => {});
    expect(screen.getByTestId("auroforge-free-models-note")).toHaveTextContent(
      "auroforge/deepseek-v4-flash",
    );
    expect(screen.getByTestId("selected-free-model-badge")).toHaveTextContent(
      "Free",
    );

    await user.click(screen.getByLabelText("LLM$MODEL"));

    // Three DB-flagged free models render a "Free" badge in the dropdown; the
    // selected-model badge adds a fourth occurrence.
    expect(screen.getAllByText("Free")).toHaveLength(4);
    expect(screen.getByLabelText("LLM$MODEL")).toHaveValue("deepseek-v4-flash");

    await user.click(screen.getByRole("option", { name: /deepseek-v4-flash/ }));

    expect(screen.getByLabelText("LLM$MODEL")).toHaveValue("deepseek-v4-flash");
    expect(screen.getByTestId("selected-free-model-badge")).toHaveTextContent(
      "Free",
    );
  });

  it("lists each section's providers by their shown name, Auroforge first", async () => {
    // Arrange: neither the backend order nor the provider ids follow the
    // names the picker shows (e.g. "bedrock" is shown as "AWS Bedrock").
    server.use(
      http.get("*/api/llm/providers", () =>
        HttpResponse.json({ providers: ["mistral", "azure", "bedrock"] }),
      ),
      http.get("*/api/llm/models/verified", () =>
        HttpResponse.json({
          models: { openai: [], auroforge: [], deepseek: [], anthropic: [] },
        }),
      ),
    );
    const user = userEvent.setup();
    renderWithQuery(<ModelSelector />);

    // Act
    await user.click(screen.getByLabelText("LLM$PROVIDER"));

    // Assert
    await waitFor(() => {
      expect(
        screen.getAllByRole("option").map((option) => option.textContent),
      ).toEqual([
        "Auroforge",
        "Anthropic",
        "deepseek",
        "OpenAI",
        "AWS Bedrock",
        "Azure",
        "Mistral AI",
      ]);
    });
  });

  it("filters providers by what the user types over the selected one", async () => {
    // Arrange
    const user = userEvent.setup();
    renderWithQuery(<ModelSelector currentModel="openai/gpt-4o" />);
    const providerInput = screen.getByLabelText("LLM$PROVIDER");
    await waitFor(() => expect(providerInput).toHaveValue("OpenAI"));

    // Act
    await user.click(providerInput);
    await user.keyboard("anth");

    // Assert
    expect(providerInput).toHaveValue("anth");
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Anthropic"]);
  });
});
