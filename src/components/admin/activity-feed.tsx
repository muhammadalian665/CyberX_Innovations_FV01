import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { ClientStatus, LeadStatus } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/format";
import type { FeedItem } from "@/modules/activity/feed";
import { CLIENT_STATUS_LABELS } from "@/modules/clients/labels";
import { LEAD_STATUS_LABELS } from "@/modules/leads/labels";

type ActivityItem = Extract<FeedItem, { kind: "activity" }>;

/** One readable sentence for each kind of recorded change. */
function describe(item: ActivityItem): string {
  const who = item.actor ?? "Someone";
  const data = (item.data ?? {}) as Record<string, unknown>;
  const text = (key: string) => String(data[key] ?? "");
  const leadStatus = (key: string) => LEAD_STATUS_LABELS[data[key] as LeadStatus] ?? text(key);
  const clientStatus = (key: string) => CLIENT_STATUS_LABELS[data[key] as ClientStatus] ?? text(key);

  switch (item.type) {
    case "lead.created":
      return "Enquiry received through the website";
    case "lead.status_changed":
      return `${who} changed the status from ${leadStatus("from")} to ${leadStatus("to")}`;
    case "lead.assigned":
      return data.to ? `${who} assigned the lead to ${text("toName")}` : `${who} removed the assignee`;
    case "lead.archived":
      return `${who} archived the lead`;
    case "lead.converted":
      return `${who} converted the lead to the client ${text("clientName")}`;
    case "client.created":
      return data.leadName
        ? `${who} created the client from the enquiry of ${text("leadName")}`
        : `${who} added the client`;
    case "client.lead_linked":
      return `${who} added the enquiry of ${text("leadName")} to this client`;
    case "client.updated":
      return `${who} updated the client's details`;
    case "client.status_changed":
      return `${who} changed the status from ${clientStatus("from")} to ${clientStatus("to")}`;
    case "client.contact_added":
      return `${who} added ${text("name")} as a contact`;
    case "client.contact_updated":
      return `${who} updated the contact ${text("name")}`;
    case "client.contact_removed":
      return `${who} removed the contact ${text("name")}`;
    case "client.primary_contact_changed":
      return `${who} made ${text("name")} the primary contact`;
    case "client.archived":
      return `${who} archived the client`;
    default:
      return `${who}: ${item.type}`;
  }
}

/** Notes and history of a record, newest first. */
export function ActivityFeed({ items }: { items: FeedItem[] }) {
  if (items.length === 0) return <Text color="secondary">No notes or activity yet.</Text>;
  return (
    <VStack gap={4}>
      {items.map((item, i) => (
        <VStack key={item.id} gap={3}>
          {i > 0 && <Divider />}
          {item.kind === "note" ? (
            <VStack gap={1}>
              <Text type="supporting" color="secondary">
                {item.author} added a note on {formatDateTime(item.at)}
              </Text>
              <Text className="whitespace-pre-wrap">{item.body}</Text>
            </VStack>
          ) : (
            <VStack gap={1}>
              <Text>{describe(item)}</Text>
              <Text type="supporting" color="secondary">
                {formatDateTime(item.at)}
              </Text>
            </VStack>
          )}
        </VStack>
      ))}
    </VStack>
  );
}
