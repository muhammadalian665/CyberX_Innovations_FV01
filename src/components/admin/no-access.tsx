import { EmptyState } from "@astryxdesign/core/EmptyState";

/** Shown in place of a page the signed-in user's role doesn't cover. */
export function NoAccess() {
  return (
    <EmptyState
      title="You don't have access to this page"
      description="Ask an administrator if you need it for your work."
    />
  );
}
