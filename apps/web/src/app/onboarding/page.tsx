import { AuthFrame } from '@/components/auth/auth-frame';
import { CreateOrganizationForm } from '@/components/auth/invitation';

export default function OnboardingPage() {
  return (
    <AuthFrame>
      <CreateOrganizationForm />
    </AuthFrame>
  );
}
