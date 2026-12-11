// The /admin/ page body shared by /admin/ and /admin/people/page/[n]/.
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { OrgSettings, PeopleTable, type PeopleRow } from "./peopleTable";
import type { Access } from "../lib/types";

export type AdminPageProps = {
  rail: RailProps;
  people: PeopleRow[];
  meId: number;
  page: number;
  pages: number;
  joinCode: string;
  defaultAccess: Access;
  peopleError: string;
  codeError: string;
  accessError: string;
  extra?: JSX.Element;
};

export function AdminPage(props: AdminPageProps) {
  return (
    <LibraryShell rail={props.rail} title="Admin">
      <div className="admin">
        {props.extra ? props.extra : null}
        <PeopleTable people={props.people} meId={props.meId} page={props.page} pages={props.pages} error={props.peopleError} />
        <OrgSettings joinCode={props.joinCode} defaultAccess={props.defaultAccess} codeError={props.codeError} accessError={props.accessError} />
      </div>
    </LibraryShell>
  );
}
