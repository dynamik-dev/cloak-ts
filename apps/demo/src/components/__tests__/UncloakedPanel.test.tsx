import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RestoredValue } from "../../utils/parse-uncloaked-text";
import { UncloakedPanel } from "../UncloakedPanel";

describe("UncloakedPanel", () => {
  describe("empty state", () => {
    it("should render empty state when uncloakedText is empty", () => {
      render(<UncloakedPanel uncloakedText="" restoredValues={[]} />);

      expect(
        screen.getByText("No uncloaked response yet. Submit a prompt to see the final output.")
      ).toBeInTheDocument();
    });

    it("should render empty state when uncloakedText is empty even with restored values", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "test@example.com", detectionType: "EMAIL" },
      ];
      render(<UncloakedPanel uncloakedText="" restoredValues={restoredValues} />);

      expect(
        screen.getByText("No uncloaked response yet. Submit a prompt to see the final output.")
      ).toBeInTheDocument();
    });
  });

  describe("final output badge", () => {
    it("should display final output badge when text is present", () => {
      render(<UncloakedPanel uncloakedText="Some uncloaked text" restoredValues={[]} />);

      expect(screen.getByText("Final Output")).toBeInTheDocument();
      expect(screen.getByText("Original sensitive data has been restored")).toBeInTheDocument();
    });

    it("should not display final output badge in empty state", () => {
      render(<UncloakedPanel uncloakedText="" restoredValues={[]} />);

      expect(screen.queryByText("Final Output")).not.toBeInTheDocument();
    });
  });

  describe("text without restored values", () => {
    it("should render plain text correctly", () => {
      render(
        <UncloakedPanel uncloakedText="Hello, this is a simple response." restoredValues={[]} />
      );

      expect(screen.getByText("Hello, this is a simple response.")).toBeInTheDocument();
    });

    it("should render multiline text correctly", () => {
      const multilineText = "Line 1\nLine 2\nLine 3";
      render(<UncloakedPanel uncloakedText={multilineText} restoredValues={[]} />);

      // Use custom matcher to handle whitespace normalization
      expect(
        screen.getByText((_content, element) => {
          return element?.tagName === "SPAN" && element?.textContent === multilineText;
        })
      ).toBeInTheDocument();
    });

    it("should render text with special characters", () => {
      const textWithSpecialChars = "Test: @#$%^&*()[]{}";
      render(<UncloakedPanel uncloakedText={textWithSpecialChars} restoredValues={[]} />);

      expect(screen.getByText(textWithSpecialChars)).toBeInTheDocument();
    });
  });

  describe("text with restored values", () => {
    it("should highlight a single restored value", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "john@example.com", detectionType: "EMAIL" },
      ];
      render(
        <UncloakedPanel
          uncloakedText="Contact john@example.com for help"
          restoredValues={restoredValues}
        />
      );

      expect(screen.getByText("Contact")).toBeInTheDocument();
      expect(screen.getByText("john@example.com")).toBeInTheDocument();
      expect(screen.getByText("for help")).toBeInTheDocument();

      const restoredElement = screen.getByText("john@example.com");
      expect(restoredElement).toHaveClass("bg-green-100", "text-green-800");
      expect(restoredElement).toHaveAttribute("title", "Restored email data");
    });

    it("should highlight multiple restored values", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "alice@test.com", detectionType: "EMAIL" },
        { originalValue: "555-1234", detectionType: "PHONE" },
      ];
      render(
        <UncloakedPanel
          uncloakedText="Email: alice@test.com, Phone: 555-1234"
          restoredValues={restoredValues}
        />
      );

      const emailElement = screen.getByText("alice@test.com");
      const phoneElement = screen.getByText("555-1234");

      expect(emailElement).toHaveClass("bg-green-100");
      expect(phoneElement).toHaveClass("bg-green-100");
      expect(emailElement).toHaveAttribute("title", "Restored email data");
      expect(phoneElement).toHaveAttribute("title", "Restored phone data");
    });

    it("should highlight adjacent restored values", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "user@mail.com", detectionType: "EMAIL" },
        { originalValue: "999-8888", detectionType: "PHONE" },
      ];
      render(
        <UncloakedPanel uncloakedText="user@mail.com999-8888" restoredValues={restoredValues} />
      );

      expect(screen.getByText("user@mail.com")).toHaveClass("bg-green-100");
      expect(screen.getByText("999-8888")).toHaveClass("bg-green-100");
    });

    it("should handle standalone restored value", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "123-45-6789", detectionType: "SSN" },
      ];
      render(<UncloakedPanel uncloakedText="123-45-6789" restoredValues={restoredValues} />);

      const restoredElement = screen.getByText("123-45-6789");
      expect(restoredElement).toHaveClass("bg-green-100", "text-green-800", "font-mono");
    });

    it("should render text segments between restored values correctly", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "first@email.com", detectionType: "EMAIL" },
        { originalValue: "second@email.com", detectionType: "EMAIL" },
      ];
      render(
        <UncloakedPanel
          uncloakedText="Start first@email.com middle second@email.com end"
          restoredValues={restoredValues}
        />
      );

      expect(screen.getByText("Start")).toBeInTheDocument();
      expect(screen.getByText("middle")).toBeInTheDocument();
      expect(screen.getByText("end")).toBeInTheDocument();
    });

    it("should handle compound detection types", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "4111-1111-1111-1111", detectionType: "CREDIT_CARD" },
      ];
      render(
        <UncloakedPanel uncloakedText="Card: 4111-1111-1111-1111" restoredValues={restoredValues} />
      );

      const restoredElement = screen.getByText("4111-1111-1111-1111");
      expect(restoredElement).toHaveClass("bg-green-100");
      expect(restoredElement).toHaveAttribute("title", "Restored credit_card data");
    });
  });

  describe("styling", () => {
    it("should use green styling for restored values (distinct from amber placeholders)", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "sensitive@data.com", detectionType: "EMAIL" },
      ];
      render(
        <UncloakedPanel uncloakedText="Value: sensitive@data.com" restoredValues={restoredValues} />
      );

      const restoredElement = screen.getByText("sensitive@data.com");

      // Should have green styling
      expect(restoredElement).toHaveClass("bg-green-100");
      expect(restoredElement).toHaveClass("text-green-800");
      expect(restoredElement).toHaveClass("border-green-300");

      // Should NOT have amber styling
      expect(restoredElement).not.toHaveClass("bg-amber-100");
      expect(restoredElement).not.toHaveClass("text-amber-800");
    });

    it("should have proper styling classes for restored value display", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "test@test.com", detectionType: "EMAIL" },
      ];
      render(<UncloakedPanel uncloakedText="test@test.com" restoredValues={restoredValues} />);

      const restoredElement = screen.getByText("test@test.com");
      expect(restoredElement).toHaveClass(
        "inline-block",
        "px-1.5",
        "py-0.5",
        "mx-0.5",
        "font-mono",
        "text-sm",
        "rounded",
        "border"
      );
    });
  });

  describe("state transitions", () => {
    it("should transition from empty to content state", () => {
      const { rerender } = render(<UncloakedPanel uncloakedText="" restoredValues={[]} />);

      expect(
        screen.getByText("No uncloaked response yet. Submit a prompt to see the final output.")
      ).toBeInTheDocument();

      const restoredValues: RestoredValue[] = [
        { originalValue: "new@email.com", detectionType: "EMAIL" },
      ];
      rerender(
        <UncloakedPanel
          uncloakedText="Response with new@email.com"
          restoredValues={restoredValues}
        />
      );

      expect(
        screen.queryByText("No uncloaked response yet. Submit a prompt to see the final output.")
      ).not.toBeInTheDocument();
      expect(screen.getByText("new@email.com")).toHaveClass("bg-green-100");
    });

    it("should update restored values highlighting when props change", () => {
      const initialRestoredValues: RestoredValue[] = [
        { originalValue: "old@email.com", detectionType: "EMAIL" },
      ];
      const { rerender } = render(
        <UncloakedPanel
          uncloakedText="Contact old@email.com"
          restoredValues={initialRestoredValues}
        />
      );

      expect(screen.getByText("old@email.com")).toHaveClass("bg-green-100");

      const newRestoredValues: RestoredValue[] = [
        { originalValue: "updated@email.com", detectionType: "EMAIL" },
      ];
      rerender(
        <UncloakedPanel
          uncloakedText="Contact updated@email.com"
          restoredValues={newRestoredValues}
        />
      );

      expect(screen.getByText("updated@email.com")).toHaveClass("bg-green-100");
    });
  });

  describe("accessibility", () => {
    it("should have descriptive title attribute on restored values", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "private@secret.com", detectionType: "EMAIL" },
      ];
      render(
        <UncloakedPanel
          uncloakedText="Contact private@secret.com"
          restoredValues={restoredValues}
        />
      );

      const restoredElement = screen.getByText("private@secret.com");
      expect(restoredElement).toHaveAttribute("title", "Restored email data");
    });

    it("should have checkmark icon in final output badge", () => {
      render(<UncloakedPanel uncloakedText="Some text" restoredValues={[]} />);

      // The SVG should be present (checking by aria-hidden attribute)
      const badge = screen.getByText("Final Output").closest("span");
      const svg = badge?.querySelector("svg");
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute("aria-hidden", "true");
    });
  });
});
