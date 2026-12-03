import type { Metadata } from "next";
import { Download, Lock, ShieldCheck, User, Wallet } from "lucide-react";
import { changePasswordAction, updateProfileAction } from "@/actions/settings";
import { ActionForm } from "@/components/ui/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { StatCard } from "@/components/ui/stat-card";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteAccountAction } from "@/actions/auth";
import { importDataAction } from "@/actions/data-export";
import { CheckCircle2, FileText, StickyNote } from "lucide-react";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";

export const metadata: Metadata = {
  title: "Settings"
};

const currencies = [
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "CHF", symbol: "CHF", name: "Swiss Franc" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" }
];

export default async function SettingsPage() {
  const user = await requireUser();
  const [accountsCount, tasksCount, documentsCount, notesCount] = await Promise.all([
    db.account.count({ where: { userId: user.id } }),
    db.task.count({ where: { userId: user.id } }),
    db.document.count({ where: { userId: user.id } }),
    db.note.count({ where: { userId: user.id } })
  ]);

  return (
    <div className="page-shell">
      <PageHeader
        title="Settings"
        description="Manage your account, preferences and data."
      />

      <div className="grid gap-5 lg:grid-cols-[370px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-yellow-600" />
              Profile
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Your name and default currency appear across DAYWISE.
            </p>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={updateProfileAction}
              submitLabel="Save profile"
              pendingLabel="Saving..."
              footerClassName="justify-start"
            >
              <div className="space-y-2">
                <Label htmlFor="profile-name">Name</Label>
                <Input id="profile-name" name="name" defaultValue={user.name} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-currency">Default currency</Label>
                <Select name="currency" defaultValue={user.currency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {currencies.map((currency) => (
                      <SelectItem key={currency.code} value={currency.code}>
                        {currency.code} — {currency.name} ({currency.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </ActionForm>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-yellow-600" />
              Quick stats
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              A snapshot of your data in DAYWISE.
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard label="Accounts" value={String(accountsCount)} icon={Wallet} tone="blue" />
              <StatCard label="Tasks" value={String(tasksCount)} icon={CheckCircle2} tone="navy" />
              <StatCard label="Documents" value={String(documentsCount)} icon={FileText} tone="green" />
              <StatCard label="Notes" value={String(notesCount)} icon={StickyNote} tone="amber" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[370px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-yellow-600" />
              Security
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Your password is hashed with bcrypt and never leaves your server.
            </p>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={changePasswordAction}
              submitLabel="Change password"
              pendingLabel="Changing..."
              footerClassName="justify-start"
            >
              <div className="space-y-2">
                <Label htmlFor="current-password">Current password</Label>
                <Input
                  id="current-password"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </div>
            </ActionForm>
          </CardContent>
        </Card>

        <AppearanceSettings />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[370px_1fr]">
        <Card className="border-rose-100 bg-rose-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-800">
              <ShieldCheck className="h-4 w-4" />
              Data & Privacy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-700">
            <div className="space-y-2">
              <p className="font-medium text-navy-950">Your data stays with you</p>
              <p>
                DAYWISE stores everything in a local SQLite database on your server. No data is sent
                to external services unless you explicitly configure Ollama for the assistant.
              </p>
            </div>
            <Separator />
            <div className="space-y-2">
              <p className="font-medium text-navy-950">Export your data</p>
              <p>
                Download a complete JSON backup of all your DAYWISE data including tasks, events,
                reminders, notes, documents, money records, investments, GROW skills and family spaces.
              </p>
              <a
                href="/api/export"
                className="inline-flex items-center gap-2 mt-2 rounded-xl border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
              >
                <Download className="h-4 w-4" />
                Export data as JSON
              </a>
            </div>
            <Separator />
            <div className="space-y-2">
              <p className="font-medium text-navy-950">Import your data</p>
              <p>
                Restore a previously exported JSON backup. This will replace all your current data.
              </p>
              <FormDialog
                triggerLabel="Import data"
                triggerIcon="upload"
                triggerVariant="outline"
                title="Import data from backup"
                description="Select a DAYWISE export JSON file. This will replace all your current data."
                action={importDataAction}
                submitLabel="Import"
                pendingLabel="Importing..."
              >
                <div className="space-y-2">
                  <Label htmlFor="import-file">Backup file</Label>
                  <Input
                    id="import-file"
                    name="file"
                    type="file"
                    accept=".json"
                    required
                    className="h-auto py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium"
                  />
                </div>
                <p className="text-xs text-rose-600">
                  Warning: This will permanently replace all your current data with the backup contents.
                </p>
              </FormDialog>
            </div>
            <Separator />
            <div className="space-y-2">
              <p className="font-medium text-navy-950">Delete your account</p>
              <p>
                Account deletion is permanent and removes all your tasks, documents, money records
                and settings. This action cannot be undone.
              </p>
              <FormDialog
                triggerLabel="Delete account"
                triggerVariant="destructive"
                triggerIcon="trash2"
                title="Delete your account?"
                description="This will permanently remove all your data. Type DELETE to confirm."
                action={deleteAccountAction}
                submitLabel="Delete permanently"
              >
                <div className="space-y-2">
                  <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
                  <Input id="delete-confirm" name="confirm" required />
                </div>
              </FormDialog>
            </div>
          </CardContent>
        </Card>

        <Card className="border-yellow-100 bg-yellow-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-yellow-600" />
              About DAYWISE
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-relaxed text-slate-600">
            <p>
              DAYWISE is a private, local-first life management system. It helps you handle the
              essentials — tasks, documents, money, reminders, learning and family — without
              turning them into mental noise.
            </p>
            <p>
              Built with Next.js 15, React 19, Prisma, SQLite and Tailwind CSS. No external
              dependencies, no tracking, no subscriptions.
            </p>
            <p className="font-medium text-navy-900">
              Version 1.0.0 · Less effort. More life.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}