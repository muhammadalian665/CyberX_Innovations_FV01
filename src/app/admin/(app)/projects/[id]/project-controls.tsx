"use client";

import { useState, useTransition, type ComponentProps } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { DomainKey, Priority, ProjectStatus, TaskStatus } from "@/generated/prisma/enums";
import type { ActionResult } from "@/lib/errors";
import { DOMAIN_LABELS } from "@/modules/leads/labels";
import { PRIORITY_LABELS, PROJECT_STATUS_LABELS, TASK_STATUS_LABELS } from "@/modules/projects/labels";
import {
  addMember,
  addProjectMilestone,
  addTask,
  archiveProjectAndReturn,
  changeProjectStatus,
  deleteMilestone,
  markMilestone,
  moveTask,
  removeMember,
  removeTask,
  saveProject,
  saveTask,
} from "../actions";

/** DateInput takes a YYYY-MM-DD value; an empty field is undefined. */
const asDay = (value: string) => (value || undefined) as ComponentProps<typeof DateInput>["value"];
type Failure = Extract<ActionResult, { ok: false }>;
type Option = { id: string; name: string };

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
const fieldStatus = (error: Failure | null, key: string) =>
  error?.fields?.[key] ? ({ type: "error", message: error.fields[key][0] } as const) : undefined;

/** Runs an action, keeping its pending state and showing its error, if any. */
function useAction() {
  const [error, setError] = useState<Failure | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult>, onDone?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (result.ok) onDone?.();
      else setError(result);
    });
  return { error, isPending, run };
}

export function ProjectStatusControl({
  projectId,
  status,
  canChange,
}: {
  projectId: string;
  status: ProjectStatus;
  canChange: boolean;
}) {
  const [value, setValue] = useState<string>(status);
  const { error, isPending, run } = useAction();
  return (
    <VStack gap={2}>
      <Selector
        label="Status"
        options={options(PROJECT_STATUS_LABELS)}
        value={value}
        isDisabled={!canChange}
        disabledMessage="Your role can't change projects."
        isLoading={isPending}
        onChange={(next) => {
          if (!next || next === value) return;
          const previous = value;
          setValue(next);
          run(async () => {
            const result = await changeProjectStatus(projectId, next);
            if (!result.ok) setValue(previous);
            return result;
          });
        }}
      />
      {error && <Banner status="error" title={error.message} />}
    </VStack>
  );
}

export type ProjectDetails = {
  id: string;
  name: string;
  description: string | null;
  domain: DomainKey;
  priority: Priority;
  startDate: string;
  dueDate: string;
  startLabel: string;
  dueLabel: string;
};

