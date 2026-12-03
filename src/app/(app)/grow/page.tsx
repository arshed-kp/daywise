import type { Metadata } from "next";
import { Suspense, lazy } from "react";
import {
  addDays,
  format,
  isToday,
  startOfDay,
  subDays
} from "date-fns";
import {
  BookOpen,
  CalendarCheck2,
  Clock3,
  Flame,
  Pause,
  Play,
  Sprout,
  Target,
  Timer
} from "lucide-react";
import {
  createGrowSkillAction,
  deleteGrowActivityAction,
  deleteGrowSkillAction,
  logGrowActivityAction,
  toggleGrowSkillAction,
  updateGrowSkillAction
} from "@/actions/grow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, toDateInputValue } from "@/lib/dates";
import { percent } from "@/lib/utils";

const GrowChart = lazy(() =>
  import("@/components/charts/grow-chart").then((mod) => ({
    default: mod.GrowChart
  }))
);

function GrowChartWrapper({ data }: { data: { day: string; minutes: number }[] }) {
  return (
    <Suspense fallback={<div className="h-[220px] w-full animate-pulse bg-muted/30 rounded-xl" />}>
      <GrowChart data={data} />
    </Suspense>
  );
}

export const metadata: Metadata = {
  title: "GROW"
};

const skillCategories = [
  "Skill",
  "Career",
  "Language",
  "Health",
  "Creative",
  "Finance",
  "Technology",
  "Other"
];

type SkillForLog = {
  id: string;
  title: string;
  dailyMinutes: number;
};

