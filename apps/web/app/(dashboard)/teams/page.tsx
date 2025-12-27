import Link from 'next/link';
import { auth } from '@/lib/auth';
import { data, TeamWithRole } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface TeamDisplay extends TeamWithRole {
  team: { id: string; name: string; slug: string; logo: string | null };
}

export default async function TeamsPage() {
  const session = await auth();

  let userTeams: TeamDisplay[] = [];

  if (session?.postrustToken) {
    try {
      const teams = await data.getMyTeams(session.postrustToken);
      userTeams = teams.map(t => ({
        ...t,
        team: { id: t.id, name: t.name, slug: t.slug, logo: t.logo }
      }));
    } catch (error) {
      console.error('Failed to fetch teams:', error);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Teams</h1>
          <p className="text-muted-foreground">Manage your teams and memberships</p>
        </div>
        <Link href="/teams/new">
          <Button>Create Team</Button>
        </Link>
      </div>

      {userTeams.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="rounded-full bg-muted p-3 mb-4">
              <svg
                className="h-6 w-6 text-muted-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold">No teams yet</h3>
            <p className="text-muted-foreground text-center max-w-sm mt-1">
              Create a team to start collaborating with others and managing projects.
            </p>
            <Link href="/teams/new" className="mt-4">
              <Button>Create your first team</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {userTeams.map((member) => (
            <Link key={member.team.id} href={`/teams/${member.team.slug}`}>
              <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    {member.team.logo ? (
                      <img
                        src={member.team.logo}
                        alt={member.team.name}
                        className="h-10 w-10 rounded-md object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                        <span className="text-primary font-semibold">
                          {member.team.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div>
                      <CardTitle className="text-base">{member.team.name}</CardTitle>
                      <CardDescription className="capitalize">{member.role}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">/{member.team.slug}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
