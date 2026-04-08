import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LlmResponsePanel } from "../LlmResponsePanel";

describe("LlmResponsePanel", () => {
  describe("empty state", () => {
    it("should render empty state when llmResponse is empty and not loading", () => {
      render(<LlmResponsePanel llmResponse="" isLoading={false} error={null} />);

      expect(
        screen.getByText("No response yet. Submit a prompt to see the LLM response.")
      ).toBeInTheDocument();
    });

    it("should not render empty state when loading", () => {
      render(<LlmResponsePanel llmResponse="" isLoading={true} error={null} />);

      expect(
        screen.queryByText("No response yet. Submit a prompt to see the LLM response.")
      ).not.toBeInTheDocument();
    });
  });

  describe("loading state", () => {
    it("should render loading spinner when isLoading is true", () => {
      render(<LlmResponsePanel llmResponse="" isLoading={true} error={null} />);

      expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
      expect(screen.getByText("Processing...")).toBeInTheDocument();
    });

    it("should show loading state even when llmResponse has content", () => {
      render(<LlmResponsePanel llmResponse="Some response" isLoading={true} error={null} />);

      expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
      expect(screen.getByText("Processing...")).toBeInTheDocument();
      expect(screen.queryByText("Some response")).not.toBeInTheDocument();
    });

    it("should prioritize loading state over error state", () => {
      render(<LlmResponsePanel llmResponse="" isLoading={true} error="Some error" />);

      expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
      expect(screen.queryByText("Some error")).not.toBeInTheDocument();
    });
  });

  describe("error state", () => {
    it("should render error message when error is provided", () => {
      render(
        <LlmResponsePanel llmResponse="" isLoading={false} error="Connection failed" />
      );

      expect(screen.getByText("Error")).toBeInTheDocument();
      expect(screen.getByText("Connection failed")).toBeInTheDocument();
    });

    it("should render error state even when llmResponse has content", () => {
      render(
        <LlmResponsePanel
          llmResponse="Some response"
          isLoading={false}
          error="API error occurred"
        />
      );

      expect(screen.getByText("Error")).toBeInTheDocument();
      expect(screen.getByText("API error occurred")).toBeInTheDocument();
      expect(screen.queryByText("Some response")).not.toBeInTheDocument();
    });

    it("should display various error messages correctly", () => {
      const { rerender } = render(
        <LlmResponsePanel llmResponse="" isLoading={false} error="Network timeout" />
      );

      expect(screen.getByText("Network timeout")).toBeInTheDocument();

      rerender(
        <LlmResponsePanel llmResponse="" isLoading={false} error="Rate limit exceeded" />
      );

      expect(screen.getByText("Rate limit exceeded")).toBeInTheDocument();
    });
  });

  describe("response with plain text", () => {
    it("should render plain text response correctly", () => {
      render(
        <LlmResponsePanel
          llmResponse="Hello, this is a simple response."
          isLoading={false}
          error={null}
        />
      );

      expect(screen.getByText("Hello, this is a simple response.")).toBeInTheDocument();
    });

    it("should render multiline text response correctly", () => {
      const multilineText = "Line 1\nLine 2\nLine 3";
      render(
        <LlmResponsePanel llmResponse={multilineText} isLoading={false} error={null} />
      );

      // Use custom matcher to handle whitespace normalization, targeting only span elements
      expect(
        screen.getByText((content, element) => {
          return element?.tagName === "SPAN" && element?.textContent === multilineText;
        })
      ).toBeInTheDocument();
    });

    it("should render text with special characters", () => {
      const textWithSpecialChars = "Test: @#$%^&*()[]{}";
      render(
        <LlmResponsePanel
          llmResponse={textWithSpecialChars}
          isLoading={false}
          error={null}
        />
      );

      expect(screen.getByText(textWithSpecialChars)).toBeInTheDocument();
    });
  });

  describe("response with placeholders", () => {
    it("should highlight a single placeholder", () => {
      render(
        <LlmResponsePanel
          llmResponse="Contact {{EMAIL_abc123_1}} for help"
          isLoading={false}
          error={null}
        />
      );

      expect(screen.getByText("Contact")).toBeInTheDocument();
      expect(screen.getByText("{{EMAIL_abc123_1}}")).toBeInTheDocument();
      expect(screen.getByText("for help")).toBeInTheDocument();

      const placeholder = screen.getByText("{{EMAIL_abc123_1}}");
      expect(placeholder).toHaveClass("bg-amber-100", "text-amber-800");
      expect(placeholder).toHaveAttribute("title", "Placeholder for email data");
    });

    it("should highlight multiple placeholders", () => {
      render(
        <LlmResponsePanel
          llmResponse="Email: {{EMAIL_abc123_1}}, Phone: {{PHONE_xyz789_1}}"
          isLoading={false}
          error={null}
        />
      );

      const emailPlaceholder = screen.getByText("{{EMAIL_abc123_1}}");
      const phonePlaceholder = screen.getByText("{{PHONE_xyz789_1}}");

      expect(emailPlaceholder).toHaveClass("bg-amber-100");
      expect(phonePlaceholder).toHaveClass("bg-amber-100");
      expect(emailPlaceholder).toHaveAttribute("title", "Placeholder for email data");
      expect(phonePlaceholder).toHaveAttribute("title", "Placeholder for phone data");
    });

    it("should highlight adjacent placeholders", () => {
      render(
        <LlmResponsePanel
          llmResponse="{{EMAIL_abc123_1}}{{PHONE_abc123_1}}"
          isLoading={false}
          error={null}
        />
      );

      expect(screen.getByText("{{EMAIL_abc123_1}}")).toHaveClass("bg-amber-100");
      expect(screen.getByText("{{PHONE_abc123_1}}")).toHaveClass("bg-amber-100");
    });

    it("should handle standalone placeholder", () => {
      render(
        <LlmResponsePanel
          llmResponse="{{SSN_abc123_1}}"
          isLoading={false}
          error={null}
        />
      );

      const placeholder = screen.getByText("{{SSN_abc123_1}}");
      expect(placeholder).toHaveClass("bg-amber-100", "text-amber-800", "font-mono");
    });

    it("should render text segments between placeholders correctly", () => {
      render(
        <LlmResponsePanel
          llmResponse="Start {{EMAIL_abc123_1}} middle {{PHONE_abc123_1}} end"
          isLoading={false}
          error={null}
        />
      );

      expect(screen.getByText("Start")).toBeInTheDocument();
      expect(screen.getByText("middle")).toBeInTheDocument();
      expect(screen.getByText("end")).toBeInTheDocument();
    });

    it("should handle compound detection types in placeholders", () => {
      render(
        <LlmResponsePanel
          llmResponse="Card: {{CREDIT_CARD_abc123_1}}"
          isLoading={false}
          error={null}
        />
      );

      const placeholder = screen.getByText("{{CREDIT_CARD_abc123_1}}");
      expect(placeholder).toHaveClass("bg-amber-100");
      expect(placeholder).toHaveAttribute("title", "Placeholder for credit_card data");
    });
  });

  describe("state transitions", () => {
    it("should transition from loading to response display", () => {
      const { rerender } = render(
        <LlmResponsePanel llmResponse="" isLoading={true} error={null} />
      );

      expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();

      rerender(
        <LlmResponsePanel
          llmResponse="Response received"
          isLoading={false}
          error={null}
        />
      );

      expect(screen.queryByRole("status", { name: "Loading" })).not.toBeInTheDocument();
      expect(screen.getByText("Response received")).toBeInTheDocument();
    });

    it("should transition from loading to error state", () => {
      const { rerender } = render(
        <LlmResponsePanel llmResponse="" isLoading={true} error={null} />
      );

      expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();

      rerender(
        <LlmResponsePanel llmResponse="" isLoading={false} error="Request failed" />
      );

      expect(screen.queryByRole("status", { name: "Loading" })).not.toBeInTheDocument();
      expect(screen.getByText("Request failed")).toBeInTheDocument();
    });

    it("should transition from error back to empty state", () => {
      const { rerender } = render(
        <LlmResponsePanel llmResponse="" isLoading={false} error="Some error" />
      );

      expect(screen.getByText("Some error")).toBeInTheDocument();

      rerender(<LlmResponsePanel llmResponse="" isLoading={false} error={null} />);

      expect(screen.queryByText("Some error")).not.toBeInTheDocument();
      expect(
        screen.getByText("No response yet. Submit a prompt to see the LLM response.")
      ).toBeInTheDocument();
    });
  });
});