function LogSessionDialog({
  skills,
  defaultSkillId,
  triggerLabel = "Log learning",
  triggerVariant = "default" as const,
  triggerSize = "sm" as const
}: {
  skills: SkillForLog[];
  defaultSkillId?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "ghost" | "secondary";
  triggerSize?: "sm" | "default" | "icon";
}) {
  const suffix = defaultSkillId ?? "global";

  return (
    <FormDialog
      triggerLabel={triggerLabel}
      triggerIcon="plus"
      triggerVariant={triggerVariant}
      triggerSize={triggerSize}
      title="Log a learning session"
      description="A small session still counts. Record what you actually did."
      action={logGrowActivityAction}
      submitLabel="Save session"
    >
      {defaultSkillId ? (
        <input type="hidden" name="skillId" value={defaultSkillId} />
      ) : (
        <div className="space-y-2">
          <Label>Skill</Label>
          <Select name="skillId" defaultValue={skills[0]?.id}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a skill" />
            </SelectTrigger>
            <SelectContent>
              {skills.map((skill) => (
                <SelectItem key={skill.id} value={skill.id}>
                  {skill.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor={`session-title-${suffix}`}>What did you do?</Label>
        <Input
          id={`session-title-${suffix}`}
          name="title"
          placeholder="Practiced vocabulary, read a chapter, solved problems..."
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`session-minutes-${suffix}`}>Minutes</Label>
          <Input
            id={`session-minutes-${suffix}`}
            name="minutes"
            type="number"
            min="1"
            max="1440"
            defaultValue={skills.find((skill) => skill.id === defaultSkillId)?.dailyMinutes ?? 20}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`session-date-${suffix}`}>Date</Label>
          <Input
            id={`session-date-${suffix}`}
            name="date"
            type="date"
            defaultValue={toDateInputValue(new Date())}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`session-notes-${suffix}`}>Notes</Label>
        <Textarea
          id={`session-notes-${suffix}`}
          name="notes"
          placeholder="Optional reflection or next step"
          className="min-h-[70px]"
        />
      </div>
    </FormDialog>
  );
}

export default async function GrowPage() {
  const user = await requireUser();
  const now = new Date();
  const lastSevenStart = startOfDay(subDays(now, 6));
  const last120Start = startOfDay(subDays(now, 120));

  const [skills, recentActivities, weekActivities, activityDates] = await Promise.all([
    db.growSkill.findMany({
      where: { userId: user.id },
      include: {
        _count: { select: { activities: true } },
        activities: { orderBy: { date: "desc" }, take: 1 }
      },
      orderBy: [{ active: "desc" }, { createdAt: "desc" }]
    }),
    db.growActivity.findMany({
      where: { userId: user.id },
      include: { skill: { select: { title: true } } },
      orderBy: { date: "desc" },
      take: 12
    }),
    db.growActivity.findMany({
      where: { userId: user.id, date: { gte: lastSevenStart } },
      select: { minutes: true, date: true, skillId: true }
    }),
    db.growActivity.findMany({
      where: { userId: user.id, date: { gte: last120Start } },
      select: { date: true }
    })
  ]);

  const activeSkills = skills.filter((skill) => skill.active);
  const activeSkillList: SkillForLog[] = activeSkills.map((skill) => ({
    id: skill.id,
    title: skill.title,
    dailyMinutes: skill.dailyMinutes
  }));

  const weekMinutes = weekActivities.reduce((sum, activity) => sum + activity.minutes, 0);
  const todayMinutes = weekActivities
    .filter((activity) => isToday(activity.date))
    .reduce((sum, activity) => sum + activity.minutes, 0);
  const weekTarget = activeSkills.reduce((sum, skill) => sum + skill.dailyMinutes * 7, 0);
  const dailyTarget = activeSkills.reduce((sum, skill) => sum + skill.dailyMinutes, 0);
  const weekProgress = percent(weekMinutes, weekTarget);

  const activityDayKeys = new Set(activityDates.map((activity) => format(activity.date, "yyyy-MM-dd")));
  let streak = 0;
  let cursor = startOfDay(now);
  if (!activityDayKeys.has(format(cursor, "yyyy-MM-dd"))) {
    cursor = subDays(cursor, 1);
  }
  while (activityDayKeys.has(format(cursor, "yyyy-MM-dd"))) {
    streak += 1;
    cursor = subDays(cursor, 1);
  }

  const chartData = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(lastSevenStart, index);
    const key = format(date, "yyyy-MM-dd");
    return {
      day: format(date, "EEE"),
      minutes: weekActivities
        .filter((activity) => format(activity.date, "yyyy-MM-dd") === key)
        .reduce((sum, activity) => sum + activity.minutes, 0)
    };
  });

  const skillWeekMinutes = new Map<string, number>();
  for (const activity of weekActivities) {
    skillWeekMinutes.set(
      activity.skillId,
      (skillWeekMinutes.get(activity.skillId) ?? 0) + activity.minutes
    );
  }

  const activeDays = new Set(
    weekActivities.map((activity) => format(activity.date, "yyyy-MM-dd"))
  ).size;

  return (
    <div className="page-shell">
      <PageHeader
        title="GROW"
        description="Turn small, repeated learning into visible progress — without turning it into pressure."
      >
        <FormDialog
          triggerLabel="Add skill"
          triggerIcon="plus"
          title="Add a skill"
          description="Choose something you want to practice consistently."
          action={createGrowSkillAction}
          submitLabel="Add skill"
        >
          <div className="space-y-2">
            <Label htmlFor="grow-title">Skill</Label>
            <Input id="grow-title" name="title" placeholder="Spanish, public speaking, coding..." required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select name="category" defaultValue="Skill">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {skillCategories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="grow-minutes">Daily target (minutes)</Label>
              <Input
                id="grow-minutes"
                name="dailyMinutes"
                type="number"
                min="5"
                max="480"
                defaultValue={20}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="grow-description">Why this matters</Label>
            <Textarea
              id="grow-description"
              name="description"
              placeholder="Optional — what are you working toward?"
              className="min-h-[70px]"
            />
          </div>
        </FormDialog>
        {activeSkills.length > 0 ? (
          <LogSessionDialog skills={activeSkillList} triggerLabel="Log learning" triggerSize="default" />
        ) : null}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active skills"
          value={String(activeSkills.length)}
          hint={`${skills.length - activeSkills.length} paused`}
          icon={Sprout}
          tone="blue"
        />
        <StatCard
          label="This week"
          value={`${weekMinutes} min`}
          hint={`Target ${weekTarget} min across active skills`}
          icon={Clock3}
          tone="navy"
        />
        <StatCard
          label="Today"
          value={`${todayMinutes} min`}
          hint={
            dailyTarget > 0
              ? `${Math.round(percent(todayMinutes, dailyTarget))}% of today's target`
              : "Add a skill to set a daily target"
          }
          icon={Timer}
          tone="green"
        />
        <StatCard
          label="Daily streak"
          value={`${streak} day${streak === 1 ? "" : "s"}`}
          hint={activeDays > 0 ? `${activeDays} active days this week` : "Log a session to begin"}
          icon={Flame}
          tone={streak > 0 ? "amber" : "rose"}
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Last seven days</CardTitle>
            <p className="text-xs text-muted-foreground">
              Minutes logged per day. Consistency matters more than a perfect streak.
            </p>
          </CardHeader>
          <CardContent>
            <GrowChartWrapper data={chartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Weekly progress</CardTitle>
            <p className="text-xs text-muted-foreground">
              Based on the daily targets of your active skills.
            </p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Weekly target</span>
                <span className="font-semibold text-navy-950">
                  {weekMinutes}/{weekTarget} min
                </span>
              </div>
              <Progress value={weekProgress} />
              <p className="mt-2 text-xs text-muted-foreground">
                {weekTarget > 0
                  ? weekMinutes >= weekTarget
                    ? "Weekly target reached. Keep it sustainable."
                    : `${Math.max(weekTarget - weekMinutes, 0)} minutes remaining.`
                  : "Add an active skill to create a weekly target."}
              </p>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5">
                <Target className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1 text-muted-foreground">Daily target</span>
                <span className="font-medium text-navy-950">{dailyTarget} min</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CalendarCheck2 className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1 text-muted-foreground">Active days</span>
                <span className="font-medium text-navy-950">{activeDays}/7</span>
              </div>
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1 text-muted-foreground">Sessions logged</span>
                <span className="font-medium text-navy-950">{weekActivities.length}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy-950">Your skills</h2>
        {skills.length > 0 ? (
          <Badge variant="outline">{skills.length} total</Badge>
        ) : null}
      </div>

      {skills.length === 0 ? (
        <Card className="mt-3">
          <CardContent className="pt-5">
            <EmptyState
              icon={Sprout}
              title="Start with one skill"
              description="Add something you want to grow, set a small daily target and log the first session."
              action={
                <FormDialog
                  triggerLabel="Add your first skill"
                  triggerIcon="plus"
                  triggerVariant="outline"
                  title="Add a skill"
                  action={createGrowSkillAction}
                  submitLabel="Add skill"
                >
                  <div className="space-y-2">
                    <Label htmlFor="empty-grow-title">Skill</Label>
                    <Input id="empty-grow-title" name="title" required />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <Select name="category" defaultValue="Skill">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {skillCategories.map((category) => (
                            <SelectItem key={category} value={category}>
                              {category}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="empty-grow-minutes">Daily target (minutes)</Label>
                      <Input
                        id="empty-grow-minutes"
                        name="dailyMinutes"
                        type="number"
                        min="5"
                        defaultValue={20}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="empty-grow-description">Why this matters</Label>
                    <Textarea id="empty-grow-description" name="description" />
                  </div>
                </FormDialog>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {skills.map((skill) => {
            const minutesThisWeek = skillWeekMinutes.get(skill.id) ?? 0;
            const targetThisWeek = skill.dailyMinutes * 7;
            const progress = percent(minutesThisWeek, targetThisWeek);
            const lastSession = skill.activities[0];

            return (
              <Card key={skill.id} className={!skill.active ? "bg-muted/20" : undefined}>
                <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="truncate text-base">{skill.title}</CardTitle>
                      <Badge variant="muted">{skill.category}</Badge>
                      {!skill.active ? <Badge variant="outline">Paused</Badge> : null}
                    </div>
                    {skill.description ? (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {skill.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="rounded-xl bg-blue-50 p-2 text-blue-700">
                    <Sprout className="h-4 w-4" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">This week</span>
                    <span className="font-medium text-navy-950">
                      {minutesThisWeek}/{targetThisWeek} min
                    </span>
                  </div>
                  <Progress value={progress} />
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    <span>{skill.dailyMinutes} min/day target</span>
                    <span>{skill._count.activities} sessions</span>
                    <span>
                      {lastSession
                        ? `Last ${formatDate(lastSession.date, "d MMM")}`
                        : "No sessions yet"}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <div className="flex items-center gap-1">
                      {skill.active ? (
                        <LogSessionDialog
                          skills={activeSkillList}
                          defaultSkillId={skill.id}
                          triggerLabel="Log"
                          triggerSize="sm"
                        />
                      ) : null}
                      <FormDialog
                        triggerLabel="Edit"
                        triggerIcon="pencil"
                        triggerVariant="ghost"
                        triggerSize="sm"
                        title={`Edit ${skill.title}`}
                        action={updateGrowSkillAction}
                        submitLabel="Save skill"
                      >
                        <input type="hidden" name="id" value={skill.id} />
                        <div className="space-y-2">
                          <Label htmlFor={`edit-skill-${skill.id}`}>Skill</Label>
                          <Input
                            id={`edit-skill-${skill.id}`}
                            name="title"
                            defaultValue={skill.title}
                            required
                          />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label>Category</Label>
                            <Select name="category" defaultValue={skill.category}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {skillCategories.map((category) => (
                                  <SelectItem key={category} value={category}>
                                    {category}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`edit-minutes-${skill.id}`}>Daily target</Label>
                            <Input
                              id={`edit-minutes-${skill.id}`}
                              name="dailyMinutes"
                              type="number"
                              min="5"
                              max="480"
                              defaultValue={skill.dailyMinutes}
                              required
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`edit-description-${skill.id}`}>Why this matters</Label>
                          <Textarea
                            id={`edit-description-${skill.id}`}
                            name="description"
                            defaultValue={skill.description ?? ""}
                          />
                        </div>
                      </FormDialog>
                    </div>
                    <div className="flex items-center gap-1">
                      <form action={toggleGrowSkillAction}>
                        <input type="hidden" name="id" value={skill.id} />
                        <Button type="submit" variant="ghost" size="sm" className="gap-1.5">
                          {skill.active ? (
                            <>
                              <Pause className="h-3.5 w-3.5" />
                              Pause
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              Resume
                            </>
                          )}
                        </Button>
                      </form>
                      <ConfirmDelete
                        action={deleteGrowSkillAction}
                        id={skill.id}
                        title="Delete this skill?"
                        description="The skill and all of its learning sessions will be removed."
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-5">
        <CardHeader>
          <CardTitle>Recent learning log</CardTitle>
          <p className="text-xs text-muted-foreground">
            The last few sessions you recorded, newest first.
          </p>
        </CardHeader>
        <CardContent>
          {recentActivities.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No sessions logged yet"
              description="Use Log learning after a focused session, even if it was only ten minutes."
            />
          ) : (
            <div className="divide-y">
              {recentActivities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="mt-0.5 rounded-lg bg-blue-50 p-2 text-blue-700">
                    <BookOpen className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-950">{activity.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {activity.skill.title} · {formatDate(activity.date, "d MMM yyyy")} ·{" "}
                      {activity.minutes} min
                    </p>
                    {activity.notes ? (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {activity.notes}
                      </p>
                    ) : null}
                  </div>
                  <ConfirmDelete
                    action={deleteGrowActivityAction}
                    id={activity.id}
                    title="Delete this session?"
                    description="This learning session will be removed from your log."
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
