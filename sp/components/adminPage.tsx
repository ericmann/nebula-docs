// The /admin/ page body shared by /admin/ and /admin/people/page/[n]/.
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { OrgSettings, PeopleTable, type PeopleRow } from "./peopleTable";

export type AdminPageProps = {
  rail: RailProps;
  people: PeopleRow[];
  meId: number;
  page: number;
  pages: number;
  peopleError: string;
  extra?: JSX.Element;
  // The bound forms, built by the page (sp/app/forms.tsx): per person, in the order of people, and the two settings.
  roleForms: JSX.Element[];
  actionForms: JSX.Element[];
  joinCodeForm: JSX.Element;
  accessForm: JSX.Element;
};

export function AdminPage(props: AdminPageProps) {
  return (
    <LibraryShell rail={props.rail} title="Admin">
      <div className="admin">
        {props.extra ? props.extra : null}
        <PeopleTable people={props.people} meId={props.meId} page={props.page} pages={props.pages} error={props.peopleError} roleForms={props.roleForms} actionForms={props.actionForms} />
        <OrgSettings joinCodeForm={props.joinCodeForm} accessForm={props.accessForm} />
      </div>
    </LibraryShell>
  );
}
