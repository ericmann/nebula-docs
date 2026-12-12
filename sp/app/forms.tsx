// The bound forms of the server-rendered fragments (docs/SPEC.md 4; PLAN P1-10): sp/components/ imports sp/lib/
// only, so every <form action={...}> it shows is built here, beside the pages, and handed down as a render function
// (the pattern of sp/app/layout.tsx and ActingBar). The compiler refuses a function passed as a prop (F4001), so the
// pages call these and pass the elements: one element, or one per row in the order of the rows. Markup, classes and
// copy are the fragments' own, moved as they were.
import { config } from "../lib/config";
import { isDeactivatedStatus, isPendingStatus, orgRoleLabel, roleLabel } from "../lib/policy";
import type { Access, GrantRole, OrgRole, VersionRow } from "../lib/types";
import { loadDemo } from "../actions/demo";
import {
  adminRestoreDocument,
  adminTransferDocument,
  deleteDocumentForever,
  moveDocument,
  renameDocument,
  restoreDocument,
  starDocument,
  trashDocument,
  unstarDocument,
} from "../actions/documents";
import { createFolder, moveFolder, renameFolder, trashFolder } from "../actions/folders";
import { shareFolderRemove, shareFolderSet, shareRemoveGrant, shareSetGrant } from "../actions/grants";
import { approveMember, deactivateMember, reactivateMember, setMemberRole, startViewAs } from "../actions/members";
import { saveDefaultAccess, saveJoinCode } from "../actions/org";
import { copyVersion, nameVersion, restoreVersion } from "../actions/snapshots";
import { AddFields, type AccessItem, type AccessKind, type PersonChoice } from "../components/accessTable";
import type { OwnerChoice, RecoveryItem } from "../components/counts";
import type { DemoMemberRow } from "../components/demoSection";
import type { DocRowItem, FolderChoice } from "../components/docRow";
import type { TrashItem } from "../components/listView";
import type { PeopleRow } from "../components/peopleTable";

const ROLES: OrgRole[] = ["admin", "member", "guest"];
const GRANT_ROLES: GrantRole[] = ["viewer", "commenter", "editor"];

// The "More" panel of a row of the documents table: rename, move, star or unstar, trash.
export function docRowMore(d: DocRowItem, folders: FolderChoice[]): JSX.Element {
  const id = String(d.id);
  return (
    <div className="more-panel">
      {d.canShare ? (
        <a href={"/d/" + id + "/share/"} className="button" aria-label={"Share " + d.title}>
          Share
        </a>
      ) : null}
      {d.canEdit ? (
        <form action={renameDocument} className="stack">
          <input type="hidden" name="documentId" value={id} />
          <label>
            Rename
            <input type="text" name="title" defaultValue={d.title} maxLength={config.limits.titleMax} />
          </label>
          <button type="submit" aria-label={"Rename " + d.title}>
            Rename
          </button>
        </form>
      ) : null}
      {d.canTrash ? (
        <form action={moveDocument} className="stack">
          <input type="hidden" name="documentId" value={id} />
          <label>
            Move to folder
            <select name="folderId" defaultValue="0">
              <option value="0">Home (no folder)</option>
              {folders.map((f) => (
                <option value={String(f.id)}>{f.label}</option>
              ))}
            </select>
          </label>
          <button type="submit" aria-label={"Move " + d.title}>
            Move
          </button>
        </form>
      ) : null}
      {d.starred ? (
        <form action={unstarDocument}>
          <input type="hidden" name="documentId" value={id} />
          <button type="submit" aria-label={"Unstar " + d.title}>
            Unstar
          </button>
        </form>
      ) : (
        <form action={starDocument}>
          <input type="hidden" name="documentId" value={id} />
          <button type="submit" aria-label={"Star " + d.title}>
            Star
          </button>
        </form>
      )}
      {d.canTrash ? (
        <form action={trashDocument}>
          <input type="hidden" name="documentId" value={id} />
          <button type="submit" className="danger" aria-label={"Move " + d.title + " to trash"}>
            Move to trash
          </button>
        </form>
      ) : null}
    </div>
  );
}

