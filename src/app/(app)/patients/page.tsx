import PatientsScreen from "@/components/app/patients-screen";

export const metadata = { title: "Patients | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function PatientsPage() {
  return <PatientsScreen />;
}
