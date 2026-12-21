import { Collapsible, CollapsibleGroup } from "@astryxdesign/core/Collapsible";
import { Text } from "@astryxdesign/core/Text";

/**
 * Question-and-answer list. Questions and answers share one size and differ
 * by weight and colour, so no single row reads as a heading.
 */
export function Faq({ items }: { items: ReadonlyArray<{ q: string; a: string }> }) {
  return (
    <CollapsibleGroup type="single" hasDividers>
      {items.map((item, i) => (
        <Collapsible
          key={item.q}
          value={`faq-${i}`}
          trigger={
            <Text type="body" weight="semibold">
              {item.q}
            </Text>
          }
        >
          <Text type="body" color="secondary">
            {item.a}
          </Text>
        </Collapsible>
      ))}
    </CollapsibleGroup>
  );
}