// One "More" panel per row, in the order of rows.
export function docRowMores(rows: DocRowItem[], folders: FolderChoice[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const d of rows) out.push(docRowMore(d, folders));
  return out;
}

// "New folder" on /home/ (with the error under it).
export function newFolderForm(parentId: number, error: string): JSX.Element {
  return (
  <form action={createFolder} className="stack more-panel">
    <input type="hidden" name="parentId" value={String(parentId)} />
    <label>
      Folder name
      <input type="text" name="name" required maxLength={config.limits.titleMax} />
    </label>
    <button type="submit">Create folder</button>
    {error ? <p role="alert">{error}</p> : null}
  </form>
  );
}

// The folder page's "New folder" form (no error line there).
export function folderCreateForm(folderId: number): JSX.Element {
  const id = String(folderId);
  return (
    <form action={createFolder} className="stack more-panel">
      <input type="hidden" name="parentId" value={id} />
      <label>
        Folder name
        <input type="text" name="name" required maxLength={config.limits.titleMax} />
      </label>
      <button type="submit">Create folder</button>
    </form>
  );
}

// The folder owner's panel: rename, move, trash.
export function folderManagePanel(folderId: number, name: string, choices: FolderChoice[]): JSX.Element {
  const id = String(folderId);
  return (
    <div className="more-panel">
      <form action={renameFolder} className="stack">
        <input type="hidden" name="folderId" value={id} />
        <label>
          Rename
          <input type="text" name="name" defaultValue={name} maxLength={config.limits.titleMax} />
        </label>
        <button type="submit">Rename</button>
      </form>
      <form action={moveFolder} className="stack">
        <input type="hidden" name="folderId" value={id} />
        <label>
          Move into
          <select name="parentId" defaultValue="0">
            <option value="0">Top level</option>
            {choices.map((c) => (
              <option value={String(c.id)}>{c.label}</option>
            ))}
          </select>
        </label>
        <button type="submit">Move</button>
      </form>
      <form action={trashFolder}>
        <input type="hidden" name="folderId" value={id} />
        <button type="submit" className="danger">
          Move to trash
        </button>
      </form>
    </div>
  );
}

// The trash: one Restore form per row.
export function trashRestoreForms(rows: TrashItem[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const r of rows) {
    out.push(
      <form action={restoreDocument} className="row-form">
        <input type="hidden" name="documentId" value={String(r.id)} />
        <button type="submit" aria-label={"Restore " + r.title}>
          Restore
        </button>
      </form>,
    );
  }
  return out;
}

// The trash: one "Delete forever" confirmation form per row.
export function trashDeleteForms(rows: TrashItem[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const r of rows) {
    out.push(
      <form action={deleteDocumentForever} className="stack more-panel">
        <input type="hidden" name="documentId" value={String(r.id)} />
        <p>Delete "{r.title}" forever? This cannot be undone.</p>
        <button type="submit" className="danger">
          Yes, delete forever
        </button>
      </form>,
    );
  }
  return out;
}

// The admin people table: the role form of each row.
export function peopleRoleForms(people: PeopleRow[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const p of people) {
    out.push(
      <form action={setMemberRole} className="row-form">
        <input type="hidden" name="memberId" value={String(p.id)} />
        <select name="orgRole" aria-label={"Role for " + p.displayName} defaultValue={p.orgRole}>
          {ROLES.map((r) => (
            <option value={r}>{orgRoleLabel(r)}</option>
          ))}
        </select>
        <button type="submit" className="ghost" aria-label={"Save role for " + p.displayName}>
          Save
        </button>
      </form>,
    );
  }
  return out;
}

