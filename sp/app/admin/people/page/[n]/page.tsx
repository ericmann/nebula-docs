import type { PageProps } from "spacepress/app";
import { notFound, useFormState } from "spacepress/app";
import { approveMember, deactivateMember, reactivateMember, setMemberRole } from "../../../../../actions/members";
import { saveDefaultAccess, saveJoinCode } from "../../../../../actions/org";
import { AdminPage } from "../../../../../components/adminPage";
import { defaultAccessForm, joinCodeForm, peopleActionForms, peopleRoleForms } from "../../../../forms";
import { adminData, errorText } from "../../../load";

export const access = "authenticated";
export const metadata = { title: "Admin" };

export default async function AdminPeoplePage(props: PageProps) {
  const approve = useFormState(approveMember);
  const role = useFormState(setMemberRole);
  const deactivate = useFormState(deactivateMember);
  const reactivate = useFormState(reactivateMember);
  const code = useFormState(saveJoinCode);
  const level = useFormState(saveDefaultAccess);
  const n = Number(props.params.n);
  if (!Number.isInteger(n)) notFound();
  if (n < 1) notFound();
  const d = await adminData(props, n);
  if (d === null) notFound();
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
      peopleError={peopleError}
      roleForms={peopleRoleForms(d.people)}
      actionForms={peopleActionForms(d.people)}
      joinCodeForm={joinCodeForm(d.joinCode, code.error ? errorText(code.error.message) : "")}
      accessForm={defaultAccessForm(d.defaultAccess, level.error ? errorText(level.error.message) : "")}
    />
  );
}
