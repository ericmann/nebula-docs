// /d/[id]/share/ (docs/SPEC.md 6.3: doc.share, so anyone but the owner gets the 404 page; 6.6: the document shell's
// bar with "Back to document" and a centered column up to 760 px; docs/mock/Share.dc.html for content). General access
// for the organization, the people with access and why, adding a person, and ownership. Every change is a bound form.
import type { PageProps } from "spacepress/app";
import { notFound, redirect, useFormState } from "spacepress/app";
import { accessLabel, grantsAccess, isGuest } from "../../../../lib/policy";
import type { Access } from "../../../../lib/types";
import { optionalActor } from "../../../../platform/actor";
import { nowMs } from "../../../../platform/clock";
import * as documents from "../../../../data/documents";
import type { DocMeta } from "../../../../data/documents";
import * as grants from "../../../../data/grants";
import type { AccessRow } from "../../../../data/grants";
import * as members from "../../../../data/members";
import type { Person } from "../../../../data/members";
import * as org from "../../../../data/org";
import { shareRemoveGrant, shareSetGeneralAccess, shareSetGrant, transferDocument } from "../../../../actions/grants";
import { accessChanges, addPersonForm } from "../../../forms";
import { AccessTable, AddPerson, type PersonChoice } from "../../../../components/accessTable";

export const access = "authenticated";
export const metadata = { title: "Share" };

const ACCESS_LEVELS: Access[] = ["none", "viewer", "commenter", "editor"];

const MESSAGES: Record<string, string> = {
  not_active: "That person is not an active member of the organization.",
  is_owner: "That person already owns this document.",
  bad_role: "Choose a role.",
  bad_access: "Choose an access level.",
  bad_id: "Choose a person.",
  forbidden: "Only the owner can change who has access.",
};

function errorText(message: string): string {
  const out: string[] = [];
  for (const code of message.split(",")) {
    const text = MESSAGES[code.trim()];
    if (text) out.push(text);
  }
  if (out.length === 0) return "That did not work. Try again.";
  return out.join(" ");
}

function guestLabel(p: Person): string {
  if (isGuest({ memberId: p.id, orgRole: p.orgRole, status: p.status })) return p.displayName + " (guest)";
  return p.displayName + " (member)";
}

export default async function SharePage(props: PageProps) {
  const setGrant = useFormState(shareSetGrant);
  const removeGrant = useFormState(shareRemoveGrant);
  const general = useFormState(shareSetGeneralAccess);
  const transfer = useFormState(transferDocument);
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  const id = Number(props.params.id);
  if (!Number.isInteger(id)) notFound();
  if (id < 1) notFound();
  // After a transfer the actor no longer owns the document, so this page is no longer theirs.
  if (transfer.result) redirect("/d/" + String(id) + "/");
  const now = nowMs();
  let meta: DocMeta | null = null;
  try {
    meta = await documents.meta(actor, id, now);
  } catch (e) {
    notFound();
  }
  if (meta === null) notFound();
  if (!meta.caps.share) notFound();
  let rows: AccessRow[] = [];
  try {
    rows = await grants.listAccess(actor, id, now);
  } catch (e) {
    notFound();
  }
  const row = await documents.getRow(id);
  if (row === null) notFound();
  const o = await org.find();
  const orgName = o ? o.name : "your organization";
  let people: Person[] = [];
  try {
    people = await members.listActive(actor);
  } catch (e) {
    people = [];
  }
  const listed = new Set<number>();
  for (const r of rows) listed.add(r.memberId);
  const addChoices: PersonChoice[] = [];
  const transferChoices: PersonChoice[] = [];
  for (const p of people) {
    if (!listed.has(p.id)) addChoices.push({ id: p.id, label: guestLabel(p) });
    if (p.id === meta.ownerId) continue;
    if (isGuest({ memberId: p.id, orgRole: p.orgRole, status: p.status })) continue;
    transferChoices.push({ id: p.id, label: p.displayName });
  }
  let message = "";
  if (setGrant.result) message = "Access saved.";
  if (removeGrant.result) message = "Access removed.";
  if (general.result) message = "Access for everyone saved.";
  let error = "";
  if (setGrant.error) error = errorText(setGrant.error.message);
  if (removeGrant.error) error = errorText(removeGrant.error.message);
  if (general.error) error = errorText(general.error.message);
  if (transfer.error) error = errorText(transfer.error.message);
  const docId = String(id);
  // Nobody but the owner is listed and the organization has no general access.
  let onlyOwner = !grantsAccess(row.generalAccess);
  for (const r of rows) {
    if (r.memberId !== meta.ownerId) onlyOwner = false;
  }
  const owned = meta.ownerId === actor.memberId;
  return (
    <div className="document">
      <header className="topbar">
        <div className="topbar-left">
          <a href={"/d/" + docId + "/"} className="button ghost">
            Back to document
          </a>
          <span className="muted nowrap">{meta.title}</span>
        </div>
      </header>
      <div className="document-body">
        <div className="document-column share">
          <h1 className="page-title">{"Share \"" + meta.title + "\""}</h1>
          {message !== "" ? (
            <p role="status" className="notice">
              {message}
            </p>
          ) : null}
          {error !== "" ? (
            <p role="alert" className="error-text">
              {error}
            </p>
          ) : null}
          <section aria-label="General access" className="section share-section">
            <h2 className="section-title">{"Everyone at " + orgName}</h2>
            <form action={shareSetGeneralAccess} className="form-line">
              <input type="hidden" name="documentId" value={docId} />
              <label className="share-field">
                Members who are not listed below
                <select name="access" defaultValue={row.generalAccess}>
                  {ACCESS_LEVELS.map((a) => (
                    <option value={a}>{accessLabel(a)}</option>
                  ))}
                </select>
              </label>
              <button type="submit" className="button primary">
                Save
              </button>
            </form>
            <p className="muted small">Guests never get access this way. A guest sees a document only when you add them by name.</p>
          </section>
          <section aria-label="People with access" className="section share-section">
            <h2 className="section-title">People with access</h2>
            <AccessTable kind="doc" rows={rows} meId={actor.memberId} empty="Only you can open this document." changes={accessChanges("doc", id, rows)} />
            {onlyOwner ? <p className="muted empty-state">Only you can open this document.</p> : null}
            <AddPerson form={addPersonForm("doc", id, addChoices)} />
          </section>
          <section aria-label="Ownership" className="section share-section">
            <h2 className="section-title">Ownership</h2>
            <p>{owned ? "You own this document. Only the owner can share it, move it to the trash, or delete it." : meta.ownerName + " owns this document."}</p>
            {transferChoices.length > 0 ? (
              <form action={transferDocument} className="form-line">
                <input type="hidden" name="documentId" value={docId} />
                <label className="share-field">
                  Transfer to
                  <select name="memberId" required defaultValue="">
                    <option value="">Choose a member</option>
                    {transferChoices.map((c) => (
                      <option value={String(c.id)}>{c.label}</option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="button">
                  Transfer ownership
                </button>
              </form>
            ) : (
              <p className="muted">There is nobody else to transfer this document to yet.</p>
            )}
            <p className="muted small">Every change on this page is recorded in the audit log with your name and the time.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