// The admin people table: the Action cell of one row (approve a pending member, reactivate, or deactivate).
function peopleAction(p: PeopleRow): JSX.Element {
  const id = String(p.id);
  if (isPendingStatus(p.status)) {
    return (
      <form action={approveMember} className="row-form">
        <input type="hidden" name="memberId" value={id} />
        <label className="inline">
          <span className="visually-hidden">Approve {p.displayName} as</span>
          <select name="orgRole" aria-label={"Approve " + p.displayName + " as"} defaultValue="member">
            <option value="member">Member</option>
            <option value="guest">Guest</option>
          </select>
        </label>
        <button type="submit" aria-label={"Approve " + p.displayName}>
          Approve
        </button>
      </form>
    );
  }
  if (isDeactivatedStatus(p.status)) {
    return (
      <form action={reactivateMember} className="row-form">
        <input type="hidden" name="memberId" value={id} />
        <button type="submit" aria-label={"Reactivate " + p.displayName}>
          Reactivate
        </button>
      </form>
    );
  }
  return (
    <form action={deactivateMember} className="row-form">
      <input type="hidden" name="memberId" value={id} />
      <button type="submit" aria-label={"Deactivate " + p.displayName}>
        Deactivate
      </button>
    </form>
  );
}

// The Action cell of each row.
export function peopleActionForms(people: PeopleRow[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const p of people) out.push(peopleAction(p));
  return out;
}

// The organization settings: the join code.
export function joinCodeForm(joinCode: string, codeError: string): JSX.Element {
  return (
    <form action={saveJoinCode} className="stack narrow-form">
      <label>
        Join code ({String(config.join.codeMinLength)} characters or more)
        <input id="joinCode" name="joinCode" type="text" required aria-describedby={codeError ? "joinCode-error" : undefined} aria-invalid={codeError ? "true" : undefined} defaultValue={joinCode} minLength={config.join.codeMinLength} maxLength={config.limits.titleMax} />
      </label>
      {codeError ? (
        <p role="alert" id="joinCode-error">
          {codeError}
        </p>
      ) : null}
      <div>
        <button type="submit">Save join code</button>
      </div>
    </form>
  );
}

// The organization settings: the access new documents start with.
export function defaultAccessForm(defaultAccess: Access, accessError: string): JSX.Element {
  return (
    <form action={saveDefaultAccess} className="stack narrow-form">
      <label>
        New documents start as
        <select id="defaultAccess" name="access" aria-describedby={accessError ? "defaultAccess-error" : undefined} defaultValue={defaultAccess}>
          <option value="none">Private to the owner</option>
          <option value="viewer">Everyone can view</option>
          <option value="commenter">Everyone can comment</option>
        </select>
      </label>
      {accessError ? (
        <p role="alert" id="defaultAccess-error">
          {accessError}
        </p>
      ) : null}
      <div>
        <button type="submit">Save default access</button>
      </div>
    </form>
  );
}

// The admin demo section: "Load demo data".
export function loadDemoForm(): JSX.Element {
  return (
    <form action={loadDemo} className="row-form">
      <button type="submit">Load demo data</button>
    </form>
  );
}

// The admin demo section: one "View as" form per member (the section shows it only for an active member).
export function viewAsForms(members: DemoMemberRow[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const m of members) {
    out.push(
      <form action={startViewAs} className="row-form">
        <input type="hidden" name="memberId" value={String(m.id)} />
        <button type="submit">{"View as " + m.displayName}</button>
      </form>,
    );
  }
  return out;
}

// The admin document recovery: one transfer form per orphaned document.
export function transferForms(orphaned: RecoveryItem[], owners: OwnerChoice[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const d of orphaned) {
    out.push(
      <form action={adminTransferDocument} className="row-form">
        <input type="hidden" name="documentId" value={String(d.id)} />
        <select name="memberId" required defaultValue="" aria-label={"New owner of " + d.title}>
          <option value="">Choose a member</option>
          {owners.map((o) => (
            <option value={String(o.id)}>{o.name}</option>
          ))}
        </select>
        <button type="submit" aria-label={"Transfer ownership of " + d.title}>
          Transfer ownership
        </button>
      </form>,
    );
  }
  return out;
}

// The admin document recovery: one restore form per trashed document.
export function recoveryRestoreForms(trashed: RecoveryItem[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const d of trashed) {
    out.push(
      <form action={adminRestoreDocument} className="row-form">
        <input type="hidden" name="documentId" value={String(d.id)} />
        <button type="submit" aria-label={"Restore " + d.title}>
          Restore
        </button>
      </form>,
    );
  }
  return out;
}

