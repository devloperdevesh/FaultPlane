import RoutePage from "@/components/layout/RoutePage";
import AccountSettings from "@/components/settings/AccountSettings";
import PasswordUpdateForm from "@/components/settings/PasswordUpdateForm";

export default function SettingsPage() {
  return (
    <RoutePage
      eyebrow="Control"
      title="Settings"
      description="Manage your account, appearance, and sign-in credentials."
    >
      <div className="space-y-6">
        <AccountSettings />
        <PasswordUpdateForm />
      </div>
    </RoutePage>
  );
}