export function ProjectDetailsEditor({ project, canEdit }: { project: ProjectDetails; canEdit: boolean }) {
  const [isEditing, setIsEditing] = useState(false);
  const [values, setValues] = useState({
    name: project.name,
    description: project.description ?? "",
    domain: project.domain as string,
    priority: project.priority as string,
    startDate: project.startDate,
    dueDate: project.dueDate,
  });
  const { error, isPending, run } = useAction();
  const set = (key: keyof typeof values) => (value: string | undefined) =>
    setValues((v) => ({ ...v, [key]: value ?? "" }));

  if (!isEditing) {
    return (
      <VStack gap={4}>
        <MetadataList>
          <MetadataListItem label="Practice">{DOMAIN_LABELS[project.domain]}</MetadataListItem>
          <MetadataListItem label="Priority">{PRIORITY_LABELS[project.priority]}</MetadataListItem>
          <MetadataListItem label="Start">{project.startLabel}</MetadataListItem>
          <MetadataListItem label="Due">{project.dueLabel}</MetadataListItem>
        </MetadataList>
        {project.description && (
          <Text className="whitespace-pre-wrap" color="secondary">
            {project.description}
          </Text>
        )}
        {canEdit && (
          <HStack>
            <Button label="Edit details" variant="secondary" onClick={() => setIsEditing(true)} />
          </HStack>
        )}
      </VStack>
    );
  }

  return (
    <form
      aria-label="Project details"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveProject(project.id, {
              ...values,
              domain: values.domain as DomainKey,
              priority: values.priority as Priority,
            }),
          () => setIsEditing(false),
        );
      }}
    >
      <VStack gap={4}>
        {error && <Banner status="error" title={error.message} />}
        <TextInput
          label="Project name"
          value={values.name}
          onChange={set("name")}
          isRequired
          status={fieldStatus(error, "name")}
        />
        <Grid columns={{ minWidth: 200, max: 2, repeat: "fit" }} gap={4}>
          <Selector
            label="Practice"
            options={options(DOMAIN_LABELS)}
            value={values.domain}
            onChange={set("domain")}
          />
          <Selector
            label="Priority"
            options={options(PRIORITY_LABELS)}
            value={values.priority}
            onChange={set("priority")}
          />
          <DateInput
            label="Start date"
            value={asDay(values.startDate)}
            onChange={set("startDate")}
            isOptional
          />
          <DateInput
            label="Due date"
            value={asDay(values.dueDate)}
            onChange={set("dueDate")}
            isOptional
            status={fieldStatus(error, "dueDate")}
          />
        </Grid>
        <TextArea
          label="Description"
          value={values.description}
          onChange={set("description")}
          rows={4}
          isOptional
        />
        <HStack gap={2} hAlign="end">
          <Button label="Cancel" variant="ghost" onClick={() => setIsEditing(false)} />
          <Button type="submit" label="Save details" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}

export function MembersPanel({
  projectId,
  members,
  people,
  canEdit,
}: {
  projectId: string;
  members: Option[];
  people: Option[];
  canEdit: boolean;
}) {
  const [choice, setChoice] = useState("");
  const { error, isPending, run } = useAction();
  const available = people.filter((p) => !members.some((m) => m.id === p.id));

  return (
    <VStack gap={3}>
      {members.length === 0 && <Text color="secondary">No one is on this project yet.</Text>}
      {members.map((m) => (
        <HStack key={m.id} gap={2} hAlign="between" vAlign="center">
          <Text>{m.name}</Text>
          {canEdit && (
            <Button
              label="Remove"
              variant="ghost"
              size="sm"
              aria-label={`Remove ${m.name} from the project`}
              onClick={() => run(() => removeMember(projectId, m.id))}
            />
          )}
        </HStack>
      ))}
      {canEdit && available.length > 0 && (
        <HStack gap={2} vAlign="end" wrap="wrap">
          <Selector
            label="Add a person"
            options={available.map((p) => ({ value: p.id, label: p.name }))}
            value={choice || undefined}
            onChange={(v) => setChoice(v ?? "")}
            hasSearch
            width="100%"
          />
          <Button
            label="Add"
            variant="secondary"
            isLoading={isPending}
            isDisabled={!choice}
            onClick={() =>
              run(
                () => addMember(projectId, choice),
                () => setChoice(""),
              )
            }
          />
        </HStack>
      )}
      {error && <Banner status="error" title={error.message} />}
    </VStack>
  );
}

export type MilestoneRow = { id: string; title: string; due: string; isDone: boolean };

