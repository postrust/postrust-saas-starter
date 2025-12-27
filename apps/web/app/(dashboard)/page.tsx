import Link from 'next/link';
import { auth } from '@/lib/auth';
import { data, TeamWithRole } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface TeamDisplay extends TeamWithRole {
  team: { id: string; name: string; slug: string };
}

export default async function DashboardPage() {
  const session = await auth();

  let userTeams: TeamDisplay[] = [];

  if (session?.postrustToken) {
    try {
      const teams = await data.getMyTeams(session.postrustToken);
      userTeams = teams.map(t => ({
        ...t,
        team: { id: t.id, name: t.name, slug: t.slug }
      }));
    } catch (error) {
      console.error('Failed to fetch teams:', error);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {session?.user?.name || session?.user?.email}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Teams</CardTitle>
            <CardDescription>Manage your teams</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{userTeams.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Projects</CardTitle>
            <CardDescription>Across all teams</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">0</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">API Keys</CardTitle>
            <CardDescription>Active keys</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">0</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Teams</CardTitle>
          <CardDescription>Teams you are a member of</CardDescription>
        </CardHeader>
        <CardContent>
          {userTeams.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-muted-foreground mb-4">You are not a member of any teams yet.</p>
              <Link href="/teams/new">
                <Button>Create your first team</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {userTeams.map((member) => (
                <Link
                  key={member.team.id}
                  href={`/teams/${member.team.slug}`}
                  className="flex items-center justify-between rounded-lg border p-4 hover:bg-accent"
                >
                  <div>
                    <p className="font-medium">{member.team.name}</p>
                    <p className="text-sm text-muted-foreground capitalize">{member.role}</p>
                  </div>
                  <svg
                    className="h-5 w-5 text-muted-foreground"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
