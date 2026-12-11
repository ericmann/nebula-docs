import type { PageProps } from "spacepress/app";
import { notFound, useFormState } from "spacepress/app";
import { approveMember, deactivateMember, reactivateMember, setMemberRole, startViewAs } from "../../actions/members";
import { loadDemo } from "../../actions/demo";
import { optionalActor } from "../../platform/actor";
import * as demo from "../../data/demo";
import { DemoSection } from "../../components/demoSection";
import { saveDefaultAccess, saveJoinCode } from "../../actions/org";
import { AdminPage } from "../../components/adminPage";
import { adminData, errorText } from "./load";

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
  if (ds.state === "partial") stateText = "Demo data: partly loaded";
  if (ds.state === "loaded") stateText = "Demo data: loaded";
  let peopleError = "";
  if (approve.error) peopleError = errorText(approve.error.message);
  if (role.error) peopleError = errorText(role.error.message);
  if (deactivate.error) peopleError = errorText(deactivate.error.message);
  if (reactivate.error) peopleError = errorText(reactivate.error.message);
  const r = d.rail;
  return (
    <AdminPage
      rail={{ active: "org", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      people={d.people}
      meId={d.meId}
      page={d.page}
      pages={d.pages}
      joinCode={d.joinCode}
      defaultAccess={d.defaultAccess}
      peopleError={peopleError}
      codeError={code.error ? errorText(code.error.message) : ""}
      accessError={level.error ? errorText(level.error.message) : ""}
      extra={<DemoSection stateText={stateText} members={ds.members} error={loaded.error ? loaded.error.message : viewAs.error ? viewAs.error.message : ""} />}
    />
  );
}