export function MilestonesPanel({
  projectId,
  milestones,
  canEdit,
}: {
  projectId: string;
  milestones: MilestoneRow[];
  canEdit: boolean;
}) {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const { error, isPending, run } = useAction();

  return (
    <VStack gap={3}>
      {milestones.length === 0 && <Text color="secondary">No milestones yet.</Text>}
      {milestones.map((m) => (
        <HStack key={m.id} gap={3} hAlign="between" vAlign="center" wrap="wrap">
          <CheckboxInput
            label={m.title}
            description={m.due}
            value={m.isDone}
            isDisabled={!canEdit}
            onChange={(done) => run(() => markMilestone(m.id, done))}
          />
          {canEdit && (
            <Button
              label="Remove"
              variant="ghost"
              size="sm"
              aria-label={`Remove the milestone ${m.title}`}
              onClick={() => run(() => deleteMilestone(m.id))}
            />
          )}
        </HStack>
      ))}
      {canEdit && (
        <form
          aria-label="Add a milestone"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => addProjectMilestone(projectId, { title, dueDate }),
              () => {
                setTitle("");
                setDueDate("");
              },
            );
          }}
        >
          <HStack gap={2} vAlign="end" wrap="wrap">
            <TextInput
              label="New milestone"
              value={title}
              onChange={setTitle}
              status={fieldStatus(error, "title")}
            />
            <DateInput label="Due" value={asDay(dueDate)} onChange={(v) => setDueDate(v ?? "")} isOptional />
            <Button
              type="submit"
              label="Add milestone"
              variant="secondary"
              isLoading={isPending}
              isDisabled={!title.trim()}
            />
          </HStack>
        </form>
      )}
      {error && !error.fields && <Banner status="error" title={error.message} />}
    </VStack>
  );
}

export type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  due: string;
  assignee: Option | null;
};

