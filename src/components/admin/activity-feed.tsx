import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  ClientStatus,
  DealStage,
  LeadStatus,
  ProjectStatus,
  TaskStatus,
} from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/format";
import type { FeedItem } from "@/modules/activity/feed";
import { CLIENT_STATUS_LABELS } from "@/modules/clients/labels";
import { DEAL_STAGE_LABELS, formatMoney } from "@/modules/deals/labels";
import { LEAD_STATUS_LABELS } from "@/modules/leads/labels";
import { PROJECT_STATUS_LABELS, TASK_STATUS_LABELS } from "@/modules/projects/labels";

type ActivityItem = Extract<FeedItem, { kind: "activity" }>;

/** One readable sentence for each kind of recorded change. */
function describe(item: ActivityItem): string {
  const who = item.actor ?? "Someone";
  const data = (item.data ?? {}) as Record<string, unknown>;
  const text = (key: string) => String(data[key] ?? "");
  const leadStatus = (key: string) => LEAD_STATUS_LABELS[data[key] as LeadStatus] ?? text(key);
  const projectStatus = (key: string) => PROJECT_STATUS_LABELS[data[key] as ProjectStatus] ?? text(key);
  const taskStatus = (key: string) => TASK_STATUS_LABELS[data[key] as TaskStatus] ?? text(key);
  const clientStatus = (key: string) => CLIENT_STATUS_LABELS[data[key] as ClientStatus] ?? text(key);
  const dealStage = (key: string) => DEAL_STAGE_LABELS[data[key] as DealStage] ?? text(key);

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
    case "project.created":
      return `${who} created the project`;
    case "project.updated":
      return `${who} updated the project's details`;
    case "project.status_changed":
      return `${who} changed the status from ${projectStatus("from")} to ${projectStatus("to")}`;
    case "project.member_added":
      return `${who} added ${text("name")} to the team`;
    case "project.member_removed":
      return `${who} removed ${text("name")} from the team`;
    case "project.milestone_added":
      return `${who} added the milestone ${text("title")}`;
    case "project.milestone_completed":
      return `${who} completed the milestone ${text("title")}`;
    case "project.milestone_reopened":
      return `${who} reopened the milestone ${text("title")}`;
    case "project.milestone_removed":
      return `${who} removed the milestone ${text("title")}`;
    case "project.task_added":
      return `${who} added the task ${text("title")}`;
    case "project.task_status_changed":
      return `${who} moved ${text("title")} from ${taskStatus("from")} to ${taskStatus("to")}`;
    case "project.task_removed":
      return `${who} removed the task ${text("title")}`;
    case "project.archived":
      return `${who} archived the project`;
    case "deal.created":
      return `${who} opened the deal, estimated at ${formatMoney(text("estimatedValue"), text("currency"))}`;
    case "deal.updated":
      return `${who} updated the deal's details`;
    case "deal.stage_changed":
      return `${who} moved the deal from ${dealStage("from")} to ${dealStage("to")}`;
    case "deal.won":
      return `${who} marked the deal as won at ${formatMoney(text("wonValue"), text("currency"))}`;
    case "deal.lost":
      return data.reason
        ? `${who} marked the deal as lost: ${text("reason")}`
        : `${who} marked the deal as lost`;
    case "deal.archived":
      return `${who} archived the deal`;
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
