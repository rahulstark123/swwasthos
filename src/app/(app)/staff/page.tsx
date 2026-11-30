import { Card, CardHeader, Icon, PageHeader } from "@/components/app/ui";
import StaffDirectory from "@/components/app/staff-directory";
import { permissions, roleLabels, type RoleKey } from "@/lib/mock-data";

export const metadata = { title: "Staff | Swwasth OS" };

const roles = Object.keys(roleLabels) as RoleKey[];

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function StaffPage() {
  return (
    <>
      <PageHeader
        eyebrow="Team and access"
        title="Staff and roles"
        description="Invite doctors and front-desk staff, and control what each role can see and do."
      />

      <StaffDirectory />

      <Card>
        <CardHeader title="What each role can do" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <caption className="sr-only">Permissions by role. A tick means the role can do this.</caption>
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Permission</th>
                {roles.map((r) => (
                  <th key={r} scope="col" className="px-gutter-md py-gutter-sm text-center font-semibold">
                    {roleLabels[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface">
              {permissions.map((perm) => (
                <tr key={perm.label}>
                  <th scope="row" className="px-gutter-lg py-gutter-md text-left font-normal">{perm.label}</th>
                  {roles.map((r) => (
                    <td key={r} className="px-gutter-md py-gutter-md text-center">
                      {perm.grants[r] ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <Icon name="check_circle" className="text-title-md" />
                          <span className="sr-only">Allowed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-on-surface-variant">
                          <Icon name="block" className="text-title-md" />
                          <span className="sr-only">Not allowed</span>
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-outline-variant px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">
          Access is enforced by the server once the backend is connected. This table shows the intended rules.
        </p>
      </Card>
    </>
  );
}