export function TasksPanel({
  projectId,
  tasks,
  members,
  me,
  canPlan,
  canDelete,
  canMoveAny,
  canMoveOwn,
}: {
  projectId: string;
  tasks: TaskRow[];
  members: Option[];
  me: string;
  canPlan: boolean;
  canDelete: boolean;
  canMoveAny: boolean;
  canMoveOwn: boolean;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const open = tasks.filter((t) => t.status !== "DONE").length;

  return (
    <VStack gap={4}>
      <Text color="secondary">
        {tasks.length === 0 ? "No tasks yet." : `${open} open of ${tasks.length}`}
      </Text>
      {tasks.map((task, i) => (
        <VStack key={task.id} gap={4}>
          {i > 0 && <Divider />}
          <TaskItem
            task={task}
            members={members}
            canPlan={canPlan}
            canDelete={canDelete}
            canMove={canMoveAny || (canMoveOwn && task.assignee?.id === me)}
          />
        </VStack>
      ))}
      {canPlan &&
        (isAdding ? (
          <>
            <Divider />
            <TaskForm
              label="Add task"
              members={members}
              onSave={(input) => addTask(projectId, input)}
              onDone={() => setIsAdding(false)}
            />
          </>
        ) : (
          <HStack>
            <Button label="Add a task" variant="secondary" onClick={() => setIsAdding(true)} />
          </HStack>
        ))}
    </VStack>
  );
}

function TaskItem({
  task,
  members,
  canPlan,
  canDelete,
  canMove,
}: {
  task: TaskRow;
  members: Option[];
  canPlan: boolean;
  canDelete: boolean;
  canMove: boolean;
}) {
  const [status, setStatus] = useState<string>(task.status);
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const { error, isPending, run } = useAction();

  if (isEditing) {
    return (
      <TaskForm
        label="Save task"
        initial={task}
        members={members}
        onSave={(input) => saveTask(task.id, input)}
        onDone={() => setIsEditing(false)}
      />
    );
  }

  return (
    <VStack gap={2}>
      <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
        <VStack gap={0.5}>
          <Text weight="semibold">{task.title}</Text>
          <Text type="supporting" color="secondary">
            {[
              task.assignee ? task.assignee.name : "Unassigned",
              task.due,
              `${PRIORITY_LABELS[task.priority]} priority`,
            ].join(", ")}
          </Text>
          {task.description && (
            <Text type="supporting" className="whitespace-pre-wrap">
              {task.description}
            </Text>
          )}
        </VStack>
        <HStack gap={1} vAlign="center" wrap="wrap">
          <Selector
            label={`Status of ${task.title}`}
            isLabelHidden
            size="sm"
            options={options(TASK_STATUS_LABELS)}
            value={status}
            isDisabled={!canMove}
            disabledMessage="Only the assignee or a project manager can move this task."
            isLoading={isPending}
            width={150}
            onChange={(next) => {
              if (!next || next === status) return;
              const previous = status;
              setStatus(next);
              run(async () => {
                const result = await moveTask(task.id, next);
                if (!result.ok) setStatus(previous);
                return result;
              });
            }}
          />
          {canPlan && <Button label="Edit" variant="ghost" size="sm" onClick={() => setIsEditing(true)} />}
          {canDelete && (
            <Button label="Delete" variant="ghost" size="sm" onClick={() => setIsConfirming(true)} />
          )}
        </HStack>
      </HStack>
      {error && <Banner status="error" title={error.message} />}
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title={`Delete "${task.title}"?`}
        description="The task is removed from the project for good. The project's history keeps a record that it existed."
        actionLabel="Delete task"
        isActionLoading={isPending}
        onAction={() =>
          run(
            () => removeTask(task.id),
            () => setIsConfirming(false),
          )
        }
      />
    </VStack>
  );
}

function TaskForm({
  label,
  initial,
  members,
  onSave,
  onDone,
}: {
  label: string;
  initial?: TaskRow;
  members: Option[];
  onSave: (input: {
    title: string;
    description: string;
    assigneeId: string;
    priority: Priority;
    dueDate: string;
  }) => Promise<ActionResult>;
  onDone: () => void;
}) {
  const [values, setValues] = useState({
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    assigneeId: initial?.assignee?.id ?? "",
    priority: (initial?.priority ?? "MEDIUM") as string,
    dueDate: initial?.dueDate ?? "",
  });
  const { error, isPending, run } = useAction();
  const set = (key: keyof typeof values) => (value: string | undefined | null) =>
    setValues((v) => ({ ...v, [key]: value ?? "" }));

  return (
    <form
      aria-label={label}
      onSubmit={(e) => {
        e.preventDefault();
        run(() => onSave({ ...values, priority: values.priority as Priority }), onDone);
      }}
    >
      <VStack gap={3}>
        {error && <Banner status="error" title={error.message} />}
        <TextInput
          label="Task"
          value={values.title}
          onChange={set("title")}
          isRequired
          status={fieldStatus(error, "title")}
        />
        <Grid columns={{ minWidth: 180, max: 3, repeat: "fit" }} gap={3}>
          <Selector
            label="Assigned to"
            options={[
              { value: "", label: "Unassigned" },
              ...members.map((m) => ({ value: m.id, label: m.name })),
            ]}
            value={values.assigneeId}
            onChange={set("assigneeId")}
          />
          <Selector
            label="Priority"
            options={options(PRIORITY_LABELS)}
            value={values.priority}
            onChange={set("priority")}
          />
          <DateInput label="Due" value={asDay(values.dueDate)} onChange={set("dueDate")} isOptional />
        </Grid>
        <TextArea
          label="Details"
          value={values.description}
          onChange={set("description")}
          rows={2}
          isOptional
        />
        <HStack gap={2} hAlign="end">
          <Button label="Cancel" variant="ghost" onClick={onDone} />
          <Button type="submit" label={label} variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}

export function ArchiveProjectButton({ projectId, name }: { projectId: string; name: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const { error, isPending, run } = useAction();
  return (
    <VStack gap={2}>
      <Button label="Archive project" variant="secondary" onClick={() => setIsOpen(true)} />
      <AlertDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={`Archive ${name}?`}
        description="The project leaves every list and dashboard. Its tasks, milestones and history are kept."
        actionLabel="Archive project"
        isActionLoading={isPending}
        onAction={() =>
          run(
            () => archiveProjectAndReturn(projectId),
            () => setIsOpen(false),
          )
        }
      />
      {error && <Banner status="error" title={error.message} />}
    </VStack>
  );
}
