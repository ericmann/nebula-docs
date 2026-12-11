import type { PageProps } from "spacepress/app";
import { notFound, useFormState } from "spacepress/app";
import { approveMember, deactivateMember, reactivateMember, setMemberRole, startViewAs } from "../../actions/members";
import { loadDemo } from "../../actions/demo";
import { optionalActor } from "../../platform/actor";
import * as demo from "../../data/demo";
import { DemoSection } from "../../components/demoSection";
import { saveDefaultAccess, saveJoinCode } from "../../actions/org";
import { AdminPage } from "../../components/adminPage";
import { adminRestoreDocument, adminTransferDocument } from "../../actions/documents";
import { nowMs } from "../../platform/clock";
import * as documents from "../../data/documents";
import * as members from "../../data/members";
import type { Person } from "../../data/members";
import * as org from "../../data/org";
import { isGuest } from "../../lib/policy";
import { Counts, Recovery, type OwnerChoice } from "../../components/counts";
import {
  defaultAccessForm,
  joinCodeForm,
  loadDemoForm,
  peopleActionForms,
  peopleRoleForms,
  recoveryRestoreForms,
  transferForms,
  viewAsForms,
} from "../forms";
import { adminData, errorText } from "./load";

const RECOVERY_ERRORS: Record<string, string> = {
  not_active: "Choose an active member as the new owner.",
  is_owner: "That person already owns the document.",
  bad_id: "Choose a member.",
};

function recoveryError(message: string): string {
  for (const code of message.split(",")) {
    const text = RECOVERY_ERRORS[code.trim()];
    if (text) return text;
  }
  return "That did not work. Try again.";
}

export const access = "authenticated";
export const metadata = { title: "Admin" };

export default async function Admin(props: PageProps) {
  const approve = useFormState(approveMember);
  const role = useFormState(setMemberRole);
  const deactivate = useFormState(deactivateMember);
  const reactivate = useFormState(reactivateMember);
  const code = useFormState(saveJoinCode);
  const level = useFormState(saveDefaultAccess);
  const viewAs = useFormState(startViewAs);
  const loaded = useFormState(loadDemo);
  const restored = useFormState(adminRestoreDocument);
  const transferred = useFormState(adminTransferDocument);
  // After "View as" the actor is the demo member, who may not see this page: confirm and link on.
  if (viewAs.result) {
    return (
      <div className="narrow">
        <h1 className="page-title">Viewing as a demo member</h1>
        <p>Everything you do is now recorded as the demo member. Use "Return to your account" at the top to stop.</p>
        <p>
          <a href="/home/" className="button primary">
            Continue to their documents
          </a>
        </p>
      </div>
    );
  }
  const d = await adminData(props, 1);
  if (d === null) notFound();
  const actor = await optionalActor(props);
  if (actor === null) notFound();
  const ds = await demo.status(actor);
  let stateText = "Demo data: not loaded";
  // A run the platform cut short leaves it partly loaded; loading again finishes it.
  if (ds.state === "partial") stateText = "Demo data: partly loaded. Load demo data again to finish.";
  if (ds.state === "loaded") stateText = "Demo data: loaded";
  let peopleError = "";
  if (approve.error) peopleError = errorText(approve.error.message);
  if (role.error) peopleError = errorText(role.error.message);
  if (deactivate.error) peopleError = errorText(deactivate.error.message);
  if (reactivate.error) peopleError = errorText(reactivate.error.message);
  // Counts and recovery (each call writes its own audit row, rule 15). Nothing here reads a body.
  const now = nowMs();
  const counts = await org.adminCounts(actor, now);
  const lists = await documents.adminListDocuments(actor, now);
  let people: Person[] = [];
  try {
    people = await members.listActive(actor);
  } catch (e) {
    people = [];
  }
  const owners: OwnerChoice[] = [];
  for (const p of people) {
    if (isGuest({ memberId: p.id, orgRole: p.orgRole, status: p.status })) continue;
    owners.push({ id: p.id, name: p.displayName });
  }
  let recoveryMessage = "";
  if (restored.result) recoveryMessage = "The document was restored to its owner.";
  if (transferred.result) recoveryMessage = "Ownership was transferred.";
  let recoveryErrorText = "";
  if (restored.error) recoveryErrorText = recoveryError(restored.error.message);
  if (transferred.error) recoveryErrorText = recoveryError(transferred.error.message);
  const demoError = loaded.error ? loaded.error.message : viewAs.error ? viewAs.error.message : "";
  const r = d.rail;
  return (
    <AdminPage
      rail={{ active: "org", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      people={d.people}
      meId={d.meId}
      page={d.page}
      pages={d.pages}
      peopleError={peopleError}
      roleForms={peopleRoleForms(d.people)}
      actionForms={peopleActionForms(d.people)}
      joinCodeForm={joinCodeForm(d.joinCode, code.error ? errorText(code.error.message) : "")}
      accessForm={defaultAccessForm(d.defaultAccess, level.error ? errorText(level.error.message) : "")}
      extra={
        <div className="admin-extra">
          <Counts counts={counts} />
          <Recovery
            orphaned={lists.orphaned}
            trashed={lists.trashed}
            nowMs={now}
            message={recoveryMessage}
            error={recoveryErrorText}
            transferForms={transferForms(lists.orphaned, owners)}
            restoreForms={recoveryRestoreForms(lists.trashed)}
          />
          <DemoSection stateText={stateText} members={ds.members} error={demoError} loadForm={loadDemoForm()} viewAsForms={viewAsForms(ds.members)} />
        </div>
      }
    />
  );
}
