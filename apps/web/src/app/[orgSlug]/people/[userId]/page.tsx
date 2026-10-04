import { PersonProfile } from '@/components/people/person-profile';

export default async function PersonPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <PersonProfile key={userId} userId={userId} />;
}
