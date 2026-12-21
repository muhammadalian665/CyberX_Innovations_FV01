"use client";

import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Link } from "@astryxdesign/core/Link";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { LeadStatus } from "@/generated/prisma/enums";
import { LeadStatusLabel } from "@/components/admin/lead-status";

export type RecentLeadRow = {
  id: string;
  name: string;
  company: string | null;
  service: string;
  status: LeadStatus;
  received: string;
};

export function RecentLeadsTable({ rows }: { rows: RecentLeadRow[] }) {
  return (
    <Table
      data={rows}
      idKey="id"
      columns={[
        {
          key: "name",
          header: "Name",
          renderCell: (row) => (
            <VStack gap={0.5}>
              <Link href={`/admin/leads/${row.id}`}>{row.name}</Link>
              {row.company && (
                <Text type="supporting" color="secondary">
                  {row.company}
                </Text>
              )}
            </VStack>
          ),
        },
        { key: "service", header: "Service" },
        { key: "status", header: "Status", renderCell: (row) => <LeadStatusLabel status={row.status} /> },
        { key: "received", header: "Received" },
      ]}
      emptyState={
        <EmptyState
          title="No enquiries yet"
          description="Enquiries sent through the website contact form appear here."
          isCompact
        />
      }
    />
  );
}