// The Change cell of a direct grant: a role select with Save, and Remove.
function accessChange(kind: AccessKind, targetId: string, r: AccessItem): JSX.Element {
  const memberId = String(r.memberId);
  const role: GrantRole = r.grantRole === null ? "viewer" : r.grantRole;
  if (kind === "folder") {
    return (
      <div className="access-change">
        <form action={shareFolderSet} className="row-form">
          <input type="hidden" name="folderId" value={targetId} />
          <input type="hidden" name="memberId" value={memberId} />
          <select name="role" aria-label={"Role for " + r.name} defaultValue={role}>
            {GRANT_ROLES.map((g) => (
              <option value={g}>{roleLabel(g)}</option>
            ))}
          </select>
          <button type="submit" aria-label={"Save the role for " + r.name}>
            Save
          </button>
        </form>
        <form action={shareFolderRemove} className="row-form">
          <input type="hidden" name="folderId" value={targetId} />
          <input type="hidden" name="memberId" value={memberId} />
          <button type="submit" className="danger" aria-label={"Remove " + r.name}>
            Remove
          </button>
        </form>
      </div>
    );
  }
  return (
    <div className="access-change">
      <form action={shareSetGrant} className="row-form">
        <input type="hidden" name="documentId" value={targetId} />
        <input type="hidden" name="memberId" value={memberId} />
        <select name="role" aria-label={"Role for " + r.name} defaultValue={role}>
          {GRANT_ROLES.map((g) => (
            <option value={g}>{roleLabel(g)}</option>
          ))}
        </select>
        <button type="submit" aria-label={"Save the role for " + r.name}>
          Save
        </button>
      </form>
      <form action={shareRemoveGrant} className="row-form">
        <input type="hidden" name="documentId" value={targetId} />
        <input type="hidden" name="memberId" value={memberId} />
        <button type="submit" className="danger" aria-label={"Remove " + r.name}>
          Remove
        </button>
      </form>
    </div>
  );
}

// The Change cell of each row (the table shows it only for an editable row).
export function accessChanges(kind: AccessKind, targetId: number, rows: AccessItem[]): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (const r of rows) out.push(accessChange(kind, String(targetId), r));
  return out;
}

// "Add a person" on a document or a folder.
export function addPersonForm(kind: AccessKind, targetId: number, choices: PersonChoice[]): JSX.Element {
  const id = String(targetId);
  if (kind === "folder") {
    return (
      <form action={shareFolderSet}>
        <input type="hidden" name="folderId" value={id} />
        <AddFields choices={choices} />
      </form>
    );
  }
  return (
    <form action={shareSetGrant}>
      <input type="hidden" name="documentId" value={id} />
      <AddFields choices={choices} />
    </form>
  );
}

// Version history: copy, restore and name the selected version, and the hidden nonce carrier of the preview.
export function versionCopyForm(docId: number, sel: VersionRow): JSX.Element {
  return (
    <form action={copyVersion}>
      <input type="hidden" name="documentId" value={String(docId)} />
      <input type="hidden" name="rev" value={String(sel.rev)} />
      <button type="submit" className="button">
        Make a copy
      </button>
    </form>
  );
}

export function versionRestoreForm(docId: number, sel: VersionRow): JSX.Element {
  return (
    <form action={restoreVersion}>
      <input type="hidden" name="documentId" value={String(docId)} />
      <input type="hidden" name="rev" value={String(sel.rev)} />
      <button type="submit" className="button primary">
        Restore this version
      </button>
    </form>
  );
}

export function versionNameForm(docId: number, sel: VersionRow): JSX.Element {
  return (
    <form action={nameVersion} className="history-name">
      <input type="hidden" name="documentId" value={String(docId)} />
      <input type="hidden" name="rev" value={String(sel.rev)} />
      <label>
        Name
        <input type="text" name="label" defaultValue={sel.kind === "named" ? sel.label : ""} maxLength={config.limits.titleMax} />
      </label>
      <button type="submit" className="button">
        Rename
      </button>
    </form>
  );
}

export function versionNonceForm(): JSX.Element {
  return (
    <form action={nameVersion} data-nebula-nonce="1" hidden>
      <button type="submit">Name</button>
    </form>
  );
}
