import { notFound } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@/lib/auth';
import { data, projects } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface TeamPageProps {
  params: { slug: string };
}

export default async function TeamPage({ params }: TeamPageProps) {
  const session = await auth();

  if (!session?.postrustToken) {
    notFound();
  }

  let team: {
    id: string;
    name: string;
    slug: string;
    logo: string | null;
  } | null = null;
  let teamProjects: any[] = [];
  let memberCount = 0;
  let planName = 'Free';

  try {
    // Get team overview (includes membership check, counts, and plan)
    const overviews = await data.getTeamOverview(session.postrustToken, params.slug);

    if (!overviews || overviews.length === 0) {
      notFound();
    }

    const overview = overviews[0];
    team = {
      id: overview.team_id,
      name: overview.team_name,
      slug: overview.team_slug,
      logo: overview.team_logo,
    };
    memberCount = overview.member_count;
    planName = overview.plan_name;

    // Get projects via Postrust
    const projectList = await projects.list(session.postrustToken, overview.team_id);
    teamProjects = projectList;
  } catch (error) {
    console.error('Failed to fetch team:', error);
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{team.name}</h1>
          <p className="text-muted-foreground">/{team.slug}</p>
        </div>
        <Link href={`/teams/${team.slug}/settings`}>
          <Button variant="outline">Settings</Button>
        </Link>
      </div>

      <div className="flex gap-4 border-b pb-4">
        <Link
          href={`/teams/${team.slug}`}
          className="text-sm font-medium border-b-2 border-primary pb-4 -mb-4"
        >
          Overview
        </Link>
        <Link
          href={`/teams/${team.slug}/projects`}
          className="text-sm text-muted-foreground hover:text-foreground pb-4 -mb-4"
        >
          Projects
        </Link>
        <Link
          href={`/teams/${team.slug}/members`}
          className="text-sm text-muted-foreground hover:text-foreground pb-4 -mb-4"
        >
          Members
        </Link>
        <Link
          href={`/teams/${team.slug}/billing`}
          className="text-sm text-muted-foreground hover:text-foreground pb-4 -mb-4"
        >
          Billing
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Projects</CardTitle>
            <CardDescription>Active projects in this team</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{teamProjects.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Members</CardTitle>
            <CardDescription>Team members</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{memberCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Plan</CardTitle>
            <CardDescription>Current subscription</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{planName}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Projects</CardTitle>
            <CardDescription>Latest projects in this team</CardDescription>
          </div>
          <Link href={`/teams/${team.slug}/projects/new`}>
            <Button size="sm">New Project</Button>
          </Link>
        </CardHeader>
        <CardContent>
          {teamProjects.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-muted-foreground mb-4">No projects yet.</p>
              <Link href={`/teams/${team.slug}/projects/new`}>
                <Button variant="outline">Create your first project</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {teamProjects.slice(0, 5).map((project) => (
                <Link
                  key={project.id}
                  href={`/teams/${team.slug}/projects/${project.id}`}
                  className="flex items-center justify-between rounded-lg border p-4 hover:bg-accent"
                >
                  <div>
                    <p className="font-medium">{project.name}</p>
                    {project.description && (
                      <p className="text-sm text-muted-foreground">{project.description}</p>
                    )}
                  </div>
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      project.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {project.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
